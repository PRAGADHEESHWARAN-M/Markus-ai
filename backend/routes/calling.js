import { Router } from 'express'
import { z } from 'zod'
import CallHistory from '../models/CallHistory.js'
import CallSettings from '../models/CallSettings.js'
import { env } from '../config/env.js'
import { validate } from '../middleware/validate.js'
import { ah } from '../utils/asyncHandler.js'
import { HttpError } from '../utils/httpError.js'
import {
  createCallbackToken, createVapiCall, vapiConfigured, hashValue, isWithinQuietHours,
  matchesVerificationCode, newVerificationCode, normalizeCallStatus,
} from '../services/telephony.js'

const r = Router()
export const callingWebhook = Router()
const phone = z.string().trim().regex(/^\+[1-9]\d{7,14}$/, 'Use an international phone number, for example +919876543210.')
const prefsSchema = z.object({
  automaticCallsEnabled: z.boolean().optional(),
  preferredLanguage: z.enum(['en', 'ta']).optional(),
  dailyCallLimit: z.number().int().min(1).max(5).optional(),
  quietHours: z.object({
    enabled: z.boolean(),
    start: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
    end: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
    timeZone: z.string().min(1).max(80),
  }).optional(),
}).refine((value) => Object.keys(value).length > 0, 'Nothing to update.')

const load = (userId) => CallSettings.findOneAndUpdate(
  { userId }, { $setOnInsert: { userId } }, { upsert: true, new: true, setDefaultsOnInsert: true },
)
const publicSettings = (settings) => ({
  phoneNumber: settings.phoneNumber,
  phoneVerified: Boolean(settings.phoneVerifiedAt),
  consentGiven: Boolean(settings.consentAt),
  automaticCallsEnabled: settings.automaticCallsEnabled,
  preferredLanguage: settings.preferredLanguage,
  dailyCallLimit: settings.dailyCallLimit,
  quietHours: settings.quietHours,
})

async function assertCanCall(settings, { requireVerified = true } = {}) {
  if (!vapiConfigured()) throw new HttpError(503, 'Vapi calling is not configured on the server.', 'CALLING_NOT_CONFIGURED')
  if (!settings.consentAt) throw new HttpError(403, 'Give explicit phone-call consent before placing calls.', 'CALL_CONSENT_REQUIRED')
  if (!settings.phoneNumber) throw new HttpError(400, 'Register a phone number first.', 'PHONE_NUMBER_REQUIRED')
  if (requireVerified && !settings.phoneVerifiedAt) throw new HttpError(403, 'Verify ownership of this phone number before calling.', 'PHONE_VERIFICATION_REQUIRED')
  if (isWithinQuietHours(settings)) throw new HttpError(403, 'Calling is blocked during your quiet hours.', 'QUIET_HOURS')
  const recent = await CallHistory.countDocuments({ userId: settings.userId, createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } })
  if (recent >= settings.dailyCallLimit) throw new HttpError(429, 'Your rolling 24-hour call limit has been reached.', 'CALL_LIMIT_REACHED')
}

async function placeCall(settings, { callType, summary, firstMessage }) {
  await assertCanCall(settings, { requireVerified: callType !== 'verification' })
  const token = createCallbackToken()
  const item = await CallHistory.create({
    userId: settings.userId,
    callbackTokenHash: hashValue(token),
    callType,
    status: 'queued',
    summary,
  })
  const callbackUrl = `${env.vapi.webhookBaseUrl}/api/calling/webhooks/vapi/${token}`
  try {
    const result = await createVapiCall({
      phoneNumber: settings.phoneNumber,
      firstMessage,
      callbackUrl,
      language: settings.preferredLanguage,
      verification: callType === 'verification',
    })
    const latest = await CallHistory.findById(item._id)
    if (!latest.providerCallId) latest.providerCallId = result.id
    if (latest.status === 'queued') latest.status = result.status
    await latest.save()
    return latest
  } catch (error) {
    item.status = 'failed'
    item.endedAt = new Date()
    item.failureReason = error.message.slice(0, 300)
    await item.save()
    throw error
  }
}

r.get('/', ah(async (req, res) => {
  const settings = await load(req.user.id)
  const calls = await CallHistory.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(50)
  res.json({ settings: publicSettings(settings), providerConfigured: vapiConfigured(), calls })
}))

r.post('/register-number', validate(z.object({ phoneNumber: phone, consent: z.literal(true) })), ah(async (req, res) => {
  if (!vapiConfigured()) throw new HttpError(503, 'Configure Vapi credentials, assistant, phone number and callback URL on the server first.', 'CALLING_NOT_CONFIGURED')
  const settings = await load(req.user.id)
  settings.phoneNumber = req.body.phoneNumber
  settings.phoneVerifiedAt = null
  settings.consentAt = new Date()
  settings.verificationCodeHash = undefined
  settings.verificationExpiresAt = undefined
  settings.verificationAttempts = 0
  const code = newVerificationCode()
  settings.verificationCodeHash = hashValue(`${env.jwtSecret}:${code}`)
  settings.verificationExpiresAt = new Date(Date.now() + 5 * 60 * 1000)
  await settings.save()
  try {
    await placeCall(settings, {
      callType: 'verification',
      summary: 'Phone ownership verification',
      firstMessage: settings.preferredLanguage === 'ta'
        ? `வணக்கம், இது மார்கஸ். உங்கள் தொலைபேசி சரிபார்ப்பு குறியீடு ${code}. Markus Calling Center-இல் இந்தக் குறியீட்டை உள்ளிடுங்கள். நன்றி.`
        : `Hello, this is Markus. Your phone verification code is ${code}. Enter this code in the Markus Calling Center. Goodbye.`,
    })
  } catch (error) {
    settings.verificationCodeHash = undefined
    settings.verificationExpiresAt = undefined
    await settings.save()
    throw error
  }
  res.status(202).json({ settings: publicSettings(settings), message: 'Verification call initiated. Enter the code spoken on the call within five minutes.' })
}))

r.post('/verify-number', validate(z.object({ code: z.string().regex(/^\d{6}$/) })), ah(async (req, res) => {
  const settings = await CallSettings.findOne({ userId: req.user.id }).select('+verificationCodeHash +verificationExpiresAt +verificationAttempts')
  if (!settings?.verificationCodeHash || !settings.verificationExpiresAt || settings.verificationExpiresAt <= new Date())
    throw new HttpError(400, 'No active verification code. Request another verification call.', 'VERIFICATION_EXPIRED')
  if (settings.verificationAttempts >= 5) throw new HttpError(429, 'Too many verification attempts. Request another verification call.', 'VERIFICATION_ATTEMPTS_EXCEEDED')
  if (!matchesVerificationCode(req.body.code, settings.verificationCodeHash)) {
    await CallSettings.updateOne({ _id: settings._id }, { $inc: { verificationAttempts: 1 } })
    throw new HttpError(400, 'That verification code is incorrect.', 'VERIFICATION_CODE_INVALID')
  }
  settings.phoneVerifiedAt = new Date()
  settings.verificationCodeHash = undefined
  settings.verificationExpiresAt = undefined
  settings.verificationAttempts = 0
  await settings.save()
  res.json({ settings: publicSettings(settings) })
}))

r.put('/settings', validate(prefsSchema), ah(async (req, res) => {
  const settings = await load(req.user.id)
  const next = { ...req.body }
  if (next.quietHours) {
    try { new Intl.DateTimeFormat('en', { timeZone: next.quietHours.timeZone }) }
    catch { throw new HttpError(400, 'Use a valid IANA time zone, such as Asia/Kolkata.', 'INVALID_TIME_ZONE') }
  }
  Object.assign(settings, next)
  await settings.save()
  res.json({ settings: publicSettings(settings) })
}))

r.post('/test-call', ah(async (req, res) => {
  const settings = await load(req.user.id)
  const item = await placeCall(settings, {
    callType: 'test',
    summary: 'User-requested test call',
    firstMessage: settings.preferredLanguage === 'ta'
      ? 'வணக்கம், இது மார்கஸ். இது ஒரு சோதனை அழைப்பு. உங்கள் அழைப்பு இணைப்பு செயல்படுகிறது.'
      : 'Hello, this is a test call from Markus. Your Vapi calling integration is working.',
  })
  res.status(202).json({ call: item, message: 'Call initiated; completion will appear after Vapi reports its status.' })
}))

r.post('/call-now', validate(z.object({ message: z.string().trim().min(1).max(400).default('Markus is calling with your requested update.') })), ah(async (req, res) => {
  const settings = await load(req.user.id)
  const item = await placeCall(settings, {
    callType: 'manual',
    summary: 'User-requested companion call',
    firstMessage: req.body.message,
  })
  res.status(202).json({ call: item, message: 'Call initiated; completion will appear after Vapi reports its status.' })
}))

r.post('/pause', ah(async (req, res) => {
  const settings = await load(req.user.id)
  settings.automaticCallsEnabled = false
  await settings.save()
  res.json({ settings: publicSettings(settings) })
}))

r.post('/opt-out', ah(async (req, res) => {
  const settings = await load(req.user.id)
  settings.automaticCallsEnabled = false
  settings.consentAt = null
  settings.phoneVerifiedAt = null
  await settings.save()
  res.json({ settings: publicSettings(settings) })
}))

callingWebhook.post('/vapi/:token', ah(async (req, res) => {
  const call = await CallHistory.findOne({ callbackTokenHash: hashValue(req.params.token) }).select('+callbackTokenHash')
  if (!call) throw new HttpError(404, 'Unknown call callback.', 'CALLBACK_NOT_FOUND')
  const message = req.body?.message
  const callId = message?.call?.id
  if (!callId || (call.providerCallId && String(callId) !== call.providerCallId))
    throw new HttpError(400, 'Vapi call ID did not match the callback token.', 'CALLBACK_CALL_MISMATCH')
  if (!call.providerCallId) call.providerCallId = String(callId)
  const endedReason = String(message?.endedReason || message?.call?.endedReason || '')
  const reportedStatus = message?.call?.status || message?.status
  let status = normalizeCallStatus(reportedStatus)
  if (message?.type === 'end-of-call-report' || reportedStatus === 'ended') {
    status = /no.?answer/i.test(endedReason) ? 'no-answer' : /busy/i.test(endedReason) ? 'busy' : /error|failed|not.?found/i.test(endedReason) ? 'failed' : 'completed'
  }
  if (!status) throw new HttpError(400, 'Vapi callback contained an unsupported call status.', 'CALLBACK_STATUS_INVALID')
  call.status = status
  const duration = Number(message?.call?.durationSeconds ?? message?.call?.duration ?? message?.durationSeconds)
  if (Number.isFinite(duration) && duration >= 0) call.duration = duration
  if (['completed', 'failed', 'no-answer', 'busy', 'cancelled'].includes(status)) {
    call.endedAt = new Date()
    call.failureReason = status === 'completed' ? '' : endedReason.slice(0, 300) || `Call ${status}.`
  }
  await call.save()
  res.status(204).end()
}))

export default r

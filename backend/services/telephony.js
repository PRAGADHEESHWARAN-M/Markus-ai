import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { env } from '../config/env.js'
import { HttpError } from '../utils/httpError.js'

export const vapiConfigured = () => {
  if (!Object.values(env.vapi).every(Boolean)) return false
  try { return new URL(env.vapi.webhookBaseUrl).protocol === 'https:' }
  catch { return false }
}

export const hashValue = (value) => createHash('sha256').update(value).digest('hex')
export const createCallbackToken = () => randomBytes(32).toString('hex')

export function newVerificationCode() {
  return String(randomInt(100000, 1000000))
}

export function matchesVerificationCode(candidate, storedHash) {
  const actual = Buffer.from(hashValue(`${env.jwtSecret}:${candidate}`), 'hex')
  const expected = Buffer.from(storedHash || '', 'hex')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

export function normalizeCallStatus(status) {
  const value = String(status || '').toLowerCase()
  if (['scheduled', 'queued', 'ringing', 'in-progress', 'completed', 'failed', 'no-answer', 'busy', 'cancelled'].includes(value)) return value
  if (value === 'forwarding') return 'in-progress'
  if (value === 'ended') return 'completed'
  if (value === 'not-found' || value === 'deletion-failed') return 'failed'
  if (value === 'canceled' || value === 'cancelled') return 'cancelled'
  return null
}

function localMinutes(timeZone, date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  return Number(parts.find((p) => p.type === 'hour').value) * 60 + Number(parts.find((p) => p.type === 'minute').value)
}

export function isWithinQuietHours(settings, date = new Date()) {
  const quiet = settings.quietHours
  if (!quiet?.enabled) return false
  const [sh, sm] = quiet.start.split(':').map(Number)
  const [eh, em] = quiet.end.split(':').map(Number)
  const start = sh * 60 + sm
  const end = eh * 60 + em
  const now = localMinutes(quiet.timeZone, date)
  return start === end || (start < end ? now >= start && now < end : now >= start || now < end)
}

export async function createVapiCall({ phoneNumber, firstMessage, callbackUrl, language, verification }) {
  if (!vapiConfigured()) throw new HttpError(503, 'Vapi calling is not configured on the server.', 'CALLING_NOT_CONFIGURED')
  let response
  try {
    response = await fetch('https://api.vapi.ai/call', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.vapi.privateKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        assistantId: env.vapi.assistantId,
        phoneNumberId: env.vapi.phoneNumberId,
        customer: { number: phoneNumber },
        name: 'Markus companion call',
        assistantOverrides: {
          firstMessage,
          maxDurationSeconds: verification ? 45 : 180,
          ...(verification ? { endCallPhrases: ['Goodbye'] } : {}),
          variableValues: { preferredLanguage: language },
          serverMessages: ['status-update', 'end-of-call-report'],
          server: { url: callbackUrl, timeoutSeconds: 20 },
        },
      }),
    })
  } catch {
    throw new HttpError(502, 'Could not reach Vapi. The call was not confirmed as placed.', 'CALL_PROVIDER_UNAVAILABLE')
  }
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401) throw new HttpError(502, 'Vapi rejected VAPI_PRIVATE_KEY. Revoke exposed keys, set a valid private key in the backend environment, and redeploy.', 'CALL_PROVIDER_AUTH_ERROR')
    const detail = typeof data?.message === 'string' ? data.message.slice(0, 250) : ''
    throw new HttpError(502, `Vapi returned ${response.status}${detail ? `: ${detail}` : '.'}`, 'CALL_PROVIDER_ERROR')
  }
  if (!data?.id) throw new HttpError(502, 'Vapi did not return a call ID; call status is unknown.', 'CALL_PROVIDER_RESPONSE_ERROR')
  return { id: String(data.id), status: normalizeCallStatus(data.status) || 'queued' }
}

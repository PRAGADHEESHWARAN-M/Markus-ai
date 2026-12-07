import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock3, Phone, PhoneCall, RefreshCw, ShieldCheck } from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { api } from '../services/api.js'
import { Field, PageHeader, Skeleton, Toggle, fmtDate } from '../components/ui.jsx'

const Status = ({ value }) => {
  const good = value === 'completed'
  const active = ['queued', 'scheduled', 'ringing', 'in-progress'].includes(value)
  return <span className={`chip capitalize ${good ? 'text-emerald-300' : active ? 'text-amber-300' : 'text-ink-dim'}`}>{value?.replace('-', ' ') || 'unknown'}</span>
}

export default function CallingCenter() {
  const { companionOnline } = useApp()
  const toast = useToast()
  const [data, setData] = useState(null)
  const [phoneNumber, setPhoneNumber] = useState('')
  const [consent, setConsent] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [message, setMessage] = useState('Hello, this is Markus. I am calling to check in. How can I help?')
  const [changingNumber, setChangingNumber] = useState(false)
  const [busy, setBusy] = useState('')

  const refresh = useCallback(async () => {
    const result = await api.get('/calling')
    setData(result)
    if (result.settings.phoneNumber) setPhoneNumber(result.settings.phoneNumber)
    return result
  }, [])

  useEffect(() => { refresh().catch((e) => toast(e.message, 'error')) }, [refresh, toast])

  const hasActiveCall = data?.calls?.some((c) => ['queued', 'scheduled', 'ringing', 'in-progress'].includes(c.status))
  useEffect(() => {
    if (!hasActiveCall) return undefined
    const timer = window.setInterval(() => refresh().catch((e) => toast(e.message, 'error')), 8000)
    return () => window.clearInterval(timer)
  }, [hasActiveCall, refresh, toast])

  const run = async (key, action, success) => {
    setBusy(key)
    try {
      const result = await action()
      await refresh()
      if (success) toast(success, 'success', 3000)
      return result
    } catch (e) {
      toast(e.message, 'error')
      return null
    } finally { setBusy('') }
  }

  const registerNumber = async (e) => {
    e.preventDefault()
    if (!consent) return toast('Please provide consent before requesting a verification call.', 'error')
    const result = await run('register', () => api.post('/calling/register-number', { phoneNumber, consent: true }), 'Verification call initiated.')
    if (result) setVerificationCode('')
    else setConsent(false)
  }

  const verifyNumber = async (e) => {
    e.preventDefault()
    const result = await run('verify', () => api.post('/calling/verify-number', { code: verificationCode }), 'Phone number verified.')
    if (result) setVerificationCode('')
  }

  const makeTestCall = () => {
    if (!window.confirm('Place a real test call to your verified phone now? Your Vapi account may incur charges.')) return
    run('test', () => api.post('/calling/test-call'), 'Test call requested.')
  }

  const callNow = () => {
    if (!window.confirm('Place a real call to your verified phone now? Your Vapi account may incur charges.')) return
    run('call', () => api.post('/calling/call-now', { message }), 'Call requested.')
  }

  const savePreferences = (patch, success) => run('preferences', () => api.put('/calling/settings', patch), success)
  const revokeConsent = () => {
    if (!window.confirm('Revoke phone-call consent? Markus will stop calling this number and require verification again before another call.')) return
    run('opt-out', () => api.post('/calling/opt-out'), 'Phone-call consent revoked.').then((result) => {
      if (result) { setConsent(false); setChangingNumber(false) }
    })
  }

  if (!data) return <div className="mx-auto w-full max-w-4xl space-y-4 pt-2"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>

  const { settings, calls, providerConfigured } = data
  const verified = settings.phoneVerified && settings.consentGiven

  return (
    <div className="mx-auto w-full max-w-4xl pt-2">
      <PageHeader title="Calling Center" subtitle="Vapi-powered phone companion and call controls." />

      <section className="glass mb-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-medium">Connection status</h2>
            <p className="mt-1 text-sm text-ink-dim">Phone calls run through Vapi on the backend; the desktop companion remains a separate, local connection.</p>
          </div>
          <button type="button" className="btn-ghost !p-2" onClick={() => refresh().catch((e) => toast(e.message, 'error'))} aria-label="Refresh call status"><RefreshCw size={16} /></button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl border border-white/10 p-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-violet-deep/30 text-violet-neon"><PhoneCall size={17} /></span>
            <div><p className="text-sm">Vapi phone service</p><p className={`text-xs ${providerConfigured ? 'text-emerald-300' : 'text-amber-300'}`}>{providerConfigured ? 'Configured' : 'Needs server configuration'}</p></div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-white/10 p-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-violet-deep/30 text-violet-neon"><Phone size={17} /></span>
            <div><p className="text-sm">Desktop companion</p><p className={`text-xs ${companionOnline ? 'text-emerald-300' : 'text-ink-dim'}`}>{companionOnline ? 'Connected' : 'Not connected'}</p></div>
          </div>
        </div>
        {!providerConfigured && (
          <p className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3 text-sm text-amber-100">
            Set <code>VAPI_PRIVATE_KEY</code>, <code>VAPI_ASSISTANT_ID</code>, <code>VAPI_PHONE_NUMBER_ID</code>, and the public HTTPS <code>WEBHOOK_BASE_URL</code> in the backend environment, then restart it. Never put the Vapi private key in frontend settings.
          </p>
        )}
      </section>

      <section className="glass mb-4 rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2"><ShieldCheck size={18} className={verified ? 'text-emerald-300' : 'text-violet-neon'} /><h2 className="font-display text-base font-medium">Phone number and consent</h2></div>
        {!verified || changingNumber ? (
          <>
            {verified && changingNumber && <p className="mb-3 text-sm text-amber-200">Changing your number will require a new verification call.</p>}
            <form onSubmit={registerNumber} className="space-y-4">
              <Field label="Your phone number" hint="Use international E.164 format, for example +919876543210. A real verification call will be placed.">
                <input className="input" type="tel" autoComplete="tel" required maxLength={16} value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+919876543210" />
              </Field>
              <label className="flex items-start gap-3 text-sm text-ink-dim">
                <input className="mt-1 accent-violet-electric" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>I own or control this number and consent to Markus calling it for verification and calls I request. I can revoke consent at any time.</span>
              </label>
              <button className="btn-violet" type="submit" disabled={busy !== '' || !providerConfigured || !consent}>
                {busy === 'register' ? 'Calling…' : 'Call me to verify'}
              </button>
            </form>
            {!settings.phoneVerified && settings.phoneNumber && settings.consentGiven && (
              <form onSubmit={verifyNumber} className="mt-5 flex flex-wrap items-end gap-3 border-t border-white/10 pt-4">
                <Field label="Verification code" hint="Enter the six digits spoken during the verification call.">
                  <input className="input w-48 font-mono" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={verificationCode} onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))} />
                </Field>
                <button className="btn-ghost" type="submit" disabled={busy !== '' || verificationCode.length !== 6}>{busy === 'verify' ? 'Checking…' : 'Verify number'}</button>
              </form>
            )}
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm"><span className="text-ink-dim">Verified number:</span> <span className="font-mono">{settings.phoneNumber}</span> <CheckCircle2 className="ml-1 inline text-emerald-300" size={15} /></p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-ghost" onClick={() => { setChangingNumber(true); setConsent(false); setPhoneNumber('') }}>Change number</button>
              <button type="button" className="btn-ghost text-red-300" onClick={revokeConsent} disabled={busy !== ''}>Revoke consent</button>
            </div>
            <p className="w-full text-xs text-ink-dim">Consent recorded. Calls remain user-initiated.</p>
          </div>
        )}
      </section>

      {verified && (
        <section className="glass mb-4 rounded-2xl p-5">
          <h2 className="font-display text-base font-medium">Call preferences</h2>
          <p className="mt-1 text-sm text-ink-dim">These preferences are saved to your account. Automatic event calls remain disabled until event triggers are implemented.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Preferred language">
              <select className="input" value={settings.preferredLanguage} onChange={(e) => savePreferences({ preferredLanguage: e.target.value }, 'Language preference saved.')}>
                <option value="en">English</option><option value="ta">Tamil</option>
              </select>
            </Field>
            <Field label="Maximum calls in a rolling 24 hours">
              <select className="input" value={settings.dailyCallLimit} onChange={(e) => savePreferences({ dailyCallLimit: Number(e.target.value) }, 'Call limit saved.')}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </Field>
            <Field label="Quiet hours start">
              <input className="input" type="time" value={settings.quietHours.start} onChange={(e) => savePreferences({ quietHours: { ...settings.quietHours, start: e.target.value } }, 'Quiet hours saved.')} />
            </Field>
            <Field label="Quiet hours end">
              <input className="input" type="time" value={settings.quietHours.end} onChange={(e) => savePreferences({ quietHours: { ...settings.quietHours, end: e.target.value } }, 'Quiet hours saved.')} />
            </Field>
          </div>
          <label className="mt-3 flex items-center justify-between gap-4 text-sm">
            <span>Enforce quiet hours <span className="block text-xs text-ink-dim">{settings.quietHours.timeZone}</span></span>
            <Toggle checked={settings.quietHours.enabled} label="Enforce quiet hours" onChange={(enabled) => savePreferences({ quietHours: { ...settings.quietHours, enabled } }, 'Quiet-hours setting saved.')} />
          </label>
        </section>
      )}

      <section className="glass mb-4 rounded-2xl p-5">
        <h2 className="font-display text-base font-medium">Call controls</h2>
        <p className="mt-1 text-sm text-ink-dim">Calls use the assistant and voice configured in your Vapi dashboard. Automatic event calls are not enabled in this milestone.</p>
        <div className="mt-4 space-y-4">
          <Field label="First message">
            <textarea className="input" rows={3} maxLength={400} value={message} onChange={(e) => setMessage(e.target.value)} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-violet" onClick={callNow} disabled={!verified || !providerConfigured || busy !== '' || !message.trim()}>
              {busy === 'call' ? 'Starting…' : 'Call me now'}
            </button>
            <button type="button" className="btn-ghost" onClick={makeTestCall} disabled={!verified || !providerConfigured || busy !== ''}>
              {busy === 'test' ? 'Starting…' : 'Test call'}
            </button>
          </div>
          <p className="flex items-start gap-2 text-xs text-ink-dim"><AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-300" />Only call numbers you own or have explicit permission to contact. Calls may incur charges. Vapi artifact and transcript retention follows your Vapi account settings.</p>
        </div>
      </section>

      <section className="glass rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div><h2 className="font-display text-base font-medium">Call history</h2><p className="mt-1 text-xs text-ink-dim">Status updates are received from Vapi. An initiated call is not a completed call.</p></div>
          <Clock3 size={18} className="text-ink-dim" />
        </div>
        {calls.length === 0 ? <p className="py-6 text-center text-sm text-ink-dim">No calls yet.</p> : (
          <div className="space-y-2">
            {calls.map((call) => (
              <article key={call.id || call._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm">{call.summary || `${call.callType} call`}</p>
                  <p className="mt-1 text-xs text-ink-dim">{fmtDate(call.createdAt)}{call.duration ? ` · ${call.duration}s` : ''}</p>
                  {call.failureReason && <p className="mt-1 text-xs text-red-300">{call.failureReason}</p>}
                </div>
                <Status value={call.status} />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

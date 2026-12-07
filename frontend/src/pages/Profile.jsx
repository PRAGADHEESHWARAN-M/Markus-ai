import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { Field, PageHeader, fmtDate } from '../components/ui.jsx'

export default function Profile() {
  const { user, updateProfile, logout, logoutAll } = useAuth()
  const toast = useToast()
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) setF({ name: user.name, preferredName: user.profile?.preferredName || '', bio: user.profile?.bio || '', timezone: user.profile?.timezone || 'UTC', workStyle: user.preferences?.workStyle || '' })
  }, [user])
  if (!f) return null
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const save = async (e) => {
    e.preventDefault(); setBusy(true)
    try {
      await updateProfile({ name: f.name, profile: { preferredName: f.preferredName, bio: f.bio, timezone: f.timezone }, preferences: { workStyle: f.workStyle } })
      toast('Profile saved.', 'success', 2500)
    } catch (err) { toast(err.message, 'error') } finally { setBusy(false) }
  }
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['UTC']

  return (
    <div className="mx-auto w-full max-w-2xl pt-2">
      <PageHeader title="Profile" subtitle={`${user.email} · member since ${fmtDate(user.createdAt, false)}`} />
      <form onSubmit={save} className="glass space-y-4 rounded-2xl p-5">
        <Field label="Name"><input className="input" value={f.name} onChange={set('name')} maxLength={80} required /></Field>
        <Field label="Preferred form of address" hint="How Markus will address you."><input className="input" value={f.preferredName} onChange={set('preferredName')} maxLength={60} /></Field>
        <Field label="Time zone" hint="Used to understand “tomorrow at 6 pm”.">
          <select className="input" value={f.timezone} onChange={set('timezone')}>{[...new Set([f.timezone, ...zones])].map((z) => <option key={z}>{z}</option>)}</select>
        </Field>
        <Field label="Work preferences"><textarea className="input" rows={3} value={f.workStyle} onChange={set('workStyle')} maxLength={500} placeholder="e.g. I prefer concise answers and bullet points." /></Field>
        <Field label="About you"><textarea className="input" rows={3} value={f.bio} onChange={set('bio')} maxLength={500} /></Field>
        <button className="btn-violet" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      </form>
      <section className="glass mt-4 flex flex-wrap gap-3 rounded-2xl p-5">
        <button className="btn-ghost" onClick={logout}>Log out</button>
        <button className="btn-ghost" onClick={async () => { try { await logoutAll() } catch (e) { toast(e.message, 'error') } }}>Log out of all devices</button>
      </section>
    </div>
  )
}

import { useState } from 'react'
import { BellRing, Trash2, Pencil, Check, X, Sparkles, BellOff } from 'lucide-react'
import useResource from '../hooks/useResource.js'
import { useToast } from '../context/ToastContext.jsx'
import { useApp } from '../context/AppContext.jsx'
import { api } from '../services/api.js'
import { Empty, ErrorNote, PageHeader, SkeletonList, fmtDate, fromLocalInput, toLocalInput } from '../components/ui.jsx'

function ReminderForm({ initial, onSubmit, onCancel, label }) {
  const [title, setTitle] = useState(initial.title || '')
  const [when, setWhen] = useState(toLocalInput(initial.scheduledAt))
  return (
    <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (title.trim() && when) onSubmit({ title: title.trim(), scheduledAt: fromLocalInput(when) }) }}>
      <input className="input min-w-0 flex-1" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} placeholder="Remind me to…" aria-label="Reminder title" />
      <input className="input !w-auto" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="When" />
      <button className="btn-violet" disabled={!title.trim() || !when}>{label}</button>
      {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
    </form>
  )
}

export default function Reminders() {
  const toast = useToast()
  const { aiReady, settings, saveSettings } = useApp()
  const { items, loading, error, create, update, remove } = useResource('/reminders')
  const [edit, setEdit] = useState(null)
  const [nl, setNl] = useState('')
  const [draft, setDraft] = useState(null)
  const [parsing, setParsing] = useState(false)
  const run = async (fn) => { try { await fn() } catch (e) { toast(e.message, 'error') } }

  const parse = (e) => {
    e.preventDefault()
    if (!nl.trim()) return
    setParsing(true)
    run(async () => { setDraft((await api.post('/parse', { kind: 'reminder', text: nl.trim(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })).draft) }).finally(() => setParsing(false))
  }
  const enableBrowser = () => run(async () => {
    if (!('Notification' in window)) throw new Error('This browser does not support notifications.')
    const p = await Notification.requestPermission()
    if (p !== 'granted') throw new Error('Notification permission was not granted.')
    await saveSettings({ notificationPreferences: { browser: true } })
    toast('Browser notifications enabled.', 'success')
  })

  const upcoming = items.filter((r) => r.status === 'pending')
  const due = items.filter((r) => r.status === 'fired')
  const past = items.filter((r) => r.status === 'dismissed')
  const Row = ({ r, children }) => (
    <li className="glass flex items-center gap-3 rounded-2xl p-4">
      <div className="min-w-0 flex-1"><p className="break-words text-sm">{r.title}</p><p className="mt-0.5 text-xs text-ink-dim">{fmtDate(r.scheduledAt)}</p></div>{children}
    </li>
  )

  return (
    <div className="mx-auto w-full max-w-3xl pt-2">
      <PageHeader title="Reminders" subtitle="Notifications appear inside Markus while it is open.">
        {!settings?.notificationPreferences?.browser && 'Notification' in window && <button className="btn-ghost" onClick={enableBrowser}><BellRing size={15} />Enable browser alerts</button>}
      </PageHeader>
      <form onSubmit={parse} className="glass mb-3 flex gap-2 rounded-2xl p-3">
        <Sparkles size={18} className="mt-2.5 shrink-0 text-violet-neon" />
        <input className="input min-w-0 flex-1" value={nl} onChange={(e) => setNl(e.target.value)} maxLength={500} placeholder={aiReady ? 'Try: “remind me to call Sam tomorrow at 6 pm”' : 'Natural-language reminders need an AI provider configured on the server'} disabled={!aiReady} aria-label="Describe a reminder in plain language" />
        <button className="btn-violet" disabled={!aiReady || parsing || !nl.trim()}>{parsing ? 'Reading…' : 'Prepare'}</button>
      </form>
      {draft && (
        <div className="mb-3 rounded-2xl border border-violet-electric/30 bg-violet-deep/15 p-4">
          <p className="mb-2 text-sm text-ink-dim">Review the prepared reminder, then save.</p>
          <ReminderForm initial={draft} label="Save reminder" onCancel={() => setDraft(null)} onSubmit={(b) => run(async () => { await create(b); setDraft(null); setNl(''); toast('Reminder saved.', 'success') })} />
        </div>
      )}
      <div className="glass mb-6 rounded-2xl p-3"><ReminderForm initial={{}} label="Add reminder" onSubmit={(b) => run(() => create(b))} /></div>
      <ErrorNote>{error}</ErrorNote>
      {loading ? <SkeletonList /> : (
        <div className="space-y-6">
          {due.length > 0 && (<section><h2 className="mb-2 font-display text-sm text-amber-300">Due now</h2><ul className="space-y-2">{due.map((r) => (
            <Row key={r.id} r={r}><button className="btn-ghost" onClick={() => run(() => update(r.id, { status: 'dismissed' }))}><Check size={15} />Dismiss</button></Row>))}</ul></section>)}
          <section>
            <h2 className="mb-2 font-display text-sm text-ink-dim">Upcoming</h2>
            {upcoming.length === 0 ? <Empty icon={BellOff} title="No upcoming reminders" text="Add one above." /> : <ul className="space-y-2">{upcoming.map((r) => (
              edit === r.id ? <li key={r.id} className="glass rounded-2xl p-4"><ReminderForm initial={r} label="Save" onCancel={() => setEdit(null)} onSubmit={(b) => run(async () => { await update(r.id, b); setEdit(null) })} /></li> : (
                <Row key={r.id} r={r}>
                  <button className="btn-ghost !p-2" aria-label="Edit reminder" onClick={() => setEdit(r.id)}><Pencil size={15} /></button>
                  <button className="btn-ghost !p-2 hover:!text-red-300" aria-label="Delete reminder" onClick={() => run(() => remove(r.id))}><Trash2 size={15} /></button>
                </Row>)))}</ul>}
          </section>
          {past.length > 0 && (<section><h2 className="mb-2 font-display text-sm text-ink-dim">Dismissed</h2><ul className="space-y-2 opacity-70">{past.map((r) => (
            <Row key={r.id} r={r}><button className="btn-ghost !p-2 hover:!text-red-300" aria-label="Delete reminder" onClick={() => run(() => remove(r.id))}><X size={15} /></button></Row>))}</ul></section>)}
        </div>
      )}
    </div>
  )
}

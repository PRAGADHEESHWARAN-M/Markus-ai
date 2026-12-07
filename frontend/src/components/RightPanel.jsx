import { Cpu, MessageSquare, Brain, ListChecks, BellRing, X } from 'lucide-react'
import useHealth from '../hooks/useHealth.js'
import useResource from '../hooks/useResource.js'
import { useApp } from '../context/AppContext.jsx'
import { fmtDate } from './ui.jsx'
import { api } from '../services/api.js'
import { useEffect, useState } from 'react'

const hasSpeech = typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition)
const hasTTS = typeof window !== 'undefined' && 'speechSynthesis' in window
const TONE = { ok: 'bg-emerald-400', warn: 'bg-amber-400', off: 'bg-ink-dim/50' }

const Row = ({ label, value, tone }) => (
  <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
    <span className="text-ink-dim">{label}</span>
    <span className="flex items-center gap-2 text-right"><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${TONE[tone]}`} />{value}</span>
  </div>
)
const Section = ({ icon: Icon, title, children }) => (
  <section className="rounded-2xl border border-white/[0.07] bg-obsidian-card/60 p-4">
    <h3 className="mb-2 flex items-center gap-2 font-display text-sm font-medium"><Icon size={15} className="text-violet-neon" />{title}</h3>
    {children}
  </section>
)

export default function RightPanel({ onClose }) {
  const health = useHealth()
  const { meta, aiReady, settings, activeConv, companionOnline } = useApp()
  const tasks = useResource('/tasks?status=pending')
  const reminders = useResource('/reminders?status=pending')
  const [memCount, setMemCount] = useState(null)
  useEffect(() => {
    const load = () => api.get('/stats').then((s) => setMemCount(s.memories)).catch(() => {})
    load()
    window.addEventListener('markus:data-changed', load)
    return () => window.removeEventListener('markus:data-changed', load)
  }, [])
  const api_ = { checking: ['Checking…', 'warn'], online: ['Online', 'ok'], offline: ['Offline', 'off'] }[health.status]
  const provider = meta.providers.filter((p) => p.configured).map((p) => p.name).join(', ')
  const micOff = settings && settings.microphoneEnabled === false

  return (
    <div className="glass flex h-full w-80 flex-col gap-3 overflow-y-auto border-y-0 border-r-0 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-base font-semibold">System</h2>
        <button className="btn-ghost !p-2" onClick={onClose} aria-label="Collapse panel"><X size={16} /></button>
      </div>
      <Section icon={Cpu} title="AI system status">
        <Row label="Backend API" value={api_[0]} tone={api_[1]} />
        <Row label="Database" value={health.db === 'connected' ? 'Connected' : health.db ? 'Disconnected' : 'Unknown'} tone={health.db === 'connected' ? 'ok' : 'off'} />
        <Row label="AI provider" value={aiReady ? provider : 'Not configured'} tone={aiReady ? 'ok' : 'off'} />
        <Row label="Web search" value={meta.searchConfigured ? 'Configured' : 'Not configured'} tone={meta.searchConfigured ? 'ok' : 'off'} />
        <Row label="Desktop companion" value={companionOnline ? 'Connected' : 'Not connected'} tone={companionOnline ? 'ok' : 'off'} />
        <Row label="Speech input" value={micOff ? 'Disabled by you' : hasSpeech ? 'Supported' : 'Unsupported'} tone={hasSpeech && !micOff ? 'ok' : 'off'} />
        <Row label="Speech output" value={hasTTS ? 'Supported' : 'Unsupported'} tone={hasTTS ? 'ok' : 'off'} />
      </Section>
      <Section icon={MessageSquare} title="Current conversation">
        {activeConv ? <p className="text-sm"><span className="block truncate">{activeConv.title}</span><span className="text-ink-dim">{activeConv.count} messages</span></p>
          : <p className="text-sm text-ink-dim">No conversation open.</p>}
      </Section>
      <Section icon={Brain} title="Memory">
        <p className="text-sm text-ink-dim">{memCount == null ? 'Loading…' : `${memCount} approved ${memCount === 1 ? 'memory' : 'memories'} in use.`}</p>
      </Section>
      <Section icon={ListChecks} title="Recent tasks">
        {tasks.items.length ? <ul className="space-y-1.5 text-sm">{tasks.items.slice(0, 4).map((t) => <li key={t.id} className="truncate">{t.title}</li>)}</ul> : <p className="text-sm text-ink-dim">No pending tasks.</p>}
      </Section>
      <Section icon={BellRing} title="Upcoming reminders">
        {reminders.items.length ? <ul className="space-y-1.5 text-sm">{reminders.items.slice(0, 4).map((r) => <li key={r.id}><span className="block truncate">{r.title}</span><span className="text-xs text-ink-dim">{fmtDate(r.scheduledAt)}</span></li>)}</ul> : <p className="text-sm text-ink-dim">No upcoming reminders.</p>}
      </Section>
    </div>
  )
}

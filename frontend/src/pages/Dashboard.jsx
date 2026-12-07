import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Mic, SendHorizonal, ListChecks, BellRing, Globe, Brain, MessageSquare, MessagesSquare, Zap } from 'lucide-react'
import Orb from '../components/Orb.jsx'
import { Empty, fmtDate } from '../components/ui.jsx'
import useClock, { greetingFor } from '../hooks/useClock.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useApp } from '../context/AppContext.jsx'
import { api } from '../services/api.js'

const SUGGESTIONS = ['What can you do?', 'Create a task to finish my project tomorrow', 'Remind me to review my notes at 6 pm', 'Search the web for today’s top tech news']
const LEFT = [
  { icon: MessageSquare, title: 'Conversations', sub: 'Streaming chat with context', to: '/app/chat' },
  { icon: Mic, title: 'Voice', sub: 'Speak, Markus answers aloud', to: '/app/chat', state: { voice: true } },
  { icon: Brain, title: 'Memory', sub: 'Only what you approve', to: '/app/memory' },
]
const RIGHT = [
  { icon: ListChecks, title: 'Tasks', sub: 'Priorities and due dates', to: '/app/tasks' },
  { icon: BellRing, title: 'Reminders', sub: 'Alerts inside the app', to: '/app/reminders' },
  { icon: Globe, title: 'Web intelligence', sub: 'Sourced answers', to: '/app/search' },
]

function Node({ icon: Icon, title, sub, to, state, side, offset }) {
  const line = <span aria-hidden="true" className="hidden h-px flex-1 bg-gradient-to-r from-transparent via-violet-electric/50 to-transparent lg:block" />
  return (
    <div className="flex items-center gap-2" style={{ marginInline: offset }}>
      {side === 'right' && line}
      <Link to={to} state={state} className="glass flex w-full max-w-[17rem] items-center gap-3 rounded-2xl p-3.5 transition hover:border-violet-electric/50 hover:shadow-glow-sm lg:w-64">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-violet-electric/40 bg-violet-deep/30 text-violet-neon"><Icon size={19} /></span>
        <span className="min-w-0"><span className="block font-display text-sm font-medium">{title}</span><span className="block truncate text-xs text-ink-dim">{sub}</span></span>
      </Link>
      {side === 'left' && line}
    </div>
  )
}

export default function Dashboard() {
  const now = useClock()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { aiReady, companionOnline } = useApp()
  const [text, setText] = useState('')
  const [stats, setStats] = useState(null)
  const [recent, setRecent] = useState(null)
  const [runs, setRuns] = useState([])

  useEffect(() => {
    const load = () => {
      api.get('/stats').then(setStats).catch(() => {})
      api.get('/conversations?limit=5').then((r) => setRecent(r.items)).catch(() => setRecent([]))
      api.get('/automation').then((r) => setRuns(r.items.slice(0, 3))).catch(() => {})
    }
    load()
    window.addEventListener('markus:data-changed', load)
    return () => window.removeEventListener('markus:data-changed', load)
  }, [])

  const submit = (e) => { e.preventDefault(); if (text.trim()) navigate('/app/chat', { state: { prompt: text.trim() } }) }
  const name = user?.profile?.preferredName || user?.name?.split(' ')[0]
  const brief = [
    { icon: MessagesSquare, label: 'Chats', v: stats?.conversations },
    { icon: ListChecks, label: 'Open tasks', v: stats?.tasksPending },
    { icon: BellRing, label: 'Upcoming', v: stats?.remindersUpcoming },
    { icon: Brain, label: 'Memories', v: stats?.memories },
  ]

  return (
    <div className="mx-auto max-w-6xl pt-2">
      <div className="text-center">
        <p className="text-sm text-ink-dim">{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">{greetingFor(now)}, {name}. I am Markus.</h1>
        <p className="mt-2 inline-flex items-center gap-2 text-sm text-ink-dim">
          <span className={`h-1.5 w-1.5 rounded-full ${aiReady ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          {aiReady ? 'AI provider connected' : 'AI provider not configured. Add a key in backend/.env to enable replies.'}
        </p>
      </div>

      <div className="mt-4 grid items-center gap-4 lg:grid-cols-[1fr_auto_1fr]">
        <div className="order-2 flex flex-col gap-4 lg:order-1 lg:items-end">{LEFT.map((n, i) => <Node key={n.title} {...n} side="left" offset={['0', '2rem', '0'][i]} />)}</div>
        <div className="order-1 flex justify-center lg:order-2"><Orb state="idle" size={190} /></div>
        <div className="order-3 flex flex-col gap-4 lg:items-start">{RIGHT.map((n, i) => <Node key={n.title} {...n} side="right" offset={['0', '2rem', '0'][i]} />)}</div>
      </div>

      <div className="mx-auto mt-8 max-w-3xl">
        <form onSubmit={submit} className="glass flex w-full items-center gap-2 rounded-2xl p-2 focus-within:shadow-glow-sm">
          <button type="button" className="btn-ghost !p-3" onClick={() => navigate('/app/chat', { state: { voice: true } })} aria-label="Start voice conversation"><Mic size={18} /></button>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask Markus anything…" aria-label="Message Markus" className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm placeholder:text-ink-dim focus:outline-none" />
          <button type="submit" className="btn-violet !px-3.5" aria-label="Send message"><SendHorizonal size={16} /></button>
        </form>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.map((s) => <button key={s} onClick={() => navigate('/app/chat', { state: { prompt: s } })} className="rounded-full border border-white/10 px-3.5 py-1.5 text-xs text-ink-dim transition hover:border-violet-electric/50 hover:text-ink">{s}</button>)}
        </div>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="glass rounded-2xl p-5">
          <h2 className="mb-4 font-display text-base font-medium">Today’s brief</h2>
          <div className="grid grid-cols-4 gap-2">
            {brief.map(({ icon: Icon, label, v }) => (
              <div key={label} className="flex flex-col items-center gap-1.5 rounded-xl border border-white/[0.07] bg-obsidian-card/60 py-3">
                <Icon size={18} className="text-violet-neon" /><span className="font-display text-lg">{v ?? '—'}</span><span className="text-center text-[11px] text-ink-dim">{label}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="glass rounded-2xl p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-base font-medium"><Zap size={16} className="text-violet-neon" />Automation</h2>
          <p className="mb-3 flex items-center gap-2 text-sm text-ink-dim"><span className={`h-1.5 w-1.5 rounded-full ${companionOnline ? 'bg-emerald-400' : 'bg-ink-dim/50'}`} />Desktop companion {companionOnline ? 'connected' : 'not connected'}</p>
          {runs.length ? <ul className="space-y-2 text-sm">{runs.map((r) => <li key={r.id} className="flex justify-between gap-2"><span className="truncate">{r.summary || r.action}</span><span className="chip shrink-0">{r.status}</span></li>)}</ul> : <p className="text-sm text-ink-dim">No automations yet. Markus always asks for approval first.</p>}
        </section>
        <section className="glass rounded-2xl p-5 md:col-span-2 xl:col-span-1">
          <h2 className="mb-3 font-display text-base font-medium">Recent conversations</h2>
          {recent == null ? null : recent.length ? (
            <ul className="space-y-1">{recent.map((c) => <li key={c.id}><Link to={`/app/chat/${c.id}`} className="flex justify-between gap-2 rounded-lg px-2 py-2 text-sm hover:bg-white/5"><span className="truncate">{c.title}</span><span className="shrink-0 text-xs text-ink-dim">{fmtDate(c.updatedAt, false)}</span></Link></li>)}</ul>
          ) : <Empty icon={MessagesSquare} title="No conversations yet" text="Ask Markus something to get started." />}
        </section>
      </div>
    </div>
  )
}

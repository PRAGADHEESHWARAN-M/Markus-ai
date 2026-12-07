import { Link } from 'react-router-dom'
import { Mic, Brain, ListChecks, Globe, ShieldCheck, Zap, MessageSquare } from 'lucide-react'
import Orb from '../components/Orb.jsx'
import { useAuth } from '../context/AuthContext.jsx'

const FEATURES = [
  { icon: MessageSquare, t: 'Streaming conversations', d: 'Context-aware chat with history, Markdown and code blocks.' },
  { icon: Mic, t: 'Voice interaction', d: 'Speak to Markus and hear replies, with adjustable voice and speed.' },
  { icon: Brain, t: 'Memory you control', d: 'Markus remembers only what you approve. View, edit or delete any of it.' },
  { icon: ListChecks, t: 'Tasks and reminders', d: 'Create them in plain language and get notified in the app.' },
  { icon: Globe, t: 'Sourced web answers', d: 'Search results are shown with links, separate from AI explanations.' },
  { icon: Zap, t: 'Permission-based automation', d: 'Markus proposes. You approve. Nothing runs on its own.' },
]

export default function Landing() {
  const { user } = useAuth()
  return (
    <div className="mx-auto flex min-h-full max-w-6xl flex-col px-5">
      <header className="flex items-center justify-between py-5">
        <span className="font-display text-lg font-semibold tracking-wide">MARKUS AI</span>
        <nav className="flex gap-2">
          {user ? <Link to="/app" className="btn-violet">Open dashboard</Link> : (<><Link to="/login" className="btn-ghost">Log in</Link><Link to="/register" className="btn-violet">Create account</Link></>)}
        </nav>
      </header>
      <section className="grid items-center gap-8 py-10 lg:grid-cols-2">
        <div>
          <h1 className="font-display text-4xl font-semibold leading-tight sm:text-5xl">Your Personal AI Intelligence.</h1>
          <p className="mt-4 max-w-lg text-ink-dim">Markus is a calm, capable assistant for conversation, research, tasks and reminders. It asks before it acts, and it tells you plainly what it can and cannot do.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={user ? '/app' : '/register'} className="btn-violet !px-6 !py-3">{user ? 'Open dashboard' : 'Get started'}</Link>
            {!user && <Link to="/login" className="btn-ghost !px-6 !py-3">Log in</Link>}
          </div>
        </div>
        <div className="flex justify-center"><Orb size={200} /></div>
      </section>
      <section className="grid gap-4 pb-10 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, t, d }) => (
          <div key={t} className="glass rounded-2xl p-5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-deep/30 text-violet-neon"><Icon size={18} /></span>
            <h2 className="mt-3 font-display text-base font-medium">{t}</h2>
            <p className="mt-1 text-sm text-ink-dim">{d}</p>
          </div>
        ))}
      </section>
      <footer className="mt-auto flex items-center gap-2 py-6 text-xs text-ink-dim"><ShieldCheck size={14} />API keys stay on the server. Your data belongs to your account only.</footer>
    </div>
  )
}

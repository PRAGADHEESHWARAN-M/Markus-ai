import { NavLink, useNavigate } from 'react-router-dom'
import { Plus, LayoutDashboard, MessageSquare, Brain, ListChecks, BellRing, Globe, Settings, User, X, LogOut, PhoneCall } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'

const NAV = [
  { to: '/app', icon: LayoutDashboard, label: 'AI Workspace', end: true },
  { to: '/app/chat', icon: MessageSquare, label: 'Chat History' },
  { to: '/app/memory', icon: Brain, label: 'Memory' },
  { to: '/app/tasks', icon: ListChecks, label: 'Tasks' },
  { to: '/app/reminders', icon: BellRing, label: 'Reminders' },
  { to: '/app/search', icon: Globe, label: 'Web Search' },
  { to: '/app/calling', icon: PhoneCall, label: 'Calling Center' },
  { to: '/app/settings', icon: Settings, label: 'Settings' },
]

export default function Sidebar({ onClose }) {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  return (
    <div className="glass flex h-full w-72 flex-col border-y-0 border-l-0 p-4">
      <div className="flex items-center justify-between px-2 pb-6 pt-2">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full shadow-glow-sm" style={{ background: 'radial-gradient(circle at 34% 28%, #D9CCFF, #874BFF 40%, #5425A8 80%)' }} />
          <div>
            <p className="font-display text-lg font-semibold leading-none tracking-wide">MARKUS AI</p>
            <p className="mt-1 text-[11px] text-ink-dim">Your Personal AI Intelligence</p>
          </div>
        </div>
        <button className="btn-ghost !p-2 lg:hidden" onClick={onClose} aria-label="Close menu"><X size={16} /></button>
      </div>
      <button className="btn-violet mb-4 w-full" onClick={() => { navigate('/app/chat'); onClose?.() }}><Plus size={16} /> New Conversation</button>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="Main">
        {NAV.map(({ to, icon: Icon, label, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onClose} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Icon size={18} /> {label}</NavLink>
        ))}
      </nav>
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/10 p-2">
        <NavLink to="/app/profile" onClick={onClose} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 hover:bg-white/5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-deep/40"><User size={16} /></span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{user?.name}</span>
            <span className="block truncate text-xs text-ink-dim">{user?.email}</span>
          </span>
        </NavLink>
        <button className="btn-ghost !p-2" onClick={logout} aria-label="Log out" title="Log out"><LogOut size={16} /></button>
      </div>
    </div>
  )
}

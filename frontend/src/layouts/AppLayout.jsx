import { useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { Menu, PanelRight } from 'lucide-react'
import Sidebar from '../components/Sidebar.jsx'
import RightPanel from '../components/RightPanel.jsx'
import ProtectedRoute from '../components/ProtectedRoute.jsx'
import { AppProvider } from '../context/AppContext.jsx'

function Shell() {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [panelOpen, setPanelOpen] = useState(() => window.innerWidth >= 1280)

  // Keyboard shortcuts: Ctrl/Cmd+Shift+O new chat · Ctrl/Cmd+K search chats · Ctrl/Cmd+/ toggle panel
  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey
      if (!mod) return
      if (e.shiftKey && e.key.toLowerCase() === 'o') { e.preventDefault(); navigate('/app/chat') }
      else if (e.key.toLowerCase() === 'k') { e.preventDefault(); navigate('/app/chat?search=1') }
      else if (e.key === '/') { e.preventDefault(); setPanelOpen((v) => !v) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  return (
    <div className="flex h-full overflow-hidden">
      <aside className={`fixed inset-y-0 left-0 z-40 transition-transform duration-300 lg:static lg:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <Sidebar onClose={() => setMenuOpen(false)} />
      </aside>
      {menuOpen && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between px-4 py-3 lg:px-6">
          <button className="btn-ghost lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={18} /></button>
          <span className="font-display text-sm tracking-wide text-ink-dim lg:invisible">MARKUS AI</span>
          <button className="btn-ghost" onClick={() => setPanelOpen((v) => !v)} aria-label={panelOpen ? 'Collapse system panel' : 'Open system panel'} aria-expanded={panelOpen}><PanelRight size={18} /></button>
        </header>
        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-8 lg:px-8"><Outlet /></main>
      </div>
      <aside className={`fixed inset-y-0 right-0 z-40 transition-transform duration-300 xl:static ${panelOpen ? 'translate-x-0' : 'translate-x-full xl:hidden'}`}>
        <RightPanel onClose={() => setPanelOpen(false)} />
      </aside>
      {panelOpen && <div className="fixed inset-0 z-30 bg-black/60 xl:hidden" onClick={() => setPanelOpen(false)} aria-hidden="true" />}
    </div>
  )
}

export default function AppLayout() {
  return (
    <ProtectedRoute>
      <AppProvider><Shell /></AppProvider>
    </ProtectedRoute>
  )
}

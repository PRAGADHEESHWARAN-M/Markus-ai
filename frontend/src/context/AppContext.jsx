import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { api, notifyChanged, socketUrl, tokenStore } from '../services/api.js'
import { useAuth } from './AuthContext.jsx'
import { useToast } from './ToastContext.jsx'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

export function AppProvider({ children }) {
  const { user } = useAuth()
  const toast = useToast()
  const [settings, setSettings] = useState(null)
  const [meta, setMeta] = useState({ providers: [], searchConfigured: false })
  const [companionOnline, setCompanionOnline] = useState(false)
  const [activeConv, setActiveConv] = useState(null)

  useEffect(() => {
    if (!user) { setSettings(null); return }
    api.get('/settings').then((r) => {
      setSettings(r.settings)
      setMeta({ providers: r.providers, searchConfigured: r.searchConfigured })
      setCompanionOnline(r.companionOnline)
    }).catch(() => {})
  }, [user])

  // Real-time channel: reminder notifications and companion status.
  useEffect(() => {
    if (!user) return
    const s = io(socketUrl(), { auth: { token: tokenStore.get() } })
    s.on('reminder:due', (r) => {
      const prefs = settings?.notificationPreferences || { inApp: true }
      if (prefs.inApp !== false) toast(`Reminder: ${r.title}`, 'info', 12000)
      if (prefs.browser && 'Notification' in window && Notification.permission === 'granted') new Notification('Markus reminder', { body: r.title })
      notifyChanged()
    })
    s.on('companion:status', (c) => setCompanionOnline(c.online))
    return () => s.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, settings?.notificationPreferences?.inApp, settings?.notificationPreferences?.browser])

  const saveSettings = useCallback(async (patch) => {
    const r = await api.put('/settings', patch)
    setSettings(r.settings)
    return r.settings
  }, [])

  const aiReady = meta.providers.some((p) => p.configured)
  return <Ctx.Provider value={{ settings, saveSettings, meta, aiReady, companionOnline, activeConv, setActiveConv }}>{children}</Ctx.Provider>
}

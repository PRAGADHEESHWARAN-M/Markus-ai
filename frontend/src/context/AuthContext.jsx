import { createContext, useContext, useEffect, useState } from 'react'
import { api, tokenStore, setUnauthorizedHandler } from '../services/api.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!tokenStore.get())

  useEffect(() => {
    setUnauthorizedHandler(() => { tokenStore.clear(); setUser(null) })
    if (!tokenStore.get()) return
    api.get('/auth/me').then((r) => setUser(r.user)).catch(() => tokenStore.clear()).finally(() => setLoading(false))
  }, [])

  const finish = (r) => { tokenStore.set(r.token); setUser(r.user); return r.user }
  const value = {
    user, loading,
    login: async (email, password) => finish(await api.post('/auth/login', { email, password })),
    register: async (name, email, password) => finish(await api.post('/auth/register', { name, email, password })),
    logout: async () => { try { await api.post('/auth/logout') } catch { /* offline */ } tokenStore.clear(); setUser(null) },
    logoutAll: async () => { await api.post('/auth/logout-all'); tokenStore.clear(); setUser(null) },
    updateProfile: async (patch) => { const r = await api.patch('/auth/me', patch); setUser(r.user); return r.user },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

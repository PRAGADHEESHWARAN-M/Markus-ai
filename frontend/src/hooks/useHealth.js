import { useEffect, useState } from 'react'
import { apiUrl } from '../services/api.js'

/** Real backend status: { status: 'checking'|'online'|'offline', db }. Never assumed. */
export default function useHealth(intervalMs = 15000) {
  const [state, setState] = useState({ status: 'checking', db: null })
  useEffect(() => {
    let alive = true
    const check = async () => {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 5000)
      try {
        const res = await fetch(apiUrl('/api/health'), { signal: ctrl.signal })
        const j = res.ok ? await res.json() : null
        if (alive) setState({ status: res.ok ? 'online' : 'offline', db: j?.db ?? null })
      } catch { if (alive) setState({ status: 'offline', db: null }) } finally { clearTimeout(t) }
    }
    check()
    const id = setInterval(check, intervalMs)
    return () => { alive = false; clearInterval(id) }
  }, [intervalMs])
  return state
}

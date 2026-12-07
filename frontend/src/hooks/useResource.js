import { useCallback, useEffect, useState } from 'react'
import { api, notifyChanged } from '../services/api.js'

/** Loads a list from the API and exposes create/update/remove. Reloads when data changes elsewhere. */
export default function useResource(path) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try { setItems((await api.get(path)).items); setError('') } catch (e) { setError(e.message) } finally { setLoading(false) }
  }, [path])

  useEffect(() => {
    reload()
    window.addEventListener('markus:data-changed', reload)
    return () => window.removeEventListener('markus:data-changed', reload)
  }, [reload])

  const base = path.split('?')[0]
  return {
    items, loading, error, reload,
    create: async (body) => { const r = await api.post(base, body); await reload(); notifyChanged(); return r.item },
    update: async (id, body) => { const r = await api.patch(`${base}/${id}`, body); await reload(); notifyChanged(); return r.item },
    remove: async (id) => { await api.del(`${base}/${id}`); await reload(); notifyChanged() },
  }
}

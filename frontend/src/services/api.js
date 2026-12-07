const BASE = import.meta.env.VITE_API_URL || ''
export const apiUrl = (p) => `${BASE}${p}`
export const socketUrl = () => BASE || undefined

const KEY = 'markus_token'
export const tokenStore = {
  get: () => { try { return localStorage.getItem(KEY) } catch { return null } },
  set: (t) => { try { localStorage.setItem(KEY, t) } catch { /* storage blocked */ } },
  clear: () => { try { localStorage.removeItem(KEY) } catch { /* ignore */ } },
}

export class ApiError extends Error {
  constructor(message, status, details) { super(message); this.status = status; this.details = details }
}
let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn }

async function request(path, { method = 'GET', body, signal } = {}) {
  const headers = {}
  const t = tokenStore.get()
  if (t) headers.Authorization = `Bearer ${t}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let res
  try {
    res = await fetch(apiUrl(`/api${path}`), { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal })
  } catch (e) {
    if (e.name === 'AbortError') throw e
    throw new ApiError('Cannot reach the Markus server. Is the backend running?', 0)
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && t) onUnauthorized()
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status, data?.details)
  }
  return data
}
export const api = {
  get: (p, o) => request(p, o),
  post: (p, b = {}) => request(p, { method: 'POST', body: b }),
  put: (p, b = {}) => request(p, { method: 'PUT', body: b }),
  patch: (p, b = {}) => request(p, { method: 'PATCH', body: b }),
  del: (p) => request(p, { method: 'DELETE' }),
}

/** POSTs to the SSE chat endpoint and dispatches events: meta, token, sources, proposal, notice, error, done. */
export async function streamChat(body, on, signal) {
  let res
  try {
    res = await fetch(apiUrl('/api/chat/stream'), {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenStore.get()}` },
      body: JSON.stringify(body),
    })
  } catch (e) {
    if (e.name === 'AbortError') return
    throw new ApiError('Cannot reach the Markus server.', 0)
  }
  if (!res.ok) {
    const data = await res.json().catch(() => null)
    if (res.status === 401) onUnauthorized()
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status)
  }
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buf += dec.decode(value, { stream: true })
      const blocks = buf.split('\n\n')
      buf = blocks.pop()
      for (const b of blocks) {
        const ev = /^event: (.+)$/m.exec(b)?.[1]
        const data = /^data: (.+)$/m.exec(b)?.[1]
        if (ev && data) on[ev]?.(JSON.parse(data))
      }
    }
  } catch (e) {
    if (e.name !== 'AbortError') throw e
  }
}

export const notifyChanged = () => window.dispatchEvent(new Event('markus:data-changed'))

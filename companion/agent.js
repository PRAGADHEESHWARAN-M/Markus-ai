import { io } from 'socket.io-client'
import { createActionHandlers, validateCompanionConfig } from './actions.js'

export function normalizeServerUrl(value) {
  let url
  try {
    url = new URL(value)
  } catch {
    throw new Error('Enter a valid backend URL.')
  }

  const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && localHost)) {
    throw new Error('Use HTTPS for remote backends. HTTP is allowed only for localhost.')
  }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('Enter only the backend origin, without credentials, path, query, or fragment.')
  }
  return url.origin
}

export function createCompanionClient({ server, token, config, onStatus = () => {}, onActivity = () => {} }) {
  const endpoint = normalizeServerUrl(server)
  if (typeof token !== 'string' || !token.trim() || token.length > 4096) {
    throw new Error('Enter a valid companion token from Markus Settings.')
  }

  const handlers = createActionHandlers(validateCompanionConfig(config))
  const socket = io(endpoint, { auth: { token }, timeout: 10000 })

  socket.on('connect', () => onStatus({ state: 'connected', message: `Connected to ${endpoint}.` }))
  socket.on('disconnect', (reason) => onStatus({ state: 'disconnected', message: `Disconnected: ${reason}.` }))
  socket.on('connect_error', (error) => onStatus({
    state: 'error',
    message: `Connection failed: ${String(error.message || 'unknown error').slice(0, 180)}`,
  }))
  socket.on('automation:run', async (request, acknowledge) => {
    const action = request?.action
    const handler = Object.hasOwn(handlers, action) ? handlers[action] : undefined
    let result
    try {
      result = handler
        ? await handler(request?.params || {})
        : { ok: false, message: 'Unsupported action.' }
    } catch {
      result = { ok: false, message: 'Action failed.' }
    }
    if (typeof acknowledge === 'function') acknowledge(result)
    onActivity({ action: String(action || 'unknown'), ok: result.ok, message: result.message })
  })

  return { disconnect: () => socket.disconnect() }
}

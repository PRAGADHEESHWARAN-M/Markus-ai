import { env } from '../config/env.js'
import { HttpError } from '../utils/httpError.js'

export function listProviders() {
  return [
    { name: 'anthropic', configured: !!(env.anthropic.key && env.anthropic.model) },
    { name: 'openai', configured: !!(env.openai.key && env.openai.model) },
  ]
}
export const configuredProviders = () => listProviders().filter((p) => p.configured).map((p) => p.name)

export function resolveProvider(preferred) {
  const avail = configuredProviders()
  if (preferred && preferred !== 'default' && avail.includes(preferred)) return preferred
  if (env.aiDefault && avail.includes(env.aiDefault)) return env.aiDefault
  return avail[0] || null
}

async function* sseLines(res) {
  const reader = res.body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop()
    for (const l of lines) if (l.startsWith('data:')) yield l.slice(5).trim()
  }
}

async function failFrom(res, provider) {
  let detail = ''
  try {
    const body = await res.json()
    detail = body?.error?.message || body?.message || ''
  } catch { /* Some compatible providers return non-JSON errors. */ }
  if (res.status === 401) {
    const keyName = provider === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'OPENAI_API_KEY'
    const secret = provider === 'anthropic' ? env.anthropic.key : env.openai.key
    const safeDetail = typeof detail === 'string' ? (secret ? detail.replaceAll(secret, '[redacted]') : detail).slice(0, 300) : ''
    const reason = safeDetail ? ` Provider says: ${safeDetail}` : ''
    throw new HttpError(502, `${provider} rejected its API key (401). Check ${keyName} in the backend environment, confirm it belongs to the selected provider and is active, then restart or redeploy.${reason}`, 'AI_PROVIDER_AUTH_ERROR')
  }
  throw new HttpError(502, `AI provider (${provider}) returned ${res.status}.${detail ? ` ${detail.slice(0, 300)}` : ''}`, 'AI_PROVIDER_ERROR')
}

/** Streams text deltas from the chosen provider. API keys never leave the server. */
export async function* streamChat({ provider, system, messages, signal }) {
  if (provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', 'x-api-key': env.anthropic.key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: env.anthropic.model, max_tokens: 2048, system, messages, stream: true }),
    })
    if (!res.ok) await failFrom(res, provider)
    for await (const data of sseLines(res)) {
      let j; try { j = JSON.parse(data) } catch { continue }
      if (j.type === 'content_block_delta' && j.delta?.type === 'text_delta') yield j.delta.text
      if (j.type === 'error') throw new HttpError(502, j.error?.message || 'AI provider error', 'AI_PROVIDER_ERROR')
    }
    return
  }
  if (provider === 'openai') {
    const res = await fetch(`${env.openai.baseUrl}/chat/completions`, {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.openai.key}` },
      body: JSON.stringify({ model: env.openai.model, stream: true, messages: [{ role: 'system', content: system }, ...messages] }),
    })
    if (!res.ok) await failFrom(res, provider)
    for await (const data of sseLines(res)) {
      if (data === '[DONE]') return
      let j; try { j = JSON.parse(data) } catch { continue }
      const t = j.choices?.[0]?.delta?.content
      if (t) yield t
    }
    return
  }
  throw new HttpError(503, 'No AI provider is configured on the server.', 'AI_NOT_CONFIGURED')
}

export async function complete(opts) {
  let out = ''
  for await (const t of streamChat(opts)) out += t
  return out
}

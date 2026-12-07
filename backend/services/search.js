import { env } from '../config/env.js'
import { HttpError } from '../utils/httpError.js'

export const searchConfigured = () => !!env.search.key

export async function webSearch(query) {
  if (!env.search.key) throw new HttpError(503, 'Web search is not configured on the server (SEARCH_API_KEY).', 'SEARCH_NOT_CONFIGURED')
  const ctrl = AbortSignal.timeout(15000)
  if (env.search.provider === 'brave') {
    const res = await fetch(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`, {
      signal: ctrl, headers: { 'X-Subscription-Token': env.search.key, accept: 'application/json' },
    })
    if (!res.ok) throw new HttpError(502, `Search provider returned ${res.status}.`, 'SEARCH_ERROR')
    const j = await res.json()
    return (j.web?.results || []).slice(0, 5).map((r) => ({ title: r.title, url: r.url, snippet: (r.description || '').replace(/<[^>]+>/g, '') }))
  }
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST', signal: ctrl,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.search.key}` },
    body: JSON.stringify({ query, max_results: 5 }),
  })
  if (!res.ok) throw new HttpError(502, `Search provider returned ${res.status}.`, 'SEARCH_ERROR')
  const j = await res.json()
  return (j.results || []).slice(0, 5).map((r) => ({ title: r.title, url: r.url, snippet: (r.content || '').slice(0, 500) }))
}

import { Router } from 'express'
import { z } from 'zod'
import { validate } from '../middleware/validate.js'
import { aiLimiter } from '../middleware/security.js'
import { ah } from '../utils/asyncHandler.js'
import { webSearch } from '../services/search.js'
import { complete, resolveProvider } from '../services/ai.js'
import Settings from '../models/Settings.js'

const r = Router()
r.post('/', aiLimiter, validate(z.object({ query: z.string().trim().min(2).max(300), summarize: z.boolean().default(true) })), ah(async (req, res) => {
  const results = await webSearch(req.body.query)
  let summary = null
  let note = null
  if (req.body.summarize && results.length) {
    const settings = await Settings.findOne({ userId: req.user.id })
    const provider = resolveProvider(settings?.aiProvider)
    if (!provider) note = 'AI summary unavailable: no AI provider is configured.'
    else {
      try {
        summary = await complete({
          provider,
          system: 'You summarise web search results. Use ONLY the provided sources. Cite each claim as [n]. If sources disagree or do not answer the question, say so. Be concise (max ~150 words). Do not add outside knowledge.',
          messages: [{ role: 'user', content: `Question: ${req.body.query}\n\n${results.map((s, i) => `[${i + 1}] ${s.title} (${s.url})\n${s.snippet}`).join('\n\n')}` }],
        })
      } catch (e) { note = `AI summary failed: ${e.message}` }
    }
  }
  res.json({ query: req.body.query, results, summary, note })
}))
export default r

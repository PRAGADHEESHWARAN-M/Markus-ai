import { Router } from 'express'
import { z } from 'zod'
import Conversation from '../models/Conversation.js'
import Memory from '../models/Memory.js'
import Settings from '../models/Settings.js'
import { validate } from '../middleware/validate.js'
import { aiLimiter } from '../middleware/security.js'
import { ah } from '../utils/asyncHandler.js'
import { HttpError } from '../utils/httpError.js'
import { trimMessages } from '../utils/context.js'
import { extractAction, stripPartialAction } from '../utils/actions.js'
import { resolveProvider, streamChat } from '../services/ai.js'
import { webSearch, searchConfigured } from '../services/search.js'
import { buildSystemPrompt } from '../services/prompt.js'

const r = Router()
const body = z.object({
  conversationId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  message: z.string().trim().min(1).max(8000).optional(),
  regenerate: z.boolean().default(false),
  webSearch: z.boolean().default(false),
  timezone: z.string().max(60).default('UTC'),
}).refine((b) => b.regenerate || b.message, 'message is required')

r.post('/stream', aiLimiter, validate(body), ah(async (req, res) => {
  const { conversationId, message, regenerate, webSearch: useWeb, timezone } = req.body
  const userId = req.user.id

  let conv
  if (conversationId) {
    conv = await Conversation.findOne({ _id: conversationId, userId })
    if (!conv) throw new HttpError(404, 'Conversation not found')
  } else {
    if (regenerate) throw new HttpError(400, 'Nothing to regenerate')
    conv = new Conversation({ userId, title: message.replace(/\s+/g, ' ').slice(0, 60) })
  }
  if (conv.messages.length >= 400) throw new HttpError(400, 'This conversation is full. Start a new one.')

  if (regenerate) {
    if (conv.messages.at(-1)?.role === 'assistant') conv.messages.pop()
    if (conv.messages.at(-1)?.role !== 'user') throw new HttpError(400, 'Nothing to regenerate')
  } else {
    conv.messages.push({ role: 'user', content: message })
  }
  await conv.save()

  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' })
  res.flushHeaders()
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  send('meta', { conversationId: conv.id, title: conv.title })

  const ctrl = new AbortController()
  res.on('close', () => { if (!res.writableEnded) ctrl.abort() })

  let full = ''
  let sources = []
  try {
    const settings = await Settings.findOne({ userId })
    const provider = resolveProvider(settings?.aiProvider)
    if (!provider) throw new HttpError(503, 'No AI provider is configured on the server. Add an API key to backend/.env.', 'AI_NOT_CONFIGURED')

    if (useWeb) {
      if (!searchConfigured()) send('notice', { message: 'Web search is not configured on the server, so this answer is not sourced.' })
      else {
        try {
          const q = conv.messages.filter((m) => m.role === 'user').at(-1).content.slice(0, 200)
          sources = await webSearch(q)
          send('sources', { sources: sources.map(({ title, url }) => ({ title, url })) })
        } catch (e) { send('notice', { message: `Web search failed: ${e.message}` }) }
      }
    }

    const memories = await Memory.find({ userId, approved: true }).sort({ createdAt: -1 }).limit(30).lean()
    const system = buildSystemPrompt({ user: req.user, memories, timezone, sources })
    const history = trimMessages(conv.messages.map((m) => ({ role: m.role, content: m.content })))

    let shown = 0
    for await (const t of streamChat({ provider, system, messages: history, signal: ctrl.signal })) {
      full += t
      const visible = stripPartialAction(full)
      if (visible.length > shown) { send('token', { text: visible.slice(shown) }); shown = visible.length }
    }
  } catch (e) {
    if (e.name !== 'AbortError') send('error', { message: e.message || 'Something went wrong.', code: e.code })
  }

  const { text, action } = extractAction(full)
  const finalText = (text || '').trim()
  if (finalText) {
    conv.messages.push({
      role: 'assistant', content: finalText,
      sources: sources.map(({ title, url }) => ({ title, url })),
      ...(action ? { proposal: action } : {}),
    })
    await conv.save()
    const saved = conv.messages.at(-1)
    if (action) send('proposal', { action })
    send('done', { messageId: saved.id })
  } else {
    send('done', {})
  }
  res.end()
}))
export default r

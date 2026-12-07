import { Router } from 'express'
import { z } from 'zod'
import { validate } from '../middleware/validate.js'
import { aiLimiter } from '../middleware/security.js'
import { ah } from '../utils/asyncHandler.js'
import { HttpError } from '../utils/httpError.js'
import { complete, resolveProvider } from '../services/ai.js'
import { taskCreate, reminderCreate } from '../utils/schemas.js'
import Settings from '../models/Settings.js'

const r = Router()
const SHAPES = {
  task: '{"title":string,"description":string,"priority":"low|medium|high","dueDate":ISO8601 string or null}',
  reminder: '{"title":string,"scheduledAt":ISO8601 string with timezone offset}',
}
r.post('/', aiLimiter, validate(z.object({ kind: z.enum(['task', 'reminder']), text: z.string().trim().min(2).max(500), timezone: z.string().max(60).default('UTC') })), ah(async (req, res) => {
  const { kind, text, timezone } = req.body
  const settings = await Settings.findOne({ userId: req.user.id })
  const provider = resolveProvider(settings?.aiProvider)
  if (!provider) throw new HttpError(503, 'No AI provider is configured on the server.', 'AI_NOT_CONFIGURED')
  const raw = await complete({
    provider,
    system: `Extract a ${kind} from the user's text. Reply with ONLY a JSON object shaped ${SHAPES[kind]}. Now is ${new Date().toISOString()}; user timezone ${timezone}. Resolve relative dates to absolute ISO 8601.`,
    messages: [{ role: 'user', content: text }],
  })
  let obj
  try { obj = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) } catch { throw new HttpError(422, 'Could not understand that. Try rephrasing.') }
  const parsed = (kind === 'task' ? taskCreate : reminderCreate).safeParse(obj)
  if (!parsed.success) throw new HttpError(422, 'Could not understand that. Try rephrasing.')
  res.json({ draft: parsed.data })
}))
export default r

import { Router } from 'express'
import { z } from 'zod'
import Settings from '../models/Settings.js'
import { validate } from '../middleware/validate.js'
import { ah } from '../utils/asyncHandler.js'
import { HttpError } from '../utils/httpError.js'
import { listProviders, configuredProviders } from '../services/ai.js'
import { searchConfigured } from '../services/search.js'

const r = Router()
const host = z.string().trim().toLowerCase().regex(/^(?!-)[a-z0-9.-]+\.[a-z]{2,}$/, 'must be a domain like example.com')
const schema = z.object({
  theme: z.enum(['obsidian']).optional(),
  voice: z.string().max(300).optional(),
  speechSpeed: z.number().min(0.5).max(2).optional(),
  notificationPreferences: z.object({ inApp: z.boolean(), browser: z.boolean() }).partial().optional(),
  aiProvider: z.string().max(40).optional(),
  microphoneEnabled: z.boolean().optional(),
  autoSpeak: z.boolean().optional(),
  approvedSites: z.array(host).max(50).optional(),
  workflows: z.array(z.object({
    name: z.string().trim().min(1).max(60),
    steps: z.array(z.object({ action: z.enum(['open_url', 'open_app', 'create_note']), params: z.record(z.string(), z.string().max(2000)) })).max(10),
  })).max(20).optional(),
})

const load = (userId) => Settings.findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { upsert: true, new: true, setDefaultsOnInsert: true })
async function companionOnline(io, userId) { return (await io.in(`companion:${userId}`).fetchSockets()).length > 0 }

r.get('/', ah(async (req, res) => {
  res.json({
    settings: await load(req.user.id),
    providers: listProviders(),
    searchConfigured: searchConfigured(),
    companionOnline: await companionOnline(req.app.get('io'), req.user.id),
  })
}))

r.put('/', validate(schema), ah(async (req, res) => {
  const { notificationPreferences, ...rest } = req.body
  if (rest.aiProvider && rest.aiProvider !== 'default' && !configuredProviders().includes(rest.aiProvider))
    throw new HttpError(400, 'That AI provider is not configured on the server.')
  const set = { ...rest }
  for (const [k, v] of Object.entries(notificationPreferences || {})) set[`notificationPreferences.${k}`] = v
  await load(req.user.id)
  const settings = await Settings.findOneAndUpdate({ userId: req.user.id }, { $set: set }, { new: true, runValidators: true })
  res.json({ settings })
}))
export default r

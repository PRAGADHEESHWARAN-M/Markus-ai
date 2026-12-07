import { Router } from 'express'
import { z } from 'zod'
import Automation from '../models/Automation.js'
import Settings from '../models/Settings.js'
import { signToken } from '../middleware/auth.js'
import { validate, validId } from '../middleware/validate.js'
import { authLimiter } from '../middleware/security.js'
import { ah } from '../utils/asyncHandler.js'
import { HttpError } from '../utils/httpError.js'
import { ACTION_NAMES, PARAM_SCHEMAS, runStep } from '../services/automation.js'

const r = Router()

r.get('/', ah(async (req, res) => {
  res.json({ items: await Automation.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(30) })
}))

// Step 1: record a proposal. Nothing runs here.
r.post('/propose', validate(z.object({ action: z.enum(ACTION_NAMES), params: z.record(z.string(), z.any()), summary: z.string().trim().max(300).default('') })), ah(async (req, res) => {
  const p = PARAM_SCHEMAS[req.body.action].safeParse(req.body.params)
  if (!p.success) throw new HttpError(400, 'Invalid automation parameters.')
  const item = await Automation.create({ userId: req.user.id, action: req.body.action, params: p.data, summary: req.body.summary })
  res.status(201).json({ item })
}))

// Step 2: only the signed-in owner can confirm; atomic claim prevents double runs.
r.post('/:id/confirm', validId, ah(async (req, res) => {
  const item = await Automation.findOneAndUpdate({ _id: req.params.id, userId: req.user.id, status: 'proposed' }, { status: 'running' }, { new: true })
  if (!item) throw new HttpError(404, 'No pending automation with that id.')
  const settings = await Settings.findOne({ userId: req.user.id })
  let out
  try {
    out = await runStep({ userId: req.user.id, settings: settings || { approvedSites: [], workflows: [] }, io: req.app.get('io'), action: item.action, params: item.params })
  } catch (e) { out = { ok: false, message: 'Automation failed.', clientActions: [] }; console.error(e) }
  item.status = out.ok ? 'completed' : 'failed'
  item.result = out.message
  await item.save()
  res.json({ item, clientActions: out.ok ? out.clientActions : [] })
}))

r.post('/:id/cancel', validId, ah(async (req, res) => {
  const item = await Automation.findOneAndUpdate({ _id: req.params.id, userId: req.user.id, status: 'proposed' }, { status: 'cancelled' }, { new: true })
  if (!item) throw new HttpError(404, 'No pending automation with that id.')
  res.json({ item })
}))

// Token the local desktop companion uses to connect (role=companion, cannot call REST APIs).
r.post('/companion-token', authLimiter, ah(async (req, res) => {
  res.json({ token: signToken(req.user, 'companion', '30d') })
}))
export default r

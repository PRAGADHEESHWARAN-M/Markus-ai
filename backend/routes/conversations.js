import { Router } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import Conversation from '../models/Conversation.js'
import { validate, validId } from '../middleware/validate.js'
import { ah } from '../utils/asyncHandler.js'
import { HttpError } from '../utils/httpError.js'
import { escapeRegex } from '../utils/sanitize.js'

const r = Router()

r.get('/', ah(async (req, res) => {
  const f = { userId: req.user.id }
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const rx = new RegExp(escapeRegex(req.query.q.trim().slice(0, 100)), 'i')
    f.$or = [{ title: rx }, { 'messages.content': rx }]
  }
  const limit = Math.min(Number(req.query.limit) || 50, 100)
  res.json({ items: await Conversation.find(f).sort({ updatedAt: -1 }).limit(limit).select('title updatedAt createdAt') })
}))

r.delete('/', ah(async (req, res) => {
  const { deletedCount } = await Conversation.deleteMany({ userId: req.user.id })
  res.json({ ok: true, deletedCount })
}))

r.get('/:id', validId, ah(async (req, res) => {
  const item = await Conversation.findOne({ _id: req.params.id, userId: req.user.id })
  if (!item) throw new HttpError(404, 'Conversation not found')
  res.json({ item })
}))

r.patch('/:id', validId, validate(z.object({ title: z.string().trim().min(1).max(120) })), ah(async (req, res) => {
  const item = await Conversation.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, { title: req.body.title }, { new: true })
  if (!item) throw new HttpError(404, 'Conversation not found')
  res.json({ item })
}))

r.delete('/:id', validId, ah(async (req, res) => {
  const item = await Conversation.findOneAndDelete({ _id: req.params.id, userId: req.user.id })
  if (!item) throw new HttpError(404, 'Conversation not found')
  res.json({ ok: true })
}))

r.patch('/:id/messages/:mid', validId, validate(z.object({ proposalStatus: z.enum(['saved', 'dismissed']) })), ah(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.mid)) throw new HttpError(400, 'Invalid id')
  const { matchedCount } = await Conversation.updateOne(
    { _id: req.params.id, userId: req.user.id, 'messages._id': req.params.mid },
    { $set: { 'messages.$.proposalStatus': req.body.proposalStatus } })
  if (!matchedCount) throw new HttpError(404, 'Message not found')
  res.json({ ok: true })
}))
export default r

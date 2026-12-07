import { Router } from 'express'
import { ah } from './asyncHandler.js'
import { HttpError } from './httpError.js'
import { validate, validId } from '../middleware/validate.js'

/** Owner-scoped CRUD. Every query includes userId, so users can only touch their own data. */
export function crudRouter({ Model, create, update, sort = { createdAt: -1 }, filters = [], onUpdate = (b) => ({ $set: b }) }) {
  const r = Router()
  r.get('/', ah(async (req, res) => {
    const q = { userId: req.user.id }
    for (const f of filters) if (typeof req.query[f] === 'string' && req.query[f]) q[f] = req.query[f]
    res.json({ items: await Model.find(q).sort(sort).limit(500) })
  }))
  r.post('/', validate(create), ah(async (req, res) => {
    res.status(201).json({ item: await Model.create({ ...req.body, userId: req.user.id }) })
  }))
  r.patch('/:id', validId, validate(update), ah(async (req, res) => {
    const item = await Model.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, onUpdate(req.body), { new: true, runValidators: true })
    if (!item) throw new HttpError(404, 'Not found')
    res.json({ item })
  }))
  r.delete('/:id', validId, ah(async (req, res) => {
    const item = await Model.findOneAndDelete({ _id: req.params.id, userId: req.user.id })
    if (!item) throw new HttpError(404, 'Not found')
    res.json({ ok: true })
  }))
  return r
}

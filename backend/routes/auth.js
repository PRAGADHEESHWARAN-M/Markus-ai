import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import User from '../models/User.js'
import Settings from '../models/Settings.js'
import { signToken, requireAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { authLimiter } from '../middleware/security.js'
import { ah } from '../utils/asyncHandler.js'
import { HttpError } from '../utils/httpError.js'

const r = Router()
const email = z.string().trim().toLowerCase().email().max(254)
const password = z.string().min(8, 'at least 8 characters').max(128)
const DUMMY = bcrypt.hashSync('markus-dummy-password', 12) // constant-time-ish login for unknown emails

r.post('/register', authLimiter, validate(z.object({ name: z.string().trim().min(1).max(80), email, password })), ah(async (req, res) => {
  const { name, email, password } = req.body
  if (await User.exists({ email })) throw new HttpError(409, 'An account with that email already exists.')
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12), profile: { preferredName: name.split(' ')[0] } })
  await Settings.create({ userId: user.id })
  res.status(201).json({ token: signToken(user), user: user.toPublic() })
}))

r.post('/login', authLimiter, validate(z.object({ email, password: z.string().min(1).max(128) })), ah(async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+passwordHash')
  const ok = await bcrypt.compare(req.body.password, user?.passwordHash || DUMMY)
  if (!user || !ok) throw new HttpError(401, 'Incorrect email or password.')
  res.json({ token: signToken(user), user: user.toPublic() })
}))

r.get('/me', requireAuth, (req, res) => res.json({ user: req.user.toPublic() }))

r.patch('/me', requireAuth, validate(z.object({
  name: z.string().trim().min(1).max(80).optional(),
  profile: z.object({ preferredName: z.string().trim().max(60), bio: z.string().trim().max(500), timezone: z.string().max(60) }).partial().optional(),
  preferences: z.object({ workStyle: z.string().trim().max(500) }).partial().optional(),
})), ah(async (req, res) => {
  const set = {}
  if (req.body.name) set.name = req.body.name
  for (const [g, o] of Object.entries({ profile: req.body.profile, preferences: req.body.preferences }))
    for (const [k, v] of Object.entries(o || {})) set[`${g}.${k}`] = v
  const user = await User.findByIdAndUpdate(req.user.id, { $set: set }, { new: true, runValidators: true })
  res.json({ user: user.toPublic() })
}))

r.post('/logout', requireAuth, (_req, res) => res.json({ ok: true })) // stateless: client discards the token
r.post('/logout-all', requireAuth, ah(async (req, res) => {
  await User.updateOne({ _id: req.user.id }, { $inc: { tokenVersion: 1 } }) // invalidates every issued token
  res.json({ ok: true })
}))
export default r

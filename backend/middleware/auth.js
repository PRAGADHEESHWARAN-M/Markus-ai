import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import User from '../models/User.js'
import { ah } from '../utils/asyncHandler.js'

export const signToken = (user, role = 'user', expiresIn = env.jwtExpiresIn) =>
  jwt.sign({ sub: user.id, v: user.tokenVersion, role }, env.jwtSecret, { expiresIn })

export async function verifyToken(token) {
  const p = jwt.verify(token, env.jwtSecret)
  const user = await User.findById(p.sub)
  if (!user || user.tokenVersion !== p.v) throw new Error('Session expired')
  return { user, role: p.role || 'user' }
}

export const requireAuth = ah(async (req, res, next) => {
  const h = req.headers.authorization || ''
  const token = h.startsWith('Bearer ') ? h.slice(7) : ''
  try {
    const { user, role } = await verifyToken(token)
    if (role !== 'user') throw new Error('Wrong token type')
    req.user = user
    next()
  } catch {
    res.status(401).json({ error: 'Please sign in again.' })
  }
})

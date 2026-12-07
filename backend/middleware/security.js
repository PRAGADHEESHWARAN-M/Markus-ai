import rateLimit from 'express-rate-limit'
import { sanitizeDeep } from '../utils/sanitize.js'

export function sanitizeInput(req, _res, next) {
  if (req.body) req.body = sanitizeDeep(req.body)
  if (req.query) req.query = sanitizeDeep(req.query)
  if (req.params) req.params = sanitizeDeep(req.params)
  next()
}
const limiter = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { error: message } })

export const apiLimiter = limiter(60_000, 200, 'Too many requests. Please slow down.')
export const authLimiter = limiter(15 * 60_000, 20, 'Too many attempts. Try again in a few minutes.')
export const aiLimiter = limiter(60_000, 30, 'Too many AI requests. Please wait a moment.')

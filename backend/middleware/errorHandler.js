import { HttpError } from '../utils/httpError.js'

export function errorHandler(err, _req, res, _next) {
  if (res.headersSent) return res.end()
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, code: err.code })
  if (err.code === 11000) return res.status(409).json({ error: 'That already exists.' })
  if (err.name === 'ValidationError' || err.name === 'CastError') return res.status(400).json({ error: 'Invalid data.' })
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' })
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large.' })
  console.error(err)
  res.status(500).json({ error: 'Internal server error' })
}

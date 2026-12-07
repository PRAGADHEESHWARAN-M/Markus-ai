import mongoose from 'mongoose'

export const validate = (schema, part = 'body') => (req, res, next) => {
  const r = schema.safeParse(req[part])
  if (!r.success) {
    return res.status(400).json({
      error: r.error.issues[0]?.message ? `Invalid input: ${r.error.issues[0].path.join('.') || 'request'} — ${r.error.issues[0].message}` : 'Validation failed',
      details: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    })
  }
  req[part] = r.data
  next()
}
export const validId = (req, res, next) =>
  mongoose.isValidObjectId(req.params.id) ? next() : res.status(400).json({ error: 'Invalid id' })

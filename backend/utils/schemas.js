import { z } from 'zod'

const optDate = z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.date().nullable())
const nonEmpty = (s) => s.refine((o) => Object.keys(o).length > 0, 'Nothing to update')

export const objectId = z.string().regex(/^[a-f\d]{24}$/i)

export const taskCreate = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).default(''),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  dueDate: optDate.optional(),
})
export const taskUpdate = nonEmpty(z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  dueDate: optDate.optional(),
  status: z.enum(['pending', 'completed']).optional(),
}))

export const reminderCreate = z.object({
  title: z.string().trim().min(1).max(200),
  scheduledAt: z.coerce.date(),
})
export const reminderUpdate = nonEmpty(z.object({
  title: z.string().trim().min(1).max(200).optional(),
  scheduledAt: z.coerce.date().optional(),
  status: z.enum(['pending', 'dismissed']).optional(),
}))

const categories = ['name', 'preference', 'instruction', 'project', 'reminder', 'other']
export const memoryCreate = z.object({
  category: z.enum(categories).default('other'),
  content: z.string().trim().min(1).max(500),
})
export const memoryUpdate = nonEmpty(z.object({
  category: z.enum(categories).optional(),
  content: z.string().trim().min(1).max(500).optional(),
}))
export const MEMORY_CATEGORIES = categories

export const noteCreate = z.object({ title: z.string().trim().max(120).default('Note'), content: z.string().trim().min(1).max(10000) })
export const noteUpdate = nonEmpty(z.object({ title: z.string().trim().max(120).optional(), content: z.string().trim().min(1).max(10000).optional() }))

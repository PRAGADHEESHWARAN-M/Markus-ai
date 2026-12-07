import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { crudRouter } from '../utils/crudRouter.js'
import { taskCreate, taskUpdate, reminderCreate, reminderUpdate, memoryCreate, memoryUpdate, noteCreate, noteUpdate } from '../utils/schemas.js'
import Task from '../models/Task.js'
import Reminder from '../models/Reminder.js'
import Memory from '../models/Memory.js'
import Note from '../models/Note.js'
import auth from './auth.js'
import conversations from './conversations.js'
import chat from './chat.js'
import search from './search.js'
import parse from './parse.js'
import settings from './settings.js'
import automation from './automation.js'
import stats from './stats.js'
import calling, { callingWebhook } from './calling.js'

const api = Router()
api.use('/auth', auth)
api.use('/calling/webhooks', callingWebhook)

const guarded = Router()
guarded.use(requireAuth)
guarded.use('/conversations', conversations)
guarded.use('/chat', chat)
guarded.use('/search', search)
guarded.use('/parse', parse)
guarded.use('/settings', settings)
guarded.use('/automation', automation)
guarded.use('/calling', calling)
guarded.use('/stats', stats)
guarded.use('/memories', crudRouter({ Model: Memory, create: memoryCreate, update: memoryUpdate, filters: ['category'] }))
guarded.use('/notes', crudRouter({ Model: Note, create: noteCreate, update: noteUpdate }))
guarded.use('/tasks', crudRouter({
  Model: Task, create: taskCreate, update: taskUpdate, sort: { dueDate: 1, createdAt: -1 }, filters: ['status', 'priority'],
  onUpdate: (b) => {
    const u = { $set: { ...b } }
    if (b.status === 'completed') u.$set.completedAt = new Date()
    if (b.status === 'pending') u.$unset = { completedAt: 1 }
    return u
  },
}))
guarded.use('/reminders', crudRouter({
  Model: Reminder, create: reminderCreate, update: reminderUpdate, sort: { scheduledAt: 1 }, filters: ['status'],
  onUpdate: (b) => {
    const u = { $set: { ...b } }
    if (b.scheduledAt && !b.status) { u.$set.status = 'pending'; u.$unset = { firedAt: 1 } } // rescheduling re-arms it
    return u
  },
}))
api.use(guarded)
export default api

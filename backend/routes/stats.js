import { Router } from 'express'
import Conversation from '../models/Conversation.js'
import Task from '../models/Task.js'
import Reminder from '../models/Reminder.js'
import Memory from '../models/Memory.js'
import { ah } from '../utils/asyncHandler.js'

const r = Router()
r.get('/', ah(async (req, res) => {
  const userId = req.user._id
  const [conversations, tasksPending, remindersUpcoming, remindersDue, memories] = await Promise.all([
    Conversation.countDocuments({ userId }),
    Task.countDocuments({ userId, status: 'pending' }),
    Reminder.countDocuments({ userId, status: 'pending' }),
    Reminder.countDocuments({ userId, status: 'fired' }),
    Memory.countDocuments({ userId, approved: true }),
  ])
  res.json({ conversations, tasksPending, remindersUpcoming, remindersDue, memories })
}))
export default r

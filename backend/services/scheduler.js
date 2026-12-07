import Reminder from '../models/Reminder.js'

export function startScheduler(io) {
  const tick = async () => {
    try {
      const due = await Reminder.find({ status: 'pending', scheduledAt: { $lte: new Date() } }).limit(100)
      for (const r of due) {
        // Atomic claim so multiple server instances never notify twice.
        const u = await Reminder.findOneAndUpdate({ _id: r._id, status: 'pending' }, { status: 'fired', firedAt: new Date() }, { new: true })
        if (u) io.to(`user:${u.userId}`).emit('reminder:due', { id: u.id, title: u.title, scheduledAt: u.scheduledAt })
      }
    } catch (e) { console.error('scheduler:', e.message) }
  }
  tick()
  return setInterval(tick, 15000)
}

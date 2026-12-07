import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  scheduledAt: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'fired', 'dismissed'], default: 'pending' },
  firedAt: Date,
}, { timestamps: true })
schema.index({ userId: 1, status: 1, scheduledAt: 1 })
schema.index({ status: 1, scheduledAt: 1 }) // scheduler scan
export default mongoose.model('Reminder', schema)

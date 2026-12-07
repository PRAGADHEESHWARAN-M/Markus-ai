import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, default: '', maxlength: 2000 },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  dueDate: { type: Date, default: null },
  status: { type: String, enum: ['pending', 'completed'], default: 'pending' },
  completedAt: Date,
}, { timestamps: true })
schema.index({ userId: 1, status: 1, dueDate: 1 })
export default mongoose.model('Task', schema)

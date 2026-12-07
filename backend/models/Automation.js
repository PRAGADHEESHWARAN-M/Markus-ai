import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true },
  params: { type: mongoose.Schema.Types.Mixed, default: {} },
  summary: { type: String, maxlength: 300, default: '' },
  status: { type: String, enum: ['proposed', 'running', 'completed', 'failed', 'cancelled'], default: 'proposed' },
  result: { type: String, maxlength: 1000, default: '' },
}, { timestamps: true })
schema.index({ userId: 1, createdAt: -1 })
export default mongoose.model('Automation', schema)

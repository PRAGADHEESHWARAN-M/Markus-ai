import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  providerCallId: { type: String },
  callbackTokenHash: { type: String, select: false },
  callType: { type: String, enum: ['verification', 'test', 'manual'], required: true },
  status: { type: String, enum: ['scheduled', 'queued', 'ringing', 'in-progress', 'completed', 'failed', 'no-answer', 'busy', 'cancelled'], default: 'queued' },
  startedAt: { type: Date, default: Date.now },
  endedAt: { type: Date, default: null },
  duration: { type: Number, default: 0, min: 0 },
  summary: { type: String, default: '', maxlength: 300 },
  failureReason: { type: String, default: '', maxlength: 300 },
}, { timestamps: true })

schema.index({ userId: 1, createdAt: -1 })
schema.index({ providerCallId: 1 }, { unique: true, sparse: true })

export default mongoose.model('CallHistory', schema)

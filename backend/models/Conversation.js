import mongoose from 'mongoose'

const message = new mongoose.Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true, maxlength: 30000 },
  sources: [{ _id: false, title: String, url: String }],
  proposal: { type: mongoose.Schema.Types.Mixed },
  proposalStatus: { type: String, enum: ['saved', 'dismissed'] },
}, { timestamps: { createdAt: true, updatedAt: false } })

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, default: 'New conversation', maxlength: 120, trim: true },
  messages: [message],
}, { timestamps: true })
schema.index({ userId: 1, updatedAt: -1 })
export default mongoose.model('Conversation', schema)

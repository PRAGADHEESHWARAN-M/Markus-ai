import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, default: 'Note', maxlength: 120, trim: true },
  content: { type: String, required: true, maxlength: 10000 },
}, { timestamps: true })
schema.index({ userId: 1, createdAt: -1 })
export default mongoose.model('Note', schema)

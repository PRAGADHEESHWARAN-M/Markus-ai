import mongoose from 'mongoose'
import { MEMORY_CATEGORIES } from '../utils/schemas.js'

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  category: { type: String, enum: MEMORY_CATEGORIES, default: 'other' },
  content: { type: String, required: true, maxlength: 500, trim: true },
  approved: { type: Boolean, default: true },
}, { timestamps: true })
schema.index({ userId: 1, createdAt: -1 })
export default mongoose.model('Memory', schema)

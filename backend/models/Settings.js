import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  theme: { type: String, default: 'obsidian' },
  voice: { type: String, default: '' },
  speechSpeed: { type: Number, min: 0.5, max: 2, default: 1 },
  notificationPreferences: { inApp: { type: Boolean, default: true }, browser: { type: Boolean, default: false } },
  aiProvider: { type: String, default: 'default', maxlength: 40 },
  microphoneEnabled: { type: Boolean, default: true },
  autoSpeak: { type: Boolean, default: false },
  approvedSites: [{ type: String, maxlength: 253 }],
  workflows: [{ _id: false, name: { type: String, maxlength: 60 }, steps: [{ _id: false, action: String, params: { type: Map, of: String } }] }],
}, { timestamps: true })
export default mongoose.model('Settings', schema)

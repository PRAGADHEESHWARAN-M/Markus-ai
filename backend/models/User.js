import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  profile: {
    preferredName: { type: String, trim: true, maxlength: 60, default: '' },
    bio: { type: String, trim: true, maxlength: 500, default: '' },
    timezone: { type: String, maxlength: 60, default: 'UTC' },
  },
  preferences: { workStyle: { type: String, trim: true, maxlength: 500, default: '' } },
  tokenVersion: { type: Number, default: 0 },
}, { timestamps: true })

schema.methods.toPublic = function () {
  return { id: this.id, name: this.name, email: this.email, profile: this.profile, preferences: this.preferences, createdAt: this.createdAt }
}
export default mongoose.model('User', schema)

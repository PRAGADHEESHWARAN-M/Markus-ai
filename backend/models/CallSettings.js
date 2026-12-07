import mongoose from 'mongoose'

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  phoneNumber: { type: String, default: '', maxlength: 16 },
  phoneVerifiedAt: { type: Date, default: null },
  consentAt: { type: Date, default: null },
  automaticCallsEnabled: { type: Boolean, default: false },
  preferredLanguage: { type: String, enum: ['en', 'ta'], default: 'en' },
  dailyCallLimit: { type: Number, min: 1, max: 5, default: 3 },
  quietHours: {
    enabled: { type: Boolean, default: true },
    start: { type: String, default: '21:00' },
    end: { type: String, default: '08:00' },
    timeZone: { type: String, default: 'Asia/Kolkata' },
  },
  verificationCodeHash: { type: String, select: false },
  verificationExpiresAt: { type: Date, select: false },
  verificationAttempts: { type: Number, default: 0, select: false },
}, { timestamps: true })

export default mongoose.model('CallSettings', schema)

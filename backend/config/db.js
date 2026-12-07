import mongoose from 'mongoose'
import { env } from './env.js'

export async function connectDB() {
  mongoose.set('strictQuery', true)
  // API responses expose `id` (not `_id`/`__v`) and never include password hashes.
  mongoose.set('toJSON', { virtuals: true, versionKey: false, flattenMaps: true, transform: (_d, ret) => { delete ret._id; delete ret.passwordHash } })
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 })
  console.log('MongoDB connected')
}
export const dbConnected = () => mongoose.connection.readyState === 1

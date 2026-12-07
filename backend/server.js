import http from 'node:http'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { Server } from 'socket.io'
import { env, assertEnv } from './config/env.js'
import { connectDB, dbConnected } from './config/db.js'
import { verifyToken } from './middleware/auth.js'
import { apiLimiter, sanitizeInput } from './middleware/security.js'
import { errorHandler } from './middleware/errorHandler.js'
import routes from './routes/index.js'
import { startScheduler } from './services/scheduler.js'

assertEnv()
const app = express()
app.set('trust proxy', 1) // Render sits behind a proxy
app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin: env.clientOrigins }))
app.use(express.json({ limit: '100kb' }))
app.use(sanitizeInput)

app.get('/api/health', (_req, res) => res.json({ status: 'ok', db: dbConnected() ? 'connected' : 'disconnected', time: new Date().toISOString() }))
app.use('/api', apiLimiter, routes)
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))
app.use(errorHandler)

const server = http.createServer(app)
const io = new Server(server, { cors: { origin: env.clientOrigins } })
app.set('io', io)

io.use(async (socket, next) => {
  try {
    const { user, role } = await verifyToken(socket.handshake.auth?.token || '')
    socket.data.userId = user.id
    socket.data.role = role
    next()
  } catch { next(new Error('unauthorized')) }
})
io.on('connection', (socket) => {
  const id = socket.data.userId
  if (socket.data.role === 'companion') {
    socket.join(`companion:${id}`)
    io.to(`user:${id}`).emit('companion:status', { online: true })
    socket.on('disconnect', async () => {
      const n = (await io.in(`companion:${id}`).fetchSockets()).length
      io.to(`user:${id}`).emit('companion:status', { online: n > 0 })
    })
  } else {
    socket.join(`user:${id}`)
  }
})

await connectDB()
startScheduler(io)
server.listen(env.port, () => console.log(`Markus backend listening on :${env.port}`))
process.on('SIGTERM', () => server.close(() => process.exit(0)))

import 'dotenv/config'

const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean)

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientOrigins: list(process.env.CLIENT_ORIGIN || 'http://localhost:5173'),
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  aiDefault: process.env.AI_PROVIDER || '',
  anthropic: { key: process.env.ANTHROPIC_API_KEY || '', model: process.env.ANTHROPIC_MODEL || '' },
  openai: {
    key: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || '',
    baseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
  },
  vapi: {
    privateKey: process.env.VAPI_PRIVATE_KEY || '',
    assistantId: process.env.VAPI_ASSISTANT_ID || '',
    phoneNumberId: process.env.VAPI_PHONE_NUMBER_ID || '',
    webhookBaseUrl: (process.env.WEBHOOK_BASE_URL || '').replace(/\/$/, ''),
  },
  search: { provider: process.env.SEARCH_PROVIDER || 'tavily', key: process.env.SEARCH_API_KEY || '' },
}

export function assertEnv() {
  const missing = []
  if (!env.mongoUri) missing.push('MONGODB_URI')
  if (env.jwtSecret.length < 32) missing.push('JWT_SECRET (at least 32 characters)')
  if (missing.length) throw new Error(`Missing or invalid environment variables: ${missing.join(', ')}`)
}

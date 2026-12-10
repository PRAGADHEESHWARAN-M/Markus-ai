import { createCompanionClient } from './agent.js'
import { readCompanionConfig } from './actions.js'

const server = process.env.MARKUS_SERVER || 'http://localhost:5000'
const token = process.env.MARKUS_COMPANION_TOKEN
if (!token) {
  console.error('Set MARKUS_COMPANION_TOKEN (generate it in Markus > Settings).')
  process.exit(1)
}

let config
try {
  config = await readCompanionConfig(new URL('./companion.config.json', import.meta.url))
} catch (error) {
  console.error(`Could not load companion.config.json: ${error.message}`)
  process.exit(1)
}

const client = createCompanionClient({
  server,
  token,
  config,
  onStatus: ({ message }) => console.log(message),
  onActivity: ({ action, ok, message }) => console.log(`${action}: ${ok ? 'ok' : 'failed'} — ${message}`),
})

function stop() {
  client.disconnect()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

// Markus desktop companion. Runs on YOUR computer and executes only what
// companion.config.json allows: approved apps (no shell) and approved folders.
import { io } from 'socket.io-client'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

const server = process.env.MARKUS_SERVER || 'http://localhost:5000'
const token = process.env.MARKUS_COMPANION_TOKEN
if (!token) { console.error('Set MARKUS_COMPANION_TOKEN (generate it in Markus > Settings).'); process.exit(1) }

let cfg
try { cfg = JSON.parse(await fs.readFile(new URL('./companion.config.json', import.meta.url), 'utf8')) }
catch { console.error('Create companion.config.json (copy companion.config.example.json) first.'); process.exit(1) }

const expand = (p) => (p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : p)
const CATEGORIES = {
  Images: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.heic'],
  Documents: ['.pdf', '.doc', '.docx', '.txt', '.md', '.rtf', '.odt'],
  Spreadsheets: ['.xls', '.xlsx', '.csv'],
  Presentations: ['.ppt', '.pptx', '.key'],
  Archives: ['.zip', '.rar', '.7z', '.tar', '.gz'],
  Audio: ['.mp3', '.wav', '.flac', '.m4a'],
  Video: ['.mp4', '.mov', '.mkv', '.avi'],
}

function openApp({ name }) {
  const entry = cfg.apps?.[name]
  if (!entry) return Promise.resolve({ ok: false, message: `"${name}" is not in this computer's approved app list.` })
  const { command, args = [] } = typeof entry === 'string' ? { command: entry } : entry
  return new Promise((resolve) => {
    const child = spawn(command, args, { detached: true, stdio: 'ignore', shell: false }) // never a shell
    child.once('error', (e) => resolve({ ok: false, message: `Could not start ${name}: ${e.code || e.message}` }))
    child.once('spawn', () => { child.unref(); resolve({ ok: true, message: `Opened ${name}.` }) })
  })
}

async function organizeFiles({ folder }) {
  const target = await fs.realpath(path.resolve(expand(folder))).catch(() => null)
  if (!target) return { ok: false, message: 'Folder not found.' }
  const roots = await Promise.all((cfg.organizeRoots || []).map((r) => fs.realpath(path.resolve(expand(r))).catch(() => null)))
  const allowed = roots.filter(Boolean).some((r) => target === r || target.startsWith(r + path.sep))
  if (!allowed) return { ok: false, message: 'That folder is not in this computer\'s approved list (organizeRoots).' }
  let moved = 0
  for (const e of await fs.readdir(target, { withFileTypes: true })) {
    if (!e.isFile() || e.name.startsWith('.')) continue
    const ext = path.extname(e.name).toLowerCase()
    const cat = Object.keys(CATEGORIES).find((k) => CATEGORIES[k].includes(ext))
    if (!cat) continue
    const dir = path.join(target, cat)
    const dest = path.join(dir, e.name)
    await fs.mkdir(dir, { recursive: true })
    try { await fs.access(dest); continue } catch { /* free to move; never overwrite */ }
    await fs.rename(path.join(target, e.name), dest)
    moved++
  }
  return { ok: true, message: `Organized ${moved} file${moved === 1 ? '' : 's'} in ${path.basename(target)}.` }
}

const HANDLERS = { open_app: openApp, organize_files: organizeFiles }
const socket = io(server, { auth: { token } })
socket.on('connect', () => console.log(`Connected to ${server}. Waiting for approved actions…`))
socket.on('connect_error', (e) => console.error('Connection failed:', e.message))
socket.on('automation:run', async ({ action, params }, ack) => {
  console.log(`Action requested: ${action}`)
  const fn = HANDLERS[action]
  try { ack(fn ? await fn(params || {}) : { ok: false, message: 'Unsupported action.' }) }
  catch (e) { console.error(e); ack({ ok: false, message: 'Action failed.' }) }
})

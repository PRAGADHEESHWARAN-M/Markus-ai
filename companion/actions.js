import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

const CATEGORIES = {
  Images: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.heic'],
  Documents: ['.pdf', '.doc', '.docx', '.txt', '.md', '.rtf', '.odt'],
  Spreadsheets: ['.xls', '.xlsx', '.csv'],
  Presentations: ['.ppt', '.pptx', '.key'],
  Archives: ['.zip', '.rar', '.7z', '.tar', '.gz'],
  Audio: ['.mp3', '.wav', '.flac', '.m4a'],
  Video: ['.mp4', '.mov', '.mkv', '.avi'],
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function validateCompanionConfig(value) {
  if (!isRecord(value)) throw new Error('Companion config must be a JSON object.')
  const apps = value.apps ?? {}
  const organizeRoots = value.organizeRoots ?? []
  if (!isRecord(apps)) throw new Error('"apps" must be an object.')
  if (!Array.isArray(organizeRoots) || organizeRoots.some((root) => typeof root !== 'string' || !root.trim())) {
    throw new Error('"organizeRoots" must be an array of non-empty paths.')
  }

  const checkedApps = Object.fromEntries(Object.entries(apps).map(([name, entry]) => {
    if (!name.trim() || name.length > 60) throw new Error('App names must be 1–60 characters.')
    const command = typeof entry === 'string' ? entry : entry?.command
    const args = typeof entry === 'string' ? [] : entry?.args ?? []
    if (typeof command !== 'string' || !command.trim()) throw new Error(`App "${name}" needs a command.`)
    if (!Array.isArray(args) || args.some((arg) => typeof arg !== 'string')) {
      throw new Error(`Arguments for "${name}" must be an array of strings.`)
    }
    return [name, { command, args }]
  }))

  return { apps: checkedApps, organizeRoots: [...organizeRoots] }
}

export async function readCompanionConfig(filePath) {
  const text = await fs.readFile(filePath, 'utf8')
  let value
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error('Companion config is not valid JSON.')
  }
  return validateCompanionConfig(value)
}

function expandHome(value) {
  return value.startsWith('~') ? path.join(os.homedir(), value.slice(1)) : value
}

async function realPathOrNull(value) {
  try {
    return await fs.realpath(value)
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null
    throw error
  }
}

export function createActionHandlers(configValue, { spawnProcess = spawn } = {}) {
  const config = validateCompanionConfig(configValue)

  async function openApp({ name } = {}) {
    const entry = Object.hasOwn(config.apps, name) ? config.apps[name] : undefined
    if (!entry) return { ok: false, message: `"${name || 'App'}" is not in this computer's approved app list.` }

    return new Promise((resolve) => {
      const child = spawnProcess(entry.command, entry.args, { detached: true, stdio: 'ignore', shell: false })
      child.once('error', (error) => resolve({ ok: false, message: `Could not start ${name}: ${error.code || error.message}` }))
      child.once('spawn', () => {
        child.unref()
        resolve({ ok: true, message: `Opened ${name}.` })
      })
    })
  }

  async function organizeFiles({ folder } = {}) {
    if (typeof folder !== 'string' || !folder.trim()) return { ok: false, message: 'Choose a folder.' }
    const target = await realPathOrNull(path.resolve(expandHome(folder)))
    if (!target) return { ok: false, message: 'Folder not found.' }

    const roots = await Promise.all(config.organizeRoots.map((root) =>
      realPathOrNull(path.resolve(expandHome(root))),
    ))
    const allowed = roots.filter(Boolean).some((root) => {
      const relative = path.relative(root, target)
      return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
    })
    if (!allowed) return { ok: false, message: 'That folder is not in this computer\'s approved list (organizeRoots).' }

    let moved = 0
    for (const entry of await fs.readdir(target, { withFileTypes: true })) {
      if (!entry.isFile() || entry.name.startsWith('.')) continue
      const category = Object.keys(CATEGORIES).find((key) => CATEGORIES[key].includes(path.extname(entry.name).toLowerCase()))
      if (!category) continue

      const destinationFolder = path.join(target, category)
      const destination = path.join(destinationFolder, entry.name)
      await fs.mkdir(destinationFolder, { recursive: true })
      const existing = await realPathOrNull(destination)
      if (existing) continue
      await fs.rename(path.join(target, entry.name), destination)
      moved++
    }

    return { ok: true, message: `Organized ${moved} file${moved === 1 ? '' : 's'} in ${path.basename(target)}.` }
  }

  return { open_app: openApp, organize_files: organizeFiles }
}

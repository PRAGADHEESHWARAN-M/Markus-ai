import {
  app,
  BrowserWindow,
  Menu,
  Tray,
  ipcMain,
  nativeImage,
  safeStorage,
  shell,
} from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createCompanionClient, normalizeServerUrl } from './agent.js'
import { readCompanionConfig } from './actions.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_SERVER = 'https://markus-ai.onrender.com'
const MARKUS_URL = 'https://markus-ai-12.vercel.app'
const CONFIG_FILE = 'companion.config.json'
const SETTINGS_FILE = 'settings.json'
const TRAY_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#7446e8"/><path d="M7 24V8h4l5 7 5-7h4v16h-4V14l-5 7-5-7v10z" fill="#fff"/></svg>'

if (!app.requestSingleInstanceLock()) {
  app.quit()
  process.exit(0)
}

let windowRef
let tray
let client
let isQuitting = false
let configPath
let settingsPath
let credentialsSaved = false
let status = { state: 'disconnected', message: 'Connect with a token from Markus Settings.' }

function getPublicState() {
  return { ...status, credentialsSaved, server: status.server || DEFAULT_SERVER }
}

function publishStatus(nextStatus) {
  status = { ...status, ...nextStatus }
  if (windowRef && !windowRef.isDestroyed()) windowRef.webContents.send('companion:state', getPublicState())
  updateTrayMenu()
}

function showWindow() {
  if (!windowRef) return
  windowRef.show()
  windowRef.focus()
}

async function openConfig() {
  const error = await shell.openPath(configPath)
  if (error) throw new Error(`Could not open the allow-list: ${error}`)
}

function updateTrayMenu() {
  if (!tray) return
  const connected = status.state === 'connected'
  tray.setToolTip(`Markus AI Companion — ${connected ? 'Connected' : status.state}`)
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: `Status: ${connected ? 'Connected' : status.state}`, enabled: false },
    { type: 'separator' },
    { label: 'Open Companion', click: showWindow },
    { label: 'Open Markus', click: () => shell.openExternal(MARKUS_URL) },
    { label: 'Edit approved apps and folders', click: () => openConfig().catch((error) => publishStatus({ state: 'error', message: error.message })) },
    { type: 'separator' },
    {
      label: connected ? 'Disconnect and forget token' : 'Connect / configure',
      click: connected ? () => disconnect(true).catch(reportError) : showWindow,
    },
    { label: 'Quit', click: () => app.quit() },
  ]))
}

function createWindow(show) {
  windowRef = new BrowserWindow({
    width: 500,
    height: 660,
    minWidth: 430,
    minHeight: 580,
    show,
    title: 'Markus AI Companion',
    backgroundColor: '#100d18',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  windowRef.setMenu(null)
  windowRef.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  windowRef.webContents.on('will-navigate', (event) => event.preventDefault())
  windowRef.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault()
      windowRef.hide()
    }
  })
  windowRef.on('closed', () => { windowRef = undefined })
  windowRef.loadFile(path.join(__dirname, 'renderer', 'index.html'))
}

function reportError(error) {
  publishStatus({ state: 'error', message: error.message || 'The requested operation failed.' })
}

function ensureSender(event) {
  if (!windowRef || event.sender !== windowRef.webContents) throw new Error('Unauthorized desktop request.')
}

async function saveCredentials(server, token) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Windows secure storage is unavailable; the token was not saved.')
  }
  const encryptedToken = safeStorage.encryptString(token).toString('base64')
  const tempPath = `${settingsPath}.tmp`
  await fs.writeFile(tempPath, JSON.stringify({ server, encryptedToken }), { encoding: 'utf8', mode: 0o600 })
  await fs.rename(tempPath, settingsPath)
  credentialsSaved = true
}

async function readCredentials() {
  let text
  try {
    text = await fs.readFile(settingsPath, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }

  let saved
  try {
    saved = JSON.parse(text)
  } catch {
    throw new Error('Saved connection settings are invalid JSON. Reconnect to replace them.')
  }
  if (typeof saved.encryptedToken !== 'string' || !saved.encryptedToken) {
    throw new Error('No encrypted companion token was found. Reconnect from this window.')
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Windows secure storage is unavailable; the saved token cannot be read.')
  }

  try {
    return {
      server: normalizeServerUrl(saved.server),
      token: safeStorage.decryptString(Buffer.from(saved.encryptedToken, 'base64')),
    }
  } catch (error) {
    throw new Error(`Could not read the saved connection: ${error.message}`)
  }
}

async function clearSavedCredentials() {
  try {
    await fs.unlink(settingsPath)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  credentialsSaved = false
}

async function disconnect(forget = true) {
  client?.disconnect()
  client = undefined
  if (forget) await clearSavedCredentials()
  publishStatus({ state: 'disconnected', message: forget ? 'Disconnected. Saved token removed.' : 'Disconnected.' })
}

function startClient({ server, token, config }) {
  client?.disconnect()
  status.server = server
  publishStatus({ state: 'connecting', message: 'Connecting to Markus…', server })
  client = createCompanionClient({
    server,
    token,
    config,
    onStatus: (nextStatus) => {
      if (nextStatus.state !== 'connected') {
        publishStatus({ ...nextStatus, server })
        return
      }
      saveCredentials(server, token)
        .then(() => publishStatus({ ...nextStatus, message: 'Connected. Encrypted token saved on this computer.', server }))
        .catch((error) => publishStatus({ ...nextStatus, message: `Connected, but token could not be saved: ${error.message}`, server }))
    },
    onActivity: ({ action, ok, message }) => {
      if (windowRef && !windowRef.isDestroyed()) {
        windowRef.webContents.send('companion:activity', { action, ok, message, at: new Date().toISOString() })
      }
    },
  })
}

ipcMain.handle('companion:get-state', (event) => {
  ensureSender(event)
  return getPublicState()
})

ipcMain.handle('companion:connect', async (event, input) => {
  ensureSender(event)
  if (!input || typeof input.server !== 'string' || typeof input.token !== 'string') {
    throw new Error('Enter a backend URL and companion token.')
  }
  const server = normalizeServerUrl(input.server.trim())
  const token = input.token.trim()
  if (!token || token.length > 4096) throw new Error('Enter a valid companion token from Markus Settings.')
  const config = await readCompanionConfig(configPath)
  await clearSavedCredentials()
  startClient({ server, token, config })
  return { ok: true }
})

ipcMain.handle('companion:disconnect', async (event) => {
  ensureSender(event)
  await disconnect(true)
  return getPublicState()
})

ipcMain.handle('companion:open-config', async (event) => {
  ensureSender(event)
  await openConfig()
  return { ok: true }
})

ipcMain.handle('companion:open-markus', async (event) => {
  ensureSender(event)
  await shell.openExternal(MARKUS_URL)
  return { ok: true }
})

app.on('second-instance', showWindow)
app.on('before-quit', () => {
  isQuitting = true
  client?.disconnect()
})
app.on('activate', showWindow)

await app.whenReady()
app.setAppUserModelId('com.markusai.companion')
Menu.setApplicationMenu(null)

const userData = app.getPath('userData')
configPath = path.join(userData, CONFIG_FILE)
settingsPath = path.join(userData, SETTINGS_FILE)
createWindow(true)
try {
  const trayImage = nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(TRAY_ICON_SVG).toString('base64')}`)
  if (trayImage.isEmpty()) throw new Error('The tray image is empty.')
  tray = new Tray(trayImage)
  tray.on('click', showWindow)
  tray.on('double-click', showWindow)
  updateTrayMenu()
} catch (error) {
  publishStatus({ state: 'error', message: `Could not create the tray icon: ${error.message}` })
}

async function initializeConnection() {
  try {
    await fs.mkdir(userData, { recursive: true })
    try {
      await fs.access(configPath)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
      const examplePath = app.isPackaged
        ? path.join(process.resourcesPath, 'companion.config.example.json')
        : path.join(__dirname, 'companion.config.example.json')
      await fs.copyFile(examplePath, configPath)
    }

    const savedCredentials = await readCredentials()
    credentialsSaved = Boolean(savedCredentials)
    if (savedCredentials) {
      const config = await readCompanionConfig(configPath)
      startClient({ ...savedCredentials, config })
      windowRef.hide()
    } else {
      publishStatus(status)
    }
  } catch (error) {
    publishStatus({ state: 'error', message: `Setup failed: ${error.message}` })
    showWindow()
  }
}

await initializeConnection()

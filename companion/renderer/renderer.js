const api = window.markusCompanion
const statusDot = document.querySelector('#status-dot')
const statusLabel = document.querySelector('#status-label')
const statusMessage = document.querySelector('#status-message')
const serverInput = document.querySelector('#server')
const tokenInput = document.querySelector('#token')
const connectButton = document.querySelector('#connect-button')
const disconnectButton = document.querySelector('#disconnect-button')
const notice = document.querySelector('#notice')
const activityList = document.querySelector('#activity-list')
const activityEmpty = document.querySelector('#activity-empty')
let currentState = { state: 'disconnected' }

function renderState(state) {
  currentState = state
  statusLabel.textContent = state.state === 'connected'
    ? 'Connected'
    : state.state === 'connecting'
      ? 'Connecting'
      : state.state === 'error'
        ? 'Connection issue'
        : 'Not connected'
  statusMessage.textContent = state.message || ''
  statusDot.className = `status-dot ${state.state === 'connected' ? 'connected' : state.state === 'error' ? 'error' : ''}`
  disconnectButton.hidden = !state.credentialsSaved && state.state !== 'connected'
  connectButton.disabled = state.state === 'connecting'
  if (state.server) serverInput.value = state.server
}

function showNotice(message) {
  notice.textContent = message || ''
}

function addActivity(activity) {
  activityEmpty.hidden = true
  const item = document.createElement('li')
  const label = document.createElement('span')
  label.className = activity.ok ? '' : 'failed'
  label.textContent = `${activity.action}: ${activity.message}`
  const time = document.createElement('span')
  time.className = 'activity-time'
  time.textContent = new Date(activity.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  item.append(label, time)
  activityList.prepend(item)
  while (activityList.children.length > 5) activityList.lastElementChild.remove()
}

document.querySelector('#connect-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  showNotice('')
  connectButton.disabled = true
  try {
    await api.connect({ server: serverInput.value, token: tokenInput.value })
    tokenInput.value = ''
  } catch (error) {
    showNotice(error.message)
  } finally {
    connectButton.disabled = currentState.state === 'connecting'
  }
})

disconnectButton.addEventListener('click', async () => {
  showNotice('')
  try {
    renderState(await api.disconnect())
  } catch (error) {
    showNotice(error.message)
  }
})

document.querySelector('#config-button').addEventListener('click', async () => {
  showNotice('')
  try {
    await api.openConfig()
  } catch (error) {
    showNotice(error.message)
  }
})

document.querySelector('#open-markus').addEventListener('click', async () => {
  showNotice('')
  try {
    await api.openMarkus()
  } catch (error) {
    showNotice(error.message)
  }
})

api.onState(renderState)
api.onActivity(addActivity)
api.getState().then(renderState).catch((error) => showNotice(error.message))

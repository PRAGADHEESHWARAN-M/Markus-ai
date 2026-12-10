const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('markusCompanion', Object.freeze({
  getState: () => ipcRenderer.invoke('companion:get-state'),
  connect: (input) => ipcRenderer.invoke('companion:connect', input),
  disconnect: () => ipcRenderer.invoke('companion:disconnect'),
  openConfig: () => ipcRenderer.invoke('companion:open-config'),
  openMarkus: () => ipcRenderer.invoke('companion:open-markus'),
  onState(callback) {
    const listener = (_event, state) => callback(state)
    ipcRenderer.on('companion:state', listener)
    return () => ipcRenderer.removeListener('companion:state', listener)
  },
  onActivity(callback) {
    const listener = (_event, activity) => callback(activity)
    ipcRenderer.on('companion:activity', listener)
    return () => ipcRenderer.removeListener('companion:activity', listener)
  },
}))

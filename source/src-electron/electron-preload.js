// Bridge between the app (renderer) and Electron's main process, which runs the model.
// window.garimpoLLM serves every model: load(model, onDownload), complete({ model, ... }),
// stop(model)
// (src/services/llm/index.js wraps it in the engine interface, one per model).
import { contextBridge, ipcRenderer } from 'electron'
import { quasarRuntime } from '#q-app/electron/preload'

contextBridge.exposeInMainWorld('quasarRuntime', quasarRuntime)

contextBridge.exposeInMainWorld('garimpoLLM', {
  // onDownload({ received, total }) follows the model's download, the first time only.
  async load(model, onDownload = () => {}) {
    const listener = (_event, progress) => onDownload(progress)
    ipcRenderer.on('llm:download', listener)
    try {
      return await ipcRenderer.invoke('llm:load', model)
    } finally {
      ipcRenderer.removeListener('llm:download', listener)
    }
  },

  async complete(request, onText) {
    const listener = (_event, chunk) => onText(chunk)
    ipcRenderer.on('llm:text', listener)
    try {
      return await ipcRenderer.invoke('llm:complete', request)
    } finally {
      ipcRenderer.removeListener('llm:text', listener)
    }
  },

  stop: (model) => ipcRenderer.invoke('llm:stop', model),
})

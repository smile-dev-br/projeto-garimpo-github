import { app, BrowserWindow, ipcMain, nativeTheme, shell } from 'electron'
import path from 'node:path'
import os from 'node:os'
import { registerQuasarRuntime, resolveElectronAssetsPath } from '#q-app/electron/main'
import { openLinksOutside } from './links.js'
import { createNodeEngine } from './llm/node-engine.js'
import { ensureModelFile, modelPath } from './llm/model-files.js'
import { CONTEXT_TOKENS, MODEL_FILE } from '../src/services/summary-model.js'
import { TRANSLATION_MODEL } from '../src/services/translation-model.js'

// needed in case process is undefined under Linux
const platform = process.platform || os.platform()

// One engine per model: the summary's and the translation's. A desktop has the memory to
// keep both loaded.
const engines = new Map(
  [MODEL_FILE, TRANSLATION_MODEL].map((file) => [
    file,
    createNodeEngine({ modelPath: modelPath(file), contextSize: CONTEXT_TOKENS }),
  ]),
)
const engine = (file) => {
  if (!engines.has(file)) throw new Error(`Modelo desconhecido: ${file}`)
  return engines.get(file)
}

// The renderer reaches the engines through electron-preload.js (window.garimpoLLM).
// Loading a model downloads it first if it is not on this computer yet; the renderer
// follows the download through 'llm:download' events.
ipcMain.handle('llm:load', async (event, model) => {
  const current = engine(model)
  await ensureModelFile(model, (progress) => {
    if (!event.sender.isDestroyed()) event.sender.send('llm:download', progress)
  })
  return current.load()
})
ipcMain.handle('llm:complete', (event, { model, ...request }) =>
  engine(model).complete(request, (chunk) => event.sender.send('llm:text', chunk)),
)
ipcMain.handle('llm:stop', (_event, model) => engine(model).stop())

async function createWindow() {
  const mainWindow = new BrowserWindow({
    icon: resolveElectronAssetsPath('icons/icon.png'), // Windows and Linux
    width: 480,
    height: 860,
    useContentSize: true,
    // The app's background (src/css/tokens.css) from the first frame, instead of a white
    // flash while the page loads.
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0e0c0b' : '#f5ede0',
    webPreferences: {
      contextIsolation: true,
      // https://v2.quasar.dev/quasar-cli-vite/developing-electron-apps/electron-preload-script
      preload: path.join(import.meta.dirname, 'electron-preload.cjs'),
    },
  })

  openLinksOutside(
    mainWindow.webContents,
    (url) => shell.openExternal(url),
    import.meta.env.QUASAR_DEV ? import.meta.env.QUASAR_APP_URL : '',
  )

  if (import.meta.env.QUASAR_DEV) {
    await mainWindow.loadURL(import.meta.env.QUASAR_APP_URL)
  } else {
    await mainWindow.loadFile('index.html')
  }

  // In development the DevTools open only when asked (View → Toggle Developer Tools or
  // Ctrl+Shift+I), not with every start.
  if (!import.meta.env.QUASAR_DEBUG) {
    // production: no devtools
    mainWindow.webContents.on('devtools-opened', () => {
      mainWindow.webContents.closeDevTools()
    })
  }
}

void app.whenReady().then(() => {
  registerQuasarRuntime()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (platform !== 'darwin') {
    app.quit()
  }
})

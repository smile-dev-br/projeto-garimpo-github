// The AI engine: one interface, one implementation per platform. Each model file has its
// own engine (the summary and the translation run different models, see summary-model.js
// and translation-model.js).
//
//   load(onDownload)            loads the model; slow only the first time, when the model
//                               is downloaded: onDownload({ received, total }) follows it
//   unload()                    frees its memory (optional; llm/runner.js calls it before
//                               loading another model)
//   complete(request, onText)   runs the prompt and resolves to { text, interrupted };
//                               onText receives each new piece of text as it is written
//   stop()                      ends the running completion early
//
// request = { prompt, maxTokens, temperature, topK, topP, repeatPenalty, stop }
//
// Implementations:
//   android  llama.cpp through the llama-cpp-capacitor plugin (android-engine.js)
//   desktop  llama.cpp through node-llama-cpp in Electron's main process
//            (src-electron/llm/node-engine.js), reached through the preload bridge
//   none     plain browser: summary and translation stay hidden
import { createAndroidEngine } from './android-engine.js'

export function detectPlatform() {
  if (globalThis.Capacitor?.isNativePlatform?.()) return 'android'
  if (globalThis.garimpoLLM) return 'desktop'
  return 'web'
}

// The desktop bridge serves every model; each request says which one.
function desktopEngine(modelFile) {
  const bridge = globalThis.garimpoLLM
  return {
    load: (onDownload) => bridge.load(modelFile, onDownload),
    complete: (request, onText) => bridge.complete({ ...request, model: modelFile }, onText),
    stop: () => bridge.stop(modelFile),
  }
}

const engines = new Map()

export function getEngine(modelFile) {
  if (!engines.has(modelFile)) {
    const platform = detectPlatform()
    let engine = null
    if (platform === 'android') engine = createAndroidEngine(modelFile)
    else if (platform === 'desktop') engine = desktopEngine(modelFile)
    engines.set(modelFile, engine)
  }
  return engines.get(modelFile)
}

import { CONTEXT_TOKENS } from '../summary-model.js'
import { findModel } from '../model-catalog.js'

// One engine per model file (summary and translation run different models). Capacitor
// modules are imported lazily because the llama plugin registers native listeners as soon
// as it loads.
export function createAndroidEngine(modelFile) {
  let context = null

  return {
    async load(onDownload = () => {}) {
      const { registerPlugin } = await import('@capacitor/core')
      // llama.cpp needs a real file. The APK does not carry the model: the first time it is
      // downloaded into the app's files (ModelAssetPlugin.java), then used from there.
      const plugin = registerPlugin('ModelAsset')
      const { url, sha256 } = findModel(modelFile)
      const listener = await plugin.addListener('download', (progress) => {
        if (progress.name === modelFile) onDownload(progress)
      })
      let path
      try {
        ;({ path } = await plugin.ensure({ name: modelFile, url, sha256 }))
      } finally {
        await listener.remove()
      }
      const { initLlama } = await import('llama-cpp-capacitor')
      context = await initLlama({
        model: path,
        n_ctx: CONTEXT_TOKENS,
        n_threads: 4,
        use_mlock: false,
      })
    },

    // Frees the model's memory: a 4 GB phone holds one model at a time (llm/runner.js).
    async unload() {
      const current = context
      context = null
      await current?.release()
    },

    async complete({ prompt, maxTokens, temperature, topK, topP, repeatPenalty, stop }, onText) {
      let streamed = ''
      const result = await context.completion(
        {
          prompt,
          n_predict: maxTokens,
          temperature,
          top_k: topK,
          top_p: topP,
          penalty_repeat: repeatPenalty,
          stop,
        },
        ({ token }) => {
          streamed += token
          onText(token)
        },
      )
      const text = result.text || result.content || streamed
      return { text, interrupted: Boolean(result.interrupted) }
    },

    async stop() {
      await context?.stopCompletion()
    },
  }
}

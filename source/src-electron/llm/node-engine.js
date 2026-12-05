// Desktop implementation of the summary engine (interface in src/services/llm/index.js).
// Runs llama.cpp natively through node-llama-cpp. Used by Electron's main process and
// by scripts/eval-summaries.js, so the app and the evaluation run the very same code.
import { getLlama, LlamaCompletion } from 'node-llama-cpp'

// gpu: 'auto' uses Vulkan/CUDA/Metal when available; false forces the CPU, like a phone.
export function createNodeEngine({ modelPath, contextSize, gpu = 'auto' }) {
  let loading = null
  let controller = null

  async function init() {
    const llama = await getLlama({ gpu })
    const model = await llama.loadModel({ modelPath })
    const context = await model.createContext({ contextSize })
    return {
      model,
      gpu: llama.gpu,
      completion: new LlamaCompletion({ contextSequence: context.getSequence() }),
    }
  }

  function load() {
    loading ??= init().catch((error) => {
      loading = null
      throw error
    })
    return loading
  }

  return {
    async load() {
      const { gpu: backend } = await load()
      return { backend: backend || 'cpu' }
    },

    async complete({ prompt, maxTokens, temperature, topK, topP, repeatPenalty, stop }, onText) {
      const { model, completion } = await load()
      controller = new AbortController()
      // The prompt is written in the model's chat format by hand (chat-format.js), so its
      // special tokens (<start_of_turn>, <|im_start|>...) are read as tokens, not as text.
      const tokens = model.tokenize(prompt, true)
      const { response, metadata } = await completion.generateCompletionWithMeta(tokens, {
        maxTokens,
        temperature,
        topK,
        topP,
        repeatPenalty: { penalty: repeatPenalty },
        customStopTriggers: stop,
        signal: controller.signal,
        stopOnAbortSignal: true,
        onTextChunk: (chunk) => onText?.(chunk),
      })
      return { text: response, interrupted: metadata.stopReason === 'abort' }
    },

    stop() {
      controller?.abort()
    },
  }
}

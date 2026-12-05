import { afterEach, describe, expect, it, vi } from 'vitest'
import { CONTEXT_TOKENS, GENERATION, MODEL_FILE } from '@/services/summary-model.js'

// The plugin reports a download while ensure() runs, like the real one does the first time.
let downloadListener = null
const removeListener = vi.fn()
const ensure = vi.fn(async ({ name }) => {
  downloadListener?.({ name, received: 50, total: 100 })
  downloadListener?.({ name: 'outro-modelo.gguf', received: 1, total: 100 })
  return { path: '/data/files/model.gguf' }
})
const addListener = vi.fn(async (event, listener) => {
  downloadListener = listener
  return { remove: removeListener }
})
const initLlama = vi.fn()
vi.mock('@capacitor/core', () => ({ registerPlugin: () => ({ ensure, addListener }) }))
vi.mock('llama-cpp-capacitor', () => ({ initLlama }))

const tokenize = vi.fn(() => [1, 2, 3])
const generateCompletionWithMeta = vi.fn()
const getLlama = vi.fn(async () => ({
  gpu: false,
  loadModel: async () => ({
    tokenize,
    createContext: async () => ({ getSequence: () => ({}) }),
  }),
}))
vi.mock('node-llama-cpp', () => ({
  getLlama,
  LlamaCompletion: class {
    generateCompletionWithMeta = generateCompletionWithMeta
  },
}))

const request = { prompt: '<start_of_turn>user\noi<end_of_turn>\n', ...GENERATION }

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('detectPlatform', () => {
  it('tells Android, desktop and plain browser apart', async () => {
    const { detectPlatform } = await import('@/services/llm/index.js')
    expect(detectPlatform()).toBe('web')
    vi.stubGlobal('garimpoLLM', {})
    expect(detectPlatform()).toBe('desktop')
    vi.stubGlobal('Capacitor', { isNativePlatform: () => true })
    expect(detectPlatform()).toBe('android')
  })
})

describe('android engine', () => {
  it('prepares its model file and maps the shared settings to the plugin', async () => {
    const completion = vi.fn(async (params, onToken) => {
      onToken({ token: ' um' })
      return { text: ' um', interrupted: false }
    })
    const release = vi.fn()
    initLlama.mockResolvedValue({ completion, stopCompletion: vi.fn(), release })
    const { createAndroidEngine } = await import('@/services/llm/android-engine.js')
    const engine = createAndroidEngine(MODEL_FILE)
    const chunks = []

    const downloads = []
    await engine.load((progress) => downloads.push(progress))
    const result = await engine.complete(request, (chunk) => chunks.push(chunk))

    // The model is downloaded from the catalog the first time; only its own progress counts.
    const { findModel } = await import('@/services/model-catalog.js')
    const { url, sha256 } = findModel(MODEL_FILE)
    expect(ensure).toHaveBeenCalledWith({ name: MODEL_FILE, url, sha256 })
    expect(addListener).toHaveBeenCalledWith('download', expect.any(Function))
    expect(downloads).toEqual([{ name: MODEL_FILE, received: 50, total: 100 }])
    expect(removeListener).toHaveBeenCalled()
    expect(initLlama).toHaveBeenCalledWith(
      expect.objectContaining({ model: '/data/files/model.gguf', n_ctx: CONTEXT_TOKENS }),
    )
    expect(completion.mock.calls[0][0]).toEqual({
      prompt: request.prompt,
      n_predict: GENERATION.maxTokens,
      temperature: GENERATION.temperature,
      top_k: GENERATION.topK,
      top_p: GENERATION.topP,
      penalty_repeat: GENERATION.repeatPenalty,
      stop: GENERATION.stop,
    })
    expect(chunks).toEqual([' um'])
    expect(result).toEqual({ text: ' um', interrupted: false })

    // A phone holds one model at a time: unload frees it.
    await engine.unload()
    expect(release).toHaveBeenCalled()
  })
})

describe('desktop engine (node-llama-cpp)', () => {
  it('reads the ChatML markers as special tokens and maps the shared settings', async () => {
    generateCompletionWithMeta.mockImplementation(async (tokens, options) => {
      options.onTextChunk(' um')
      return { response: ' um', metadata: { stopReason: 'eogToken' } }
    })
    const { createNodeEngine } = await import('../../src-electron/llm/node-engine.js')
    const engine = createNodeEngine({ modelPath: '/m.gguf', contextSize: CONTEXT_TOKENS })
    const chunks = []

    expect(await engine.load()).toEqual({ backend: 'cpu' })
    const result = await engine.complete(request, (chunk) => chunks.push(chunk))

    expect(tokenize).toHaveBeenCalledWith(request.prompt, true)
    expect(generateCompletionWithMeta.mock.calls[0][1]).toMatchObject({
      maxTokens: GENERATION.maxTokens,
      temperature: GENERATION.temperature,
      topP: GENERATION.topP,
      repeatPenalty: { penalty: GENERATION.repeatPenalty },
      customStopTriggers: GENERATION.stop,
      stopOnAbortSignal: true,
    })
    expect(chunks).toEqual([' um'])
    expect(result).toEqual({ text: ' um', interrupted: false })
    // load() runs once even when called again
    await engine.load()
    expect(getLlama).toHaveBeenCalledTimes(1)
  })

  it('reports an aborted generation as interrupted', async () => {
    generateCompletionWithMeta.mockImplementation(async (tokens, { signal }) => {
      await new Promise((resolve) => signal.addEventListener('abort', resolve))
      return { response: ' u', metadata: { stopReason: 'abort' } }
    })
    const { createNodeEngine } = await import('../../src-electron/llm/node-engine.js')
    const engine = createNodeEngine({ modelPath: '/m.gguf', contextSize: CONTEXT_TOKENS })
    await engine.load()

    const job = engine.complete(request)
    await vi.waitFor(() => expect(generateCompletionWithMeta).toHaveBeenCalled())
    engine.stop()

    expect(await job).toEqual({ text: ' u', interrupted: true })
  })
})

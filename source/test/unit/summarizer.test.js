import { describe, expect, it, vi } from 'vitest'
import { GENERATION } from '@/services/summary-model.js'

const README = '<article><h1>bat</h1><p>A cat clone with wings.</p></article>'
const repo = { name: 'bat', description: 'A cat(1) clone.' }

// Follows the engine interface (src/services/llm/index.js) without running a model.
function fakeEngine(chunks, result = {}) {
  return {
    load: vi.fn(async () => {}),
    complete: vi.fn(async (request, onText) => {
      chunks.forEach((chunk) => onText(chunk))
      return { text: chunks.join(''), interrupted: false, ...result }
    }),
    stop: vi.fn(async () => {}),
  }
}

// The module remembers which engines are loaded, so each test gets a fresh copy.
async function load() {
  vi.resetModules()
  return import('@/services/summarizer.js')
}

describe('summarize', () => {
  it('loads the engine once, streams from the prefill and returns the clean summary', async () => {
    const engine = fakeEngine([' um clone', ' do cat.'])
    const { summarize } = await load()
    const statuses = []
    const partials = []

    const summary = await summarize(repo, README, {
      engine,
      onStatus: (s) => statuses.push(s),
      onToken: (p) => partials.push(p),
    })

    expect(summary).toBe('O bat é um clone do cat.')
    expect(partials).toEqual(['O bat é um clone', 'O bat é um clone do cat.'])
    expect(statuses).toEqual(['preparing', 'reading', 'writing'])
    const request = engine.complete.mock.calls[0][0]
    expect(request.prompt).toMatch(/<start_of_turn>model\nO bat é$/)
    // Every platform gets the same generation settings.
    expect(request).toMatchObject(GENERATION)

    await summarize(repo, README, { engine })
    expect(engine.load).toHaveBeenCalledTimes(1)
  })

  it('refuses to run the model when there is nothing to read', async () => {
    const engine = fakeEngine([])
    const { summarize } = await load()
    await expect(
      summarize({ name: 'x' }, '<article><img src="a.png"></article>', { engine }),
    ).rejects.toThrow('Este README não tem texto para resumir.')
    expect(engine.load).not.toHaveBeenCalled()
  })

  it('rejects an answer that drifted into another script', async () => {
    const { summarize, UnusableSummaryError } = await load()
    await expect(
      summarize(repo, README, { engine: fakeEngine(['：一个工具，用于显示文件内容和语法高亮。']) }),
    ).rejects.toBeInstanceOf(UnusableSummaryError)
  })

  it('tries again with a firmer start when the answer comes in another language', async () => {
    const { summarize } = await load()
    const engine = fakeEngine([])
    engine.complete
      .mockImplementationOnce(async (request, onText) => {
        onText('labore une plateforme web pour les clients.')
        return { text: 'labore une plateforme web pour les clients.', interrupted: false }
      })
      .mockImplementationOnce(async () => ({
        text: ' web para clientes e parceiros.',
        interrupted: false,
      }))
    const partials = []

    const summary = await summarize(repo, README, { engine, onToken: (p) => partials.push(p) })

    expect(summary).toBe('O bat é um projeto web para clientes e parceiros.')
    expect(engine.complete.mock.calls[1][0].prompt).toMatch(
      /<start_of_turn>model\nO bat é um projeto$/,
    )
    // the screen restarts from the new beginning
    expect(partials).toContain('O bat é um projeto')
  })

  it('refuses an answer that stays in another language', async () => {
    const { summarize } = await load()
    const french = fakeEngine(['labore une plateforme web pour les clients et les partenaires.'])
    await expect(summarize(repo, README, { engine: french })).rejects.toThrow(
      'O modelo respondeu em outro idioma. Tente de novo.',
    )
    expect(french.complete).toHaveBeenCalledTimes(2)
  })

  it('returns null when the summary was stopped', async () => {
    const { summarize } = await load()
    const engine = fakeEngine([' um'], { interrupted: true })
    expect(await summarize(repo, README, { engine })).toBeNull()
  })

  it('stops the running summary before starting another', async () => {
    const { summarize } = await load()
    let finish
    const engine = fakeEngine([' um clone do cat.'])
    engine.complete.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))
    engine.stop.mockImplementation(async () => finish({ text: '', interrupted: true }))

    const first = summarize(repo, README, { engine })
    await vi.waitFor(() => expect(engine.complete).toHaveBeenCalled())
    const second = await summarize(repo, README, { engine })

    expect(await first).toBeNull()
    expect(second).toBe('O bat é um clone do cat.')
    expect(engine.stop).toHaveBeenCalledTimes(1)
  })

  it('tries to load the model again after a failure', async () => {
    const engine = fakeEngine([' um clone do cat.'])
    engine.load.mockRejectedValueOnce(new Error('sem memória'))
    const { summarize } = await load()
    await expect(summarize(repo, README, { engine })).rejects.toThrow('sem memória')
    expect(await summarize(repo, README, { engine })).toBe('O bat é um clone do cat.')
  })
})

describe('isSummaryAvailable', () => {
  it('is false in a plain browser and true when the desktop bridge exists', async () => {
    let mod = await load()
    expect(mod.isSummaryAvailable()).toBe(false)

    vi.stubGlobal('garimpoLLM', fakeEngine([]))
    vi.resetModules()
    mod = await import('@/services/summarizer.js')
    expect(mod.isSummaryAvailable()).toBe(true)
    vi.unstubAllGlobals()
  })
})

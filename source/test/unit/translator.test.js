import { beforeEach, describe, expect, it, vi } from 'vitest'

// Follows the engine interface (src/services/llm/index.js): each call answers with the
// next text of `answers`, or with a function of the request.
function fakeEngine(answers) {
  const queue = [...answers]
  const engine = {
    load: vi.fn(async () => {}),
    complete: vi.fn(async (request) => {
      const next = queue.shift()
      return { text: typeof next === 'function' ? await next(request) : next, interrupted: false }
    }),
    stop: vi.fn(async () => {}),
  }
  return engine
}

function render(html) {
  const article = document.createElement('article')
  article.innerHTML = html
  document.body.append(article)
  return article
}

// The modules keep state (loaded engines, the local copy), so each test gets fresh ones.
async function load() {
  vi.resetModules()
  return {
    ...(await import('@/services/translation.js')),
    ...(await import('@/services/translator.js')),
    ...(await import('@/services/generated.js')),
  }
}

beforeEach(() => {
  localStorage.clear()
  document.body.innerHTML = ''
})

const place = { repoId: 1, docKey: '1' }
const HTML = '<h2>Install</h2><p>Run the installer and follow the steps on the screen.</p>'
const GOOD = '# Instalação\nExecute o instalador e siga os passos na tela.'

describe('translateSegments', () => {
  it('translates a block, puts it in place and keeps it on the device', async () => {
    const { findSegments, translateSegments, applySaved } = await load()
    const article = render(HTML)
    const engine = fakeEngine([GOOD])
    const statuses = []

    const result = await translateSegments(findSegments(article), 'en', {
      place,
      engine,
      onStatus: (s) => statuses.push(s),
    })

    expect(result).toBe('done')
    expect(statuses).toEqual(['preparing', 'translating'])
    expect(article.textContent).toBe('InstalaçãoExecute o instalador e siga os passos na tela.')
    const request = engine.complete.mock.calls[0][0]
    expect(request.prompt).toContain('# Install\nRun the installer')
    expect(request).toMatchObject({ temperature: 0.7, topK: 20, topP: 0.6 })

    // The same document again: nothing goes to the model.
    const again = render(HTML)
    expect(applySaved(findSegments(again), 'en', place)).toEqual([])
    expect(again.querySelector('h2').textContent).toBe('Instalação')
  })

  it('only the lines that changed in the official document go to the model', async () => {
    const { findSegments, translateSegments, applySaved } = await load()
    await translateSegments(findSegments(render(HTML)), 'en', { place, engine: fakeEngine([GOOD]) })

    const changed = render(`${HTML}<p>Restart the computer when the installer finishes.</p>`)
    const pending = applySaved(findSegments(changed), 'en', place)
    expect(pending.map((s) => s.line)).toEqual([
      'Restart the computer when the installer finishes.',
    ])
  })

  it('tries again at another temperature, then line by line', async () => {
    const { findSegments, translateSegments } = await load()
    const article = render(HTML)
    const engine = fakeEngine([
      'Execute o instalador e siga os passos na tela.', // a line lost
      'Install\nRun the installer and follow the steps on the screen.', // a copy
      '# Instalação',
      'Execute o instalador e siga os passos na tela.',
    ])

    await translateSegments(findSegments(article), 'en', { place, engine })

    const prompts = engine.complete.mock.calls.map(([r]) => r)
    expect(prompts[1].prompt).toBe(prompts[0].prompt)
    expect(prompts[1].temperature).not.toBe(prompts[0].temperature)
    expect(prompts[2].prompt).toMatch(/\n# Install<｜hy_Assistant｜>$/)
    expect(article.querySelector('h2').textContent).toBe('Instalação')
    expect(article.querySelector('p').textContent).toBe(
      'Execute o instalador e siga os passos na tela.',
    )
  })

  it('marks the document like a diff: the block in progress, then what was translated', async () => {
    const { findSegments, translateSegments, showOriginal } = await load()
    const article = render(HTML)
    const marks = () => [...article.children].map((el) => el.className)
    let during
    const engine = fakeEngine([
      () => {
        during = marks()
        return GOOD
      },
    ])
    const segments = findSegments(article)

    await translateSegments(segments, 'en', { place, engine })

    expect(during).toEqual(['tr-working', 'tr-working'])
    expect(marks()).toEqual(['tr-done', 'tr-done'])
    showOriginal(segments, true)
    expect(marks()).toEqual(['', ''])
    showOriginal(segments, false)
    expect(marks()).toEqual(['tr-done', 'tr-done'])
  })

  it('keeps a line that keeps failing in the original, marked', async () => {
    const { findSegments, translateSegments } = await load()
    const article = render('<p>Run the installer and follow the steps on the screen.</p>')
    const copy = 'Run the installer and follow the steps on the screen.'

    await translateSegments(findSegments(article), 'en', {
      place,
      engine: fakeEngine([copy, copy]),
    })

    const p = article.querySelector('p')
    expect(p.textContent).toBe(copy)
    expect(p.classList.contains('tr-failed')).toBe(true)
  })

  it('stops when a summary takes the model, keeping what was done', async () => {
    const { findSegments, translateSegments } = await load()
    const { summarize } = await import('@/services/summarizer.js')
    const article = render(
      '<p>Run the installer and follow the steps on the screen.</p>'.repeat(1) +
        `<p>${'Restart the computer when the installer finishes its work. '.repeat(10)}</p>`,
    )
    let release
    const engine = fakeEngine([
      'Execute o instalador e siga os passos na tela.',
      () => new Promise((resolve) => (release = resolve)),
      ' um instalador.',
    ])
    engine.stop.mockImplementation(async () => release?.('ignored'))

    const translating = translateSegments(findSegments(article), 'en', { place, engine })
    await vi.waitFor(() => expect(engine.complete).toHaveBeenCalledTimes(2))
    const summary = await summarize({ name: 'setup' }, '<p>An installer.</p>', { engine })

    expect(await translating).toBe('stopped')
    expect(summary).toBe('O setup é um instalador.')
    expect(article.querySelector('p').textContent).toBe(
      'Execute o instalador e siga os passos na tela.',
    )
  })
})

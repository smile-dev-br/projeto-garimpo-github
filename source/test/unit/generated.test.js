import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { makeRepo } from './helpers.js'

const KEY = 'garimpo-generated-v1'
const place = (repo) => ({ repoId: repo.id, docKey: String(repo.id) })
const kept = () => JSON.parse(localStorage.getItem(KEY) || '{}')

// generated.js and the store keep state in the module, so each test gets fresh copies,
// as if the app had just been opened.
async function openApp() {
  vi.resetModules()
  setActivePinia(createPinia())
  const generated = await import('@/services/generated.js')
  const { useGarimpoStore } = await import('@/stores/garimpo-store.js')
  return { ...generated, store: useGarimpoStore() }
}

beforeEach(() => localStorage.clear())

describe('summaries and translations', () => {
  it('outside the collection, last only while the app is open', async () => {
    const repo = makeRepo()
    const app = await openApp()
    app.saveSummary(repo.id, String(repo.id), 'O x é um projeto.')
    app.saveLines(place(repo), 'en', [['Hello', 'Olá']])
    expect(app.savedSummary(repo.id, String(repo.id))).toBe('O x é um projeto.')
    expect(kept()).toEqual({})

    const reopened = await openApp()
    expect(reopened.savedSummary(repo.id, String(repo.id))).toBe(null)
  })

  it('go to the device with the Match, and come back when the app opens again', async () => {
    const repo = makeRepo()
    const app = await openApp()
    app.saveSummary(repo.id, String(repo.id), 'O x é um projeto.')
    app.saveLines(place(repo), 'en', [['Hello', 'Olá']])
    app.store.saveDecision(repo, 'matched')
    expect(Object.keys(kept())).toEqual([String(repo.id)])

    const reopened = await openApp()
    expect(reopened.savedSummary(repo.id, String(repo.id))).toBe('O x é um projeto.')
    expect(reopened.savedLine(place(repo), 'en', 'Hello')).toBe('Olá')
  })

  it('generated for a project already in the collection are kept right away', async () => {
    const repo = makeRepo()
    const app = await openApp()
    app.store.saveDecision(repo, 'super_matched')
    app.saveSummary(repo.id, 'doc', 'Resumo.')
    expect(kept()[repo.id].summaries.doc).toBe('Resumo.')
  })

  it('leave the device when the project leaves the collection', async () => {
    const repo = makeRepo()
    const app = await openApp()
    app.store.saveDecision(repo, 'matched')
    app.saveSummary(repo.id, 'doc', 'Resumo.')
    app.store.removeDecision(repo.id)
    expect(kept()).toEqual({})

    app.store.saveDecision(repo, 'matched')
    app.saveSummary(repo.id, 'doc', 'Resumo.')
    app.store.saveDecision(repo, 'disliked')
    expect(kept()).toEqual({})
  })
})

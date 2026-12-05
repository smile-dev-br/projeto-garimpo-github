import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { STORAGE_KEY, useGarimpoStore } from '@/stores/garimpo-store.js'
import { makeRepo } from './helpers.js'

const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY))

beforeEach(() => setActivePinia(createPinia()))

describe('persistence', () => {
  it('starts empty and saves every change', () => {
    const store = useGarimpoStore()
    expect(store.collection).toEqual([])
    store.saveDecision(makeRepo({ id: 1 }), 'matched')
    expect(saved().decisions['1'].decision).toBe('matched')
    expect(saved().seen).toEqual([1])
  })

  it('reads data saved by the web version, including the old GitHub Tinder key', () => {
    localStorage.setItem(
      'github-tinder-v1',
      JSON.stringify({
        decisions: { 7: { id: 7, decision: 'super_matched', topics: [] } },
        seen: [7],
      }),
    )
    const store = useGarimpoStore()
    expect(store.collectionCount).toBe(1)
    // missing newer fields come from defaults
    expect(store.filters.stars).toEqual({ min: 0, max: null })
  })

  it('survives a corrupt save', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    expect(useGarimpoStore().seen).toEqual([])
  })
})

describe('collection and interests', () => {
  it('keeps only Match and Super Match in the collection', () => {
    const store = useGarimpoStore()
    store.saveDecision(makeRepo({ id: 1 }), 'matched')
    store.saveDecision(makeRepo({ id: 2 }), 'super_matched')
    store.saveDecision(makeRepo({ id: 3 }), 'disliked')
    store.saveDecision(makeRepo({ id: 4 }), 'explore')
    expect(store.collection.map((r) => r.id).sort()).toEqual([1, 2])
  })

  it('derives interests from Super Match only and drops orphan topics on removal', () => {
    const store = useGarimpoStore()
    store.saveDecision(makeRepo({ id: 1, topics: ['ignored'] }), 'matched')
    store.saveDecision(makeRepo({ id: 2, topics: ['awesome', 'curated'] }), 'super_matched')
    store.saveDecision(makeRepo({ id: 3, topics: ['awesome', 'rust'] }), 'super_matched')
    expect(store.interestList.map((i) => i.topic)).toEqual(['awesome', 'curated', 'rust'])

    store.removeDecision(3)
    expect(store.interestList.map((i) => i.topic)).toEqual(['awesome', 'curated'])
  })

  it('flags a customised search for the filter dot', () => {
    const store = useGarimpoStore()
    store.saveDecision(makeRepo({ id: 2, topics: ['awesome'] }), 'super_matched')
    expect(store.hasCustomSearch).toBe(false)
    store.saveSearchSettings({ filters: store.filters, manual: [], disabled: ['awesome'] })
    expect(store.hasCustomSearch).toBe(true)
  })
})

describe('removing interests', () => {
  it('removes a Super Match interest without touching the collection', () => {
    const store = useGarimpoStore()
    store.saveDecision(makeRepo({ id: 1, topics: ['awesome', 'curated'] }), 'super_matched')
    store.saveSearchSettings({
      filters: store.filters,
      manual: [],
      disabled: [],
      removed: ['awesome'],
    })
    expect(store.interestList.map((i) => i.topic)).toEqual(['curated'])
    expect(store.collectionCount).toBe(1)
  })

  it('brings a removed topic back on a new Super Match that has it', () => {
    const store = useGarimpoStore()
    store.saveDecision(makeRepo({ id: 1, topics: ['awesome'] }), 'super_matched')
    store.saveSearchSettings({
      filters: store.filters,
      manual: [],
      disabled: [],
      removed: ['awesome'],
    })
    store.saveDecision(makeRepo({ id: 2, topics: ['vue'] }), 'super_matched')
    expect(store.interestList.map((i) => i.topic)).toEqual(['vue'])

    store.saveDecision(makeRepo({ id: 3, topics: ['awesome'] }), 'super_matched')
    expect(store.interestList.map((i) => i.topic)).toEqual(['awesome', 'vue'])
  })

  it('removes a typed-in interest by dropping it from the manual list', () => {
    const store = useGarimpoStore()
    store.saveSearchSettings({ filters: store.filters, manual: ['rust'], disabled: [] })
    expect(store.interestList.map((i) => i.topic)).toEqual(['rust'])
    store.saveSearchSettings({ filters: store.filters, manual: [], disabled: [] })
    expect(store.interestList).toEqual([])
  })
})

describe('clearAll', () => {
  it('wipes collection, interests, filters and seen history, also from storage', () => {
    localStorage.setItem('github-tinder-v1', JSON.stringify({ decisions: {}, seen: [99] }))
    const store = useGarimpoStore()
    store.saveDecision(makeRepo({ id: 1, topics: ['awesome'] }), 'super_matched')
    store.saveSearchSettings({
      filters: { stars: { min: 0, max: 999 } },
      manual: ['rust'],
      disabled: [],
    })
    store.nextCursor('q')

    store.clearAll()

    expect(store.collectionCount).toBe(0)
    expect(store.interestList).toEqual([])
    expect(store.filters.stars).toEqual({ min: 0, max: null })
    expect(store.seen).toEqual([])
    expect(store.cursors).toEqual({})
    expect(saved().seen).toEqual([])
    expect(localStorage.getItem('github-tinder-v1')).toBeNull()
  })
})

describe('seen and cursors', () => {
  it('puts an unjudged card back in the unseen pool, but never a judged one', () => {
    const store = useGarimpoStore()
    store.recordSeen(10)
    store.forgetSeen(10)
    expect(store.hasSeen(10)).toBe(false)

    store.saveDecision(makeRepo({ id: 11 }), 'disliked')
    store.forgetSeen(11)
    expect(store.hasSeen(11)).toBe(true)
  })

  it('Limpar Passei brings passed projects back to the search, and nothing else', () => {
    const store = useGarimpoStore()
    store.saveDecision(makeRepo({ id: 1 }), 'disliked')
    store.saveDecision(makeRepo({ id: 2 }), 'disliked')
    store.saveDecision(makeRepo({ id: 3 }), 'matched')
    store.nextCursor('q')

    expect(store.clearPassed()).toBe(2)
    expect(store.hasSeen(1)).toBe(false)
    expect(store.hasSeen(2)).toBe(false)
    expect(store.hasSeen(3)).toBe(true)
    expect(store.collection.map((r) => r.id)).toEqual([3])
    expect(store.nextCursor('q')).toBe(1)
    expect(Object.keys(saved().decisions)).toEqual(['3'])
  })

  it('advances and resets the page per query', () => {
    const store = useGarimpoStore()
    expect(store.nextCursor('q')).toBe(1)
    expect(store.nextCursor('q')).toBe(2)
    store.resetCursor('q')
    expect(store.nextCursor('q')).toBe(1)
  })
})

describe('matches file', () => {
  it('exports only the matches and adds them back without touching the rest', () => {
    const store = useGarimpoStore()
    store.saveDecision(makeRepo({ id: 5, topics: ['vue'] }), 'super_matched')
    store.saveDecision(makeRepo({ id: 6 }), 'disliked')
    const file = store.exportMatches()
    expect(file.trimEnd().split('\n')).toHaveLength(1)

    store.removeDecision(5)
    store.saveDecision(makeRepo({ id: 7 }), 'matched')
    expect(store.importMatches(file)).toEqual({ total: 1, added: 1 })

    expect(store.collection.map((r) => r.id).sort()).toEqual([5, 7])
    expect(store.decisions[6].decision).toBe('disliked')
    expect(store.interestList.map((i) => i.topic)).toEqual(['vue'])
    expect(store.importMatches(file)).toEqual({ total: 1, added: 0 })
  })

  it('rejects files that are not a list of matches', () => {
    expect(() => useGarimpoStore().importMatches('{"hello":"world"}')).toThrow(/não é um match/)
  })
})

describe('compact storage', () => {
  const oldEntry = (id, decision) => ({
    ...makeRepo({ id }),
    forks_url: 'https://api.github.com/x',
    hooks_url: 'https://api.github.com/y',
    decision,
    evaluated_at: '2026-11-01T00:00:00.000Z',
  })

  it('shrinks data saved in the old format as soon as it loads', () => {
    const old = JSON.stringify({
      decisions: { 1: oldEntry(1, 'matched'), 2: oldEntry(2, 'disliked') },
      seen: [1, 2],
    })
    localStorage.setItem(STORAGE_KEY, old)

    const store = useGarimpoStore()

    expect(store.collection.map((r) => r.id)).toEqual([1])
    expect(store.decisions[2]).toEqual({
      id: 2,
      decision: 'disliked',
      decided_at: '2026-11-01T00:00:00.000Z',
    })
    expect(localStorage.getItem(STORAGE_KEY).length).toBeLessThan(old.length / 2)
  })

  it('takes the matches from old .json backups (full projects) in the compact format', () => {
    const store = useGarimpoStore()
    const oldBackup = {
      format: 'garimpo-open-source-backup',
      version: 1,
      decisions: { 5: oldEntry(5, 'super_matched'), 8: oldEntry(8, 'disliked') },
      seen: [5, 8],
    }
    store.importMatches(JSON.stringify(oldBackup, null, 2))
    expect(store.decisions[5]).not.toHaveProperty('forks_url')
    expect(store.decisions[8]).toBeUndefined()
    expect(store.collection[0]).toMatchObject({ id: 5, full_name: 'owner/repo-5' })
  })
})

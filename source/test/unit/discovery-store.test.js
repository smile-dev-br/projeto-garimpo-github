import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { searchRepositories } from '@/services/github-api.js'
import { useDiscoveryStore } from '@/stores/discovery-store.js'
import { useGarimpoStore } from '@/stores/garimpo-store.js'
import { makeRepo } from './helpers.js'

vi.mock('@/services/github-api.js', () => ({ searchRepositories: vi.fn() }))

let ids = 0
const page = (n = 10) => Array.from({ length: n }, () => makeRepo({ id: ++ids }))

beforeEach(() => {
  setActivePinia(createPinia())
  searchRepositories.mockReset()
  searchRepositories.mockImplementation(async () => page())
})

describe('Limpar Passei', () => {
  it('with a narrow filter (400k+ stars), passed projects only come back after it', async () => {
    const few = [makeRepo({ id: 900001 }), makeRepo({ id: 900002 })]
    searchRepositories.mockImplementation(async () => few)
    const garimpo = useGarimpoStore()
    const discovery = useDiscoveryStore()
    for (const repo of few) garimpo.saveDecision(repo, 'disliked')

    await discovery.fillQueue()
    expect(discovery.queue).toHaveLength(0)

    garimpo.clearPassed()
    discovery.applyFilters()
    await discovery.fillQueue()
    expect(discovery.queue.map((r) => r.id).sort()).toEqual([900001, 900002])
  })
})

describe('fillQueue', () => {
  it('runs one round of 3 queries and queues unseen projects', async () => {
    const discovery = useDiscoveryStore()
    await discovery.fillQueue()
    expect(searchRepositories).toHaveBeenCalledTimes(3)
    expect(discovery.queue).toHaveLength(30)
  })

  it('follows interests in 2 of the 3 queries and tags the card with the reason', async () => {
    const garimpo = useGarimpoStore()
    garimpo.saveDecision(makeRepo({ id: -1, topics: ['awesome'] }), 'super_matched')
    const discovery = useDiscoveryStore()
    await discovery.fillQueue()

    const queries = searchRepositories.mock.calls.map(([args]) => args.q)
    expect(queries.filter((q) => q.includes('topic:awesome'))).toHaveLength(2)
    expect(discovery.queue.some((repo) => repo._reason === 'awesome')).toBe(true)
  })

  it('skips projects already seen and moves to the next results page', async () => {
    const garimpo = useGarimpoStore()
    const repeated = page()
    repeated.forEach((repo) => garimpo.recordSeen(repo.id))
    searchRepositories.mockImplementation(async ({ page: n }) => (n === 1 ? repeated : page()))

    const discovery = useDiscoveryStore()
    await discovery.fillQueue()
    expect(discovery.queue.every((repo) => !garimpo.hasSeen(repo.id))).toBe(true)
  })

  it('shares one in-flight request between concurrent callers', async () => {
    const discovery = useDiscoveryStore()
    await Promise.all([discovery.fillQueue(), discovery.fillQueue()])
    expect(searchRepositories).toHaveBeenCalledTimes(3)
    expect(discovery.queue).toHaveLength(30)
  })

  it('discards results that land after the filters changed', async () => {
    const releases = []
    searchRepositories.mockImplementation(
      () => new Promise((resolve) => releases.push(() => resolve(page()))),
    )
    const discovery = useDiscoveryStore()
    const stale = discovery.fillQueue()
    discovery.applyFilters()
    releases.forEach((release) => release())
    await stale.catch(() => {})
    expect(discovery.queue).toHaveLength(0)
    expect(discovery.filtersVersion).toBe(1)
  })

  it('surfaces the API error only when every query fails', async () => {
    searchRepositories.mockRejectedValue(new Error('Limite de consultas'))
    await expect(useDiscoveryStore().fillQueue()).rejects.toThrow('Limite de consultas')
  })
})

describe('nextProject', () => {
  it('hands out each project once and marks it as seen', async () => {
    const discovery = useDiscoveryStore()
    const garimpo = useGarimpoStore()
    await discovery.fillQueue()
    const first = discovery.nextProject()
    expect(garimpo.hasSeen(first.id)).toBe(true)
    expect(discovery.queue.some((repo) => repo.id === first.id)).toBe(false)
  })
})

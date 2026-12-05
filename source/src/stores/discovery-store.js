import { defineStore, acceptHMRUpdate } from 'pinia'
import { searchRepositories } from '@/services/github-api.js'
import { planRound, QUERIES_PER_ROUND } from '@/services/search-plan.js'
import { useGarimpoStore } from './garimpo-store.js'

const MAX_RESULTS = 1000
const MAX_ROUNDS = 2

function shuffle(items) {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// In-flight fill lives outside the state: promises are not serializable.
let pending = null

export const useDiscoveryStore = defineStore('discovery', {
  state: () => ({
    queue: [],
    generation: 0,
    // Bumped when filters change; Discover watches it to swap the card on screen.
    filtersVersion: 0,
  }),

  actions: {
    async runQuery(plan, perPage) {
      const garimpo = useGarimpoStore()
      const key = `${plan.q}|${plan.sort}`
      const page = garimpo.nextCursor(key)
      const items = await searchRepositories({ q: plan.q, sort: plan.sort, page, perPage })
      if (items.length < perPage || page * perPage >= MAX_RESULTS) garimpo.resetCursor(key)
      return items.map((repo) => ({ ...repo, _reason: plan.topic }))
    },

    async fillRound(perPage, gen) {
      const garimpo = useGarimpoStore()
      const plans = planRound(garimpo.filters, garimpo.interestList)
      const results = await Promise.allSettled(plans.map((plan) => this.runQuery(plan, perPage)))
      const found = results.filter((r) => r.status === 'fulfilled').flatMap((r) => r.value)
      const failed = results.find((r) => r.status === 'rejected')
      if (!found.length && failed) throw failed.reason
      if (gen !== this.generation) return 0

      const known = new Set([...garimpo.seen, ...this.queue.map((r) => r.id)])
      const fresh = new Map()
      for (const repo of found) {
        if (!known.has(repo.id) && !fresh.has(repo.id)) fresh.set(repo.id, repo)
      }
      this.queue.push(...shuffle([...fresh.values()]))
      return fresh.size
    },

    // Concurrent callers share the same in-flight fill instead of returning early empty.
    // A fill started before clearQueue() (old filters) is discarded when it lands.
    fillQueue() {
      if (pending) return pending
      const gen = this.generation
      const perPage = Math.max(5, Math.ceil(useGarimpoStore().perPage / QUERIES_PER_ROUND))
      const run = (async () => {
        for (let round = 0; round < MAX_ROUNDS && gen === this.generation; round++) {
          if (await this.fillRound(perPage, gen)) return
        }
      })().finally(() => {
        if (pending === run) pending = null
      })
      pending = run
      return run
    },

    clearQueue() {
      this.queue = []
      this.generation++
      pending = null
    },

    applyFilters() {
      this.clearQueue()
      this.filtersVersion++
    },

    nextProject() {
      const garimpo = useGarimpoStore()
      while (this.queue.length) {
        const repo = this.queue.shift()
        if (!garimpo.hasSeen(repo.id)) {
          garimpo.recordSeen(repo.id)
          return repo
        }
      }
      return null
    },
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useDiscoveryStore, import.meta.hot))
}

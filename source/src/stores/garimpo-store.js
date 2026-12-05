import { defineStore, acceptHMRUpdate } from 'pinia'
import { buildInterests, superMatchTopics } from '@/services/interests.js'
import { DEFAULT_FILTERS, isDefaultFilters, normalizeFilters } from '@/services/search-plan.js'
import { COLLECTED, summarize, summarizeAll, toRepo } from '@/services/saved-repo.js'
import { parseGmatch, toGmatch } from '@/services/gmatch.js'
import { syncCollection } from '@/services/generated.js'

// Same key as the web version, so existing data keeps working; old entries (the full
// GitHub project) are shrunk to the saved summary on load (see saved-repo.js).
export const STORAGE_KEY = 'garimpo-open-source-v1'
const LEGACY_KEY = 'github-tinder-v1'

const emptyState = () => ({
  decisions: {},
  seen: [],
  preferences: { batchSize: 30, filters: structuredClone(DEFAULT_FILTERS) },
  interests: { manual: [], disabled: [], removed: [] },
  cursors: {},
})

// Summaries and translations stay on the device only for the collection (generated.js).
const collectedIds = (decisions) =>
  Object.values(decisions)
    .filter((saved) => COLLECTED.includes(saved.decision))
    .map((saved) => saved.id)

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY) || '{}'
    const saved = { ...emptyState(), ...JSON.parse(raw) }
    saved.decisions = summarizeAll(saved.decisions)
    // Writes the summaries back right away, freeing the space the old format used.
    const compact = JSON.stringify(saved)
    if (compact.length < raw.length) localStorage.setItem(STORAGE_KEY, compact)
    syncCollection(collectedIds(saved.decisions))
    return saved
  } catch {
    return emptyState()
  }
}

export const useGarimpoStore = defineStore('garimpo', {
  state: () => loadSaved(),

  getters: {
    collection: (state) =>
      Object.values(state.decisions)
        .filter((saved) => COLLECTED.includes(saved.decision))
        .sort((a, b) => new Date(b.decided_at) - new Date(a.decided_at))
        .map(toRepo),
    collectionCount() {
      return this.collection.length
    },
    filters: (state) => normalizeFilters(state.preferences?.filters),
    interestPrefs: (state) => ({
      manual: state.interests?.manual || [],
      disabled: state.interests?.disabled || [],
      removed: state.interests?.removed || [],
    }),
    // Not named `interests`: that is the saved state key (manual + disabled topics).
    interestList() {
      return buildInterests(this.decisions, this.interestPrefs)
    },
    superMatchTopics: (state) => superMatchTopics(state.decisions),
    // Dot on the filter button: filters changed or some existing interest switched off.
    hasCustomSearch() {
      if (!isDefaultFilters(this.filters)) return true
      return this.interestList.some((i) => !i.enabled)
    },
    perPage: (state) => Number(state.preferences?.batchSize) || 30,
  },

  actions: {
    persist() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.$state))
      // A Match keeps what was generated for the project; leaving the collection drops it.
      syncCollection(collectedIds(this.decisions))
    },
    hasSeen(id) {
      return this.seen.includes(id)
    },
    recordSeen(id) {
      if (this.seen.includes(id)) return
      this.seen.push(id)
      this.persist()
    },
    // A card swapped out by new filters goes back to the unseen pool, unless judged.
    forgetSeen(id) {
      if (this.decisions[String(id)]) return
      this.seen = this.seen.filter((x) => x !== id)
      this.persist()
    },
    saveDecision(repo, decision) {
      this.decisions[String(repo.id)] = summarize(repo, decision, new Date().toISOString())
      if (!this.seen.includes(repo.id)) this.seen.push(repo.id)
      // A new Super Match brings back topics the user had removed from interests.
      const removed = this.interests?.removed || []
      if (decision === 'super_matched' && removed.some((t) => repo.topics?.includes(t))) {
        this.interests = {
          ...this.interests,
          removed: removed.filter((t) => !repo.topics.includes(t)),
        }
      }
      this.persist()
    },
    removeDecision(id) {
      delete this.decisions[String(id)]
      this.persist()
    },
    saveSearchSettings({ filters, manual, disabled, removed = [] }) {
      const f = normalizeFilters(filters)
      this.preferences = { ...this.preferences, filters: f }
      this.interests = {
        manual: [...new Set(manual)],
        disabled: [...new Set(disabled)],
        removed: [...new Set(removed)],
      }
      this.persist()
    },
    // Next results page per query, so each round brings projects not seen yet.
    nextCursor(key) {
      const page = (this.cursors?.[key] || 0) + 1
      this.cursors = { ...this.cursors, [key]: page }
      this.persist()
      return page
    },
    resetCursor(key) {
      if (!this.cursors?.[key]) return
      const rest = { ...this.cursors }
      delete rest[key]
      this.cursors = rest
      this.persist()
    },
    // "Limpar Passei": projects passed on come back to Discover. Without it they never do:
    // a passed project stays seen, and every search skips what was seen (a narrow filter,
    // like 400k+ stars, runs out for good). Returns how many came back.
    clearPassed() {
      const passed = Object.values(this.decisions).filter((saved) => saved.decision === 'disliked')
      const ids = new Set(passed.map((saved) => saved.id))
      for (const saved of passed) delete this.decisions[String(saved.id)]
      this.seen = this.seen.filter((id) => !ids.has(id))
      // From the first page again, where the passed projects were found.
      this.cursors = {}
      this.persist()
      return passed.length
    },
    // "Limpar memória": wipes collection, interests, filters and seen history on this device.
    clearAll() {
      this.$patch((state) => Object.assign(state, emptyState()))
      localStorage.removeItem(LEGACY_KEY)
      this.persist()
    },
    // Your Match and Super Match list as a .gmatch file (see gmatch.js).
    exportMatches() {
      return toGmatch(this.decisions)
    },
    // Adds the matches of a .gmatch file (or an old .json backup) to the collection,
    // keeping everything already here. Interests follow from the Super Match topics.
    importMatches(text) {
      const matches = parseGmatch(text)
      let added = 0
      for (const match of matches) {
        if (!COLLECTED.includes(this.decisions[String(match.id)]?.decision)) added++
        this.decisions[String(match.id)] = match
        if (!this.seen.includes(match.id)) this.seen.push(match.id)
      }
      this.persist()
      return { total: matches.length, added }
    },
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useGarimpoStore, import.meta.hot))
}

import { defineStore, acceptHMRUpdate } from 'pinia'

// The details sheet is opened from Discover and from the Collection, so its state is shared.
export const useDetailsStore = defineStore('details', {
  state: () => ({
    repo: null,
    open: false,
    // Discover watches this to move on when the card on screen was judged in the sheet.
    lastDecided: null,
  }),

  actions: {
    show(repo) {
      this.repo = repo
      this.open = true
    },
    close() {
      this.open = false
    },
    markDecided(repo, decision) {
      this.lastDecided = { id: repo.id, decision, at: Date.now() }
    },
  },
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useDetailsStore, import.meta.hot))
}

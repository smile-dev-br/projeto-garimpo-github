<template>
  <q-page class="discover-page" :style-fn="fillViewport">
    <section class="deck-area" aria-label="Cartão de projeto">
      <div
        v-if="status === 'loading'"
        class="state-panel skeleton-card"
        aria-label="Procurando projetos"
      >
        <div class="skeleton sk-cover" />
        <div class="sk-body">
          <div class="skeleton sk-line short" />
          <div class="skeleton sk-line title" />
          <div class="skeleton sk-line" />
          <div class="skeleton sk-line" />
          <div class="skeleton sk-line mid" />
        </div>
      </div>

      <div v-else-if="status === 'empty'" class="state-panel">
        <AppIcon name="compass" class="empty-symbol" />
        <h2>Você chegou ao fim desta rodada.</h2>
        <p>Carregue mais projetos para continuar garimpando.</p>
        <button class="primary-button" @click="reload">Buscar mais projetos</button>
      </div>

      <ProjectCard
        v-else-if="current"
        :key="current.id"
        :repo="current"
        :stamp="stamp"
        :class="{ dragging: swipe.dragging.value, leaving: swipe.leaving.value }"
        :style="{ transform: swipe.transform.value, opacity: swipe.opacity.value }"
        v-on="swipe.handlers"
      />
    </section>

    <div v-if="status === 'card'" class="actions">
      <button class="action-button reject" aria-label="Passar" @click="decide('dislike')">
        <AppIcon name="x" />
      </button>
      <button class="action-button explore" aria-label="Ver detalhes" @click="decide('explore')">
        <AppIcon name="search" />
      </button>
      <button class="action-button super" aria-label="Super Match" @click="decide('super')">
        <AppIcon name="star" solid />
      </button>
      <button class="action-button like" aria-label="Match" @click="decide('like')">
        <AppIcon name="heart" solid />
      </button>
    </div>
  </q-page>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import AppIcon from '@/components/AppIcon.vue'
import ProjectCard from '@/components/ProjectCard.vue'
import { useSwipe } from '@/composables/useSwipe.js'
import { useDetailsStore } from '@/stores/details-store.js'
import { useDiscoveryStore } from '@/stores/discovery-store.js'
import { useGarimpoStore } from '@/stores/garimpo-store.js'

const ACTION_DECISIONS = { like: 'matched', super: 'super_matched', dislike: 'disliked' }

const $q = useQuasar()
const garimpo = useGarimpoStore()
const discovery = useDiscoveryStore()
const details = useDetailsStore()

const current = ref(null)
const status = ref('loading')
const stamp = ref(null)
const swipe = useSwipe(decide)
let busy = false
let restartAdvance = false

// The deck takes exactly the space below the header, so the page never scrolls.
function fillViewport(offset) {
  return { height: offset ? `calc(100dvh - ${offset}px)` : '100dvh' }
}

function notifyError(error) {
  $q.notify({ message: error.message, classes: 'garimpo-toast', position: 'top', timeout: 4500 })
}

function show(repo) {
  stamp.value = null
  current.value = repo
  status.value = repo ? 'card' : 'empty'
}

async function advance() {
  if (busy) {
    restartAdvance = true
    return
  }
  busy = true
  current.value = null
  try {
    if (discovery.queue.length < 5) discovery.fillQueue().catch(() => {})
    const next = discovery.nextProject()
    if (next) {
      show(next)
      return
    }
    status.value = 'loading'
    try {
      await discovery.fillQueue()
    } catch (error) {
      show(null)
      notifyError(error)
      return
    }
    show(discovery.nextProject())
  } finally {
    busy = false
    if (restartAdvance) {
      restartAdvance = false
      advance()
    }
  }
}

function decide(action) {
  const repo = current.value
  if (!repo || busy) return
  if (action === 'explore') {
    garimpo.saveDecision(repo, 'explore')
    details.show(repo)
    return
  }
  garimpo.saveDecision(repo, ACTION_DECISIONS[action])
  stamp.value = action
  swipe.animateOut(action)
  setTimeout(() => {
    if (current.value?.id === repo.id) advance()
  }, 180)
}

function reload() {
  status.value = 'loading'
  advance()
}

// Judged in the details sheet: move on if it was the card on screen.
watch(
  () => details.lastDecided,
  (decided) => {
    if (decided && decided.id === current.value?.id) advance()
  },
)

// New filters take effect right away; an unjudged card goes back to the unseen pool.
watch(
  () => discovery.filtersVersion,
  () => {
    if (current.value) garimpo.forgetSeen(current.value.id)
    status.value = 'loading'
    advance()
  },
)

function onKeydown(event) {
  if (document.querySelector('.q-dialog')) return
  const action = {
    ArrowLeft: 'dislike',
    ArrowRight: 'like',
    ArrowUp: 'super',
    ArrowDown: 'explore',
  }[event.key]
  if (!action) return
  event.preventDefault()
  decide(action)
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  advance()
})

onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

defineExpose({ decide, advance })
</script>

<style scoped>
.discover-page {
  display: flex;
  flex-direction: column;
  padding: 12px var(--gutter-r) calc(12px + env(safe-area-inset-bottom)) var(--gutter);
}

.deck-area {
  flex: 1;
  display: flex;
  align-items: stretch;
  justify-content: center;
  min-height: 0;
  position: relative;
}

.deck-area :deep(.project-card) {
  transition:
    transform 0.22s ease,
    opacity 0.22s ease;
}

.deck-area :deep(.project-card.dragging) {
  transition: none;
  cursor: grabbing;
}

.state-panel {
  flex: 1;
  width: 100%;
  border: 1.5px dashed var(--line-strong);
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 28px;
  background: var(--panel-dim);
}

.state-panel h2 {
  font-size: 22px;
  margin: 20px 0 6px;
}

.state-panel p {
  color: var(--muted);
  font-size: 16px;
  max-width: 280px;
  line-height: 1.6;
}

.empty-symbol {
  font-size: 48px;
  color: var(--gold-ink);
}

.skeleton-card {
  border-style: solid;
  border-color: var(--line);
  padding: 0;
  justify-content: flex-start;
  align-items: stretch;
  overflow: hidden;
}

.sk-cover {
  height: clamp(110px, 20dvh, 170px);
  border-radius: 0;
}

.sk-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 22px 18px;
}

.actions {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  padding-top: 14px;
}

.action-button {
  display: grid;
  place-items: center;
  width: 66px;
  height: 66px;
  border-radius: 50%;
  border: 1.5px solid currentColor;
  background: var(--surface);
  font-size: 28px;
  cursor: pointer;
  box-shadow: var(--shadow-btn);
  transition: transform 0.2s;
}

.action-button:active {
  transform: scale(0.92);
}

.action-button.reject {
  color: var(--pass);
}

.action-button.explore,
.action-button.super {
  width: 54px;
  height: 54px;
  font-size: 22px;
}

.action-button.explore {
  color: var(--explore);
}

.action-button.super {
  color: var(--super);
}

.action-button.like {
  color: var(--like);
}

@media (min-width: 768px) {
  .discover-page {
    padding: 20px 24px 24px;
  }

  .state-panel {
    max-width: 560px;
    max-height: 720px;
  }

  .action-button:hover {
    transform: scale(1.03);
  }
}

@media (max-width: 380px) {
  .action-button {
    width: 58px;
    height: 58px;
  }

  .action-button.explore,
  .action-button.super {
    width: 48px;
    height: 48px;
  }
}
</style>

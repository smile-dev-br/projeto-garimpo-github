<template>
  <section v-if="state.status !== 'hidden'" class="readme-translation" aria-live="polite">
    <p class="translation-label mono">
      <AppIcon name="languages" /><span>{{ label }}</span>
    </p>
    <div class="translation-actions">
      <button
        v-if="['idle', 'partial', 'paused', 'error'].includes(state.status)"
        class="secondary-button"
        @click="run"
      >
        {{ RUN_LABELS[state.status] }}
      </button>
      <button v-if="busy" class="translation-link" @click="stop">Parar</button>
      <button
        v-if="state.done && ['done', 'partial', 'paused'].includes(state.status)"
        class="translation-link"
        @click="toggleOriginal"
      >
        {{ state.original ? 'Ver tradução' : 'Ver original' }}
      </button>
    </div>
    <div v-if="busy" class="translation-progress">
      <span :style="{ width: `${progress}%` }" />
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { detectLanguage, LANGUAGE_NAMES } from '@/services/language.js'
import { readmeToText } from '@/services/summary.js'
import { findSegments, showOriginal } from '@/services/translation.js'
import { pruneLines, savedDoc, saveDoc } from '@/services/generated.js'
import { downloadLabel } from '@/services/model-catalog.js'
import { applySaved, stopTranslation, translateSegments } from '@/services/translator.js'

// Translates the document on screen in place, block by block (see translator.js). The
// translation is kept with the project (generated.js): on the device when it is in the
// collection, for the session otherwise.
//   repoId    the project
//   source    { key, html } of the document on screen, null while it loads
//   article   the element the document is rendered in
//   scroller  the element that scrolls it: translation starts where the reader is
const props = defineProps({
  repoId: { type: [Number, String], required: true },
  source: { type: Object, default: null },
  article: { type: Object, default: null },
  scroller: { type: Object, default: null },
})

// hidden: Portuguese, or a language the app cannot tell
// idle → preparing (→ downloading, the first time) → translating → done; paused when stopped (or when a summary takes
// the model); partial when a kept translation is missing lines: it was stopped, or the
// document gained lines since (state.changed).
const state = reactive({
  status: 'hidden',
  language: null,
  total: 0,
  done: 0,
  failed: 0,
  original: false,
  changed: false,
  download: null,
})
let segments = []
const place = () => ({ repoId: props.repoId, docKey: props.source.key })

const RUN_LABELS = {
  idle: 'Traduzir com IA',
  partial: 'Traduzir o que falta',
  paused: 'Continuar',
  error: 'Tentar de novo',
}
const busy = computed(() => ['preparing', 'downloading', 'translating'].includes(state.status))
// While the model downloads, the bar follows the download.
const progress = computed(() => {
  if (state.status === 'downloading') {
    return Math.floor((100 * state.download.received) / state.download.total)
  }
  return state.total ? Math.round((100 * (state.done + state.failed)) / state.total) : 0
})
const label = computed(() => {
  const name = LANGUAGE_NAMES[state.language]
  // Counts what was already tried: a passage left in the original is also done with.
  const kept = state.failed ? ` (${state.failed} no original)` : ''
  const count = `${state.done + state.failed} de ${state.total} trechos${kept}`
  switch (state.status) {
    case 'idle':
      return `Este documento está em ${name}.`
    case 'preparing':
      return 'Preparando o modelo (só na primeira vez)…'
    case 'downloading':
      return downloadLabel(state.download)
    case 'translating':
      return `Traduzindo do ${name} no aparelho · ${count}`
    case 'paused':
      return `Tradução pausada · ${count}`
    case 'partial': {
      const missing = state.total - state.done - state.failed
      return state.changed
        ? `Tradução salva · ${missing} ${missing === 1 ? 'trecho novo ou alterado' : 'trechos novos ou alterados'} desde a última vez`
        : `Tradução salva pela metade · ${count}`
    }
    case 'done':
      return state.failed
        ? `Traduzido do ${name} no aparelho · ${state.failed} ${state.failed === 1 ? 'trecho ficou' : 'trechos ficaram'} no original`
        : `Traduzido do ${name} no aparelho`
    case 'error':
      return 'Não foi possível traduzir neste aparelho.'
    default:
      return ''
  }
})

function count() {
  state.done = segments.filter((s) => s.translated).length
  state.failed = segments.filter((s) => s.failed && !s.translated).length
}

// Lines translated before come back at once. Lines the document no longer has (the
// official one changed) are dropped from what is kept.
function prepare() {
  segments = findSegments(props.article)
  state.total = segments.length
  applySaved(segments, state.language, place())
  pruneLines(
    place(),
    state.language,
    segments.map((s) => s.line),
  )
  count()
}

// The next block starts at the first segment not yet scrolled past.
function pickStart(pending) {
  const top = props.scroller?.getBoundingClientRect().top ?? 0
  const index = pending.findIndex((s) => s.el.getBoundingClientRect().bottom > top)
  return index === -1 ? 0 : index
}

// Each run() has a number; Parar or a new document makes the running one stale, so what
// it resolves to later no longer touches the screen.
let runs = 0

async function run() {
  const key = props.source?.key
  if (!key || !props.article) return
  const id = ++runs
  if (!segments.length) prepare()
  if (state.original) toggleOriginal()
  saveDoc(props.repoId, key, { translated: true })
  // Lines that failed before get another chance.
  const pending = segments.filter((s) => !s.translated)
  for (const s of pending) s.failed = false
  count()
  state.status = 'translating'
  const isCurrent = () => runs === id && props.source?.key === key
  try {
    const result = await translateSegments(pending, state.language, {
      place: place(),
      onStatus: (status, download) => isCurrent() && Object.assign(state, { status, download }),
      onProgress: () => isCurrent() && count(),
      pickStart,
    })
    if (!isCurrent()) return
    count()
    state.status = result === 'done' ? 'done' : 'paused'
    // Finished once: from now on, missing lines mean the document changed.
    if (result === 'done') saveDoc(props.repoId, key, { complete: true })
  } catch (error) {
    if (!isCurrent()) return
    console.error(error)
    count()
    state.status = 'error'
  }
}

// Parar stops on the spot: the screen does not wait for the model to give the engine
// back (on a phone, finishing the current answer can take a while).
function stop() {
  runs++
  for (const segment of segments) segment.el.classList.remove('tr-working')
  count()
  state.status = 'paused'
  stopTranslation()
}

function toggleOriginal() {
  state.original = !state.original
  showOriginal(segments, state.original)
}

// A new document: the language is detected (and kept) right away; one translated before
// opens translated.
const sourceKey = computed(() => props.source?.key ?? null)
watch(
  sourceKey,
  async (key) => {
    runs++
    await stopTranslation()
    segments = []
    Object.assign(state, {
      status: 'hidden',
      language: null,
      total: 0,
      done: 0,
      failed: 0,
      original: false,
      changed: false,
    })
    if (!key || !props.article) return
    const saved = savedDoc(props.repoId, key)
    const language =
      saved?.language ?? detectLanguage(readmeToText(props.source.html).slice(0, 3000))
    if (!saved?.language) saveDoc(props.repoId, key, { language })
    state.language = language
    if (!language || language === 'pt' || !LANGUAGE_NAMES[language]) return
    if (!saved?.translated) {
      state.status = 'idle'
      return
    }
    prepare()
    state.changed = Boolean(saved.complete)
    state.status = state.done + state.failed === state.total ? 'done' : 'partial'
  },
  { immediate: true, flush: 'post' },
)

onBeforeUnmount(stopTranslation)
</script>

<style scoped>
.readme-translation {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
  margin: 0 0 20px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface2);
}

.translation-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 220px;
  margin: 0;
  font-size: 13px;
  line-height: 1.4;
  color: var(--explore);
}

.translation-label .icon {
  flex: none;
}

.translation-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.translation-link {
  border: 0;
  background: none;
  padding: 0;
  font: 600 15px/1.2 var(--font-body);
  color: var(--accent-text);
  cursor: pointer;
}

.translation-progress {
  flex: 1 0 100%;
  height: 3px;
  border-radius: 2px;
  background: var(--line);
  overflow: hidden;
}

.translation-progress span {
  display: block;
  height: 100%;
  background: var(--explore);
  transition: width 0.3s ease;
}
</style>

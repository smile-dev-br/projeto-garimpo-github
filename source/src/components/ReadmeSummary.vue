<template>
  <section class="readme-summary" aria-live="polite">
    <button
      v-if="state.status === 'idle'"
      class="secondary-button summary-button"
      :disabled="!source"
      @click="run"
    >
      <AppIcon name="sparkles" />Resumir com IA
    </button>

    <template v-else>
      <p class="summary-label mono"><AppIcon name="sparkles" />{{ label }}</p>
      <p v-if="state.status === 'error'" class="summary-error">
        {{ state.error }}
        <button class="summary-retry" @click="run">Tentar de novo</button>
      </p>
      <p v-else-if="state.text" class="summary-text">{{ state.text }}</p>
      <div v-else class="summary-skeleton">
        <div class="skeleton sk-line" />
        <div class="skeleton sk-line mid" />
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import { savedSummary, saveSummary } from '@/services/generated.js'
import { downloadLabel } from '@/services/model-catalog.js'
import { stopSummary, summarize } from '@/services/summarizer.js'

// source is the document on screen: the README or another document of the repository
// opened from it (a translation, a guide). The summary is always of what is being read.
//   { key, html }  key tells documents apart, html is GitHub's rendering; null while loading
const props = defineProps({
  repo: { type: Object, required: true },
  source: { type: Object, default: null },
})

// Summaries are kept with the project (generated.js): on the device when it is in the
// collection, for the session otherwise. Reopening a document does not run the model again.
const state = reactive({ status: 'idle', text: '', error: '', download: null })

const LABELS = {
  preparing: 'Preparando o modelo (só na primeira vez)…',
  reading: 'Lendo o README…',
  writing: 'Escrevendo o resumo…',
  done: 'Resumo gerado no aparelho',
  error: 'Resumo indisponível',
}
const label = computed(() =>
  state.status === 'downloading' ? downloadLabel(state.download) : LABELS[state.status],
)

async function run() {
  if (!props.source) return
  const target = props.repo
  const { key, html } = props.source
  const isCurrent = () => props.source?.key === key
  Object.assign(state, { status: 'reading', text: '', error: '' })
  try {
    const summary = await summarize(target, html, {
      onStatus: (status, download) => isCurrent() && Object.assign(state, { status, download }),
      onToken: (partial) => isCurrent() && (state.text = partial),
    })
    if (!isCurrent() || summary === null) return
    saveSummary(target.id, key, summary)
    Object.assign(state, { status: 'done', text: summary })
  } catch (error) {
    if (!isCurrent()) return
    console.error(error)
    Object.assign(state, {
      status: 'error',
      error:
        error.name === 'UnusableSummaryError'
          ? error.message
          : 'Não foi possível gerar o resumo neste aparelho.',
    })
  }
}

// A new document (another project, or a link followed) stops the summary in progress.
// While a document loads (source null) there is nothing to summarize yet.
const sourceKey = computed(() => props.source?.key ?? `loading:${props.repo.id}`)

watch(
  sourceKey,
  (key) => {
    stopSummary()
    const cached = props.source && savedSummary(props.repo.id, key)
    Object.assign(
      state,
      cached
        ? { status: 'done', text: cached, error: '' }
        : { status: 'idle', text: '', error: '' },
    )
  },
  { immediate: true },
)

onBeforeUnmount(stopSummary)
</script>

<style scoped>
.readme-summary {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.readme-summary p {
  margin: 0;
}

.summary-button {
  align-self: flex-start;
}

.summary-button:disabled {
  opacity: 0.5;
  cursor: default;
}

.summary-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--explore);
}

.summary-text {
  font-size: 16px;
  line-height: 1.6;
  color: var(--body-text);
  padding-left: 12px;
  border-left: 2px solid var(--explore);
}

.summary-error {
  font-size: 15px;
  color: var(--muted);
}

.summary-retry {
  margin-left: 6px;
  border: 0;
  background: none;
  padding: 0;
  font: inherit;
  font-weight: 600;
  color: var(--accent-text);
  cursor: pointer;
}

.summary-skeleton {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>

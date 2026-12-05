<template>
  <q-dialog
    v-model="open"
    class="garimpo-dialog"
    :position="isPhone ? 'bottom' : 'standard'"
    @before-show="startDraft"
  >
    <div v-if="draft" class="sheet filter-sheet" aria-labelledby="filter-title">
      <header class="sheet-header">
        <h2 id="filter-title">Filtro de busca</h2>
        <button class="icon-button" aria-label="Fechar" @click="open = false">
          <AppIcon name="close" />
        </button>
      </header>

      <div class="sheet-body filter-body">
        <section>
          <h3>Meus interesses</h3>
          <p class="filter-hint">
            Vêm dos tópicos dos projetos com Super Match. Toque para ligar ou desligar, ou no × para
            excluir.
          </p>
          <div v-if="draftInterests.length" class="chip-group">
            <span v-for="item in draftInterests" :key="item.topic" class="chip-pair">
              <button
                type="button"
                class="chip"
                :aria-pressed="item.enabled"
                @click="toggleInterest(item.topic)"
              >
                {{ item.topic }}<small v-if="item.count > 1">{{ item.count }}</small>
              </button>
              <button
                type="button"
                class="chip-remove"
                :aria-label="`Excluir ${item.topic}`"
                @click="removeInterest(item)"
              >
                <AppIcon name="close" />
              </button>
            </span>
          </div>
          <p v-else class="filter-empty">
            Nenhum interesse ainda. Dê Super Match em um projeto e os tópicos dele aparecem aqui.
          </p>

          <form class="interest-form" @submit.prevent="addInterest">
            <input
              v-model="newTopic"
              type="text"
              placeholder="Adicionar tópico (ex.: rust)"
              maxlength="50"
              autocomplete="off"
              autocapitalize="none"
              spellcheck="false"
              aria-label="Adicionar tópico de interesse"
            />
            <button class="icon-button" aria-label="Adicionar interesse">
              <AppIcon name="plus" />
            </button>
          </form>

          <label v-if="draftInterests.some((i) => i.enabled)" class="switch-row">
            <span>
              <strong>Misturar com descobertas gerais</strong>
              <small>Parte dos projetos fica fora dos seus interesses.</small>
            </span>
            <input v-model="draft.filters.general" type="checkbox" role="switch" />
          </label>
        </section>

        <section>
          <div class="stars-head">
            <h3>Estrelas</h3>
            <span class="stars-value mono">{{ starLabel }}</span>
          </div>
          <div class="stars-slider">
            <q-range
              v-model="starPositions"
              class="stars-range"
              :min="0"
              :max="TRACK_STEPS"
              :step="1"
              label
              :left-label-value="formatStars(draft.filters.stars.min)"
              :right-label-value="rightLabel"
              aria-label="Faixa de estrelas"
            />
            <div class="stars-ticks mono" aria-hidden="true">
              <span
                v-for="tick in ticks"
                :key="tick.stars"
                :style="{ left: `${(tick.position / TRACK_STEPS) * 100}%` }"
                >{{ tick.label }}</span
              >
            </div>
          </div>
        </section>

        <section>
          <h3>Prioridades</h3>
          <div class="chip-group">
            <button
              v-for="priority in PRIORITIES"
              :key="priority"
              type="button"
              class="chip"
              :aria-pressed="draft.filters.priorities.includes(priority)"
              @click="draft.filters.priorities = toggleIn(draft.filters.priorities, priority)"
            >
              {{ PRIORITY_LABELS[priority] }}
            </button>
          </div>
        </section>

        <details class="advanced">
          <summary>Avançado</summary>
          <div class="advanced-row">
            <span>
              <strong>Restaurar padrão</strong>
              <small>Volta estrelas, prioridades e interesses desligados ao início.</small>
            </span>
            <button class="secondary-button" @click="resetDraft">Restaurar</button>
          </div>
          <div class="advanced-row">
            <span>
              <strong>Limpar Passei</strong>
              <small>{{ passedHint }}</small>
            </span>
            <button class="secondary-button" :disabled="!passedCount" @click="clearPassed">
              Limpar
            </button>
          </div>
        </details>
      </div>

      <footer class="sheet-actions">
        <button class="primary-button" @click="apply">Aplicar</button>
      </footer>
    </div>
  </q-dialog>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useQuasar } from 'quasar'
import AppIcon from './AppIcon.vue'
import { buildInterests, normalizeTopic } from '@/services/interests.js'
import { DEFAULT_FILTERS, PRIORITIES, PRIORITY_LABELS } from '@/services/search-plan.js'
import {
  TRACK_STEPS,
  formatStarRange,
  formatStars,
  positionToStars,
  starsToPosition,
  trackMax,
} from '@/services/star-scale.js'
import { cachedTopStars, refreshTopStars } from '@/services/top-stars.js'
import { useGarimpoStore } from '@/stores/garimpo-store.js'

const open = defineModel({ type: Boolean, default: false })
const emit = defineEmits(['applied', 'passed-cleared'])

const $q = useQuasar()
const garimpo = useGarimpoStore()
const draft = ref(null)
const newTopic = ref('')
const isPhone = computed(() => $q.screen.width < 768)

const draftInterests = computed(() =>
  draft.value ? buildInterests(garimpo.decisions, draft.value) : [],
)

// Star slider: logarithmic track (star-scale.js) up to the most starred project + 100k.
const ceiling = ref(trackMax(cachedTopStars()))
const starPositions = computed({
  get: () => ({
    min: starsToPosition(draft.value.filters.stars.min, ceiling.value),
    max: starsToPosition(draft.value.filters.stars.max ?? ceiling.value, ceiling.value),
  }),
  set: ({ min, max }) => {
    draft.value.filters.stars = {
      min: positionToStars(min, ceiling.value),
      // the right end of the track means "no upper limit"
      max: max >= TRACK_STEPS ? null : positionToStars(max, ceiling.value),
    }
  },
})
const starLabel = computed(() => formatStarRange(draft.value.filters.stars, ceiling.value))
const rightLabel = computed(() => {
  const { max } = draft.value.filters.stars
  return max == null ? `${formatStars(ceiling.value)}+` : formatStars(max)
})
const ticks = computed(() =>
  [0, 100, 1000, 10000, ceiling.value].map((stars) => ({
    stars,
    label: formatStars(stars),
    position: starsToPosition(stars, ceiling.value),
  })),
)

function startDraft() {
  refreshTopStars().then((top) => (ceiling.value = trackMax(top)))
  draft.value = {
    filters: structuredClone(garimpo.filters),
    manual: [...garimpo.interestPrefs.manual],
    disabled: [...garimpo.interestPrefs.disabled],
    removed: [...garimpo.interestPrefs.removed],
  }
  newTopic.value = ''
  cleared.value = 0
}

// At least one priority must stay selected, or no query can be built.
function toggleIn(list, value) {
  if (!list.includes(value)) return [...list, value]
  return list.length > 1 ? list.filter((x) => x !== value) : list
}

function toggleInterest(topic) {
  const d = draft.value
  d.disabled = d.disabled.includes(topic)
    ? d.disabled.filter((x) => x !== topic)
    : [...d.disabled, topic]
}

// Typed-in topics are simply dropped; Super Match topics go to `removed`, or they
// would come right back from the collection.
function removeInterest(item) {
  const d = draft.value
  d.manual = d.manual.filter((x) => x !== item.topic)
  d.disabled = d.disabled.filter((x) => x !== item.topic)
  if (!item.manual && !d.removed.includes(item.topic)) d.removed.push(item.topic)
}

function addInterest() {
  const topic = normalizeTopic(newTopic.value)
  newTopic.value = ''
  if (!topic) return
  const d = draft.value
  d.disabled = d.disabled.filter((x) => x !== topic)
  d.removed = d.removed.filter((x) => x !== topic)
  if (!garimpo.superMatchTopics.has(topic) && !d.manual.includes(topic)) d.manual.push(topic)
}

function resetDraft() {
  draft.value.filters = structuredClone(DEFAULT_FILTERS)
  draft.value.disabled = []
}

const passedCount = computed(
  () => Object.values(garimpo.decisions).filter((saved) => saved.decision === 'disliked').length,
)
const cleared = ref(0)
const passedHint = computed(() => {
  if (cleared.value)
    return `${cleared.value} ${cleared.value === 1 ? 'projeto voltou' : 'projetos voltaram'} para a busca.`
  if (!passedCount.value) return 'Nenhum projeto passado.'
  return `${passedCount.value} ${passedCount.value === 1 ? 'projeto passado volta' : 'projetos passados voltam'} a aparecer na busca.`
})

// Takes effect right away, without Aplicar: it does not change the filters.
function clearPassed() {
  cleared.value = garimpo.clearPassed()
  emit('passed-cleared')
}

function apply() {
  garimpo.saveSearchSettings(draft.value)
  open.value = false
  emit('applied')
}
</script>

<style scoped>
.stars-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.stars-value {
  font-size: 14px;
  color: var(--accent-text);
}

.stars-slider {
  /* room for the thumbs at both ends, without widening the sheet */
  padding: 4px 10px 0;
}

.stars-range {
  color: var(--purple);
}

.stars-range :deep(.q-slider__thumb),
.stars-range :deep(.q-slider__selection) {
  color: var(--purple);
  background: var(--purple);
}

.stars-range :deep(.q-slider__thumb) {
  background: none;
}

.stars-range :deep(.q-slider__track) {
  background: var(--line-strong);
}

.stars-range :deep(.q-slider__text-container) {
  background: var(--purple);
}

.stars-range :deep(.q-slider__text) {
  color: var(--amber);
  font: 600 12px var(--font-mono);
}

.stars-ticks {
  position: relative;
  height: 18px;
  font-size: 11px;
  color: var(--sand);
}

.stars-ticks span {
  position: absolute;
  transform: translateX(-50%);
  white-space: nowrap;
}

.stars-ticks span:first-child {
  transform: none;
}

.stars-ticks span:last-child {
  transform: translateX(-100%);
}

/* Hidden under "Avançado": actions that are rarely needed. */
.advanced {
  border-top: 1px solid var(--line);
  padding-top: 14px;
}

.advanced summary {
  font-size: 15px;
  font-weight: 600;
  color: var(--muted);
  cursor: pointer;
}

.advanced-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 14px;
}

.advanced-row span {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.advanced-row strong {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}

.advanced-row small {
  font-size: 13px;
  color: var(--muted);
}

.advanced-row .secondary-button {
  flex: none;
}

/* Phone: full-width bottom sheet (Quasar caps minimized dialogs at 560px). */
.filter-sheet {
  width: 100vw;
  max-width: 100vw;
  max-height: 92dvh;
}

.filter-sheet .sheet-actions {
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
}

.filter-body {
  display: flex;
  flex-direction: column;
  gap: 26px;
}

h3 {
  margin: 0 0 6px;
  font-size: 18px;
  color: var(--text);
}

.filter-hint,
.filter-empty {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--muted);
}

.filter-empty {
  margin: 0;
}

.chip-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

h3 + .chip-group {
  margin-top: 10px;
}

.chip-pair {
  display: inline-flex;
  align-items: center;
}

.chip-pair .chip {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.chip-pair .chip[aria-pressed='true'] + .chip-remove {
  background: var(--purple);
  border-color: var(--purple);
  color: var(--amber);
}

.chip-remove {
  display: grid;
  place-items: center;
  min-height: 42px;
  width: 38px;
  border: 1.5px solid var(--line-strong);
  border-left: 0;
  border-radius: 0 999px 999px 0;
  background: var(--surface2);
  color: var(--muted);
  font-size: 15px;
  cursor: pointer;
}

.interest-form {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}

.interest-form input {
  flex: 1;
  min-width: 0;
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--line-strong);
  background: var(--surface);
  color: var(--text);
  font: 400 16px var(--font-body);
}

.interest-form input::placeholder {
  color: var(--muted);
}

.interest-form .icon-button {
  width: 44px;
  height: 44px;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 18px;
  padding: 14px;
  border-radius: 12px;
  background: var(--surface2);
  cursor: pointer;
}

.switch-row span {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.switch-row strong {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}

.switch-row small {
  font-size: 13px;
  color: var(--muted);
}

.switch-row input {
  appearance: none;
  flex: none;
  position: relative;
  width: 50px;
  height: 30px;
  margin: 0;
  border-radius: 15px;
  background: var(--line-strong);
  cursor: pointer;
  transition: background 0.2s;
}

.switch-row input::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--surface);
  box-shadow: 0 1px 3px #0005;
  transition: transform 0.2s;
}

.switch-row input:checked {
  background: var(--purple);
}

.switch-row input:checked::after {
  transform: translateX(20px);
  background: var(--amber);
}

@media (min-width: 768px) {
  .filter-sheet {
    width: min(620px, calc(100vw - 48px));
    max-width: none;
    max-height: 88vh;
  }
}
</style>

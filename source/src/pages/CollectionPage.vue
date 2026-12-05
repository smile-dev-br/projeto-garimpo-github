<template>
  <q-page class="collection-page">
    <div class="collection-header">
      <h1>Minha coleção</h1>
      <div class="collection-tools">
        <button
          class="icon-button"
          aria-label="Exportar matchs"
          title="Exportar matchs (.gmatch)"
          @click="exportMatches"
        >
          <AppIcon name="download" />
        </button>
        <label class="icon-button" aria-label="Importar matchs" title="Importar matchs (.gmatch)">
          <AppIcon name="upload" />
          <input type="file" :accept="matchFileAccept()" hidden @change="importMatches" />
        </label>
      </div>
    </div>

    <div
      v-if="garimpo.collection.length"
      class="collection-filter"
      role="group"
      aria-label="Mostrar"
    >
      <button
        v-for="option in filterOptions"
        :key="option.value"
        type="button"
        :class="['chip', option.value]"
        :aria-pressed="filter === option.value"
        @click="filter = option.value"
      >
        <AppIcon v-if="option.value === 'super'" name="star" solid />{{ option.label
        }}<small>{{ option.count }}</small>
      </button>
    </div>

    <div v-if="visible.length" class="collection-grid">
      <article
        v-for="(repo, i) in visible"
        :key="repo.id"
        :class="['mini-card', { super: repo.decision === 'super_matched' }]"
        :style="{ '--i': Math.min(i, 8) }"
      >
        <span v-if="repo.decision === 'super_matched'" class="super-badge mono"
          ><AppIcon name="star" solid />SUPER</span
        >
        <span class="mini-owner">{{ repo.owner?.login }}</span>
        <h3>{{ repo.name }}</h3>
        <p>{{ repo.description || 'Sem descrição.' }}</p>
        <div class="mini-meta mono">
          <span
            ><AppIcon name="star" :solid="repo.decision === 'super_matched'" />{{
              formatNumber(repo.stargazers_count)
            }}</span
          >
          <span v-if="repo.language">{{ repo.language }}</span>
        </div>
        <div class="mini-actions">
          <button @click="details.show(repo)">Ver detalhes <AppIcon name="external" /></button>
          <button class="remove" @click="garimpo.removeDecision(repo.id)">
            <AppIcon name="trash" />Remover
          </button>
        </div>
      </article>
    </div>

    <p v-else-if="garimpo.collection.length" class="collection-filter-empty">
      {{ filter === 'super' ? 'Nenhum Super Match ainda.' : 'Nenhum Match comum ainda.' }}
    </p>

    <div v-else class="collection-empty">
      <AppIcon name="flame" class="empty-symbol" />
      <h2>Sua coleção começa aqui.</h2>
      <p>Dê Match nos projetos que chamarem sua atenção.</p>
      <router-link to="/" class="primary-button">Descobrir projetos</router-link>
    </div>

    <section class="memory-section">
      <h2>Memória do app</h2>
      <p>
        Apaga a coleção, os interesses, os filtros e o histórico de projetos já vistos neste
        aparelho. Exporte seus matchs antes se quiser guardá-los.
      </p>
      <button class="secondary-button danger" @click="confirmClear = true">
        <AppIcon name="trash" />Limpar memória
      </button>
    </section>

    <q-dialog v-model="confirmClear" class="garimpo-dialog">
      <div class="sheet confirm-sheet" role="alertdialog" aria-labelledby="confirm-title">
        <header class="sheet-header">
          <h2 id="confirm-title">Limpar memória?</h2>
        </header>
        <div class="sheet-body">
          <p>
            Isso apaga {{ garimpo.collectionCount }}
            {{ garimpo.collectionCount === 1 ? 'projeto' : 'projetos' }} da coleção, todos os
            interesses e filtros, e o histórico de projetos já vistos. Não dá para desfazer.
          </p>
        </div>
        <footer class="sheet-actions">
          <button class="secondary-button" @click="confirmClear = false">Cancelar</button>
          <button class="primary-button danger-fill" @click="clearMemory">Limpar tudo</button>
        </footer>
      </div>
    </q-dialog>
  </q-page>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useQuasar } from 'quasar'
import AppIcon from '@/components/AppIcon.vue'
import { clearReadmeCache, formatNumber } from '@/services/github-api.js'
import { matchFileAccept, saveMatchFile } from '@/services/match-file.js'
import { useDetailsStore } from '@/stores/details-store.js'
import { useDiscoveryStore } from '@/stores/discovery-store.js'
import { useGarimpoStore } from '@/stores/garimpo-store.js'

const $q = useQuasar()
const garimpo = useGarimpoStore()
const details = useDetailsStore()
const discovery = useDiscoveryStore()
const confirmClear = ref(false)

// Todos · Super · Match. Kept while the page is open; the order stays newest first.
const filter = ref('all')
const superCount = computed(
  () => garimpo.collection.filter((r) => r.decision === 'super_matched').length,
)
const filterOptions = computed(() => [
  { value: 'all', label: 'Todos', count: garimpo.collectionCount },
  { value: 'super', label: 'Super', count: superCount.value },
  { value: 'matched', label: 'Match', count: garimpo.collectionCount - superCount.value },
])
const visible = computed(() => {
  if (filter.value === 'super')
    return garimpo.collection.filter((r) => r.decision === 'super_matched')
  if (filter.value === 'matched') return garimpo.collection.filter((r) => r.decision === 'matched')
  return garimpo.collection
})

function notify(message) {
  $q.notify({ message, classes: 'garimpo-toast', position: 'top', timeout: 4500 })
}

// Also drops the queued cards, so Discover starts over with the default filters.
function clearMemory() {
  garimpo.clearAll()
  discovery.applyFilters()
  clearReadmeCache()
  confirmClear.value = false
  notify('Memória limpa.')
}

async function exportMatches() {
  const content = garimpo.exportMatches()
  if (!content) {
    notify('Você ainda não tem matchs para exportar.')
    return
  }
  try {
    const { savedTo } = await saveMatchFile(content)
    if (savedTo) notify(`Matchs salvos em ${savedTo}.`)
  } catch (error) {
    console.error(error)
    notify('Não foi possível salvar os matchs.')
  }
}

async function importMatches(event) {
  const file = event.target.files[0]
  if (!file) return
  try {
    const { total, added } = garimpo.importMatches(await file.text())
    notify(
      added
        ? `${added} ${added === 1 ? 'match novo' : 'matchs novos'} na coleção (${total} no arquivo).`
        : `Os ${total} matchs do arquivo já estavam na coleção.`,
    )
  } catch (error) {
    notify(error.name === 'GmatchError' ? error.message : 'Não foi possível importar os matchs.')
  }
  event.target.value = ''
}
</script>

<style scoped>
.collection-page {
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 12px var(--gutter-r) calc(24px + env(safe-area-inset-bottom)) var(--gutter);
}

.collection-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 8px 0 18px;
}

.collection-header h1 {
  font-size: 28px;
  line-height: 1.2;
  letter-spacing: -0.5px;
  margin: 0;
  font-weight: 700;
}

.collection-tools {
  display: flex;
  gap: 8px;
}

.collection-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 0 16px;
}

.collection-filter .chip.super .icon {
  color: var(--super);
}

.collection-filter .chip.super[aria-pressed='true'] .icon {
  color: inherit;
}

.collection-filter-empty {
  color: var(--muted);
  font-size: 15px;
  margin: 24px 0;
}

.collection-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
}

.mini-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 16px 16px 12px 20px;
  min-width: 0;
  position: relative;
  overflow: hidden;
  animation: rise 0.54s ease-out backwards;
  animation-delay: calc(var(--i, 0) * 120ms);
}

.mini-card::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  background: var(--kente-vertical) 0 0 / 100% 64px repeat-y;
}

/* Super Match: gold border and a badge, in the same amber as the Super button. */
.mini-card.super {
  border: 1.5px solid var(--super);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--super) 18%, transparent);
}

.mini-card.super .mini-meta span:first-child {
  color: var(--super);
}

.super-badge {
  position: absolute;
  top: 12px;
  right: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px 3px;
  border-radius: 999px;
  background: var(--super);
  color: var(--surface);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.super-badge .icon {
  width: 12px;
  height: 12px;
}

.mini-card.super .mini-owner {
  display: block;
  padding-right: 76px;
}

.mini-owner {
  font-size: 14px;
  font-weight: 600;
  color: var(--gold-ink);
}

.mini-card h3 {
  font-size: 20px;
  line-height: 1.3;
  margin: 6px 0 4px;
  overflow-wrap: anywhere;
}

.mini-card p {
  font-size: 15px;
  color: var(--muted);
  line-height: 1.5;
  margin: 6px 0 12px;
}

.mini-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  color: var(--sand);
  font-size: 12px;
}

.mini-meta span,
.mini-actions button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.mini-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 10px;
  border-top: 1px solid var(--line);
  padding-top: 6px;
}

.mini-actions button {
  gap: 6px;
  background: none;
  border: 0;
  color: var(--accent-text);
  cursor: pointer;
  font: 500 14px var(--font-body);
  padding: 8px 0;
}

.mini-actions .remove {
  color: var(--muted);
}

.collection-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 70px 20px;
  color: var(--muted);
}

.collection-empty h2 {
  color: var(--text);
  font-size: 22px;
  margin: 18px 0 0;
}

.collection-empty p {
  font-size: 16px;
  margin: 8px 0 22px;
}

.collection-empty .primary-button {
  text-decoration: none;
}

.empty-symbol {
  font-size: 48px;
  color: var(--gold-ink);
}

.memory-section {
  margin-top: 40px;
  padding: 18px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--surface);
}

.memory-section h2 {
  margin: 0 0 6px;
  font-size: 18px;
  color: var(--text);
}

.memory-section p {
  margin: 0 0 14px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--muted);
}

.danger {
  color: var(--pass);
  border-color: var(--pass);
}

.danger-fill {
  background: var(--terracotta);
  color: #fffaf2;
}

.confirm-sheet {
  width: min(460px, calc(100vw - 32px));
}

.confirm-sheet p {
  margin: 0;
  font-size: 16px;
  line-height: 1.55;
  color: var(--body-text);
}

@media (min-width: 768px) {
  .collection-page {
    padding: 20px 24px 32px;
  }

  .collection-filter {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0 0 16px;
  }

  .collection-filter .chip.super .icon {
    color: var(--super);
  }

  .collection-filter .chip.super[aria-pressed='true'] .icon {
    color: inherit;
  }

  .collection-filter-empty {
    color: var(--muted);
    font-size: 15px;
    margin: 24px 0;
  }

  .collection-grid {
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 16px;
  }

  .mini-card {
    transition:
      transform 0.2s,
      box-shadow 0.2s;
  }

  .mini-card:hover {
    transform: scale(1.03);
    box-shadow: var(--shadow-float);
  }
}
</style>

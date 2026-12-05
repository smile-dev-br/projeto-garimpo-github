<template>
  <q-layout view="hHh lpR fFf">
    <q-header class="topbar">
      <router-link to="/" class="brand" aria-label="Garimpo Open Source: descobrir projetos">
        <BrandMark class="brand-mark" />
        <span>Garimpo <span class="gold-text brand-accent">Open Source</span></span>
      </router-link>

      <div class="topbar-actions">
        <button
          class="header-button"
          aria-label="Filtro de busca"
          title="Filtro de busca"
          @click="filterOpen = true"
        >
          <AppIcon name="sliders" />
          <span v-if="garimpo.hasCustomSearch" class="filter-dot" aria-hidden="true" />
        </button>
        <router-link
          to="/colecao"
          :class="['fire-button', { pulse: pulsing }]"
          active-class="active"
          aria-label="Minha coleção"
        >
          <AppIcon name="flame" />
          <span v-if="garimpo.collectionCount" class="count mono">{{
            garimpo.collectionCount
          }}</span>
        </router-link>
      </div>
    </q-header>

    <q-page-container>
      <router-view />
    </q-page-container>

    <ProjectDetailsDialog />
    <FilterSheet
      v-model="filterOpen"
      @applied="onFiltersApplied"
      @passed-cleared="discovery.applyFilters()"
    />
  </q-layout>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'
import BrandMark from '@/components/BrandMark.vue'
import FilterSheet from '@/components/FilterSheet.vue'
import ProjectDetailsDialog from '@/components/ProjectDetailsDialog.vue'
import { useDiscoveryStore } from '@/stores/discovery-store.js'
import { useGarimpoStore } from '@/stores/garimpo-store.js'

const router = useRouter()
const garimpo = useGarimpoStore()
const discovery = useDiscoveryStore()
const filterOpen = ref(false)
const pulsing = ref(false)

// The flame pulses whenever something enters the collection.
watch(
  () => garimpo.collectionCount,
  (count, previous) => {
    if (count <= previous) return
    pulsing.value = false
    requestAnimationFrame(() => (pulsing.value = true))
  },
)

function onFiltersApplied() {
  discovery.applyFilters()
  router.push('/')
}
</script>

<style scoped>
.topbar {
  height: calc(58px + env(safe-area-inset-top));
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: env(safe-area-inset-top) var(--gutter-r) 0 var(--gutter);
  background: var(--topbar-bg);
  backdrop-filter: blur(16px);
  color: var(--text);
}

.topbar::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--kente) 0 0 / 64px 100% repeat-x;
  opacity: 0.8;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--text);
  font-weight: 700;
  font-size: 18px;
  text-decoration: none;
  letter-spacing: -0.2px;
  white-space: nowrap;
  min-width: 0;
  padding-top: 3px;
}

.brand > span {
  overflow: hidden;
  text-overflow: ellipsis;
}

.brand-accent {
  display: inline;
}

.brand-mark {
  flex: none;
  width: 30px;
  height: 30px;
  margin-top: -3px;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.header-button,
.fire-button {
  flex: none;
  position: relative;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  border: 1.5px solid transparent;
  background: none;
  cursor: pointer;
  text-decoration: none;
  transition:
    transform 0.2s,
    border-color 0.2s,
    background 0.2s;
}

.header-button {
  color: var(--text);
  font-size: 22px;
}

.fire-button {
  color: var(--fire);
  font-size: 24px;
}

.fire-button :deep(.icon) {
  fill: var(--fire-fill);
}

.fire-button.active {
  background: var(--surface2);
  border-color: var(--gold);
}

.fire-button.pulse :deep(.icon) {
  animation: pulse 0.6s ease-out;
}

.filter-dot {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--amber);
  box-shadow: 0 0 0 2px var(--bg);
}

.count {
  position: absolute;
  top: 2px;
  right: 0;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--amber);
  color: var(--obsidian);
  font-size: 10px;
  line-height: 18px;
  text-align: center;
}

@media (min-width: 768px) {
  .topbar {
    height: calc(66px + env(safe-area-inset-top));
    padding-left: max(24px, env(safe-area-inset-left));
    padding-right: max(24px, env(safe-area-inset-right));
  }

  .brand {
    font-size: 21px;
  }

  .brand-mark {
    width: 34px;
    height: 34px;
  }

  .header-button:hover,
  .fire-button:hover {
    transform: scale(1.03);
  }
}

@media (max-width: 380px) {
  .brand {
    font-size: 15px;
  }
}
</style>

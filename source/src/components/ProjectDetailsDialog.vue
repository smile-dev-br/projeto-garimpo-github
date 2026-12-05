<template>
  <q-dialog
    v-model="details.open"
    class="garimpo-dialog"
    :maximized="isPhone"
    transition-show="slide-up"
    transition-hide="slide-down"
  >
    <div v-if="repo" class="sheet details-sheet">
      <header class="sheet-header details-header">
        <div class="details-title">
          <p class="details-owner gold-text">{{ repo.owner?.login }}</p>
          <h2>{{ repo.name }}</h2>
        </div>
        <button class="icon-button" aria-label="Fechar" @click="details.close()">
          <AppIcon name="close" />
        </button>
      </header>

      <div ref="bodyEl" class="sheet-body" @click="onBodyClick">
        <section class="details-summary">
          <p class="details-description">
            {{ repo.description || 'Este repositório não possui descrição.' }}
          </p>
          <ReadmeSummary v-if="summaryAvailable" :repo="repo" :source="summarySource" />
          <p class="details-meta mono">
            <span><AppIcon name="star" />{{ formatNumber(repo.stargazers_count) }}</span>
            <span v-if="repo.forks_count != null"
              ><AppIcon name="fork" />{{ formatNumber(repo.forks_count) }}</span
            >
            <span v-if="repo.updated_at"
              ><AppIcon name="clock" />{{ timeAgo(repo.updated_at) }}</span
            >
            <span v-if="repo.language">{{ repo.language }}</span>
            <span v-if="repo.license?.spdx_id">{{ repo.license.spdx_id }}</span>
          </p>
          <p class="details-links">
            <a
              v-for="link in links"
              :key="link.label"
              :href="link.href"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ link.label }} <AppIcon name="external" />
            </a>
          </p>
          <div v-if="repo.topics?.length" class="topics">
            <span v-for="topic in repo.topics" :key="topic" class="topic">{{ topic }}</span>
          </div>
        </section>

        <nav v-if="currentDoc" class="doc-bar" aria-label="Documento aberto">
          <button class="doc-back" @click="goBack"><AppIcon name="back" />Voltar</button>
          <a class="doc-path mono" :href="currentDocUrl" target="_blank" rel="noopener noreferrer">
            {{ currentDocLabel }}
          </a>
        </nav>

        <div
          v-if="readme.status === 'loading'"
          class="details-skeleton"
          aria-label="Carregando documento"
        >
          <div class="skeleton sk-line title" />
          <div class="skeleton sk-line" />
          <div class="skeleton sk-line" />
          <div class="skeleton sk-line mid" />
          <div class="skeleton sk-line" />
          <div class="skeleton sk-line short" />
        </div>
        <p v-else-if="readme.status === 'error'" class="readme-error">{{ readme.error }}</p>
        <template v-else>
          <ReadmeTranslation
            v-if="translationAvailable"
            :repo-id="repo.id"
            :source="summarySource"
            :article="articleEl"
            :scroller="bodyEl"
          />
          <!-- eslint-disable-next-line vue/no-v-html -- sanitized by DOMPurify in renderReadme -->
          <article ref="articleEl" class="markdown" v-html="readme.html" />
        </template>
      </div>

      <ImageViewer :src="viewer.src" :alt="viewer.alt" @close="viewer.src = ''" />

      <footer class="sheet-actions">
        <button class="secondary-button reject" @click="decide('disliked')">
          <AppIcon name="x" />Passar
        </button>
        <button class="secondary-button super" @click="decide('super_matched')">
          <AppIcon name="star" solid />Super
        </button>
        <button class="primary-button" @click="decide('matched')">
          <AppIcon name="heart" solid />Match
        </button>
      </footer>
    </div>
  </q-dialog>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import AppIcon from './AppIcon.vue'
import ImageViewer from './ImageViewer.vue'
import ReadmeSummary from './ReadmeSummary.vue'
import ReadmeTranslation from './ReadmeTranslation.vue'
import {
  fetchReadmeHtml,
  fetchRepoById,
  fetchRepoDocHtml,
  formatNumber,
  timeAgo,
} from '@/services/github-api.js'
import {
  anchorTargetId,
  docPath,
  opensInViewer,
  parseRepoLink,
  readmeErrorMessage,
  renderReadme,
} from '@/services/readme.js'
import { isSummaryAvailable } from '@/services/summarizer.js'
import { isTranslationAvailable } from '@/services/translator.js'
import { useDetailsStore } from '@/stores/details-store.js'
import { useGarimpoStore } from '@/stores/garimpo-store.js'

const $q = useQuasar()
const details = useDetailsStore()
const garimpo = useGarimpoStore()
const bodyEl = ref(null)
const articleEl = ref(null)
// The document on screen: the project's README, or another document of the repository
// opened from one of its links. raw is GitHub's HTML, which the summary reads.
const readme = reactive({ status: 'idle', html: '', raw: '', error: '' })
// The README image open full screen, if any.
const viewer = reactive({ src: '', alt: '' })

// A saved match is only a summary; the full project (forks, license, dates) is fetched by
// id and merged in. Without API quota the sheet just shows what was saved.
const fetched = ref(null)
const repo = computed(() =>
  fetched.value && fetched.value.id === details.repo?.id
    ? { ...details.repo, ...fetched.value }
    : details.repo,
)

async function completeRepo(target) {
  if (target.forks_count != null) return
  try {
    const full = await fetchRepoById(target.id)
    if (details.repo?.id === target.id) fetched.value = full
  } catch {
    // keep the summary
  }
}
const isPhone = computed(() => $q.screen.width < 768)
const summaryAvailable = isSummaryAvailable()
const translationAvailable = isTranslationAvailable()
const links = computed(() => [
  { label: 'Abrir no GitHub', href: repo.value.html_url },
  { label: 'Issues', href: `${repo.value.html_url}/issues` },
  { label: 'Releases', href: `${repo.value.html_url}/releases` },
])

// Documents opened from links, in order; empty means the project's README is on screen.
// Each entry remembers where the sheet was scrolled, so "Voltar" returns to that spot.
//   { path, ref, dir, scrollTop }
const docStack = ref([])
const currentDoc = computed(() => docStack.value.at(-1) ?? null)
// The README's own path, so a link back to it returns home instead of stacking a copy.
const readmePath = ref('')
// Where the README was scrolled when the first document was opened from it.
let homeScroll = 0

const currentDocLabel = computed(() => {
  const doc = currentDoc.value
  return doc && (doc.dir ? `${doc.path}/` : doc.path)
})
const currentDocUrl = computed(() => {
  const doc = currentDoc.value
  return doc && `${repo.value.html_url}/${doc.dir ? 'tree' : 'blob'}/${doc.ref}/${doc.path}`
})

// The document on screen, for the summary and the translation.
const summarySource = computed(() => {
  if (readme.status !== 'ready') return null
  const doc = currentDoc.value
  const key = doc ? `${details.repo.id}:${doc.ref}:${currentDocLabel.value}` : details.repo.id
  return { key: String(key), html: readme.raw }
})

let loadToken = 0

// Loads what the top of docStack points to (the README when it is empty).
async function loadCurrent() {
  const target = details.repo
  const doc = currentDoc.value
  const token = ++loadToken
  Object.assign(readme, { status: 'loading', html: '', raw: '', error: '' })
  try {
    const raw = doc
      ? await fetchRepoDocHtml(target.owner.login, target.name, doc)
      : await fetchReadmeHtml(target.owner.login, target.name)
    if (token !== loadToken) return false
    if (!doc) readmePath.value = docPath(raw) || 'README.md'
    Object.assign(readme, { status: 'ready', html: renderReadme(target, raw), raw })
  } catch (error) {
    if (token !== loadToken) return false
    Object.assign(readme, { status: 'error', error: readmeErrorMessage(error, { doc: !!doc }) })
  }
  await nextTick()
  return true
}

function scrollBody(top) {
  if (bodyEl.value) bodyEl.value.scrollTop = top
}

function scrollToAnchor(anchor, behavior = 'smooth') {
  const id = anchorTargetId(anchor)
  bodyEl.value
    ?.querySelector(`[id="${CSS.escape(id)}"]`)
    ?.scrollIntoView({ behavior, block: 'start' })
}

watch(
  () => [details.open, details.repo?.id],
  async ([open]) => {
    if (!open || !details.repo) return
    docStack.value = []
    readmePath.value = ''
    viewer.src = ''
    completeRepo(details.repo)
    loadCurrent()
    await nextTick()
    scrollBody(0)
  },
)

// A document of this repository opens here, with "Voltar" to come back; links to the
// README itself return home.
async function openDoc(target) {
  const isReadme =
    target.path === '' ||
    (!target.dir && target.path.toLowerCase() === readmePath.value.toLowerCase())
  const doc = currentDoc.value
  const isCurrent = isReadme ? !doc : doc?.path === target.path

  if (isCurrent) {
    if (target.hash) scrollToAnchor(target.hash)
    return
  }
  if (isReadme) {
    docStack.value = []
  } else {
    const scrollTop = bodyEl.value?.scrollTop ?? 0
    if (doc) doc.scrollTop = scrollTop
    else homeScroll = scrollTop
    docStack.value = [...docStack.value, { path: target.path, ref: target.ref, dir: target.dir }]
  }
  // Starting from the top shows "Voltar" and the summary button for the new document.
  scrollBody(0)
  if ((await loadCurrent()) && target.hash) scrollToAnchor(target.hash, 'auto')
}

async function goBack() {
  docStack.value = docStack.value.slice(0, -1)
  const top = currentDoc.value ? (currentDoc.value.scrollTop ?? 0) : homeScroll
  scrollBody(0)
  if (await loadCurrent()) scrollBody(top)
}

function onBodyClick(event) {
  // Images open full screen, unless they link somewhere else (a badge, a logo).
  const img = event.target.closest('.markdown img')
  if (img && opensInViewer(img)) {
    event.preventDefault()
    Object.assign(viewer, { src: img.currentSrc || img.src, alt: img.alt })
    return
  }
  // In-document links like #thanks scroll inside the sheet instead of changing the route.
  const anchor = event.target.closest('a[data-anchor]')
  if (anchor) {
    event.preventDefault()
    scrollToAnchor(anchor.dataset.anchor)
    return
  }
  // Links to this repository's own documents open here; everything else opens outside.
  const link = event.target.closest('.markdown a[href]')
  const target = link && parseRepoLink(details.repo, link.href)
  if (!target) return
  event.preventDefault()
  openDoc(target)
}

function decide(decision) {
  const target = repo.value
  garimpo.saveDecision(target, decision)
  details.markDecided(target, decision)
  details.close()
}
</script>

<style scoped>
.details-sheet {
  height: 100%;
}

.details-header {
  padding-top: calc(14px + env(safe-area-inset-top));
}

.details-title {
  min-width: 0;
}

.details-owner {
  margin: 0 0 2px;
  font-size: 14px;
  font-weight: 600;
}

.details-summary {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 20px;
  margin-bottom: 22px;
  border-bottom: 1px solid var(--line);
}

.details-summary p {
  margin: 0;
}

.details-description {
  font-size: 17px;
  line-height: 1.55;
  color: var(--body-text);
}

.details-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 13px;
  color: var(--sand);
}

.details-meta span,
.details-links a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.details-meta .icon {
  color: var(--gold-ink);
}

.details-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
  font-size: 15px;
}

.details-links a {
  gap: 4px;
  color: var(--accent-text);
  text-decoration: none;
  font-weight: 600;
}

/* Stays at the top of the sheet while a linked document is read, so the way back is
   always one tap away. Negative top margin cancels the body's top padding when stuck. */
.doc-bar {
  position: sticky;
  top: -18px;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 20px;
  padding: 10px 0;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}

.doc-back {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: 1px solid var(--line-strong);
  border-radius: 10px;
  background: var(--surface2);
  color: var(--text);
  font: 600 15px/1 var(--font-body);
  cursor: pointer;
}

.doc-path {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--accent-text);
  text-decoration: none;
}

.details-skeleton {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.readme-error {
  color: var(--muted);
  text-align: center;
  padding: 30px 10px;
  font-size: 15px;
}

.reject {
  color: var(--pass);
}

.super {
  color: var(--super);
}

@media (min-width: 768px) {
  .details-sheet {
    width: min(880px, calc(100vw - 48px));
    max-width: none;
    height: min(90vh, 1100px);
  }

  .details-header {
    padding-top: 18px;
  }
}
</style>

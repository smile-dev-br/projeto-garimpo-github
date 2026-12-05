<template>
  <article class="project-card" aria-live="polite">
    <div class="card-cover" :style="coverShift">
      <span v-if="repo._reason" class="reason-pill">
        <AppIcon name="sparkles" solid />{{ repo._reason }}
      </span>
      <span class="language-pill">{{ repo.language || 'Open source' }}</span>
      <div class="owner-avatar">
        <img v-if="repo.owner?.avatar_url" :src="repo.owner.avatar_url" alt="" />
        <template v-else>{{ initials }}</template>
      </div>
    </div>

    <div class="card-content">
      <div class="card-heading">
        <div>
          <p class="owner-name gold-text">{{ repo.owner?.login || 'Comunidade' }}</p>
          <h2>{{ repo.name }}</h2>
        </div>
        <a
          class="external-link"
          :href="repo.html_url"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir repositório no GitHub"
        >
          <AppIcon name="external" />
        </a>
      </div>

      <p class="description">{{ repo.description || 'Este repositório não possui descrição.' }}</p>

      <div v-if="topics.length" class="topics card-topics">
        <span v-for="topic in topics" :key="topic" class="topic">{{ topic }}</span>
      </div>

      <div class="metrics">
        <div>
          <AppIcon name="star" class="metric-icon star" />
          <strong>{{ formatNumber(repo.stargazers_count) }}</strong
          ><small>stars</small>
        </div>
        <div>
          <AppIcon name="fork" class="metric-icon" />
          <strong>{{ formatNumber(repo.forks_count) }}</strong
          ><small>forks</small>
        </div>
        <div>
          <AppIcon name="clock" class="metric-icon" />
          <strong>{{ timeAgo(repo.updated_at) }}</strong
          ><small>atualizado</small>
        </div>
      </div>

      <p class="card-footer mono">{{ license }}</p>
    </div>

    <div v-if="stamp" :class="['swipe-stamp', stamp]">{{ STAMP_LABELS[stamp] }}</div>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import AppIcon from './AppIcon.vue'
import { formatNumber, timeAgo } from '@/services/github-api.js'

const STAMP_LABELS = { like: 'MATCH', super: 'SUPER MATCH', dislike: 'PASS' }

const props = defineProps({
  repo: { type: Object, required: true },
  stamp: { type: String, default: null },
})

const topics = computed(() => (props.repo.topics || []).slice(0, 5))
const initials = computed(() => (props.repo.owner?.login || 'GH').slice(0, 2).toUpperCase())
const license = computed(() =>
  props.repo.license?.spdx_id ? `Licença ${props.repo.license.spdx_id}` : 'Licença não informada',
)
// Each repo gets a slightly different cut of the kente weave.
const coverShift = computed(() => ({
  '--kente-x': `${(props.repo.id % 9) * 13}px`,
  '--kente-y': `${(props.repo.id % 11) * 7}px`,
}))
</script>

<style scoped>
.project-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  min-height: 0;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 20px;
  overflow: hidden;
  position: relative;
  box-shadow: var(--shadow-card);
  touch-action: none;
  user-select: none;
  cursor: grab;
  animation: rise 0.54s ease-out;
}

.card-cover {
  flex: none;
  height: clamp(110px, 20dvh, 170px);
  position: relative;
  background:
    linear-gradient(
      180deg,
      transparent 35%,
      color-mix(in srgb, var(--surface) 93%, transparent) 100%
    ),
    repeating-linear-gradient(
      90deg,
      transparent 0 34px,
      #0e0c0b 34px 38px,
      #e6a81755 38px 46px,
      #0e0c0b 46px 50px
    ),
    repeating-linear-gradient(
      0deg,
      #e6a817 0 14px,
      #0e0c0b 14px 17px,
      #c1440e 17px 29px,
      #0e0c0b 29px 32px,
      #014d4e 32px 48px,
      #0e0c0b 48px 51px,
      #6a0dad 51px 63px,
      #0e0c0b 63px 66px
    );
  background-position:
    0 0,
    var(--kente-x, 0) 0,
    0 var(--kente-y, 0);
}

/* Zigzag edge in the card colour, via mask so it follows the theme. */
.card-cover::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 8px;
  background: var(--surface);
  --zigzag: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='8'%3E%3Cpath d='M0 8 8 0 16 8Z'/%3E%3C/svg%3E");
  -webkit-mask: var(--zigzag) repeat-x left bottom / 16px 8px;
  mask: var(--zigzag) repeat-x left bottom / 16px 8px;
}

.language-pill,
.reason-pill {
  position: absolute;
  z-index: 1;
  top: 14px;
  font: 500 12px var(--font-mono);
  padding: 6px 11px;
  border-radius: 20px;
  color: var(--amber);
}

.language-pill {
  right: 14px;
  border: 1px solid #e6a81780;
  background: #0e0c0bd9;
}

.reason-pill {
  left: 14px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 55%;
  border: 1px solid var(--amber);
  background: #6a0dade6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.owner-avatar {
  position: absolute;
  z-index: 1;
  bottom: 2px;
  left: 18px;
  width: 64px;
  height: 64px;
  border: 3px solid var(--gold);
  border-radius: 16px;
  background: var(--purple);
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 20px;
  color: var(--amber);
  overflow: hidden;
  box-shadow: 0 0 0 3px var(--surface);
}

.owner-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}

.card-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 18px 18px 16px;
}

.card-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.owner-name {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 600;
}

.card-heading h2 {
  margin: 0;
  font-size: clamp(28px, 8vw, 36px);
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.6px;
  overflow-wrap: anywhere;
}

.external-link {
  flex: none;
  color: var(--accent-text);
  text-decoration: none;
  font-size: 20px;
  border: 1.5px solid var(--line-strong);
  border-radius: 12px;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
}

.description {
  font-size: 17px;
  line-height: 1.55;
  color: var(--body-text);
  margin: 14px 0 0;
  display: -webkit-box;
  -webkit-line-clamp: 6;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-topics {
  margin-top: 14px;
}

.metrics {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin-top: auto;
  padding: 14px 0 0;
  border-top: 1px solid var(--line);
}

.metrics > div {
  display: grid;
  grid-template-columns: 24px auto;
  align-items: center;
  column-gap: 6px;
}

.metric-icon {
  grid-row: span 2;
  color: var(--sand);
  font-size: 20px;
}

.metric-icon.star {
  color: var(--gold-ink);
}

.metrics strong {
  font: 500 17px var(--font-mono);
}

.metrics small {
  font-size: 12px;
  color: var(--muted);
}

.card-footer {
  color: var(--muted);
  font-size: 11px;
  margin: 12px 0 0;
}

.swipe-stamp {
  position: absolute;
  top: 44px;
  left: 20px;
  z-index: 3;
  transform: rotate(-14deg);
  font-size: 30px;
  font-weight: 700;
  letter-spacing: 1px;
  border: 4px solid currentColor;
  background: var(--stamp-bg);
  padding: 8px 14px 4px;
  border-radius: 12px;
  pointer-events: none;
}

.swipe-stamp.like {
  color: var(--like);
}

.swipe-stamp.super {
  color: var(--super);
}

.swipe-stamp.dislike {
  color: var(--pass);
}

@media (min-width: 768px) {
  .project-card {
    max-width: 560px;
    max-height: 720px;
  }
}
</style>

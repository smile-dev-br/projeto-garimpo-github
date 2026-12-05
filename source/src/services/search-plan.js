export const PRIORITIES = ['stars', 'forks', 'updated', 'created']
// Stars: an interval chosen on the slider (star-scale.js). max null = no upper limit.
export const DEFAULT_STARS = Object.freeze({ min: 0, max: null })
export const DEFAULT_FILTERS = Object.freeze({
  stars: DEFAULT_STARS,
  priorities: [...PRIORITIES],
  general: true,
})

export const PRIORITY_LABELS = {
  stars: 'Mais estrelas',
  forks: 'Mais forks',
  updated: 'Atualizados recentemente',
  created: 'Recém-criados (30 dias)',
}

// The four fixed ranges of older versions, converted to the interval they covered.
const OLD_RANGES = {
  few: [0, 999],
  mid: [1000, 49999],
  many: [50000, 149999],
  huge: [150000, null],
}

function starsFromOldRanges(ranges) {
  const picked = ranges.filter((r) => r in OLD_RANGES).map((r) => OLD_RANGES[r])
  if (!picked.length) return { ...DEFAULT_STARS }
  const min = Math.min(...picked.map(([lo]) => lo))
  const max = picked.some(([, hi]) => hi == null) ? null : Math.max(...picked.map(([, hi]) => hi))
  return { min, max }
}

function normalizeStars(stars, oldRanges) {
  if (!stars && Array.isArray(oldRanges)) return starsFromOldRanges(oldRanges)
  const min = Math.max(0, Math.floor(Number(stars?.min) || 0))
  const max = stars?.max == null ? null : Math.floor(Number(stars.max))
  if (max != null && (!Number.isFinite(max) || max < min)) return { min, max: null }
  return { min, max }
}

// Inside the chosen interval each query draws one of these bands, so a round mixes
// small and big projects (sorting the whole interval by stars would only bring giants).
const BAND_EDGES = [0, 1000, 10000, 100000, Infinity]

export function starBands({ min, max }) {
  const top = max ?? Infinity
  const bands = []
  for (let i = 0; i < BAND_EDGES.length - 1; i++) {
    const lo = Math.max(BAND_EDGES[i], min)
    const hi = Math.min(BAND_EDGES[i + 1] - 1, top)
    if (lo <= hi) bands.push(hi === Infinity ? `stars:>=${lo}` : `stars:${lo}..${hi}`)
  }
  return bands
}

// The search API cannot sort by creation date, so "created" means: born in the last
// 30 days, best starred first.
const PRIORITY_QUERY = {
  stars: { sort: 'stars' },
  forks: { sort: 'forks' },
  updated: { sort: 'updated' },
  created: { sort: 'stars', createdDays: 30 },
}
export const QUERIES_PER_ROUND = 3

// Older saves have no filters, and an empty selection would build no queries.
function pickValid(list, allowed, fallback) {
  const valid = (Array.isArray(list) ? list : []).filter((x) => allowed.includes(x))
  return valid.length ? valid : [...fallback]
}

export function normalizeFilters(filters = {}) {
  return {
    stars: normalizeStars(filters.stars, filters.ranges),
    priorities: pickValid(filters.priorities, PRIORITIES, DEFAULT_FILTERS.priorities),
    general: filters.general !== false,
  }
}

export function isDefaultFilters(filters) {
  const f = normalizeFilters(filters)
  return (
    f.general &&
    f.stars.min === 0 &&
    f.stars.max === null &&
    f.priorities.length === PRIORITIES.length
  )
}

function daysAgo(n, now) {
  return new Date(now - n * 86400000).toISOString().slice(0, 10)
}

// Topics shared by more Super Matches are drawn more often; each topic once per round.
export function drawTopics(interests, n, random = Math.random) {
  const pool = interests.map((i) => ({ topic: i.topic, weight: Math.max(1, i.count) }))
  const out = []
  while (out.length < n && pool.length) {
    let r = random() * pool.reduce((sum, i) => sum + i.weight, 0)
    const idx = pool.findIndex((i) => (r -= i.weight) < 0)
    out.push(pool.splice(idx < 0 ? 0 : idx, 1)[0].topic)
  }
  return out
}

// With interests and "general" on, 2 of 3 queries follow interests and 1 stays general.
export function planRound(filters, interests, { random = Math.random, now = Date.now() } = {}) {
  const f = normalizeFilters(filters)
  const active = interests.filter((i) => i.enabled)
  const interestSlots = !active.length ? 0 : f.general ? QUERIES_PER_ROUND - 1 : QUERIES_PER_ROUND
  const topics = drawTopics(active, interestSlots, random)
  // Fewer interests than slots: reuse them, so the 2-of-3 (or 3-of-3) split holds.
  for (let i = 0; topics.length && topics.length < interestSlots; i++) {
    topics.push(topics[i])
  }
  const slots = [...topics, ...Array(QUERIES_PER_ROUND - topics.length).fill(null)]
  const pick = (items) => items[Math.floor(random() * items.length)]

  return slots.map((topic) => {
    const priority = PRIORITY_QUERY[pick(f.priorities)]
    const parts = ['is:public', 'archived:false', pick(starBands(f.stars))]
    if (topic) parts.push(`topic:${topic}`)
    if (priority.createdDays) parts.push(`created:>=${daysAgo(priority.createdDays, now)}`)
    return { q: parts.join(' '), sort: priority.sort, topic }
  })
}

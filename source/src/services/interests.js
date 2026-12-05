// Interests come from the topics of Super Match projects (derived, so removing the
// project drops topics nobody else uses) plus topics the user typed in by hand.
// `removed` hides a topic even while Super Match projects carry it, until a new Super Match
// with that topic (or typing it in again) brings it back.

export function normalizeTopic(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50)
}

export function superMatchTopics(decisions) {
  const counts = new Map()
  for (const repo of Object.values(decisions)) {
    if (repo.decision !== 'super_matched') continue
    for (const topic of repo.topics || []) counts.set(topic, (counts.get(topic) || 0) + 1)
  }
  return counts
}

export function buildInterests(decisions, { manual = [], disabled = [], removed = [] } = {}) {
  const counts = superMatchTopics(decisions)
  const items = [...counts].map(([topic, count]) => ({ topic, count, manual: false }))
  for (const topic of manual) {
    if (!counts.has(topic)) items.push({ topic, count: 0, manual: true })
  }
  return items
    .filter((item) => !removed.includes(item.topic))
    .map((item) => ({ ...item, enabled: !disabled.includes(item.topic) }))
    .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic))
}

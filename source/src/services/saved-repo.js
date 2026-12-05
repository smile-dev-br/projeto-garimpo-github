// What the app keeps on the device for each judged project.
//
// GitHub returns ~85 fields per project (~5.7 KB, half of it API links the app never
// uses). Keeping all of that for every swipe filled the phone's storage (~5 MB limit)
// after a few hundred decisions. So only a short summary is saved; the full data is
// fetched again from the API by id when the details sheet needs it.
//
//   Match / Super Match   { id, repo, description, stars, language, topics, decision, decided_at }
//   anything else         { id, decision, decided_at }   (never shown again)

export const COLLECTED = ['matched', 'super_matched']
const DESCRIPTION_MAX = 300

function shorten(text) {
  if (!text) return ''
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > DESCRIPTION_MAX ? `${clean.slice(0, DESCRIPTION_MAX - 1)}…` : clean
}

// `repo` is a full GitHub project, a saved summary, or an old saved entry (full project
// plus decision/evaluated_at); all three become the same summary.
export function summarize(repo, decision = repo.decision, decidedAt) {
  const decided_at = decidedAt || repo.decided_at || repo.evaluated_at || new Date().toISOString()
  if (!COLLECTED.includes(decision)) return { id: repo.id, decision, decided_at }
  return {
    id: repo.id,
    repo: repo.repo || repo.full_name,
    description: shorten(repo.description),
    stars: repo.stars ?? repo.stargazers_count ?? 0,
    language: repo.language || null,
    topics: repo.topics || [],
    decision,
    decided_at,
  }
}

export function summarizeAll(decisions = {}) {
  const result = {}
  for (const [id, entry] of Object.entries(decisions)) result[id] = summarize(entry)
  return result
}

// Back to the GitHub field names the cards and the details sheet read. Fields that are
// not saved (forks, license, dates) stay undefined until the details sheet fetches them.
export function toRepo(saved) {
  // Very old entries may lack the name; the card still shows, and details fetch by id.
  const [owner = '', name = String(saved.id)] = (saved.repo || '').split('/')
  return {
    id: saved.id,
    name,
    full_name: saved.repo,
    owner: { login: owner },
    html_url: saved.repo ? `https://github.com/${saved.repo}` : undefined,
    description: saved.description,
    stargazers_count: saved.stars,
    language: saved.language,
    topics: saved.topics,
    decision: saved.decision,
    decided_at: saved.decided_at,
  }
}

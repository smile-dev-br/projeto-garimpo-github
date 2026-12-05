const API = 'https://api.github.com'
const JSON_ACCEPT = 'application/vnd.github+json'
const HTML_ACCEPT = 'application/vnd.github.html+json'

export class GitHubError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'GitHubError'
    this.status = status
  }
}

async function request(url, { accept = JSON_ACCEPT, as = 'json', cache = 'default' } = {}) {
  const response = await fetch(url, { headers: { Accept: accept }, cache })
  if (!response.ok) {
    let message = `GitHub respondeu com erro ${response.status}.`
    try {
      const body = await response.json()
      message = body.message || message
    } catch {
      // body is not JSON; keep the generic message
    }
    if (response.status === 403 || response.status === 429) {
      message = 'Limite de consultas do GitHub atingido. Aguarde alguns minutos e tente novamente.'
    }
    throw new GitHubError(message, response.status)
  }
  return as === 'text' ? response.text() : response.json()
}

export async function searchRepositories({ q, sort, page = 1, perPage = 10 }) {
  const params = new URLSearchParams({
    q,
    sort,
    order: 'desc',
    per_page: String(perPage),
    page: String(page),
  })
  const data = await request(`${API}/search/repositories?${params}`)
  return data.items || []
}

// no-store: GitHub serves the JSON and HTML README variants with the same ETag, so a
// revalidated browser cache entry from a JSON request would replace the HTML.
const readmeCache = new Map()

export async function fetchReadmeHtml(owner, repo) {
  const key = `${owner}/${repo}`
  if (!readmeCache.has(key)) {
    const url = `${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`
    const html = await request(url, { accept: HTML_ACCEPT, as: 'text', cache: 'no-store' })
    if (html.trimStart().startsWith('{')) {
      throw new GitHubError('O GitHub devolveu o README em um formato inesperado.', 0)
    }
    readmeCache.set(key, html)
  }
  return readmeCache.get(key)
}

const docCache = new Map()

// Another document of the same repository (a translated README, docs/guide.md...),
// rendered by GitHub like the README. A folder has no rendering of its own: GitHub
// answers its listing in JSON, so the folder's README is shown instead.
export async function fetchRepoDocHtml(owner, repo, { path, ref = 'HEAD', dir = false }) {
  const key = `${owner}/${repo}@${ref}:${path}${dir ? '/' : ''}`
  if (!docCache.has(key)) {
    const base = `${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
    const encodedPath = path.split('/').map(encodeURIComponent).join('/')
    const query = `?ref=${encodeURIComponent(ref)}`
    const get = (url) => request(url, { accept: HTML_ACCEPT, as: 'text', cache: 'no-store' })
    let html = dir ? null : await get(`${base}/contents/${encodedPath}${query}`)
    if (html === null || html.trimStart().startsWith('[')) {
      html = await get(`${base}/readme/${encodedPath}${query}`)
    }
    if (html.trimStart().startsWith('{')) {
      throw new GitHubError('O GitHub devolveu o documento em um formato inesperado.', 0)
    }
    docCache.set(key, html)
  }
  return docCache.get(key)
}

// Saved matches keep only a summary (saved-repo.js); the rest comes back by id. The id
// survives renames and transfers, unlike owner/name.
const repoCache = new Map()

export async function fetchRepoById(id) {
  if (!repoCache.has(id)) repoCache.set(id, await request(`${API}/repositories/${id}`))
  return repoCache.get(id)
}

export function clearReadmeCache() {
  readmeCache.clear()
  docCache.clear()
}

export function formatNumber(n) {
  return Intl.NumberFormat('pt-BR', {
    notation: n >= 10000 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(n || 0)
}

export function timeAgo(date, now = Date.now()) {
  if (!date) return '—'
  const days = Math.floor((now - new Date(date).getTime()) / 86400000)
  if (days < 1) return 'hoje'
  if (days < 30) return `${days}d`
  if (days < 365) return `${Math.floor(days / 30)} meses`
  return `${Math.floor(days / 365)} anos`
}

// Stars of the most starred project on GitHub, which sets the slider's ceiling.
// Fetched with one search request and kept on the device for a week; until then (or
// offline, or out of API quota) the last known value is used.
import { searchRepositories } from './github-api.js'
import { KNOWN_TOP_STARS } from './star-scale.js'

const KEY = 'garimpo-top-stars'
const WEEK = 7 * 86400000

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null
  } catch {
    return null
  }
}

export function cachedTopStars() {
  return readCache()?.stars || KNOWN_TOP_STARS
}

// Resolves to the up-to-date number; never rejects.
export async function refreshTopStars(now = Date.now()) {
  const cache = readCache()
  if (cache && now - cache.at < WEEK) return cache.stars
  try {
    const [top] = await searchRepositories({ q: 'stars:>100000', sort: 'stars', perPage: 1 })
    if (top?.stargazers_count) {
      localStorage.setItem(KEY, JSON.stringify({ stars: top.stargazers_count, at: now }))
      return top.stargazers_count
    }
  } catch {
    // keep the last known value
  }
  return cachedTopStars()
}

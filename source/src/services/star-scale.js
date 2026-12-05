// The star slider: a logarithmic track from 0 to a ceiling a bit above the most starred
// project on GitHub.
//
// Most projects have under 1k stars, so a linear 0–650k track would squeeze everything
// up to 6.5k into 1% of its width. On a log track each power of ten gets a fair share:
// 0–1k, 1k–100k and 100k–650k are all reachable with a finger.

export const TRACK_STEPS = 1000

// Most starred project when this was written (codecrafters-io/build-your-own-x);
// used until the real number is fetched.
export const KNOWN_TOP_STARS = 566_500

// Ceiling of the track: top project + 100k, rounded to the nearest 50k.
// 566.5k → 650k, 610k → 700k.
export function trackMax(topStars = KNOWN_TOP_STARS) {
  return Math.round((topStars + 100_000) / 50_000) * 50_000
}

// Round numbers people can read: 0, 10, 50, 100, 250, 1k, 1.5k, 35k, 650k...
export function niceStars(value) {
  if (value <= 0) return 0
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const step = value < 100 ? magnitude : magnitude / 2
  return Math.round(value / step) * step
}

// Track position (0..TRACK_STEPS) → stars, and back. log10(stars + 1) keeps 0 on it.
export function positionToStars(position, max) {
  if (position <= 0) return 0
  if (position >= TRACK_STEPS) return max
  const stars = 10 ** ((position / TRACK_STEPS) * Math.log10(max + 1)) - 1
  return Math.min(niceStars(stars), max)
}

export function starsToPosition(stars, max) {
  if (stars == null || stars >= max) return TRACK_STEPS
  if (stars <= 0) return 0
  return Math.round((Math.log10(stars + 1) / Math.log10(max + 1)) * TRACK_STEPS)
}

// Short and in Portuguese style: 950, 1,5k, 650k, 1,2M.
export function formatStars(value) {
  const short = (n, unit) => `${String(+n.toFixed(1)).replace('.', ',')}${unit}`
  if (value >= 1_000_000) return short(value / 1_000_000, 'M')
  if (value >= 1000) return short(value / 1000, 'k')
  return String(value)
}

// "1k – 150k", "0 – 650k+" (the right end of the track means: no upper limit).
export function formatStarRange({ min, max }, ceiling) {
  const upper = max == null || max >= ceiling ? `${formatStars(ceiling)}+` : formatStars(max)
  return `${formatStars(min)} – ${upper}`
}

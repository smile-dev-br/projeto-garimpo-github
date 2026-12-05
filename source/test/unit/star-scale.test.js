import { describe, expect, it } from 'vitest'
import {
  TRACK_STEPS,
  formatStarRange,
  formatStars,
  niceStars,
  positionToStars,
  starsToPosition,
  trackMax,
} from '@/services/star-scale.js'

describe('trackMax', () => {
  it('is the top project + 100k, rounded to the nearest 50k', () => {
    expect(trackMax(566_500)).toBe(650_000)
    expect(trackMax(610_000)).toBe(700_000)
    expect(trackMax(640_000)).toBe(750_000)
  })
})

describe('log track', () => {
  const max = 650_000

  it('gives each power of ten a fair share of the track', () => {
    // linear would put 1k at 0.15% of the track; on the log track it is near half
    expect(starsToPosition(1000, max) / TRACK_STEPS).toBeGreaterThan(0.5)
    expect(starsToPosition(100, max) / TRACK_STEPS).toBeGreaterThan(0.3)
    expect(starsToPosition(100_000, max) / TRACK_STEPS).toBeGreaterThan(0.85)
  })

  it('has 0 and the ceiling at the ends', () => {
    expect(positionToStars(0, max)).toBe(0)
    expect(positionToStars(TRACK_STEPS, max)).toBe(max)
    expect(starsToPosition(0, max)).toBe(0)
    expect(starsToPosition(null, max)).toBe(TRACK_STEPS)
  })

  it('lands on round numbers and goes back to about the same spot', () => {
    for (const stars of [100, 1000, 5000, 50_000, 250_000]) {
      expect(positionToStars(starsToPosition(stars, max), max)).toBe(stars)
    }
  })
})

describe('niceStars', () => {
  it('rounds to numbers people can read', () => {
    expect(niceStars(37)).toBe(40)
    expect(niceStars(1234)).toBe(1000)
    expect(niceStars(2600)).toBe(2500)
    expect(niceStars(37_200)).toBe(35_000)
  })
})

describe('formatting', () => {
  it('writes stars short', () => {
    expect(formatStars(0)).toBe('0')
    expect(formatStars(1500)).toBe('1,5k')
    expect(formatStars(1_200_000)).toBe('1,2M')
    expect(formatStars(650_000)).toBe('650k')
  })

  it('shows the open top end as "+"', () => {
    expect(formatStarRange({ min: 1000, max: 150_000 }, 650_000)).toBe('1k – 150k')
    expect(formatStarRange({ min: 0, max: null }, 650_000)).toBe('0 – 650k+')
  })
})

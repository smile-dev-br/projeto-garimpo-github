import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FILTERS,
  drawTopics,
  isDefaultFilters,
  normalizeFilters,
  planRound,
  starBands,
} from '@/services/search-plan.js'
import { sequence } from './helpers.js'

const interest = (topic, count = 1, enabled = true) => ({ topic, count, enabled, manual: false })
const NOW = Date.parse('2026-11-03T12:00:00Z')

describe('normalizeFilters', () => {
  it('falls back to defaults for missing or empty selections', () => {
    expect(normalizeFilters(undefined)).toEqual({ ...DEFAULT_FILTERS })
    expect(normalizeFilters({ ranges: [], priorities: [] })).toEqual({ ...DEFAULT_FILTERS })
  })

  it('drops unknown values and keeps valid ones', () => {
    const f = normalizeFilters({
      stars: { min: 1000, max: 50000 },
      priorities: ['forks', 'bogus'],
      general: false,
    })
    expect(f).toEqual({ stars: { min: 1000, max: 50000 }, priorities: ['forks'], general: false })
  })

  it('turns the old fixed star ranges into the interval they covered', () => {
    const stars = (ranges) => normalizeFilters({ ranges }).stars
    expect(stars(['few'])).toEqual({ min: 0, max: 999 })
    expect(stars(['mid', 'many'])).toEqual({ min: 1000, max: 149999 })
    expect(stars(['many', 'huge'])).toEqual({ min: 50000, max: null })
    expect(stars(['few', 'mid', 'many', 'huge'])).toEqual({ min: 0, max: null })
  })

  it('repairs a broken interval', () => {
    expect(normalizeFilters({ stars: { min: -5, max: 10 } }).stars).toEqual({ min: 0, max: 10 })
    expect(normalizeFilters({ stars: { min: 500, max: 100 } }).stars).toEqual({
      min: 500,
      max: null,
    })
  })

  it('detects the default configuration', () => {
    expect(isDefaultFilters(DEFAULT_FILTERS)).toBe(true)
    expect(isDefaultFilters({ ...DEFAULT_FILTERS, general: false })).toBe(false)
    expect(isDefaultFilters({ ...DEFAULT_FILTERS, stars: { min: 1000, max: null } })).toBe(false)
  })
})

describe('drawTopics', () => {
  it('never repeats a topic within the same draw', () => {
    const topics = drawTopics([interest('a'), interest('b'), interest('c')], 3, sequence([0]))
    expect(new Set(topics).size).toBe(3)
  })

  it('favours topics shared by more Super Matches', () => {
    // weight a=1, b=9: a random value of 0.5 lands inside b's share
    expect(drawTopics([interest('a', 1), interest('b', 9)], 1, () => 0.5)).toEqual(['b'])
  })
})

describe('planRound', () => {
  it('runs 3 general queries when there are no interests', () => {
    const plans = planRound(DEFAULT_FILTERS, [], { now: NOW })
    expect(plans).toHaveLength(3)
    expect(plans.every((p) => !p.topic && !p.q.includes('topic:'))).toBe(true)
  })

  it('mixes 2 interest queries with 1 general when "general" is on', () => {
    const plans = planRound(DEFAULT_FILTERS, [interest('awesome'), interest('rust')], { now: NOW })
    expect(plans.filter((p) => p.topic)).toHaveLength(2)
    expect(plans.filter((p) => !p.topic)).toHaveLength(1)
  })

  it('uses only interests when "general" is off, reusing them if there are few', () => {
    const plans = planRound({ ...DEFAULT_FILTERS, general: false }, [interest('awesome')], {
      now: NOW,
    })
    expect(plans.map((p) => p.topic)).toEqual(['awesome', 'awesome', 'awesome'])
  })

  it('reuses a single interest to keep the 2-of-3 split', () => {
    const plans = planRound(DEFAULT_FILTERS, [interest('awesome')], { now: NOW })
    expect(plans.map((p) => p.topic)).toEqual(['awesome', 'awesome', null])
  })

  it('ignores interests that were switched off', () => {
    const plans = planRound(DEFAULT_FILTERS, [interest('off', 5, false), interest('on')], {
      now: NOW,
    })
    expect(plans.some((p) => p.topic === 'off')).toBe(false)
  })

  it('builds the GitHub query from the star interval and priority', () => {
    const [plan] = planRound(
      { stars: { min: 0, max: 999 }, priorities: ['created'], general: true },
      [],
      { now: NOW },
    )
    expect(plan.q).toBe('is:public archived:false stars:0..999 created:>=2026-10-04')
    expect(plan.sort).toBe('stars')
  })

  it('draws each query from a band inside the chosen interval', () => {
    const plans = planRound({ stars: { min: 5000, max: 200000 } }, [], {
      now: NOW,
      random: sequence([0, 0, 0.5, 0, 0.99, 0]),
    })
    const bands = plans.map((p) => p.q.match(/stars:\S+/)[0])
    for (const band of bands) {
      expect(['stars:5000..9999', 'stars:10000..99999', 'stars:100000..200000']).toContain(band)
    }
  })

  it('maps each priority to its sort', () => {
    const sorts = ['stars', 'forks', 'updated'].map(
      (priority) => planRound({ priorities: [priority] }, [], { now: NOW })[0].sort,
    )
    expect(sorts).toEqual(['stars', 'forks', 'updated'])
  })
})

describe('starBands', () => {
  it('splits the whole range into small, medium, big and huge', () => {
    expect(starBands({ min: 0, max: null })).toEqual([
      'stars:0..999',
      'stars:1000..9999',
      'stars:10000..99999',
      'stars:>=100000',
    ])
  })

  it('clips the bands to the chosen interval', () => {
    expect(starBands({ min: 5000, max: 50000 })).toEqual(['stars:5000..9999', 'stars:10000..50000'])
    expect(starBands({ min: 150000, max: null })).toEqual(['stars:>=150000'])
    expect(starBands({ min: 1000, max: 1000 })).toEqual(['stars:1000..1000'])
  })
})

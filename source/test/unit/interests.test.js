import { describe, expect, it } from 'vitest'
import { buildInterests, normalizeTopic, superMatchTopics } from '@/services/interests.js'

const decisions = {
  1: { decision: 'matched', topics: ['ignored'] },
  2: { decision: 'super_matched', topics: ['awesome', 'awesome-list', 'curated'] },
  3: { decision: 'super_matched', topics: ['awesome', 'rust'] },
  4: { decision: 'disliked', topics: ['also-ignored'] },
}

describe('superMatchTopics', () => {
  it('counts topics only from Super Match decisions', () => {
    const counts = superMatchTopics(decisions)
    expect(Object.fromEntries(counts)).toEqual({
      awesome: 2,
      'awesome-list': 1,
      curated: 1,
      rust: 1,
    })
  })
})

describe('buildInterests', () => {
  it('sorts by how many Super Matches share the topic', () => {
    const topics = buildInterests(decisions).map((i) => i.topic)
    expect(topics).toEqual(['awesome', 'awesome-list', 'curated', 'rust'])
  })

  it('adds manual topics and marks disabled ones', () => {
    const items = buildInterests(decisions, { manual: ['webgpu', 'rust'], disabled: ['curated'] })
    expect(items.find((i) => i.topic === 'webgpu')).toMatchObject({ manual: true, count: 0 })
    // already derived from a Super Match: not duplicated as manual
    expect(items.filter((i) => i.topic === 'rust')).toHaveLength(1)
    expect(items.find((i) => i.topic === 'curated').enabled).toBe(false)
  })

  it('hides removed topics, even when a Super Match still carries them', () => {
    const topics = buildInterests(decisions, { removed: ['awesome'] }).map((i) => i.topic)
    expect(topics).toEqual(['awesome-list', 'curated', 'rust'])
  })
})

describe('normalizeTopic', () => {
  it('turns free text into a GitHub topic slug', () => {
    expect(normalizeTopic('  Machine Learning! ')).toBe('machine-learning')
    expect(normalizeTopic('--C++ / Rust--')).toBe('c-rust')
    expect(normalizeTopic('')).toBe('')
  })
})

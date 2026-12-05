import { describe, expect, it } from 'vitest'
import { summarize, summarizeAll, toRepo } from '@/services/saved-repo.js'
import { makeRepo } from './helpers.js'

const AT = '2026-11-30T10:00:00.000Z'

describe('summarize', () => {
  it('keeps only what the collection shows for a Match', () => {
    const repo = makeRepo({ id: 1, name: 'bat', stargazers_count: 50000, topics: ['cli'] })
    expect(summarize(repo, 'matched', AT)).toEqual({
      id: 1,
      repo: 'owner/bat',
      description: 'Um projeto de teste',
      stars: 50000,
      language: 'JavaScript',
      topics: ['cli'],
      decision: 'matched',
      decided_at: AT,
    })
  })

  it('keeps only the id for projects that are never shown again', () => {
    expect(summarize(makeRepo({ id: 2 }), 'disliked', AT)).toEqual({
      id: 2,
      decision: 'disliked',
      decided_at: AT,
    })
    expect(Object.keys(summarize(makeRepo(), 'explore', AT))).toEqual([
      'id',
      'decision',
      'decided_at',
    ])
  })

  it('shrinks old saved entries (full project + evaluated_at) and leaves summaries as they are', () => {
    const old = { ...makeRepo({ id: 3 }), decision: 'super_matched', evaluated_at: AT }
    const summary = summarize(old)
    expect(summary).toMatchObject({ id: 3, decision: 'super_matched', decided_at: AT })
    expect(summary).not.toHaveProperty('evaluated_at')
    expect(summarize(summary)).toEqual(summary)
  })

  it('cuts very long descriptions', () => {
    const summary = summarize(makeRepo({ description: 'a'.repeat(1000) }), 'matched', AT)
    expect(summary.description).toHaveLength(300)
    expect(summary.description.endsWith('…')).toBe(true)
  })
})

describe('summarizeAll', () => {
  it('makes stored data a fraction of its old size', () => {
    const decisions = {}
    for (let id = 1; id <= 100; id++) {
      const repo = {
        ...makeRepo({ id }),
        // what GitHub really sends: dozens of API links per project
        ...Object.fromEntries(
          Array.from({ length: 40 }, (_, i) => [`link${i}_url`, `https://api.github.com/x/${i}`]),
        ),
      }
      decisions[id] = { ...repo, decision: id <= 10 ? 'matched' : 'disliked', evaluated_at: AT }
    }
    const before = JSON.stringify(decisions).length
    const after = JSON.stringify(summarizeAll(decisions)).length
    expect(after).toBeLessThan(before / 10)
  })
})

describe('toRepo', () => {
  it('gives the cards the GitHub field names back', () => {
    const repo = toRepo(summarize(makeRepo({ id: 4, name: 'fzf' }), 'matched', AT))
    expect(repo).toMatchObject({
      id: 4,
      name: 'fzf',
      full_name: 'owner/fzf',
      owner: { login: 'owner' },
      html_url: 'https://github.com/owner/fzf',
      stargazers_count: 1234,
      decided_at: AT,
    })
    // not saved: the details sheet fetches them by id
    expect(repo.forks_count).toBeUndefined()
  })
})

import { describe, expect, it, vi } from 'vitest'
import { searchRepositories } from '@/services/github-api.js'
import { KNOWN_TOP_STARS } from '@/services/star-scale.js'
import { cachedTopStars, refreshTopStars } from '@/services/top-stars.js'

vi.mock('@/services/github-api.js', () => ({ searchRepositories: vi.fn() }))

const DAY = 86400000

describe('top stars', () => {
  it('uses the last known value until it is fetched', () => {
    expect(cachedTopStars()).toBe(KNOWN_TOP_STARS)
  })

  it('asks GitHub once and keeps the answer for a week', async () => {
    searchRepositories.mockResolvedValue([{ stargazers_count: 600_000 }])
    expect(await refreshTopStars(0)).toBe(600_000)
    expect(cachedTopStars()).toBe(600_000)

    expect(await refreshTopStars(6 * DAY)).toBe(600_000)
    expect(searchRepositories).toHaveBeenCalledTimes(1)

    searchRepositories.mockResolvedValue([{ stargazers_count: 610_000 }])
    expect(await refreshTopStars(8 * DAY)).toBe(610_000)
    expect(searchRepositories).toHaveBeenCalledWith(
      expect.objectContaining({ sort: 'stars', perPage: 1 }),
    )
  })

  it('keeps the last known value when GitHub fails', async () => {
    searchRepositories.mockRejectedValue(new Error('rate limit'))
    expect(await refreshTopStars(0)).toBe(KNOWN_TOP_STARS)
  })
})

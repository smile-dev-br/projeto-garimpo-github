import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearReadmeCache,
  fetchReadmeHtml,
  fetchRepoDocHtml,
  formatNumber,
  searchRepositories,
  timeAgo,
} from '@/services/github-api.js'
import { jsonResponse } from './helpers.js'

afterEach(() => {
  vi.unstubAllGlobals()
  clearReadmeCache()
})

describe('searchRepositories', () => {
  it('sends query, sort and paging to the search endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ items: [{ id: 1 }] }))
    vi.stubGlobal('fetch', fetchMock)

    const items = await searchRepositories({ q: 'topic:rust', sort: 'forks', page: 3, perPage: 10 })

    expect(items).toEqual([{ id: 1 }])
    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.pathname).toBe('/search/repositories')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: 'topic:rust',
      sort: 'forks',
      order: 'desc',
      per_page: '10',
      page: '3',
    })
  })

  it('turns rate limiting into a friendly message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ message: 'API rate' }, 403)))
    await expect(searchRepositories({ q: 'x', sort: 'stars' })).rejects.toMatchObject({
      status: 403,
      message: expect.stringMatching(/Limite de consultas/),
    })
  })
})

describe('fetchReadmeHtml', () => {
  it('asks for GitHub-rendered HTML, bypasses the HTTP cache and memoizes', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('<article>ok</article>'))
    vi.stubGlobal('fetch', fetchMock)

    expect(await fetchReadmeHtml('o', 'r')).toBe('<article>ok</article>')
    await fetchReadmeHtml('o', 'r')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [, options] = fetchMock.mock.calls[0]
    expect(options.headers.Accept).toBe('application/vnd.github.html+json')
    expect(options.cache).toBe('no-store')
  })

  it('rejects a JSON body served in place of the HTML', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"content":"abc"}')))
    await expect(fetchReadmeHtml('o', 'json')).rejects.toThrow(/formato inesperado/)
  })
})

describe('fetchRepoDocHtml', () => {
  it('asks GitHub to render a file of the repository at its branch', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('<div data-path="a b.md"></div>'))
    vi.stubGlobal('fetch', fetchMock)

    await fetchRepoDocHtml('o', 'r', { path: 'docs/a b.md', ref: 'main' })
    await fetchRepoDocHtml('o', 'r', { path: 'docs/a b.md', ref: 'main' })

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.github.com/repos/o/r/contents/docs/a%20b.md?ref=main')
    expect(options.headers.Accept).toBe('application/vnd.github.html+json')
  })

  it("shows a folder's README, whether the link said folder or GitHub found one", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('<article>pasta</article>'))
      .mockResolvedValueOnce(new Response('[{"name":"README.md"}]'))
      .mockResolvedValueOnce(new Response('<article>outra pasta</article>'))
    vi.stubGlobal('fetch', fetchMock)

    expect(await fetchRepoDocHtml('o', 'r', { path: 'docs', ref: 'HEAD', dir: true })).toBe(
      '<article>pasta</article>',
    )
    expect(await fetchRepoDocHtml('o', 'r', { path: 'guide', ref: 'HEAD' })).toBe(
      '<article>outra pasta</article>',
    )
    const urls = fetchMock.mock.calls.map(([url]) => url)
    expect(urls).toEqual([
      'https://api.github.com/repos/o/r/readme/docs?ref=HEAD',
      'https://api.github.com/repos/o/r/contents/guide?ref=HEAD',
      'https://api.github.com/repos/o/r/readme/guide?ref=HEAD',
    ])
  })

  it('reports a missing document with its status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 404 })))
    await expect(fetchRepoDocHtml('o', 'r', { path: 'gone.md' })).rejects.toMatchObject({
      status: 404,
    })
  })
})

describe('formatting', () => {
  it('formats numbers in pt-BR, compact from 10k', () => {
    expect(formatNumber(1234)).toBe('1.234')
    expect(formatNumber(209400)).toMatch(/209,4\s?mil/)
  })

  it('describes how long ago something happened', () => {
    const now = Date.parse('2026-11-03T12:00:00Z')
    expect(timeAgo('2026-11-03T08:00:00Z', now)).toBe('hoje')
    expect(timeAgo('2026-10-29T12:00:00Z', now)).toBe('5d')
    expect(timeAgo('2026-07-03T12:00:00Z', now)).toBe('4 meses')
    expect(timeAgo('2023-11-03T12:00:00Z', now)).toBe('3 anos')
    expect(timeAgo(null, now)).toBe('—')
  })
})

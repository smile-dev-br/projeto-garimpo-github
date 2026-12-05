import { describe, expect, it } from 'vitest'
import { parseGmatch, toGmatch } from '@/services/gmatch.js'

const bat = {
  id: 1,
  repo: 'sharkdp/bat',
  description: 'A cat(1) clone with wings.',
  stars: 50000,
  language: 'Rust',
  topics: ['cli'],
  decision: 'super_matched',
  decided_at: '2026-11-01T00:00:00.000Z',
}
const fzf = {
  id: 3,
  repo: 'junegunn/fzf',
  description: 'A command-line fuzzy finder',
  stars: 70000,
  language: 'Go',
  topics: [],
  decision: 'matched',
  decided_at: '2026-11-03T00:00:00.000Z',
}
const decisions = {
  1: bat,
  2: { id: 2, decision: 'disliked', decided_at: '2026-11-02T00:00:00.000Z' },
  3: fzf,
}

describe('toGmatch', () => {
  it('writes only Match and Super Match, one per line, newest first, with no header', () => {
    const lines = toGmatch(decisions).trimEnd().split('\n')
    expect(lines.map((line) => JSON.parse(line).repo)).toEqual(['junegunn/fzf', 'sharkdp/bat'])
  })

  it('starts each line with the project name', () => {
    expect(
      toGmatch({ 1: bat }).startsWith('{"repo":"sharkdp/bat","decision":"super_matched"'),
    ).toBe(true)
  })

  it('keeps a line break inside a description on the same line', () => {
    const file = toGmatch({ 1: { ...bat, description: 'Line one\nline two' } })
    expect(file.trimEnd().split('\n')).toHaveLength(1)
    expect(JSON.parse(file).description).toBe('Line one\nline two')
  })

  it('is empty when there are no matches', () => {
    expect(toGmatch({ 2: decisions[2] })).toBe('')
  })
})

describe('parseGmatch', () => {
  it('reads back exactly what was written', () => {
    expect(parseGmatch(toGmatch(decisions))).toEqual([fzf, bat])
  })

  it('reads a file with a single match', () => {
    expect(parseGmatch(toGmatch({ 1: bat }))).toEqual([bat])
  })

  it('ignores blank lines and Windows line endings', () => {
    const text = toGmatch(decisions).replace(/\n/g, '\r\n') + '\r\n\r\n'
    expect(parseGmatch(text)).toHaveLength(2)
  })

  it('names the damaged line', () => {
    const lines = toGmatch(decisions).split('\n')
    lines[1] = '{"repo": "sharkdp/b'
    expect(() => parseGmatch(lines.join('\n'))).toThrow('A linha 2 do arquivo está danificada.')
  })

  it('refuses lines that are not a match', () => {
    const disliked = JSON.stringify({ id: 9, repo: 'a/b', decision: 'disliked' })
    expect(() => parseGmatch(`${toGmatch({ 1: bat })}${disliked}\n`)).toThrow(
      'A linha 2 não é um match.',
    )
  })

  it('takes only the matches from an old .json backup', () => {
    const oldBat = { ...bat, full_name: bat.repo, repo: undefined, forks_url: 'x' }
    const old = JSON.stringify({ version: 1, decisions: { ...decisions, 1: oldBat }, seen: [] })
    expect(parseGmatch(old).map((m) => m.id)).toEqual([1, 3])
  })

  it('rejects anything else', () => {
    expect(() => parseGmatch('')).toThrow('O arquivo não tem nenhum match.')
    expect(() => parseGmatch('isto não é um arquivo de matchs')).toThrow(/linha 1/)
  })
})

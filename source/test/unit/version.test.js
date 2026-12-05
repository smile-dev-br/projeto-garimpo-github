import { describe, expect, it } from 'vitest'
import { isNextVersion, parseVersion, withReadmeBadge } from '../../scripts/version.js'

describe('versão X.Y.Z', () => {
  it('aceita só três números de 0 a 99, sem zero à esquerda', () => {
    expect(parseVersion('0.1.0')).toEqual([0, 1, 0])
    expect(parseVersion('99.99.99')).toEqual([99, 99, 99])
    for (const bad of ['0.1', '0.1.0.0', '0.01.0', '100.0.0', '0.0.100', 'v0.1.0']) {
      expect(parseVersion(bad)).toBeNull()
    }
  })

  it('a próxima versão sobe uma parte e zera as da direita', () => {
    expect(isNextVersion('0.1.1', '0.1.2')).toBe(true)
    expect(isNextVersion('0.1.1', '0.2.0')).toBe(true)
    expect(isNextVersion('0.1.1', '1.0.0')).toBe(true)
    expect(isNextVersion('0.1.1', '0.2.1')).toBe(false)
    expect(isNextVersion('0.1.1', '0.1.1')).toBe(false)
    expect(isNextVersion('0.1.1', '0.1.0')).toBe(false)
  })

  it('troca a versão do badge do README', () => {
    const badge =
      '<img src="https://img.shields.io/badge/vers%C3%A3o-0.1.0-E6A817?style=for-the-badge">'
    expect(withReadmeBadge(badge, '0.2.0')).toContain('vers%C3%A3o-0.2.0-E6A817')
  })
})

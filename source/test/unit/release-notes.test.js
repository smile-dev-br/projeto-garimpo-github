import { describe, expect, it } from 'vitest'
import { changelogSection, releaseNotes } from '../../scripts/release-notes.js'

const CHANGELOG = `# Changelog

## [Não lançado]

## [0.2.0] - 2027-01-10

### Adicionado

- Filtro por linguagem.

## [0.1.0] - 2026-12-05

Primeira versão.

[Não lançado]: https://exemplo/compare
[0.2.0]: https://exemplo/0.2.0
`

describe('texto da release', () => {
  it('pega só a seção da versão, até a próxima', () => {
    expect(changelogSection(CHANGELOG, '0.2.0')).toBe('### Adicionado\n\n- Filtro por linguagem.')
    expect(changelogSection(CHANGELOG, '0.1.0')).toBe('Primeira versão.')
    expect(changelogSection(CHANGELOG, '9.9.9')).toBeNull()
  })

  it('junta a tabela de download, com os nomes da versão, e o que mudou', () => {
    const notes = releaseNotes(CHANGELOG, '0.2.0')
    expect(notes).toContain('`Garimpo-0.2.0-android.apk`')
    expect(notes).toContain('`Garimpo-0.2.0-windows-x64-setup.exe`')
    expect(notes).toContain('## ✨ O que mudou\n\n### Adicionado\n\n- Filtro por linguagem.')
  })

  it('recusa versão que não está no changelog', () => {
    expect(() => releaseNotes(CHANGELOG, '9.9.9')).toThrow('9.9.9')
  })
})

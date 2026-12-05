import { describe, expect, it } from 'vitest'
import { detectLanguage } from '@/services/language.js'
import {
  applyTranslation,
  buildBlock,
  buildNodes,
  buildTranslationPrompt,
  checkTranslation,
  findSegments,
  showOriginal,
  splitAnswer,
} from '@/services/translation.js'

function render(html) {
  const article = document.createElement('article')
  article.innerHTML = html
  return article
}

describe('detectLanguage', () => {
  it('tells languages apart by script and by their small words', () => {
    expect(detectLanguage('This is a tool for the terminal and it is fast.')).toBe('en')
    expect(detectLanguage('Esta é uma ferramenta para o terminal, com informação.')).toBe('pt')
    expect(detectLanguage('Une plateforme pour les clients et les partenaires du projet.')).toBe(
      'fr',
    )
    expect(detectLanguage('分享 GitHub 上有趣、入门级的开源项目')).toBe('zh')
    expect(detectLanguage('1234 --- !!!')).toBe(null)
  })
})

describe('findSegments', () => {
  it('turns headings, paragraphs and items into lines, keeping links and code as markup', () => {
    const article = render(`
      <h1>Hello</h1>
      <p>Use <code>rg --files</code> to <strong>list</strong> <a href="https://x.dev">every file</a>.</p>
      <ul><li>Fast<ul><li>Really fast</li></ul></li></ul>
      <p><a href="https://ci"><img src="badge.svg"></a> <img src="b2.svg"></p>
      <pre><code>npm install</code></pre>`)
    const lines = findSegments(article).map((s) => s.line)
    expect(lines).toEqual([
      '# Hello',
      'Use `rg --files` to **list** [every file](1).',
      '- Fast',
      '- Really fast',
    ])
  })

  it('does not count addresses as words left untranslated', () => {
    const source = '**Documentation**: [https://fastapi.tiangolo.com](1)'
    expect(
      checkTranslation(source, '**Documentação**: [https://fastapi.tiangolo.com](1)', 'en'),
    ).toEqual([])
  })

  it('leaves out lines with nothing to translate', () => {
    expect(
      findSegments(render('<p>:beer:</p><p><a href="https://x.dev">https://x.dev</a></p>')),
    ).toEqual([])
  })

  it('leaves out text already in Portuguese', () => {
    const article = render('<p>Este projeto é uma ferramenta para quem usa o terminal.</p>')
    expect(findSegments(article)).toEqual([])
  })
})

describe('buildBlock', () => {
  const seg = (tokens) => ({ tokens })

  it('takes one paragraph, then two, then three, until the block is big enough', () => {
    expect(buildBlock([seg(25), seg(10)])).toHaveLength(1)
    expect(buildBlock([seg(5), seg(8), seg(10), seg(5)])).toHaveLength(3)
  })

  it('never passes the maximum, and starts where asked', () => {
    expect(buildBlock([seg(10), seg(85)])).toHaveLength(1)
    expect(buildBlock([seg(10), seg(80)], 1)).toEqual([seg(80)])
  })
})

describe('buildTranslationPrompt', () => {
  it("asks with HY-MT's own request, in its chat format", () => {
    expect(buildTranslationPrompt('# Hello', { language: 'en' })).toBe(
      '<｜hy_begin▁of▁sentence｜><｜hy_User｜>Translate the following segment into Brazilian ' +
        'Portuguese, without additional explanation.\n# Hello<｜hy_Assistant｜>',
    )
    // Chinese gets the model card's Chinese request.
    expect(buildTranslationPrompt('# 简介', { language: 'zh' })).toContain('翻译为巴西葡萄牙语')
  })
})

describe('checkTranslation', () => {
  const source =
    '# Getting started\nThis repository contains examples of many popular algorithms and data structures.'

  it('approves a faithful translation', () => {
    expect(
      checkTranslation(
        source,
        '# Primeiros passos\nEste repositório contém exemplos de muitos algoritmos e estruturas de dados populares.',
        'en',
      ),
    ).toEqual([])
  })

  it('catches a copy, a lost line and a short title left in English', () => {
    expect(checkTranslation(source, source, 'en')).toEqual(
      expect.arrayContaining(['copy', 'language']),
    )
    expect(
      checkTranslation(
        source,
        'Este repositório contém exemplos de muitos algoritmos e estruturas de dados populares.',
        'en',
      ),
    ).toContain('lines')
    expect(checkTranslation('# Getting started', '# Getting started', 'en')).toContain('copy')
    expect(checkTranslation('# Data Structures', '# Estruturas de Dados', 'en')).toEqual([])
  })

  it('does not take names and technical terms for a copy', () => {
    // A real case: translated, but 17 of 22 words came back the same (React, TypeScript,
    // Google...), and it was failed three times.
    const source = [
      '- 07: React Router + Lazy Loading',
      '- 08: React + TypeScript (Día 01): props y state',
      '- 09: React + TypeScript + ChatGPT - Clon de Google Translate',
      '- 10: React Redux Toolkit + Rome Tools',
    ].join('\n')
    const answer = [
      '- 07: React Router + Lazy Loading',
      '- 08: React + TypeScript (Dia 01): props e estado',
      '- 09: React + TypeScript + ChatGPT - Clone do Google Tradutor',
      '- 10: React Redux Toolkit + Rome Tools',
    ].join('\n')
    expect(checkTranslation(source, answer, 'es')).not.toContain('copy')
    expect(checkTranslation(source, source, 'es')).toContain('copy')
    // Nothing to translate: the same line back is right.
    expect(checkTranslation('React Redux Toolkit', 'React Redux Toolkit', 'en')).toEqual([])
  })

  it('catches a line left in another alphabet and changed numbers', () => {
    expect(
      checkTranslation(
        '每月 28 号以月刊的形式更新发布\n# 简介',
        '每月 28 号以月刊的形式更新发布\n# Introdução ao projeto de código aberto para todos',
        'zh',
      ),
    ).toContain('script')
    expect(
      checkTranslation(
        'Version 14 is 2x faster than version 13 of the tool.',
        'A versão 15 é 2x mais rápida que a versão 13 da ferramenta.',
        'en',
      ),
    ).toContain('numbers')
  })
})

describe('splitAnswer', () => {
  it('gives one line per segment, without the markers', () => {
    const segments = [{ kind: 'heading' }, { kind: 'item' }, { kind: 'text' }]
    expect(splitAnswer('# Título\n- Item\nTexto', segments)).toEqual(['Título', 'Item', 'Texto'])
    expect(splitAnswer('# Título\nTexto', segments)).toBe(null)
  })
})

describe('putting the translation in place', () => {
  const html = '<p>Use <code>rg</code> to <a href="https://x.dev/">search</a> fast.</p>'

  it('keeps the link address and the code exactly as they were', () => {
    const article = render(html)
    const [segment] = findSegments(article)
    // The model "translated" the code; the original comes back.
    const nodes = buildNodes(segment, 'Use `rgx` para [buscar](1) rápido.')
    applyTranslation(segment, nodes)
    expect(article.querySelector('p').innerHTML).toBe(
      'Use <code>rg</code> para <a href="https://x.dev/">buscar</a> rápido.',
    )
  })

  it('refuses an answer that lost or invented a link or a code span', () => {
    const [segment] = findSegments(render(html))
    expect(buildNodes(segment, 'Use `rg` para buscar rápido.')).toBe(null)
    expect(buildNodes(segment, 'Use para [buscar](1) rápido.')).toBe(null)
    expect(buildNodes(segment, 'Use `rg` para [buscar](2) rápido.')).toBe(null)
  })

  it('switches between the original and the translation', () => {
    const article = render('<h2>Install</h2><p>Run it.</p>')
    const segments = findSegments(article)
    applyTranslation(segments[0], buildNodes(segments[0], 'Instalação'))
    showOriginal(segments, true)
    expect(article.querySelector('h2').textContent).toBe('Install')
    showOriginal(segments, false)
    expect(article.querySelector('h2').textContent).toBe('Instalação')
  })

  it('puts badges back next to the translated words', () => {
    const article = render('<p><img src="logo.svg"> A fast tool</p>')
    const [segment] = findSegments(article)
    applyTranslation(segment, buildNodes(segment, 'Uma ferramenta rápida'))
    const p = article.querySelector('p')
    expect(p.querySelector('img')).not.toBe(null)
    expect(p.textContent.trim()).toBe('Uma ferramenta rápida')
  })
})

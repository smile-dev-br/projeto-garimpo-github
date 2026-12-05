import { describe, expect, it } from 'vitest'
import {
  buildSummaryMessages,
  buildSummaryPrompt,
  cleanSummary,
  estimateTokens,
  fitToBudget,
  isUsableSummary,
  looksPortuguese,
  readmeToText,
} from '@/services/summary.js'
import { makeRepo } from './helpers.js'

const GITHUB_HTML = `<div id="readme" data-path="README.md"><article class="markdown-body">
  <p align="center"><a href="https://ci"><img src="badge.svg"></a> <a href="#"><img src="b2.svg"></a></p>
  <div class="markdown-heading"><h1 class="heading-element">DumbTV</h1><a id="user-content-dumbtv" class="anchor" href="#dumbtv">#</a></div>
  <p>A launcher for <code>Fire TV</code> that hides the ads.</p>
  <ul><li><p>Fast</p></li><li>No tracking<ul><li>none at all</li></ul></li></ul>
  <pre><code>npm install dumbtv</code></pre>
  <table><tr><td>Device</td></tr></table>
  <details><summary>Logs</summary><p>very long log</p></details>
  <p>A launcher for <code>Fire TV</code> that hides the ads.</p>
  <p> · </p>
</article></div>`

describe('readmeToText', () => {
  const text = readmeToText(GITHUB_HTML)

  it('keeps headings, paragraphs and list items in order', () => {
    expect(text.split('\n')).toEqual([
      '# DumbTV',
      'A launcher for Fire TV that hides the ads.',
      '- Fast',
      '- No tracking none at all',
    ])
  })

  it('drops code blocks, tables, collapsed sections and badge rows', () => {
    expect(text).not.toMatch(/npm install|Device|very long log|·/)
  })
})

describe('estimateTokens', () => {
  it('weighs CJK and other scripts more than Latin text', () => {
    expect(estimateTokens('abcdef')).toBe(2)
    expect(estimateTokens('日本語')).toBe(3)
    expect(estimateTokens('Привет')).toBe(3)
  })
})

describe('fitToBudget', () => {
  it('keeps whole lines from the top until the budget runs out', () => {
    const text = ['a'.repeat(30), 'b'.repeat(30), 'c'.repeat(30)].join('\n')
    expect(fitToBudget(text, 25)).toBe(['a'.repeat(30), 'b'.repeat(30)].join('\n'))
  })

  it('cuts the first line when it alone is over the budget', () => {
    const fitted = fitToBudget('x'.repeat(300), 10)
    expect(fitted.length).toBeLessThan(300)
    expect(estimateTokens(fitted)).toBeLessThanOrEqual(10)
  })
})

describe('buildSummaryMessages', () => {
  it('sends a worked example and then the project text', () => {
    const repo = makeRepo({ name: 'b', description: 'Does things.' })
    const messages = buildSummaryMessages(repo, '# B\nMore.')
    expect(messages.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user'])
    expect(messages[0].content).toMatch(/Brazilian Portuguese/)
    expect(messages.at(-1).content).toBe('Project name: b\n\nText:\nDoes things.\n# B\nMore.')
  })

  it('works without a description', () => {
    const repo = makeRepo({ name: 'b', description: null })
    expect(buildSummaryMessages(repo, 'x').at(-1).content).toBe('Project name: b\n\nText:\nx')
  })
})

describe('buildSummaryPrompt', () => {
  it("writes Gemma's chat format and starts the answer in Portuguese", () => {
    const { prompt, prefill } = buildSummaryPrompt(makeRepo({ name: 'bat' }), 'x')
    expect(prefill).toBe('O bat é')
    // No system role in Gemma: the instructions open the first user turn.
    expect(prompt.startsWith('<start_of_turn>user\nYou write short summaries')).toBe(true)
    expect(prompt.match(/<start_of_turn>/g)).toHaveLength(4)
    expect(prompt.endsWith('<end_of_turn>\n<start_of_turn>model\nO bat é')).toBe(true)
  })
})

describe('cleanSummary', () => {
  it('removes markdown and labels', () => {
    expect(cleanSummary('**Resumo:** O `dumbtv` é um launcher.')).toBe('O dumbtv é um launcher.')
  })

  it('drops a sentence cut off by the token limit', () => {
    expect(cleanSummary('É um launcher. Ele serve para quem')).toBe('É um launcher.')
  })

  it('keeps a single unfinished sentence rather than returning nothing', () => {
    expect(cleanSummary('É um launcher para')).toBe('É um launcher para')
  })

  it('keeps at most three sentences and does not split versions', () => {
    const text = 'Usa a v0.3.x do modelo. Dois. Três! Quatro? Cinco.'
    expect(cleanSummary(text)).toBe('Usa a v0.3.x do modelo. Dois. Três!')
  })
})

describe('isUsableSummary', () => {
  it('accepts a Portuguese summary, even with a name in another script', () => {
    expect(isUsableSummary('O bat é um clone do cat com destaque de sintaxe.')).toBe(true)
    expect(
      isUsableSummary('O YesPlayMusic é um player para o 网易云 Music, com letras e MVs.'),
    ).toBe(true)
  })

  it('rejects answers mostly in other scripts and near-empty text', () => {
    expect(
      isUsableSummary('O Umi-OCR é 一个免费的开源离线 OCR 工具，支持截屏和批量导入图片。'),
    ).toBe(false)
    expect(isUsableSummary('O x é.')).toBe(false)
  })
})

describe('looksPortuguese', () => {
  it('accepts Portuguese and refuses French, Spanish and English in the same alphabet', () => {
    expect(looksPortuguese('O bat é uma ferramenta de linha de comando para ver arquivos.')).toBe(
      true,
    )
    expect(
      looksPortuguese(
        'O AfriFlow élabore une plateforme web qui combine un marketplace et un espace.',
      ),
    ).toBe(false)
    expect(looksPortuguese('O bat es una herramienta de línea de comandos con colores.')).toBe(
      false,
    )
    expect(looksPortuguese('O bat is a command line tool for viewing files with colors.')).toBe(
      false,
    )
  })

  it('counts Portuguese-only endings like -ção', () => {
    expect(looksPortuguese('O x: aplicação de gestão e integração.')).toBe(true)
  })
})

describe('retry prompt', () => {
  it('starts the second attempt with "é um projeto", which only continues in Portuguese', () => {
    expect(buildSummaryPrompt(makeRepo({ name: 'bat' }), 'x', { attempt: 1 }).prefill).toBe(
      'O bat é um projeto',
    )
  })
})

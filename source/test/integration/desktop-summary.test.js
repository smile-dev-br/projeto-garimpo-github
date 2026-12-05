// Runs the real model on this computer through the desktop engine and the app's own
// summary pipeline. Skipped when the model has not been downloaded (npm run model:download).
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { JSDOM } from 'jsdom'
import { createNodeEngine } from '../../src-electron/llm/node-engine.js'
import { CONTEXT_TOKENS, MODEL_FILE } from '@/services/summary-model.js'
import { isUsableSummary } from '@/services/summary.js'
import { summarize } from '@/services/summarizer.js'

const modelPath = fileURLToPath(new URL(`../../models/${MODEL_FILE}`, import.meta.url))

const README = `<article>
  <h1>bat</h1>
  <p>A cat(1) clone with syntax highlighting and Git integration.</p>
  <h2>Features</h2>
  <ul>
    <li>Syntax highlighting for a large number of programming and markup languages.</li>
    <li>Git integration: shows modifications with respect to the index.</li>
    <li>Automatic paging when the output is too large for one screen.</li>
  </ul>
  <pre><code>bat README.md</code></pre>
</article>`
const repo = { id: 1, name: 'bat', description: 'A cat(1) clone with wings.' }

describe.skipIf(!existsSync(modelPath))('desktop summary with the real model', () => {
  let engine
  let previousParser

  beforeAll(async () => {
    previousParser = globalThis.DOMParser
    globalThis.DOMParser = new JSDOM().window.DOMParser
    engine = createNodeEngine({ modelPath, contextSize: CONTEXT_TOKENS })
    await engine.load()
  }, 60_000)

  afterAll(() => {
    globalThis.DOMParser = previousParser
  })

  it('writes a short Portuguese summary, streaming as it goes', async () => {
    const partials = []
    const summary = await summarize(repo, README, {
      engine,
      onToken: (partial) => partials.push(partial),
    })

    expect(summary.startsWith('O bat é')).toBe(true)
    expect(isUsableSummary(summary)).toBe(true)
    expect(summary.length).toBeLessThan(600)
    expect(partials.length).toBeGreaterThan(3)
  }, 60_000)

  it('stops mid-generation when asked', async () => {
    let stopped = false
    const job = summarize(repo, README, {
      engine,
      onToken: () => {
        if (!stopped) {
          stopped = true
          engine.stop()
        }
      },
    })
    expect(await job).toBeNull()
  }, 60_000)
})

import { GENERATION, MODEL_FILE } from './summary-model.js'
import {
  buildSummaryPrompt,
  cleanSummary,
  fitToBudget,
  isUsableSummary,
  looksPortuguese,
  PREFILLS,
  readmeToText,
} from './summary.js'
import { getEngine } from './llm/index.js'
import { loadEngine, releaseEngine, takeEngine } from './llm/runner.js'

// Hidden in the plain browser, where there is no engine to run the model.
export function isSummaryAvailable() {
  return getEngine(MODEL_FILE) !== null
}

export class UnusableSummaryError extends Error {
  constructor(message = 'O modelo não conseguiu resumir este README.') {
    super(message)
    this.name = 'UnusableSummaryError'
  }
}

let running = null

// One summary at a time: starting a new one stops the previous, and a translation in
// progress is paused (see llm/runner.js). The engine can be passed in (the evaluation
// script does that); the app uses the platform's own.
export async function summarize(
  repo,
  rawHtml,
  { onToken = () => {}, onStatus = () => {}, engine = getEngine(MODEL_FILE) } = {},
) {
  await stopSummary()
  const readmeText = fitToBudget(readmeToText(rawHtml))
  // With nothing to read, the model makes up a whole project.
  if (!readmeText && !repo.description) {
    throw new UnusableSummaryError('Este README não tem texto para resumir.')
  }
  await takeEngine('summary', stopSummary)
  try {
    await loadEngine(engine, onStatus)
    onStatus('reading')

    // The summary must be in Brazilian Portuguese: an answer in another language gets one
    // more try with a firmer start (see PREFILLS), and is refused if it slips again.
    for (let attempt = 0; attempt < PREFILLS.length; attempt++) {
      const summary = await runOnce(engine, repo, readmeText, attempt, onStatus, onToken)
      if (summary === null) return null
      if (!isUsableSummary(summary)) throw new UnusableSummaryError()
      if (looksPortuguese(summary)) return summary
    }
    throw new UnusableSummaryError('O modelo respondeu em outro idioma. Tente de novo.')
  } finally {
    releaseEngine('summary')
  }
}

async function runOnce(engine, repo, readmeText, attempt, onStatus, onToken) {
  const { prompt, prefill } = buildSummaryPrompt(repo, readmeText, { attempt })
  let partial = prefill
  // A retry replaces the text on screen with the new start.
  if (attempt > 0) onToken(partial)
  const job = engine.complete({ prompt, ...GENERATION }, (chunk) => {
    if (partial === prefill) onStatus('writing')
    partial += chunk
    onToken(partial)
  })
  running = { engine, job }
  try {
    const result = await job
    if (result.interrupted) return null
    // Some models start right after the "é" without a space ("éum").
    const text = /^[\s,.;:!?]/.test(result.text) ? result.text : ` ${result.text}`
    return cleanSummary(prefill + text)
  } finally {
    if (running?.job === job) running = null
  }
}

export async function stopSummary() {
  if (!running) return
  const { engine, job } = running
  running = null
  await engine.stop()
  await job.catch(() => {})
}

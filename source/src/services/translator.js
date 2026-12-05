// Runs the translation of a document's segments (see translation.js), block by block:
//
//   1. lines translated before come back at once (generated.js);
//   2. the rest goes to the model in blocks, starting where the reader is;
//   3. each answer is checked; a block that fails is tried again, then line by line;
//   4. a line that still fails stays in the original, marked.
//
// Each line appears translated as soon as its block is done.
import { getEngine } from './llm/index.js'
import { loadEngine, releaseEngine, takeEngine } from './llm/runner.js'
import { estimateTokens } from './summary.js'
import {
  applyTranslation,
  buildBlock,
  buildNodes,
  buildTranslationPrompt,
  checkTranslation,
  markFailed,
  markWorking,
  splitAnswer,
  tooLong,
} from './translation.js'
import { savedLine, saveLines } from './generated.js'
import {
  answerTokens,
  GENERATION,
  RETRY_TEMPERATURE,
  TRANSLATION_MODEL,
} from './translation-model.js'

export function isTranslationAvailable() {
  return getEngine(TRANSLATION_MODEL) !== null
}

let running = null

export async function stopTranslation() {
  if (!running) return
  const current = running
  running = null
  current.stopped = true
  await current.engine.stop()
  await current.job?.catch(() => {})
}

// Puts the translations kept for this document in place, and marks again the lines that
// failed. Returns the segments never tried. place = { repoId, docKey }: whose document
// it is (see generated.js).
export function applySaved(segments, language, place) {
  const pending = []
  for (const segment of segments) {
    const saved = savedLine(place, language, segment.line)
    const nodes = typeof saved === 'string' && buildNodes(segment, saved)
    if (nodes) applyTranslation(segment, nodes)
    else if (saved === FAILED) markFailed(segment)
    else pending.push(segment)
  }
  return pending
}

// Kept in place of a translation: the line was tried and stayed in the original.
const FAILED = false

function fail(segment, language, place) {
  markFailed(segment)
  saveLines(place, language, [[segment.line, FAILED]])
}

// Translates `segments` (those applySaved left). Resolves to 'done' or 'stopped'.
//   onStatus(status)   'preparing' (loading the model) or 'translating'
//   onProgress()       after each block
//   pickStart(pending) index of the segment to start the next block from (where the
//                      reader is); the first one by default
//   place              { repoId, docKey }, where the translated lines are kept
export async function translateSegments(
  segments,
  language,
  {
    place,
    onStatus = () => {},
    onProgress = () => {},
    pickStart = () => 0,
    engine = getEngine(TRANSLATION_MODEL),
  } = {},
) {
  await stopTranslation()
  const run = { engine, stopped: false, job: null }
  running = run
  await takeEngine('translation', stopTranslation)
  try {
    const pending = segments.filter((segment) => {
      if (!tooLong(segment)) return true
      markFailed(segment)
      return false
    })
    if (!pending.length) return 'done'
    await loadEngine(engine, onStatus)
    if (run.stopped) return 'stopped'
    onStatus('translating')

    while (pending.length) {
      const start = Math.min(Math.max(pickStart(pending), 0), pending.length - 1)
      const block = buildBlock(pending, start)
      markWorking(block, true)
      const finished = await translateBlock(run, block, language, place).finally(() =>
        markWorking(block, false),
      )
      if (!finished || run.stopped) return 'stopped'
      pending.splice(start, block.length)
      onProgress()
    }
    return 'done'
  } finally {
    if (running === run) running = null
    releaseEngine('translation')
  }
}

// One model answer. null when stopped.
async function ask(run, segments, language, { retry = false } = {}) {
  const text = segments.map((s) => s.line).join('\n')
  const cjk = ['zh', 'ja', 'ko'].includes(language)
  run.job = run.engine.complete(
    {
      prompt: buildTranslationPrompt(text, { language }),
      maxTokens: answerTokens(estimateTokens(text), cjk),
      ...GENERATION,
      ...(retry ? { temperature: RETRY_TEMPERATURE } : {}),
    },
    () => {},
  )
  const result = await run.job
  run.job = null
  if (run.stopped || result.interrupted) return null
  return result.text
}

// The answer's problems, including formatting that did not come back; and the nodes of
// each line when it passes.
function check(segments, answer, language) {
  const source = segments.map((s) => s.line).join('\n')
  const problems = checkTranslation(source, answer, language)
  const lines = splitAnswer(answer, segments)
  const nodes = lines?.map((line, i) => buildNodes(segments[i], line))
  if (!lines) problems.push('lines')
  else if (nodes.some((n) => !n)) problems.push('format')
  const result = { problems: [...new Set(problems)], lines, nodes }
  // Each attempt, for whoever reads the console (DevTools): why a passage failed.
  console.info('[tradução]', result.problems.length ? result.problems.join(', ') : 'ok', {
    source,
    answer,
  })
  return result
}

function accept(segments, language, place, lines, nodes) {
  segments.forEach((segment, i) => applyTranslation(segment, nodes[i]))
  saveLines(
    place,
    language,
    segments.map((segment, i) => [segment.line, lines[i]]),
  )
}

// Resolves to false when stopped.
async function translateBlock(run, block, language, place) {
  // 1st: as is. 2nd: the same request at another temperature.
  for (const retry of [false, true]) {
    const answer = await ask(run, block, language, { retry })
    if (answer === null) return false
    const result = check(block, answer, language)
    if (!result.problems.length) {
      accept(block, language, place, result.lines, result.nodes)
      return true
    }
  }
  // 3rd: line by line. A single line has nothing more to split.
  for (const segment of block) {
    if (block.length === 1) {
      fail(segment, language, place)
      continue
    }
    const answer = await ask(run, [segment], language)
    if (answer === null) return false
    const result = check([segment], answer, language)
    if (result.problems.length) fail(segment, language, place)
    else accept([segment], language, place, result.lines, result.nodes)
  }
  return true
}

// Translation of the document on screen, in blocks. This module is the plain part (no
// model): finding the text in the rendered HTML, joining it into blocks, the prompt,
// checking an answer and putting the translation in place. translator.js runs the model.
//
// Each heading, paragraph, list item or table cell is a *segment*, written to the model
// as one line ("# " for headings, "- " for items). Inline formatting
// travels as a small markup the model knows from Markdown, so links and code survive:
//   **bold**  *italic*  `code`  [link text](1)
// Code comes back exactly as it was (never translated); a link keeps its address.
import { estimateTokens, looksPortuguese } from './summary.js'
import { detectLanguage } from './language.js'
import { BLOCK_MAX, BLOCK_MIN, LINE_MAX, TRANSLATION_CHAT_FORMAT } from './translation-model.js'
import { chatPrompt } from './chat-format.js'

const SEGMENTS = 'h1, h2, h3, h4, h5, h6, p, li, dt, dd, th, td, summary, blockquote'
// Children that are blocks of their own: a list inside an item is not part of its line.
const BLOCK_CHILDREN =
  'p, ul, ol, dl, pre, table, div, blockquote, details, figure, hr, h1, h2, h3, h4, h5, h6'
const NEVER = 'pre, svg, script, style'
const MEDIA = 'img, picture, svg, video, audio, iframe'
const CODE = 'code, kbd, samp'

const letters = (text) => /\p{L}/u.test(text)

// ---------- From the HTML to lines ----------

// Spaces around the words stay outside the markers: "** bold **" would not read back.
function wrap(open, inner, close) {
  const [, before, text, after] = inner.match(/^(\s*)([\s\S]*?)(\s*)$/)
  return text ? `${before}${open}${text}${close}${after}` : inner
}

function toMarkup(nodes) {
  const links = []
  const codes = []
  const lead = []
  const trail = []
  let started = false
  const walk = (node) => {
    if (node.nodeType === 3) {
      if (/\S/.test(node.textContent)) started = true
      return node.textContent
    }
    if (node.nodeType !== 1) return ''
    const tag = node.tagName.toLowerCase()
    // Images (and links that are only an image, like badges) are not text: they go back
    // before or after the translated words.
    const media =
      node.matches(MEDIA) ||
      (tag === 'a' && !letters(node.textContent) && node.querySelector(MEDIA))
    if (media) {
      ;(started ? trail : lead).push(node)
      return ''
    }
    if (node.matches(CODE)) {
      started = true
      codes.push(node)
      return `\`${node.textContent.replace(/`/g, "'").replace(/\s+/g, ' ')}\``
    }
    if (tag === 'br') return ' '
    const inner = [...node.childNodes].map(walk).join('')
    if (tag === 'a' && node.hasAttribute('href')) {
      links.push(node)
      return wrap('[', inner, `](${links.length})`)
    }
    if (tag === 'strong' || tag === 'b') return wrap('**', inner, '**')
    if (tag === 'em' || tag === 'i') return wrap('*', inner, '*')
    return inner
  }
  const text = nodes.map(walk).join('').replace(/\s+/g, ' ').trim()
  return { text, links, codes, lead, trail }
}

function kindOf(el) {
  if (/^H\d$/.test(el.tagName)) return 'heading'
  if (el.tagName === 'LI') return 'item'
  return 'text'
}
const PREFIX = { heading: '# ', item: '- ', text: '' }

// Words left once code, link numbers, addresses and emoji codes (:beer:) are taken out:
// what there is to translate.
const words = (markup) =>
  markup
    .replace(/`[^`]*`/g, ' ')
    .replace(/\]\(\d+\)/g, ']')
    .replace(/\b(?:https?:\/\/|www\.)\S+/g, ' ')
    .replace(/:[a-z0-9_+-]+:/g, ' ')

// The segments of a rendered document, in reading order. A segment already in Portuguese
// (a pt-BR README that quotes an English sentence is translated; the reverse is not) or
// without words is left out.
export function findSegments(root) {
  const segments = []
  for (const el of root.querySelectorAll(SEGMENTS)) {
    if (el.closest(NEVER)) continue
    const nodes = [...el.childNodes].filter(
      (node) => !(node.nodeType === 1 && node.matches(BLOCK_CHILDREN)),
    )
    const { text, links, codes, lead, trail } = toMarkup(nodes)
    const plain = words(text)
    if (!letters(plain)) continue
    if (plain.split(/\s+/).length >= 6 && detectLanguage(plain) === 'pt') continue
    const kind = kindOf(el)
    const line = PREFIX[kind] + text
    segments.push({
      el,
      kind,
      line,
      links,
      codes,
      lead,
      trail,
      original: nodes,
      current: nodes,
      tokens: estimateTokens(line),
    })
  }
  return segments
}

// A segment too long to translate with its answer inside the model's context.
export const tooLong = (segment) => segment.tokens > LINE_MAX

// ---------- Blocks ----------

// Joins segments from `start` until the block has BLOCK_MIN tokens, without passing
// BLOCK_MAX: one paragraph is little, take two; still little, take three.
export function buildBlock(segments, start = 0) {
  const block = []
  let tokens = 0
  for (let i = start; i < segments.length; i++) {
    const cost = segments[i].tokens + 1
    if (block.length && tokens + cost > BLOCK_MAX) break
    block.push(segments[i])
    tokens += cost
    if (tokens >= BLOCK_MIN) break
  }
  return block
}

// ---------- The prompt ----------

// The prompt of HY-MT's model card, as is: a model trained only to translate does best
// with the request it was trained on (the lab compared it with instructions + example,
// which the chat models needed). Chinese gets the card's Chinese request. A retry sends
// the same request at another temperature (translation-model.js): the model would not
// understand "what went wrong".
export function buildTranslationPrompt(text, { language } = {}) {
  const request =
    language === 'zh'
      ? `将以下文本翻译为巴西葡萄牙语，注意只需要输出翻译后的结果，不要额外解释：\n${text}`
      : `Translate the following segment into Brazilian Portuguese, without additional explanation.\n${text}`
  return chatPrompt(TRANSLATION_CHAT_FORMAT, [{ role: 'user', content: request }])
}

// ---------- Checking an answer ----------

const wordList = (text) => text.toLowerCase().match(/\p{L}[\p{L}\d'-]*/gu) || []
// The words a translation changes: lowercase first letter, no digits.
const translatableWords = (text) =>
  (text.match(/\p{L}[\p{L}\d'-]*/gu) || [])
    .filter((w) => /^\p{Ll}/u.test(w) && !/\d/.test(w))
    .map((w) => w.toLowerCase())
const numberList = (text) => text.match(/\d+(?:[.,]\d+)*/g) || []
const nonLatin = (text) =>
  (text.match(/\p{L}/gu)?.length ?? 0) - (text.match(/\p{Script=Latin}/gu)?.length ?? 0)
const outputLines = (text) => text.split('\n').filter((line) => line.trim())

// What is wrong with a translation (empty list: approved). It catches what can be
// measured (left in English, copied, a line lost, a loop); it cannot tell a good
// translation from a clumsy one.
export function checkTranslation(source, output, sourceLanguage) {
  const problems = []
  const text = output.trim()
  if (!text) return ['empty']
  const plain = words(text)

  // Another alphabet: in the whole answer, or in one line left untranslated (8+ letters;
  // a list of languages like "中文 | English | 日本語" passes).
  const allLetters = plain.match(/\p{L}/gu)?.length ?? 0
  const latin = plain.match(/\p{Script=Latin}/gu)?.length ?? 0
  const lineLeft = outputLines(plain).some((line) => nonLatin(line) >= 8)
  // Another language: only when one is actually recognized. A text too short to tell
  // ("# Estruturas de Dados") or ambiguous ("de" is Portuguese, Spanish and French) passes;
  // an answer left untranslated is caught by the copy check below.
  const short = wordList(plain).length < 6
  const language = detectLanguage(plain)
  if ((allLetters && latin / allLetters < 0.8) || lineLeft) problems.push('script')
  else if (!short && !looksPortuguese(plain) && language && language !== 'pt') {
    problems.push('language')
  }

  // A copy: almost every word *to translate* comes back the same. Words with a capital
  // or a digit are, almost always, names and technical terms (React, TypeScript, Google),
  // the same in any translation: they do not count. "- 08: React + TypeScript (Día 01):
  // props y state" has only props, y, state to translate; without this rule it was a
  // "copy". With few words to translate, only when identical; with none ("React Redux
  // Toolkit + Rome Tools", "# AfriFlow"), never a copy.
  const sourceWords = wordList(words(source))
  const outputWords = wordList(plain)
  const toTranslate = translatableWords(words(source))
  if (sourceLanguage !== 'pt' && toTranslate.length >= 4) {
    const seen = new Set(outputWords)
    if (toTranslate.filter((w) => seen.has(w)).length / toTranslate.length > 0.7) {
      problems.push('copy')
    }
  } else if (
    sourceLanguage !== 'pt' &&
    toTranslate.length >= 1 &&
    sourceWords.length >= 2 &&
    outputWords.join(' ') === sourceWords.join(' ')
  ) {
    problems.push('copy')
  }

  // Length: Portuguese runs a little longer than English; Chinese grows a lot.
  const cjk = ['zh', 'ja', 'ko'].includes(sourceLanguage)
  const ratio = text.length / source.length
  if (ratio < (cjk ? 1.2 : 0.6) || ratio > (cjk ? 6 : 1.9)) problems.push('length')

  // Lines: one answer line per source line, or the translation cannot go back in place.
  if (outputLines(text).length !== outputLines(source).length) problems.push('lines')

  // Numbers (versions, dates, amounts) do not change in a translation.
  const numbers = new Set(numberList(text))
  if (numberList(source).some((n) => !numbers.has(n))) problems.push('numbers')

  // Repetition: the same 4 words three times, or the same line twice.
  const seen = new Map()
  for (let i = 0; i + 4 <= outputWords.length; i++) {
    const key = outputWords.slice(i, i + 4).join(' ')
    seen.set(key, (seen.get(key) || 0) + 1)
  }
  const longLines = outputLines(text)
    .map((line) => line.trim())
    .filter((line) => line.length > 20)
  if ([...seen.values()].some((n) => n >= 3) || new Set(longLines).size < longLines.length) {
    problems.push('repetition')
  }
  return problems
}

// The answer, one line per segment, without the markers the line was sent with.
export function splitAnswer(output, segments) {
  const lines = outputLines(output.trim())
  if (lines.length !== segments.length) return null
  return lines.map((line, i) => {
    const text = line.trim()
    if (segments[i].kind === 'heading') return text.replace(/^#+\s*/, '')
    if (segments[i].kind === 'item') return text.replace(/^(?:[-*•]|\d+[.)])\s+/, '')
    return text.replace(/^(?:#+|[-•])\s+/, '')
  })
}

// ---------- Back into the HTML ----------

const TOKEN = /`([^`]*)`|\*\*(.+?)\*\*|\*([^*\s][^*]*?)\*|\[([^\]]+)\]\((\d+)\)/g

// Builds the nodes of a translated line. Returns null when the formatting did not come
// back whole (a code span or a link missing, repeated or invented).
export function buildNodes(segment, text) {
  const doc = segment.el.ownerDocument
  const state = { code: 0, links: new Set() }
  const parse = (input) => {
    const out = []
    let last = 0
    for (const match of input.matchAll(TOKEN)) {
      if (match.index > last) out.push(doc.createTextNode(input.slice(last, match.index)))
      const [, code, bold, italic, linkText, linkNumber] = match
      if (code !== undefined) {
        const original = segment.codes[state.code++]
        if (!original) throw new Error('code')
        out.push(original.cloneNode(true))
      } else if (bold !== undefined || italic !== undefined) {
        const el = doc.createElement(bold !== undefined ? 'strong' : 'em')
        el.append(...parse(bold ?? italic))
        out.push(el)
      } else {
        const n = Number(linkNumber)
        const original = segment.links[n - 1]
        if (!original || state.links.has(n)) throw new Error('link')
        state.links.add(n)
        const link = original.cloneNode(false)
        link.append(...parse(linkText))
        out.push(link)
      }
      last = match.index + match[0].length
    }
    if (last < input.length) out.push(doc.createTextNode(input.slice(last)))
    return out
  }
  try {
    const nodes = parse(text)
    if (state.code !== segment.codes.length || state.links.size !== segment.links.length)
      return null
    // Leftover marks mean a link or a code span the model broke.
    if (nodes.some((n) => n.nodeType === 3 && /`|\]\(\d+\)/.test(n.textContent))) return null
    const space = () => doc.createTextNode(' ')
    return [
      ...segment.lead.flatMap((node) => [node.cloneNode(true), space()]),
      ...nodes,
      ...segment.trail.flatMap((node) => [space(), node.cloneNode(true)]),
    ]
  } catch {
    return null
  }
}

function swap(segment, next) {
  if (segment.current === next) return
  segment.current[0].before(...next)
  for (const node of segment.current) node.remove()
  segment.current = next
}

// The document shows the translation like a diff: what was translated (tr-done), what
// the model is working on (tr-working) and what stayed in the original (tr-failed) are
// marked (markdown.css). "Ver original" takes the marks away.

// Puts a translated line in place of the original (kept, for "Ver original").
export function applyTranslation(segment, nodes) {
  segment.translated = nodes
  segment.failed = false
  segment.el.classList.remove('tr-failed', 'tr-working')
  segment.el.classList.add('tr-done')
  segment.el.removeAttribute('title')
  swap(segment, nodes)
}

// A segment the model could not translate stays in the original, marked.
export function markFailed(segment) {
  segment.failed = true
  segment.el.classList.remove('tr-working')
  segment.el.classList.add('tr-failed')
  segment.el.title = 'Trecho mantido no original: a tradução não passou na conferência.'
}

// The segments of the block the model is translating now.
export function markWorking(segments, working) {
  for (const segment of segments) segment.el.classList.toggle('tr-working', working)
}

// Switches every translated segment between the original and the translation.
export function showOriginal(segments, original) {
  for (const segment of segments) {
    if (segment.translated) {
      swap(segment, original ? segment.original : segment.translated)
      segment.el.classList.toggle('tr-done', !original)
    }
    if (segment.failed) segment.el.classList.toggle('tr-failed', !original)
  }
}

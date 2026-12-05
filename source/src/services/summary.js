import { CHAT_FORMAT, README_TOKENS } from './summary-model.js'
import { chatPrompt } from './chat-format.js'

// Code, images, tables and collapsed sections cost many tokens and say little about
// what the project is, so the model only sees headings, paragraphs and list items.
const DROPPED = 'pre, img, picture, svg, table, details, script, style, a.anchor'
const BLOCKS = 'h1, h2, h3, h4, h5, h6, p, li, blockquote'

export function readmeToText(rawHtml) {
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html')
  const root = doc.querySelector('article') || doc.body
  root.querySelectorAll(DROPPED).forEach((el) => el.remove())
  // textContent glues nested blocks together ("tracking<ul><li>none" → "trackingnone").
  root.querySelectorAll(`${BLOCKS}, ul, ol, div, br`).forEach((el) => el.before(' '))

  const seen = new Set()
  const lines = []
  root.querySelectorAll(BLOCKS).forEach((el) => {
    // Nested blocks (a <p> inside an <li>) are already part of the outer one's text.
    if (el.parentElement?.closest(BLOCKS)) return
    const text = el.textContent.replace(/\s+/g, ' ').trim()
    // Badge rows and separators end up with no letters at all.
    if (!/\p{L}/u.test(text) || seen.has(text)) return
    seen.add(text)
    if (/^H\d$/.test(el.tagName)) lines.push(`# ${text}`)
    else if (el.tagName === 'LI') lines.push(`- ${text}`)
    else lines.push(text)
  })
  return lines.join('\n')
}

// Rough count for the models' tokenizers: CJK is about one token per character, other
// non-Latin scripts about two characters per token, Latin text about three.
export function estimateTokens(text) {
  const cjk = text.match(
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu,
  )
  const otherLetters = text.match(
    /[^\p{Script=Latin}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\P{L}]/gu,
  )
  const cjkCount = cjk?.length ?? 0
  const otherCount = otherLetters?.length ?? 0
  const rest = text.length - cjkCount - otherCount
  return Math.ceil(cjkCount + otherCount / 2 + rest / 3)
}

// Keeps whole lines from the top (the intro matters most) until the budget runs out.
export function fitToBudget(text, maxTokens = README_TOKENS) {
  const kept = []
  let used = 0
  for (const line of text.split('\n')) {
    const cost = estimateTokens(line) + 1
    if (used + cost > maxTokens) {
      if (!kept.length) kept.push(line.slice(0, Math.floor((line.length * maxTokens) / cost)))
      break
    }
    kept.push(line)
    used += cost
  }
  return kept.join('\n')
}

// Tested on real READMEs with the 0.5B model: English instructions plus one worked
// example beat Portuguese instructions, metadata labels (which it copied back) and a
// second example (whose content leaked into the answers).
const SYSTEM_PROMPT =
  'You write short summaries of software projects in Brazilian Portuguese. ' +
  'The text may be in any language. Answer with 2 or 3 sentences: what the project is, ' +
  'what it does and who it is for. Use only facts from the text. Plain text only.'

const EXAMPLE = [
  {
    role: 'user',
    content:
      'Project name: ripgrep\n\nText:\nripgrep is a line-oriented search tool that recursively ' +
      'searches the current directory for a regex pattern. By default, ripgrep will respect ' +
      'gitignore rules and automatically skip hidden files.',
  },
  {
    role: 'assistant',
    content:
      'O ripgrep é uma ferramenta de linha de comando que busca padrões de texto (regex) em ' +
      'pastas, de forma recursiva. Ele respeita o .gitignore e ignora arquivos ocultos, e é ' +
      'voltado para quem precisa pesquisar código rapidamente.',
  },
]

export function buildSummaryMessages(repo, readmeText) {
  const text = [repo.description, readmeText].filter(Boolean).join('\n')
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    ...EXAMPLE,
    { role: 'user', content: `Project name: ${repo.name}\n\nText:\n${text}` },
  ]
}

// Starting the answer for the model keeps it in Portuguese: without this it tends to
// reply in the README's language (Chinese, Spanish...). The prompt is written in the
// model's chat format by hand (chat-format.js): the plugins' chat APIs cannot prefill.
//
// The plain "O bat é" lets the model glue the "é" to a French word ("élabore une...")
// and carry on in French, so a retry starts with "é um projeto", which only continues in
// Portuguese and fits any project.
export const PREFILLS = ['é', 'é um projeto']

export function buildSummaryPrompt(repo, readmeText, { attempt = 0 } = {}) {
  const prefill = `O ${repo.name} ${PREFILLS[Math.min(attempt, PREFILLS.length - 1)]}`
  const prompt = chatPrompt(CHAT_FORMAT, buildSummaryMessages(repo, readmeText), prefill)
  return { prompt, prefill }
}

const MAX_SENTENCES = 3

// Removes the markdown and labels small models add anyway, drops a sentence cut off by
// the token limit and keeps the first sentences, since small models tend to ramble on.
export function cleanSummary(text) {
  let clean = text
    .replace(/[*_`#>]+/g, '')
    .replace(/^\s*(resumo|summary)\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
  // A sentence ends before a capital letter, so "v0.3.x" or "e.g. this" are not split.
  const sentences = clean.split(/(?<=[.!?…])\s+(?=[\p{Lu}\d])/u)
  if (sentences.length > 1 && !/[.!?…]$/.test(sentences.at(-1))) sentences.pop()
  return sentences.slice(0, MAX_SENTENCES).join(' ')
}

// The model sometimes slips back into the README's script (Chinese, Russian...). A name
// like 网易云 inside a Portuguese sentence is fine; a mostly non-Latin answer is not.
export function isUsableSummary(text) {
  const letters = text.match(/\p{L}/gu)?.length ?? 0
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0
  return text.length >= 20 && latin / letters >= 0.8
}

// Small, frequent words that give a language away. Latin-script answers in French,
// Spanish or English pass isUsableSummary, so the words decide.
const WORDS = {
  pt: [
    'é',
    'um',
    'uma',
    'para',
    'com',
    'não',
    'são',
    'os',
    'as',
    'do',
    'da',
    'dos',
    'das',
    'no',
    'na',
    'em',
    'ao',
    'pelo',
    'pela',
    'seu',
    'sua',
    'também',
    'você',
  ],
  fr: [
    'le',
    'la',
    'les',
    'une',
    'des',
    'du',
    'et',
    'est',
    'dans',
    'pour',
    'avec',
    'qui',
    'sont',
    'au',
    'aux',
    'leur',
    'sur',
    'ce',
    'cette',
  ],
  es: [
    'el',
    'los',
    'las',
    'una',
    'es',
    'y',
    'del',
    'con',
    'para',
    'su',
    'sus',
    'también',
    'está',
    'como',
    'al',
  ],
  en: [
    'the',
    'and',
    'is',
    'of',
    'to',
    'for',
    'with',
    'it',
    'that',
    'this',
    'are',
    'an',
    'on',
    'your',
  ],
}

// Endings only Portuguese uses (informação, aplicações, também).
const PT_ENDINGS = /(ção|ções|ões|ão)$/

export function looksPortuguese(text) {
  const words = text.toLowerCase().match(/\p{L}+/gu) || []
  const score = { pt: 0, fr: 0, es: 0, en: 0 }
  for (const word of words) {
    for (const [lang, list] of Object.entries(WORDS)) if (list.includes(word)) score[lang]++
    if (PT_ENDINGS.test(word)) score.pt++
  }
  return score.pt > 0 && score.pt >= Math.max(score.fr, score.es, score.en)
}

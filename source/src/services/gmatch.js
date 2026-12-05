// The .gmatch file: your list of Match and Super Match projects.
//
// JSON Lines (https://jsonlines.org): one project per line, nothing else (no header,
// no dislikes, no app settings), newest first, like the Collection screen:
//
//   {"repo":"sharkdp/bat","decision":"super_matched","stars":50000,"language":"Rust",
//    "topics":["cli"],"description":"…","id":1234,"decided_at":"…"}
//
// One project per line keeps the file readable and greppable, and a damaged line is
// reported by number instead of spoiling the whole file. JSON.stringify escapes line
// breaks inside strings, so a project never spills onto a second line. The own
// extension keeps JSON viewers and the Android picker from treating it as generic JSON.
import { COLLECTED, summarize } from './saved-repo.js'

export const GMATCH_EXTENSION = '.gmatch'

export class GmatchError extends Error {
  constructor(message) {
    super(message)
    this.name = 'GmatchError'
  }
}

// Field order for reading the file: what the project is first, bookkeeping last.
function toLine({ repo, decision, stars, language, topics, description, id, decided_at }) {
  return JSON.stringify({ repo, decision, stars, language, topics, description, id, decided_at })
}

// `decisions` is the app's saved map; only Match and Super Match go into the file.
export function toGmatch(decisions) {
  const lines = Object.values(decisions)
    .filter((saved) => COLLECTED.includes(saved.decision))
    .sort((a, b) => new Date(b.decided_at) - new Date(a.decided_at))
    .map(toLine)
  return lines.length ? `${lines.join('\n')}\n` : ''
}

function isMatch(item) {
  return item && item.id != null && item.repo && COLLECTED.includes(item.decision)
}

function parseLines(text) {
  const matches = []
  text.split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return
    let item
    try {
      item = JSON.parse(line)
    } catch {
      throw new GmatchError(`A linha ${index + 1} do arquivo está danificada.`)
    }
    if (!isMatch(item)) throw new GmatchError(`A linha ${index + 1} não é um match.`)
    matches.push(summarize(item))
  })
  return matches
}

// Backups exported before .gmatch: one JSON object with the whole app state. Only the
// Match and Super Match projects are taken from it.
function parseOldBackup(data) {
  if (!data?.decisions || typeof data.decisions !== 'object') return null
  return Object.values(data.decisions)
    .filter((entry) => COLLECTED.includes(entry.decision) && (entry.repo || entry.full_name))
    .map((entry) => summarize(entry))
}

// Reads a .gmatch file (or an old .json backup) into a list of saved match summaries.
export function parseGmatch(text) {
  let whole = null
  try {
    whole = JSON.parse(text)
  } catch {
    // more than one line: a .gmatch file
  }
  const matches = (whole && !Array.isArray(whole) && parseOldBackup(whole)) || parseLines(text)
  if (!matches.length) throw new GmatchError('O arquivo não tem nenhum match.')
  return matches
}

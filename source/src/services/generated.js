// What the AI generated for each project: summaries and translations.
//
// Kept on the device (localStorage) only for projects in the collection (Match or Super
// Match), so opening the collection never runs the model again. For any other project it
// lasts while the app is open. A project that enters the collection takes along what was
// already generated for it; one that leaves loses it from the device.
//
// Per project:
//   summaries  { [docKey]: text }
//   docs       { [docKey]: { language, translated, lines: { [lineKey]: translation } } }
// docKey tells the documents of a project apart (the README, a guide opened from it).
// Translations are kept line by line, by original line: when the official document
// changes, only the lines that changed go back to the model (a diff, line by line).
import { TRANSLATION_MODEL } from './translation-model.js'

const KEY = 'garimpo-generated-v1'

let entries = null // repo id → entry, for every project generated this session
let collected = new Set()

function load() {
  if (entries) return entries
  entries = new Map()
  try {
    // The first version kept translations for every project, outside the collection.
    localStorage.removeItem('garimpo-translations-v1')
    const saved = JSON.parse(localStorage.getItem(KEY)) || {}
    for (const [id, entry] of Object.entries(saved)) entries.set(id, entry)
  } catch {
    // unreadable: start empty
  }
  return entries
}

const hasData = (entry) =>
  Object.keys(entry.summaries).length > 0 || Object.keys(entry.docs).length > 0

function write() {
  const out = {}
  for (const id of collected) {
    const entry = load().get(id)
    if (entry && hasData(entry)) out[id] = entry
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(out))
  } catch {
    // Full storage: what is on screen stays, it just is not kept on the device.
  }
}

function entry(repoId) {
  const id = String(repoId)
  if (!load().has(id)) entries.set(id, { summaries: {}, docs: {} })
  return entries.get(id)
}

function changed(repoId) {
  if (collected.has(String(repoId))) write()
}

// The ids of the projects in the collection; the store calls it on every change.
export function syncCollection(ids) {
  const next = new Set(ids.map(String))
  if (next.size === collected.size && [...next].every((id) => collected.has(id))) return
  collected = next
  write()
}

// ---------- Summaries ----------

export function savedSummary(repoId, docKey) {
  return load().get(String(repoId))?.summaries[docKey] ?? null
}

export function saveSummary(repoId, docKey, text) {
  entry(repoId).summaries[docKey] = text
  changed(repoId)
}

// ---------- Translations ----------

export function savedDoc(repoId, docKey) {
  return load().get(String(repoId))?.docs[docKey] ?? null
}

export function saveDoc(repoId, docKey, info) {
  const docs = entry(repoId).docs
  docs[docKey] = { lines: {}, ...docs[docKey], ...info }
  changed(repoId)
}

// FNV-1a, twice with different seeds: a short key for a long line.
function hash(text) {
  let a = 0x811c9dc5
  let b = 0x01000193
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 0x01000193)
    b = Math.imul(b ^ c, 0x5bd1e995)
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${text.length.toString(36)}`
}

// The model and the source language are part of the key: a new model translates again.
const lineKey = (language, line) => hash(`${TRANSLATION_MODEL}\n${language}\n${line}`)

export function savedLine({ repoId, docKey }, language, line) {
  return savedDoc(repoId, docKey)?.lines?.[lineKey(language, line)] ?? null
}

// Keeps the lines that are on screen now; lines the document no longer has are dropped.
export function saveLines({ repoId, docKey }, language, pairs) {
  const docs = entry(repoId).docs
  const doc = (docs[docKey] ??= { lines: {} })
  doc.lines ??= {}
  for (const [line, translation] of pairs) doc.lines[lineKey(language, line)] = translation
  changed(repoId)
}

export function pruneLines({ repoId, docKey }, language, lines) {
  const doc = savedDoc(repoId, docKey)
  if (!doc?.lines) return
  const keep = new Set(lines.map((line) => lineKey(language, line)))
  for (const key of Object.keys(doc.lines)) if (!keep.has(key)) delete doc.lines[key]
  changed(repoId)
}

// For tests.
export function resetGenerated() {
  entries = null
  collected = new Set()
}

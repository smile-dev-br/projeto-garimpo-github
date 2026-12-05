// Saving the .gmatch file (your matches), which works differently on each platform.
//
// Browser and desktop (Electron): an <a download> link with a Blob; the browser saves it
// and Electron asks where.
// Android: the WebView ignores <a download> (the button did nothing), so the file is
// written with the Filesystem plugin straight to Documents/Garimpo, where the user finds
// it (no share sheet). Writing its own files to Documents needs no storage permission
// on Android 10+. Nothing is ever overwritten: a second export on the same day becomes
// "garimpo-matchs-2026-11-30 (1).gmatch", then "(2)"... so the highest number is the
// newest, like a new save slot each time.

import { GMATCH_EXTENSION } from './gmatch.js'

export function isNativeApp() {
  return Boolean(globalThis.Capacitor?.isNativePlatform?.())
}

export function matchFileName(date = new Date()) {
  const stamp = date.toISOString().slice(0, 10)
  return `garimpo-matchs-${stamp}${GMATCH_EXTENSION}`
}

function downloadInBrowser(name, content) {
  const blob = new Blob([content], { type: 'application/x-ndjson' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Revoking right away can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// "name.gmatch", or "name (1).gmatch", "name (2).gmatch"... whichever is free.
export function nextFreeName(name, existing) {
  const taken = new Set(existing)
  if (!taken.has(name)) return name
  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name
  const extension = dot > 0 ? name.slice(dot) : ''
  for (let n = 1; ; n++) {
    const candidate = `${base} (${n})${extension}`
    if (!taken.has(candidate)) return candidate
  }
}

const FOLDER = 'Garimpo'

// Resolves to { savedTo } with a user-readable location, or {} when the browser handles it.
export async function saveMatchFile(content, name = matchFileName()) {
  if (!isNativeApp()) {
    downloadInBrowser(name, content)
    return {}
  }
  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem')
  let existing = []
  try {
    const { files } = await Filesystem.readdir({ path: FOLDER, directory: Directory.Documents })
    existing = files.map((file) => (typeof file === 'string' ? file : file.name))
  } catch {
    // the folder does not exist yet: the first export creates it
  }
  const fileName = nextFreeName(name, existing)
  await Filesystem.writeFile({
    path: `${FOLDER}/${fileName}`,
    data: content,
    directory: Directory.Documents,
    encoding: Encoding.UTF8,
    recursive: true,
  })
  return { savedTo: `Documentos/${FOLDER}/${fileName}` }
}

// Android's file picker filters by MIME type only, and it has none for .gmatch (nor a
// reliable one for .json), so every file is offered there and the content is validated
// after picking. Browsers filter by extension; old .json backups are still accepted.
export function matchFileAccept() {
  return isNativeApp() ? undefined : `${GMATCH_EXTENSION},.json`
}

// Where the desktop app keeps its AI models, and the download that puts them there.
// The installer does not carry them (~1.9 GB): the first summary or translation downloads
// its model into the user's data folder, and every later run uses that copy.
// In development the models come from models/ (`npm run dev:desktop` downloads them).
//
// The download goes through node:https rather than fetch(): in Electron's main process a
// fetch() body stream stalled partway through a large file. A dropped connection is picked
// up where it stopped (HTTP Range), a few times, before giving up.
import { createHash } from 'node:crypto'
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  statSync,
} from 'node:fs'
import https from 'node:https'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { app } from 'electron'
import { findModel } from '../../src/services/model-catalog.js'

const ATTEMPTS = 5
// No data for this long counts as a dropped connection.
const IDLE_MS = 30000

const folder = () =>
  import.meta.env.QUASAR_DEV ? path.resolve('models') : path.join(app.getPath('userData'), 'models')

export const modelPath = (file) => path.join(folder(), file)

// One download per file, shared by whoever asks while it runs.
const downloads = new Map()

// Resolves once the model file is on disk. onProgress({ received, total }) follows a
// download; it is not called when the file is already there.
export function ensureModelFile(file, onProgress = () => {}) {
  if (existsSync(modelPath(file))) return Promise.resolve()
  if (!downloads.has(file)) {
    const running = download(findModel(file), onProgress).finally(() => downloads.delete(file))
    downloads.set(file, running)
  }
  return downloads.get(file)
}

async function download(model, onProgress) {
  const target = modelPath(model.file)
  const partial = `${target}.part`
  mkdirSync(folder(), { recursive: true })
  const total = model.bytes
  let shown = -1
  const report = (received) => {
    const percent = Math.floor((received / total) * 100)
    if (percent === shown) return
    shown = percent
    onProgress({ received, total })
  }

  for (let attempt = 1; ; attempt++) {
    const start = existsSync(partial) ? statSync(partial).size : 0
    try {
      if (start < total) await fetchInto(model.url, partial, start, report)
      break
    } catch (error) {
      if (attempt >= ATTEMPTS) throw error
    }
  }

  if ((await sha256(partial)) !== model.sha256) {
    rmSync(partial, { force: true })
    throw new Error('O modelo baixado veio corrompido.')
  }
  renameSync(partial, target)
}

// Appends the bytes from `start` on to the file, following redirects (Hugging Face sends
// the file from another host).
function fetchInto(url, file, start, report, hops = 0) {
  return new Promise((resolve, reject) => {
    const headers = start ? { Range: `bytes=${start}-` } : {}
    const request = https.get(url, { headers }, (response) => {
      const { statusCode, headers: answer } = response
      if (statusCode >= 300 && statusCode < 400 && answer.location) {
        response.resume()
        if (hops >= 5) return reject(new Error('Redirecionamentos demais.'))
        const next = new URL(answer.location, url).toString()
        return fetchInto(next, file, start, report, hops + 1).then(resolve, reject)
      }
      // 206: the server continues from `start`; 200: it sends the whole file again.
      if (statusCode !== 200 && statusCode !== 206) {
        response.resume()
        return reject(new Error(`Download do modelo falhou: HTTP ${statusCode}`))
      }
      const from = statusCode === 206 ? start : 0
      let received = from
      response.on('data', (chunk) => {
        received += chunk.length
        report(received)
      })
      pipeline(response, createWriteStream(file, { flags: from ? 'a' : 'w' })).then(resolve, reject)
    })
    request.setTimeout(IDLE_MS, () => request.destroy(new Error('O download parou de responder.')))
    request.on('error', reject)
  })
}

async function sha256(file) {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

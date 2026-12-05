// Downloads the AI models into models/, the copy used while developing: the desktop app
// in `npm run dev:desktop` and the evaluation script read them from there. The files stay out of version
// control. Safe to run again: it only downloads a file that is missing or damaged.
//
// The installers do not carry the models: the app downloads them on first use
// (src/services/model-catalog.js). `npm run model:push` copies them to a phone over USB
// instead, to skip that download while developing.
import { createHash } from 'node:crypto'
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
} from 'node:fs'
import { join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { MODELS } from '../src/services/model-catalog.js'
import { root, step } from './lib.js'

export { MODELS }
export const modelPath = (model) => join(root, 'models', model.file)

async function sha256(file) {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

function progress(total) {
  let received = 0
  let shown = -1
  return new Transform({
    transform(chunk, _encoding, done) {
      received += chunk.length
      const percent = total ? Math.floor((received / total) * 100) : 0
      if (percent !== shown) {
        shown = percent
        const mb = (received / 1e6).toFixed(0)
        process.stdout.write(`\r  ${percent}% (${mb} MB)`)
      }
      done(null, chunk)
    },
    flush(done) {
      process.stdout.write('\n')
      done()
    },
  })
}

async function download(model) {
  const path = modelPath(model)
  mkdirSync(join(root, 'models'), { recursive: true })
  step(
    `Baixando o modelo de ${model.what} (${model.file}, ~${Math.round(model.bytes / 1e6)} MB). Só acontece uma vez.`,
  )
  const response = await fetch(model.url)
  if (!response.ok) throw new Error(`Download falhou: HTTP ${response.status}`)
  const partial = `${path}.part`
  await pipeline(
    Readable.fromWeb(response.body),
    progress(Number(response.headers.get('content-length'))),
    createWriteStream(partial),
  )
  console.log('  Conferindo o arquivo...')
  if ((await sha256(partial)) !== model.sha256) {
    rmSync(partial)
    throw new Error('O arquivo baixado veio corrompido. Rode o comando de novo.')
  }
  renameSync(partial, path)
}

// verify: false only checks that the files exist (fast, for every build).
export async function ensureModel({ verify = true } = {}) {
  for (const model of MODELS) {
    const path = modelPath(model)
    const present = existsSync(path)
    if (present && !verify) continue
    if (present && (await sha256(path)) === model.sha256) {
      console.log(`  Modelo pronto: ${path}`)
    } else {
      await download(model)
      console.log(`  Modelo salvo em ${path}`)
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await ensureModel()
}

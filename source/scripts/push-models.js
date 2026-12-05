// `npm run model:push`: copies the AI models from models/ to the app on the connected
// Android phone (debug build, USB debugging on). The APK does not carry them (~1.9 GB);
// the app finds them in its own files folder. Skips a model already there with the same
// size. Needs the app installed first (`adb install`).
import { execFileSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fail, step } from './lib.js'
import { ensureModel, MODELS, modelPath } from './download-model.js'

const PACKAGE = 'com.garimpo.opensource'
const sdk = process.env.ANDROID_HOME || join(homedir(), 'Android', 'Sdk')
const adb = join(sdk, 'platform-tools', 'adb')
if (!existsSync(adb)) fail(`adb não encontrado em ${adb}. Instale o Android SDK Platform-Tools.`)

const shell = (...args) =>
  execFileSync(adb, ['shell', ...args])
    .toString()
    .trim()

await ensureModel({ verify: false })
for (const model of MODELS) {
  const size = statSync(modelPath(model)).size
  const there = shell(
    'run-as',
    PACKAGE,
    'stat',
    '-c',
    '%s',
    `files/${model.file}`,
    '2>/dev/null',
    '||',
    'true',
  )
  if (Number(there) === size) {
    console.log(`  Já está no celular: ${model.file}`)
    continue
  }
  step(`Copiando ${model.file} (~${Math.round(model.bytes / 1e6)} MB) para o celular`)
  const tmp = `/data/local/tmp/${model.file}`
  execFileSync(adb, ['push', modelPath(model), tmp], { stdio: 'inherit' })
  shell('chmod', '644', tmp)
  shell('run-as', PACKAGE, 'cp', tmp, `files/${model.file}`)
  shell('rm', tmp)
}
console.log('\n✔ Modelos no celular.')

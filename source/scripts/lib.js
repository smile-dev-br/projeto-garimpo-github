// Helpers shared by the project scripts. Only Node built-ins, so they work right after
// cloning, before any `npm install`.
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// The app's folder (source/). The files people download go to dist/ next to it.
export const root = dirname(dirname(fileURLToPath(import.meta.url)))
export const releaseDir = join(root, '..', 'dist')

// Copies finished files to dist/ (optionally under another name) and lists them.
export function toRelease(files) {
  mkdirSync(releaseDir, { recursive: true })
  for (const { from, name = basename(from) } of files) {
    copyFileSync(from, join(releaseDir, name))
    console.log(`  dist/${name}`)
  }
}

// Each folder has its own package.json: the app, the desktop shell and the Android shell.
export const PACKAGES = [
  { dir: root, label: 'app' },
  { dir: join(root, 'src-electron'), label: 'desktop (Electron + llama.cpp)' },
  { dir: join(root, 'src-capacitor'), label: 'Android (Capacitor + llama.cpp)' },
]

export function step(message) {
  console.log(`\n▸ ${message}`)
}

export function fail(message) {
  console.error(`\n✖ ${message}\n`)
  process.exit(1)
}

// Runs a command in the terminal, showing its output; stops everything if it fails.
export function run(command, args, { cwd = root, env = process.env } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    env,
    stdio: 'inherit',
    // npm and npx are .cmd files on Windows, which only run through a shell.
    shell: process.platform === 'win32',
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

export function installDependencies({ dir, label }, { force = false } = {}) {
  if (!force && existsSync(join(dir, 'node_modules'))) return
  step(`Instalando dependências: ${label}`)
  run('npm', ['install'], { cwd: dir })
}

// VS Code sets ELECTRON_RUN_AS_NODE for the processes it starts; with it, Electron
// behaves like plain Node and the app fails with "does not provide an export named
// 'BrowserWindow'".
export function electronEnv(extra = {}) {
  const env = { ...process.env, ...extra }
  delete env.ELECTRON_RUN_AS_NODE
  delete env.ELECTRON_NO_ATTACH_CONSOLE
  return env
}

export function checkNode() {
  const [major] = process.versions.node.split('.').map(Number)
  if (major !== 24) {
    fail(
      `Este projeto precisa do Node.js 24 (este terminal está no ${process.versions.node}).\n` +
        '  Instale o Node.js 24 e rode o comando de novo num terminal novo.',
    )
  }
}

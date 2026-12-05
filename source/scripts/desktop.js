// Desktop app (Electron): `npm run dev:desktop` opens it, `npm run build:desktop`
// packages it. Installs whatever is missing first, so it also works right after cloning.
import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  checkNode,
  electronEnv,
  installDependencies,
  PACKAGES,
  root,
  run,
  step,
  toRelease,
} from './lib.js'
import { ensureModel } from './download-model.js'

// Anything after the mode goes to Electron, e.g. `npm run dev:desktop -- --remote-debugging-port=9333`.
const [mode, ...electronArgs] = process.argv.slice(2)
if (!['dev', 'build'].includes(mode)) {
  console.error('Uso: node scripts/desktop.js dev|build')
  process.exit(1)
}

checkNode()
installDependencies(PACKAGES[0])
installDependencies(PACKAGES[1])
if (mode === 'dev') {
  // In development the app reads the models from models/; the packaged app downloads them.
  await ensureModel({ verify: false })
  const extra = electronArgs.length ? ['--', ...electronArgs] : []
  run('npx', ['quasar', 'dev', '-m', 'electron', ...extra], { env: electronEnv() })
} else {
  // electron-builder stages the whole app in the temp folder. /tmp is often a small RAM
  // disk, so the staging happens inside build/ instead.
  const tmp = join(root, 'build', 'tmp')
  mkdirSync(tmp, { recursive: true })
  run('npx', ['quasar', 'build', '-m', 'electron'], {
    env: electronEnv({ TMPDIR: tmp, TEMP: tmp, TMP: tmp }),
  })
  const packaged = join(root, 'build', 'electron', 'Packaged')
  step('Instaladores copiados para dist/')
  toRelease(
    readdirSync(packaged)
      .filter((name) => /\.(AppImage|deb|exe)$/.test(name))
      .map((name) => ({ from: join(packaged, name) })),
  )
}

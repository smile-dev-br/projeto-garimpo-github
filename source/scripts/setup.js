// One command to get everything ready after cloning: `npm run setup`.
// Installs the dependencies of the app, the desktop shell and the Android shell, then
// downloads the AI model. Safe to run again at any time.
import { checkNode, installDependencies, PACKAGES, run, step } from './lib.js'

checkNode()

for (const pkg of PACKAGES) installDependencies(pkg, { force: true })

// Electron downloads its own program (~100 MB) the first time it runs; doing it now
// keeps the first `npm run dev:desktop` from stopping for a surprise download.
step('Baixando o Electron (o programa que roda o app desktop)')
run('node', ['node_modules/electron/install.js'], { cwd: PACKAGES[1].dir })

const { ensureModel } = await import('./download-model.js')
step('Modelo de IA')
await ensureModel()

console.log(`
✔ Tudo pronto. Próximos passos:

  npm run dev:desktop   abre o app no computador, com o resumo por IA
  npm run dev           abre o app no navegador (sem IA)
  npm test              roda os testes

  Veja o README.md para gerar o app desktop instalável e o APK do Android.
`)

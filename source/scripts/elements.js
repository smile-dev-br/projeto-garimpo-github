// `npm run elements`: turns the SVGs in elements/ into every icon and splash image the
// platforms need, so a change to an element reaches the browser, desktop and Android.
//
//   elements/icone-app.svg         favicons, desktop icon (.png/.ico/.icns), Android icon
//   elements/icone-app-fundo.svg   Android adaptive icon, back layer (sky, stars, kente)
//   elements/icone-app-frente.svg  Android adaptive icon, front layer (the mark)
//   elements/*.svg                 also copied to wiki/elementos/, which the root README uses
//   elements/abertura.svg          opening screen inside the app (public/abertura.svg, all
//                                  platforms) and the legacy Android splash images
//
// Each output keeps the size of the file it replaces (read from the PNG itself), so the
// list below only says which element goes where.
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkNode, electronEnv, fail, installDependencies, PACKAGES, root, step } from './lib.js'

checkNode()
installDependencies(PACKAGES[1])

const element = (name) => join(root, 'elements', name)
const ICON = element('icone-app.svg')
const ICON_FRONT = element('icone-app-frente.svg')
const ICON_BACK = element('icone-app-fundo.svg')
const SPLASH = element('abertura.svg')
const RES = join(root, 'src-capacitor/android/app/src/main/res')

// Width and height straight from the PNG header (IHDR).
function pngSize(file) {
  const data = readFileSync(file)
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) }
}

function sameSize(svg, out, extra = {}) {
  return { svg, out, ...pngSize(out), ...extra }
}

const fonts = [400, 700].map((weight) => ({
  weight,
  base64: readFileSync(
    join(
      root,
      `node_modules/@fontsource/josefin-sans/files/josefin-sans-latin-${weight}-normal.woff2`,
    ),
  ).toString('base64'),
}))

// Elements with text carry the font inside them (a <style id="fontes"> block), so they
// look the same wherever they are opened: VS Code, a browser, a design tool.
const FONT_BLOCK = `<style id="fontes">${fonts
  .map(
    ({ weight, base64 }) =>
      `@font-face{font-family:'Josefin Sans';font-weight:${weight};src:url(data:font/woff2;base64,${base64}) format('woff2')}`,
  )
  .join('')}</style>`

for (const name of readdirSync(join(root, 'elements'))) {
  if (!name.endsWith('.svg')) continue
  const file = element(name)
  const svg = readFileSync(file, 'utf8')
  if (!svg.includes('<text')) continue
  const withFont = svg.includes('<style id="fontes">')
    ? svg.replace(/<style id="fontes">[\s\S]*?<\/style>/, FONT_BLOCK)
    : svg.replace(/(<svg\b[^>]*>)/, `$1\n  ${FONT_BLOCK}`)
  if (withFont !== svg) writeFileSync(file, withFont)
}

const jobs = []

// Browser favicons
for (const name of readdirSync(join(root, 'public/icons'))) {
  jobs.push(sameSize(ICON, join(root, 'public/icons', name)))
}

// Desktop (Electron) icon
const desktopIcons = join(root, 'src-electron/electron-assets/icons')
jobs.push({ svg: ICON, out: join(desktopIcons, 'icon.png'), width: 512, height: 512 })

// Android launcher icons and splash screens, in every density folder
if (existsSync(RES)) {
  for (const folder of readdirSync(RES)) {
    const dir = join(RES, folder)
    if (folder.startsWith('mipmap-') && existsSync(join(dir, 'ic_launcher.png'))) {
      jobs.push(sameSize(ICON, join(dir, 'ic_launcher.png')))
      jobs.push(sameSize(ICON, join(dir, 'ic_launcher_round.png'), { round: true }))
      const front = join(dir, 'ic_launcher_foreground.png')
      jobs.push(sameSize(ICON_FRONT, front))
      // the back layer has the front layer's size (both 108dp)
      jobs.push({ svg: ICON_BACK, out: join(dir, 'ic_launcher_background.png'), ...pngSize(front) })
    }
    if (folder.startsWith('drawable') && existsSync(join(dir, 'splash.png'))) {
      jobs.push(sameSize(SPLASH, join(dir, 'splash.png')))
    }
  }
}

// Sizes packed into the Windows .ico and macOS .icns files
const work = mkdtempSync(join(tmpdir(), 'garimpo-elements-'))
const packed = (size) => join(work, `icon-${size}.png`)
for (const size of [16, 32, 48, 64, 128, 256, 512, 1024]) {
  jobs.push({ svg: ICON, out: packed(size), width: size, height: size })
}

const jobsFile = join(work, 'jobs.json')
step(`Desenhando ${jobs.length} imagens a partir de elements/`)
writeFileSync(jobsFile, JSON.stringify({ fonts, jobs }))

const electron = createRequire(join(root, 'src-electron/package.json'))('electron')
const result = spawnSync(electron, [join(root, 'scripts/render-elements.cjs'), jobsFile], {
  env: electronEnv(),
  stdio: ['ignore', 'ignore', 'pipe'],
  encoding: 'utf8',
  timeout: 120000,
})
if (result.status !== 0) fail(`O Electron não conseguiu desenhar as imagens.\n${result.stderr}`)

// .ico: a small header, a directory entry per size, then the PNGs themselves.
function buildIco(sizes) {
  const images = sizes.map((size) => readFileSync(packed(size)))
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach((png, i) => {
    const entry = 6 + 16 * i
    const size = sizes[i] >= 256 ? 0 : sizes[i]
    header.writeUInt8(size, entry)
    header.writeUInt8(size, entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(png.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += png.length
  })
  return Buffer.concat([header, ...images])
}

// .icns: "icns" + total length, then typed blocks that hold PNGs.
function buildIcns() {
  const types = { ic07: 128, ic08: 256, ic09: 512, ic10: 1024 }
  const blocks = Object.entries(types).map(([type, size]) => {
    const png = readFileSync(packed(size))
    const head = Buffer.alloc(8)
    head.write(type, 0, 'ascii')
    head.writeUInt32BE(png.length + 8, 4)
    return Buffer.concat([head, png])
  })
  const body = Buffer.concat(blocks)
  const head = Buffer.alloc(8)
  head.write('icns', 0, 'ascii')
  head.writeUInt32BE(body.length + 8, 4)
  return Buffer.concat([head, body])
}

writeFileSync(join(desktopIcons, 'icon.ico'), buildIco([16, 32, 48, 64, 128, 256]))
writeFileSync(join(desktopIcons, 'icon.icns'), buildIcns())
writeFileSync(join(root, 'public/favicon.ico'), buildIco([16, 32, 48]))
// The opening screen is shown by index.html before the app loads, so it is served as is.
writeFileSync(join(root, 'public/abertura.svg'), readFileSync(SPLASH))
// The wiki keeps a copy of every drawn element, which the root README shows.
const wikiElements = join(root, '..', 'wiki', 'elementos')
mkdirSync(wikiElements, { recursive: true })
for (const name of readdirSync(join(root, 'elements')).filter((n) => n.endsWith('.svg'))) {
  copyFileSync(element(name), join(wikiElements, name))
}
rmSync(work, { recursive: true, force: true })

console.log(`\n✔ ${jobs.length - 8} imagens atualizadas, mais icon.ico, icon.icns e favicon.ico.`)

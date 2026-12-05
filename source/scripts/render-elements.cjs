// Runs inside Electron (started by scripts/elements.js): draws each SVG from elements/
// onto a canvas at the exact size every platform asks for, and writes the PNG.
// Usage: electron render-elements.cjs <jobs.json>
//   jobs.json = { fonts: [{ weight, base64 }], jobs: [{ svg, out, width, height, round }] }
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')

const { fonts, jobs } = JSON.parse(fs.readFileSync(process.argv.at(-1), 'utf8'))

// SVG drawn as an image cannot load web fonts, so the app's font goes inside it.
const fontFaces = fonts
  .map(
    ({ weight, base64 }) =>
      `@font-face{font-family:'Josefin Sans';font-weight:${weight};src:url(data:font/woff2;base64,${base64}) format('woff2')}`,
  )
  .join('')

// The root gets the output size, so preserveAspectRatio (e.g. "slice" on the splash)
// decides the framing instead of the image being stretched.
function prepare(svg, width, height) {
  return svg.replace(
    /<svg\b([^>]*)>/,
    `<svg$1 width="${width}" height="${height}">${svg.includes('@font-face') ? '' : `<defs><style>${fontFaces}</style></defs>`}`,
  )
}

async function draw(win, { svg, width, height, round }) {
  const source = prepare(fs.readFileSync(svg, 'utf8'), width, height)
  return win.webContents.executeJavaScript(`(async () => {
    const url = URL.createObjectURL(new Blob([${JSON.stringify(source)}], { type: 'image/svg+xml' }))
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = ${width}
    canvas.height = ${height}
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    if (${Boolean(round)}) {
      ctx.beginPath()
      ctx.arc(${width / 2}, ${height / 2}, ${Math.min(width, height) / 2}, 0, Math.PI * 2)
      ctx.clip()
    }
    ctx.drawImage(img, 0, 0, ${width}, ${height})
    URL.revokeObjectURL(url)
    return canvas.toDataURL('image/png').split(',')[1]
  })()`)
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } })
  await win.loadURL('data:text/html,<meta charset="utf-8">')
  // fonts embedded in SVG images load asynchronously; a first draw warms them up
  if (jobs.length) await draw(win, jobs[0])
  for (const job of jobs) {
    fs.mkdirSync(path.dirname(job.out), { recursive: true })
    fs.writeFileSync(job.out, Buffer.from(await draw(win, job), 'base64'))
  }
  app.quit()
})

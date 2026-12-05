// Runs the app's summary pipeline on real READMEs, on this computer, and writes a report.
// Same code as the app: summary.js builds the prompt, summarizer.js runs it, and the
// desktop engine (node-llama-cpp) executes the same model file with the same settings.
//
//   npm run summary:eval                       default list of projects
//   npm run summary:eval -- owner/repo ...     specific projects
//   npm run summary:eval -- --cpu              CPU only, closer to a phone
//
// READMEs are cached in .cache/readmes (GitHub allows 60 requests per hour without a
// token); reports go to reports/.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { JSDOM } from 'jsdom'
import { createNodeEngine } from '../src-electron/llm/node-engine.js'
import { CONTEXT_TOKENS, GENERATION, MODEL_FILE } from '../src/services/summary-model.js'
import { fitToBudget, readmeToText } from '../src/services/summary.js'
import { summarize } from '../src/services/summarizer.js'

// readmeToText parses HTML the way the app does in the WebView.
globalThis.DOMParser = new JSDOM().window.DOMParser

const DEFAULT_REPOS = [
  'sharkdp/bat',
  'fastapi/fastapi',
  'excalidraw/excalidraw',
  'jesseduffield/lazygit',
  'iamkun/dayjs',
  'Kong/insomnia',
  '521xueweihan/HelloGitHub',
  'midudev/aprendiendo-react',
]

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const cacheDir = join(root, '.cache/readmes')
const reportsDir = join(root, 'reports')
const modelPath = join(root, 'models', MODEL_FILE)

async function github(path, accept) {
  const response = await fetch(`https://api.github.com${path}`, { headers: { Accept: accept } })
  if (!response.ok) throw new Error(`GitHub ${response.status} em ${path}`)
  return accept.includes('html') ? response.text() : response.json()
}

async function loadProject(fullName) {
  const file = join(cacheDir, `${fullName.replace('/', '__')}.json`)
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  const meta = await github(`/repos/${fullName}`, 'application/vnd.github+json')
  const html = await github(`/repos/${fullName}/readme`, 'application/vnd.github.html+json')
  const project = {
    repo: { id: meta.id, name: meta.name, description: meta.description, owner: meta.owner },
    html,
  }
  mkdirSync(cacheDir, { recursive: true })
  writeFileSync(file, JSON.stringify(project))
  return project
}

function quote(text) {
  return text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')
}

const args = process.argv.slice(2)
const cpuOnly = args.includes('--cpu')
const repos = args.filter((arg) => !arg.startsWith('--'))
const targets = repos.length ? repos : DEFAULT_REPOS

if (!existsSync(modelPath)) {
  console.error(`Modelo não encontrado em ${modelPath}. Rode: npm run model:download`)
  process.exit(1)
}

const engine = createNodeEngine({
  modelPath,
  contextSize: CONTEXT_TOKENS,
  gpu: cpuOnly ? false : 'auto',
})
const started = Date.now()
const { backend } = await engine.load()
const loadSeconds = (Date.now() - started) / 1000
console.log(`Modelo carregado em ${loadSeconds.toFixed(1)} s (${backend})\n`)

const results = []
for (const fullName of targets) {
  process.stdout.write(`${fullName} ... `)
  try {
    const { repo, html } = await loadProject(fullName)
    const readmeText = fitToBudget(readmeToText(html))
    const t0 = Date.now()
    const summary = await summarize(repo, html, { engine })
    const seconds = (Date.now() - t0) / 1000
    console.log(`${seconds.toFixed(1)} s\n  ${summary}\n`)
    results.push({ fullName, repo, readmeText, summary, seconds })
  } catch (error) {
    console.log(`ERRO: ${error.message}\n`)
    results.push({ fullName, error: error.message })
  }
}

const ok = results.filter((r) => !r.error)
const average = ok.reduce((sum, r) => sum + r.seconds, 0) / (ok.length || 1)
const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')
const report = [
  `# Resumos — ${stamp}`,
  '',
  `- Modelo: \`${MODEL_FILE}\` (${backend}), carregado em ${loadSeconds.toFixed(1)} s`,
  `- Geração: ${JSON.stringify({ ...GENERATION, stop: undefined })}`,
  `- ${ok.length} de ${results.length} resumidos, média de ${average.toFixed(1)} s por resumo`,
  '',
  ...results.flatMap((r) => [
    `## ${r.fullName}`,
    '',
    ...(r.error
      ? [`**Erro:** ${r.error}`]
      : [
          `**Resumo** (${r.seconds.toFixed(1)} s)`,
          '',
          quote(r.summary),
          '',
          `**Descrição no GitHub:** ${r.repo.description || '(sem descrição)'}`,
          '',
          '<details><summary>Texto que o modelo leu</summary>',
          '',
          '```text',
          r.readmeText,
          '```',
          '',
          '</details>',
        ]),
    '',
  ]),
].join('\n')

mkdirSync(reportsDir, { recursive: true })
const reportFile = join(reportsDir, `resumos-${stamp}.md`)
writeFileSync(reportFile, report)
console.log(`Relatório: ${relative(root, reportFile)}`)

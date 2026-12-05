// The text of a GitHub release: which file to download, then the version's section of
// CHANGELOG.md. Used by .github/workflows/release.yml; run by hand to preview it:
//   node scripts/release-notes.js 0.1.1
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// The body of "## [version] - date" in the changelog, up to the next version.
export function changelogSection(changelog, version) {
  const lines = changelog.split('\n')
  const start = lines.findIndex((line) => line.startsWith(`## [${version}]`))
  if (start === -1) return null
  const end = lines.findIndex((line, i) => i > start && /^## \[|^\[[^\]]+\]: /.test(line))
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join('\n')
    .trim()
}

export function releaseNotes(changelog, version) {
  const section = changelogSection(changelog, version)
  if (!section) throw new Error(`O CHANGELOG.md não tem a seção da versão ${version}.`)
  const file = (suffix) => `\`Garimpo-${version}-${suffix}\``
  return `## 📥 Qual arquivo baixar

| Sistema | Arquivo | Como instalar |
| --- | --- | --- |
| 🤖 Android 7.0+ (64 bits) | ${file('android.apk')} | abra no celular e permita instalar apps desta fonte |
| 🐧 Linux | ${file('linux-x64.AppImage')} | dê permissão de execução e abra; não precisa instalar |
| 🐧 Debian, Ubuntu e derivados | ${file('linux-amd64.deb')} | abra o arquivo ou \`sudo apt install ./<arquivo>\` |
| 🪟 Windows 10+ (64 bits) | ${file('windows-x64-setup.exe')} | abra e siga; no aviso "editor desconhecido": **Mais informações → Executar assim mesmo** |

> [!NOTE]
> Os modelos de IA não vêm no instalador: são baixados na primeira vez que você pede um resumo (~806 MB) ou uma
> tradução (~1,1 GB).

## ✨ O que mudou

${section}
`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const version = process.argv[2]
  if (!version) {
    console.error('Uso: node scripts/release-notes.js <versão>')
    process.exit(1)
  }
  const root = join(import.meta.dirname, '..', '..')
  process.stdout.write(releaseNotes(readFileSync(join(root, 'CHANGELOG.md'), 'utf8'), version))
}

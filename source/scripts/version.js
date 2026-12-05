// The project's version is X.Y.Z, each part from 0 to 99 (see CONTRIBUTING.md):
//   X  the project's phase: 0 before it is published, 1 from the public beta on
//   Y  an improvement
//   Z  a bug fix
// Raising one part resets the parts to its right. The version lives only in package.json.
//
// Usage: npm run version:set -- 0.1.1
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// '0.1.1' → [0, 1, 1]; null when it is not a valid project version.
export function parseVersion(text) {
  const match = /^(0|[1-9]\d?)\.(0|[1-9]\d?)\.(0|[1-9]\d?)$/.exec(String(text).trim())
  return match ? match.slice(1).map(Number) : null
}

// True when `next` raises one part of `current` and resets the parts to its right.
export function isNextVersion(current, next) {
  const pa = parseVersion(current)
  const pb = parseVersion(next)
  if (!pa || !pb) return false
  const i = pa.findIndex((part, index) => part !== pb[index])
  return i !== -1 && pb[i] > pa[i] && pb.slice(i + 1).every((part) => part === 0)
}

// The README shows the version in a badge: vers%C3%A3o-0.1.0-<color>.
export function withReadmeBadge(readme, version) {
  return readme.replace(/(badge\/vers%C3%A3o-)\d+\.\d+\.\d+(-)/, `$1${version}$2`)
}

// The version written in package.json.
export function projectVersion(root) {
  return JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
}

async function main() {
  const { root, fail, step, run } = await import('./lib.js')
  const current = projectVersion(root)
  const next = process.argv[2]

  if (!next) {
    console.log(current)
    return
  }
  if (!parseVersion(next)) {
    fail(
      `Versão inválida: ${next}\n  O formato é X.Y.Z, cada parte de 0 a 99, sem zeros à esquerda.`,
    )
  }
  if (!isNextVersion(current, next)) {
    fail(
      `A versão nova (${next}) não segue a atual (${current}).\n` +
        '  Ela sobe uma parte e zera as que ficam à direita: de 0.1.1, por exemplo, vai para\n' +
        '  0.1.2, 0.2.0 ou 1.0.0.',
    )
  }

  step(`Versão ${current} → ${next}`)
  run('npm', ['version', next, '--no-git-tag-version'])

  const readme = join(root, '..', 'README.md')
  writeFileSync(readme, withReadmeBadge(readFileSync(readme, 'utf8'), next))
  console.log('  README.md: badge de versão atualizado')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()

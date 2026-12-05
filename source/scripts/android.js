// Android APK: `npm run build:android` makes a test APK, signed with this computer's debug
// key; `npm run build:android -- release` makes the APK people download, signed with the
// project's key (the GARIMPO_* variables). Checks the Android tools first and explains
// what is missing in plain words, then installs dependencies and builds. The APK does not carry
// the AI models: the app downloads them on first use (ModelAssetPlugin.java).
import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { projectVersion } from './version.js'
import {
  checkNode,
  fail,
  installDependencies,
  PACKAGES,
  root,
  run,
  step,
  toRelease,
} from './lib.js'

// Versions required by the llama.cpp plugin (llama-cpp-capacitor/android/build.gradle).
const NDK = '29.0.13113456'
const CMAKE = '3.22.1'
const release = process.argv[2] === 'release'
const APK = release
  ? 'build/capacitor/android/apk/release/app-release.apk'
  : 'build/capacitor/android/apk/debug/app-debug.apk'
const SIGNING = [
  'GARIMPO_KEYSTORE',
  'GARIMPO_KEYSTORE_PASSWORD',
  'GARIMPO_KEY_ALIAS',
  'GARIMPO_KEY_PASSWORD',
]

function findSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    join(homedir(), 'Android', 'Sdk'), // Linux (Android Studio default)
    join(homedir(), 'Library', 'Android', 'sdk'), // macOS
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Android', 'Sdk'), // Windows
  ]
  return candidates.find((dir) => dir && existsSync(dir))
}

function javaMajor() {
  const result = spawnSync('java', ['-version'], { encoding: 'utf8', shell: true })
  const match = `${result.stderr}${result.stdout}`.match(/version "(\d+)/)
  return match ? Number(match[1]) : null
}

checkNode()
step('Conferindo as ferramentas do Android')

const java = javaMajor()
if (!java || java < 21) {
  fail(
    `O build do Android precisa do Java (JDK) 21 ou mais novo (${java ? `você tem o ${java}` : 'não encontrei o java'}).\n` +
      '  Instale o JDK 21 (por exemplo, Temurin: https://adoptium.net) e rode o comando de novo.',
  )
}

const sdk = findSdk()
if (!sdk) {
  fail(
    'Não encontrei o Android SDK.\n' +
      '  Instale o Android Studio (https://developer.android.com/studio), abra-o uma vez para\n' +
      '  ele baixar o SDK, ou defina a variável ANDROID_HOME com a pasta do SDK.',
  )
}

const missing = []
if (!existsSync(join(sdk, 'ndk', NDK))) missing.push(`NDK (Side by side) ${NDK}`)
if (!existsSync(join(sdk, 'cmake', CMAKE))) missing.push(`CMake ${CMAKE}`)
if (missing.length) {
  fail(
    `Faltam ferramentas no Android SDK (${sdk}):\n` +
      missing.map((item) => `    - ${item}`).join('\n') +
      '\n  No Android Studio: Settings → Languages & Frameworks → Android SDK → aba SDK Tools,\n' +
      '  marque "Show Package Details" e instale as versões acima.',
  )
}
console.log(`  Java ${java}, SDK em ${sdk}, NDK ${NDK}, CMake ${CMAKE}`)

// Gradle reads the SDK location from local.properties (kept out of git: it is per machine).
writeFileSync(
  join(root, 'src-capacitor/android/local.properties'),
  `sdk.dir=${sdk.replaceAll('\\', '\\\\')}\n`,
)

if (release) {
  const unset = SIGNING.filter((name) => !process.env[name])
  if (unset.length) {
    fail(
      `O APK de release é assinado com a chave do projeto, e faltam as variáveis:\n` +
        unset.map((name) => `    - ${name}`).join('\n'),
    )
  }
  if (!existsSync(process.env.GARIMPO_KEYSTORE)) {
    fail(`A chave não foi encontrada em GARIMPO_KEYSTORE (${process.env.GARIMPO_KEYSTORE}).`)
  }
}

installDependencies(PACKAGES[0])
installDependencies(PACKAGES[2])

step('Gerando o APK (a primeira vez demora: o llama.cpp é compilado do código-fonte)')
const buildArgs = ['quasar', 'build', '-m', 'capacitor', '-T', 'android']
run('npx', release ? buildArgs : [...buildArgs, '--debug'], {
  env: { ...process.env, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk },
})

const version = projectVersion(root)
const name = `Garimpo-${version}-android${release ? '' : '-debug'}.apk`
step('APK copiado para dist/')
toRelease([{ from: join(root, APK), name }])

console.log(`
  Para instalar, ligue o celular no USB com a "Depuração USB" ativada e rode:
  ${join(sdk, 'platform-tools', 'adb')} install -r ../dist/${name}
`)

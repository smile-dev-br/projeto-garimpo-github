// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from '#q-app'

// Build output goes to build/<mode> (out of git). Only the files people download are copied
// to the dist/ folder at the root of the project (scripts/desktop.js, scripts/android.js).
export default defineConfig((ctx) => ({
  boot: ['fonts'],
  css: ['app.css'],

  // Icons and fonts are bundled by the app itself (AppIcon + @fontsource).
  extras: [],

  build: {
    distDir: `build/${ctx.modeName}`,
    vueRouterMode: 'hash',
    vitePlugins: [
      [
        'vite-plugin-checker',
        {
          eslint: {
            lintCommand: 'eslint -c ./eslint.config.js "./src*/**/*.{js,mjs,cjs,vue}"',
            useFlatConfig: true,
          },
        },
        { server: false },
      ],
    ],
  },

  devServer: {
    open: false,
  },

  framework: {
    // Theme follows the system through our own CSS tokens (src/css/tokens.css),
    // so Quasar's dark mode stays off.
    config: {
      notify: { position: 'top', timeout: 4500 },
    },
    lang: 'pt-BR',
    plugins: ['Notify'],
  },

  animations: [],

  capacitor: {
    hideSplashscreen: true,
  },

  electron: {
    preloadScripts: ['electron-preload'],
    inspectPort: 5858,
    // electron-builder makes the files people download (npm run build:desktop):
    // an installer for Windows, AppImage and .deb for Linux. The AI models are not inside:
    // the app downloads them the first time they are needed (src-electron/llm/model-files.js).
    extendElectronPackageJson(pkg) {
      pkg.desktopName = 'garimpo-open-source.desktop'
    },
    bundler: 'builder',
    builder: {
      appId: 'com.garimpo.opensource',
      // node-llama-cpp loads native binaries, which cannot run from inside the asar.
      asarUnpack: ['node_modules/node-llama-cpp/**', 'node_modules/@node-llama-cpp/**'],
      win: { target: [{ target: 'nsis', arch: ['x64'] }] },
      nsis: {
        artifactName: 'Garimpo-${version}-windows-x64-setup.${ext}',
        oneClick: true,
        perMachine: false,
      },
      linux: {
        target: [
          { target: 'AppImage', arch: ['x64'] },
          { target: 'deb', arch: ['x64'] },
        ],
        category: 'Development',
        maintainer: 'Garimpo Open Source',
        // The window, its menu entry and the taskbar icon share one name: Electron takes the
        // window's app_id from desktopName (extendElectronPackageJson), and syncDesktopName gives the
        // installed .desktop file that same name.
        desktop: { entry: { StartupWMClass: 'garimpo-open-source' } },
        syncDesktopName: true,
      },
      appImage: { artifactName: 'Garimpo-${version}-linux-x64.${ext}' },
      deb: { artifactName: 'Garimpo-${version}-linux-amd64.${ext}' },
      // electron-builder only makes the files; it does not publish them anywhere.
      publish: null,
    },
    // Keeps only the llama.cpp builds this computer can run: CPU and Vulkan cover any PC,
    // while CUDA adds ~570 MB for NVIDIA cards only.
    beforePackaging({ unpackagedDir }) {
      const binaries = join(unpackagedDir, 'node_modules/@node-llama-cpp')
      // Its packages are named win-x64, mac-arm64-metal, linux-x64... The target system is
      // the one asked with -T (npm run build:desktop -- win), or this computer's.
      const platform =
        { win: 'win32', mac: 'darwin' }[ctx.targetName] ?? ctx.targetName ?? process.platform
      const os = { win32: 'win', darwin: 'mac' }[platform] ?? platform
      const keep = [`${os}-${process.arch}`, `${os}-${process.arch}-vulkan`]
      // npm only installed the binaries of this computer: building for another system,
      // fetch that system's ones (same version as node-llama-cpp).
      if (platform !== process.platform) {
        const { version } = JSON.parse(
          readFileSync(join(unpackagedDir, 'node_modules/node-llama-cpp/package.json'), 'utf8'),
        )
        const packages = keep.map((name) => `@node-llama-cpp/${name}@${version}`)
        const args = [
          'install',
          '--no-save',
          '--ignore-scripts',
          // --os/--cpu only pick optional dependencies: a package named here is still
          // checked against this computer, and --force lets it through.
          '--force',
          `--os=${platform}`,
          `--cpu=${process.arch}`,
        ]
        const result = spawnSync('npm', [...args, ...packages], {
          cwd: unpackagedDir,
          stdio: 'inherit',
          shell: process.platform === 'win32',
        })
        if (result.status !== 0) throw new Error(`npm não instalou ${packages.join(', ')}`)
      }
      for (const name of readdirSync(binaries)) {
        if (!keep.includes(name)) rmSync(join(binaries, name), { recursive: true })
      }
    },
  },
}))

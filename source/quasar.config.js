// https://v2.quasar.dev/quasar-cli-vite/quasar-config-file
import { readdirSync, rmSync } from 'node:fs'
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
        // Matches the window to its menu entry (the .desktop file has this name).
        desktop: { entry: { StartupWMClass: 'garimpo-open-source' } },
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
      // Its packages are named win-x64, mac-arm64-metal, linux-x64...
      const os = { win32: 'win', darwin: 'mac' }[process.platform] ?? process.platform
      const keep = [`${os}-${process.arch}`, `${os}-${process.arch}-vulkan`]
      for (const name of readdirSync(binaries)) {
        if (!keep.includes(name)) rmSync(join(binaries, name), { recursive: true })
      }
    },
  },
}))

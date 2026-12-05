import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { quasar, transformAssetUrls } from '@quasar/vite-plugin'

export default defineConfig({
  plugins: [vue({ template: { transformAssetUrls } }), quasar()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Native modules live in each platform's folder (src-capacitor, src-electron),
      // like the real builds resolve them.
      'node-llama-cpp': fileURLToPath(
        new URL('./src-electron/node_modules/node-llama-cpp', import.meta.url),
      ),
      '@capacitor/core': fileURLToPath(
        new URL('./src-capacitor/node_modules/@capacitor/core', import.meta.url),
      ),
      '@capacitor/filesystem': fileURLToPath(
        new URL('./src-capacitor/node_modules/@capacitor/filesystem', import.meta.url),
      ),
      'llama-cpp-capacitor': fileURLToPath(
        new URL('./src-capacitor/node_modules/llama-cpp-capacitor', import.meta.url),
      ),
    },
  },
  test: {
    restoreMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'jsdom',
          include: ['test/unit/**/*.test.js'],
          setupFiles: ['test/unit/setup.js'],
        },
      },
      {
        // Runs the real model on this computer; skipped when it is not downloaded.
        extends: true,
        test: {
          name: 'integration',
          environment: 'node',
          include: ['test/integration/**/*.test.js'],
          testTimeout: 60_000,
        },
      },
    ],
  },
})

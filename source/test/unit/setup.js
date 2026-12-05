import { beforeEach } from 'vitest'
import { config } from '@vue/test-utils'
import { Quasar, Notify } from 'quasar'

config.global.plugins.push([Quasar, { plugins: { Notify } }])

// QLayout measures itself with ResizeObserver, which jsdom does not implement.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  localStorage.clear()
})

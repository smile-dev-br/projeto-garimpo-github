import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ProjectDetailsDialog from '@/components/ProjectDetailsDialog.vue'
import { fetchReadmeHtml, fetchRepoDocHtml } from '@/services/github-api.js'
import { summarize } from '@/services/summarizer.js'
import { useDetailsStore } from '@/stores/details-store.js'
import { makeRepo } from './helpers.js'

vi.mock('@/services/github-api.js', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchReadmeHtml: vi.fn(),
  fetchRepoDocHtml: vi.fn(),
  fetchRepoById: vi.fn(),
}))
vi.mock('@/services/summarizer.js', () => ({
  isSummaryAvailable: () => true,
  summarize: vi.fn(),
  stopSummary: vi.fn(),
}))

const repo = makeRepo({ name: 'curso', owner: { login: 'org' }, default_branch: 'main' })

const README = `<div data-path="README.md"><article>
  <p>Course in English.</p>
  <p><a href="translations/pt-BR/README.md">Portuguese (Brazil)</a>
     <a href="src/app.py">app.py</a>
     <a href="https://example.com">site</a></p>
</article></div>`

const PT_BR = `<div data-path="translations/pt-BR/README.md"><article>
  <p>Curso em português.</p>
  <p><a href="../../README.md">English</a></p>
</article></div>`

// The sheet is teleported to <body>, so it is queried there.
const $ = (selector) => document.body.querySelector(selector)
const linkNamed = (text) =>
  [...document.body.querySelectorAll('.markdown a')].find((a) => a.textContent.trim() === text)

async function click(el) {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flushPromises()
}

beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  fetchReadmeHtml.mockResolvedValue(README)
  fetchRepoDocHtml.mockResolvedValue(PT_BR)
  summarize.mockImplementation(async (target, html) =>
    html.includes('Curso em português') ? 'Resumo da versão em português.' : 'Resumo do README.',
  )
})

async function openSheet() {
  const wrapper = mount(ProjectDetailsDialog, { attachTo: document.body })
  useDetailsStore().show(repo)
  await flushPromises()
  return wrapper
}

describe('ProjectDetailsDialog documents', () => {
  it('opens a document of the repository inside the sheet, with a way back', async () => {
    const wrapper = await openSheet()
    expect($('.markdown').textContent).toContain('Course in English.')
    expect($('.doc-bar')).toBeNull()

    await click(linkNamed('Portuguese (Brazil)'))
    expect(fetchRepoDocHtml).toHaveBeenCalledWith('org', 'curso', {
      path: 'translations/pt-BR/README.md',
      ref: 'main',
      dir: false,
    })
    expect($('.markdown').textContent).toContain('Curso em português.')
    expect($('.doc-path').textContent.trim()).toBe('translations/pt-BR/README.md')

    await click($('.doc-back'))
    expect($('.markdown').textContent).toContain('Course in English.')
    expect($('.doc-bar')).toBeNull()
    wrapper.unmount()
  })

  it('summarizes the document on screen', async () => {
    const wrapper = await openSheet()
    await click(linkNamed('Portuguese (Brazil)'))
    await click($('.summary-button'))

    expect(summarize).toHaveBeenCalledWith(repo, PT_BR, expect.any(Object))
    expect($('.summary-text').textContent).toBe('Resumo da versão em português.')

    await click($('.doc-back'))
    expect($('.summary-button')).not.toBeNull()
    wrapper.unmount()
  })

  it('returns home when a document links back to the README', async () => {
    const wrapper = await openSheet()
    await click(linkNamed('Portuguese (Brazil)'))
    await click(linkNamed('English'))

    expect($('.markdown').textContent).toContain('Course in English.')
    expect($('.doc-bar')).toBeNull()
    expect(fetchRepoDocHtml).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('leaves code files and other sites to open outside', async () => {
    const wrapper = await openSheet()
    const code = new MouseEvent('click', { bubbles: true, cancelable: true })
    linkNamed('app.py').dispatchEvent(code)
    const site = new MouseEvent('click', { bubbles: true, cancelable: true })
    linkNamed('site').dispatchEvent(site)
    await flushPromises()

    expect(code.defaultPrevented).toBe(false)
    expect(site.defaultPrevented).toBe(false)
    expect(fetchRepoDocHtml).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('starts again from the README when the sheet is reopened', async () => {
    const wrapper = await openSheet()
    await click(linkNamed('Portuguese (Brazil)'))
    const details = useDetailsStore()
    details.close()
    await flushPromises()
    details.show(repo)
    await flushPromises()

    expect($('.markdown').textContent).toContain('Course in English.')
    expect($('.doc-bar')).toBeNull()
    wrapper.unmount()
  })
})

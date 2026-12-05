import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ReadmeSummary from '@/components/ReadmeSummary.vue'
import { stopSummary, summarize } from '@/services/summarizer.js'
import { makeRepo } from './helpers.js'

vi.mock('@/services/summarizer.js', () => ({
  isSummaryAvailable: () => true,
  summarize: vi.fn(),
  stopSummary: vi.fn(),
}))

beforeEach(() => {
  vi.clearAllMocks()
})

const readme = (repo) => ({ key: String(repo.id), html: '<p>readme</p>' })

describe('ReadmeSummary', () => {
  it('waits for the document before offering the summary', () => {
    const wrapper = mount(ReadmeSummary, { props: { repo: makeRepo(), source: null } })
    expect(wrapper.find('button').attributes('disabled')).toBeDefined()
  })

  it('streams the answer and shows the final summary', async () => {
    let finish
    summarize.mockImplementation((repo, html, { onStatus, onToken }) => {
      onStatus('writing')
      onToken('É um')
      return new Promise((resolve) => (finish = resolve))
    })
    const repo = makeRepo()
    const wrapper = mount(ReadmeSummary, { props: { repo, source: readme(repo) } })
    await wrapper.find('button').trigger('click')
    await flushPromises()

    expect(summarize).toHaveBeenCalledWith(repo, '<p>readme</p>', expect.any(Object))
    expect(wrapper.text()).toContain('Escrevendo o resumo')
    expect(wrapper.find('.summary-text').text()).toBe('É um')

    finish('É um launcher.')
    await flushPromises()
    expect(wrapper.text()).toContain('Resumo gerado no aparelho')
    expect(wrapper.find('.summary-text').text()).toBe('É um launcher.')
  })

  it('reuses a summary when the project comes back, and stops the model on change', async () => {
    summarize.mockResolvedValue('Resumo A.')
    const a = makeRepo()
    const wrapper = mount(ReadmeSummary, { props: { repo: a, source: readme(a) } })
    await wrapper.find('button').trigger('click')
    await flushPromises()

    const b = makeRepo()
    await wrapper.setProps({ repo: b, source: readme(b) })
    expect(stopSummary).toHaveBeenCalled()
    expect(wrapper.find('button').text()).toContain('Resumir com IA')

    await wrapper.setProps({ repo: a, source: readme(a) })
    expect(wrapper.find('.summary-text').text()).toBe('Resumo A.')
    expect(summarize).toHaveBeenCalledTimes(1)
  })

  it('offers a retry when the model fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    summarize.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('Agora foi.')
    const repo = makeRepo()
    const wrapper = mount(ReadmeSummary, { props: { repo, source: readme(repo) } })
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Não foi possível gerar o resumo')

    expect(wrapper.find('.summary-retry').exists()).toBe(true)

    await wrapper.find('.summary-retry').trigger('click')
    await flushPromises()
    expect(wrapper.find('.summary-text').text()).toBe('Agora foi.')
  })

  it('says when the model could not summarize the README', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = Object.assign(new Error('O modelo não conseguiu resumir este README.'), {
      name: 'UnusableSummaryError',
    })
    summarize.mockRejectedValue(error)
    const repo = makeRepo()
    const wrapper = mount(ReadmeSummary, { props: { repo, source: readme(repo) } })
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('O modelo não conseguiu resumir este README.')
  })

  it('summarizes the document on screen, each one on its own', async () => {
    summarize.mockResolvedValueOnce('Resumo do README.').mockResolvedValueOnce('Resumo em pt-BR.')
    const repo = makeRepo()
    const wrapper = mount(ReadmeSummary, { props: { repo, source: readme(repo) } })
    await wrapper.find('button').trigger('click')
    await flushPromises()

    const ptBr = { key: `${repo.id}:HEAD:translations/pt-BR/README.md`, html: '<p>Olá</p>' }
    await wrapper.setProps({ source: null })
    expect(wrapper.find('button').attributes('disabled')).toBeDefined()
    await wrapper.setProps({ source: ptBr })
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(summarize).toHaveBeenLastCalledWith(repo, '<p>Olá</p>', expect.any(Object))
    expect(wrapper.find('.summary-text').text()).toBe('Resumo em pt-BR.')

    await wrapper.setProps({ source: readme(repo) })
    expect(wrapper.find('.summary-text').text()).toBe('Resumo do README.')
    expect(summarize).toHaveBeenCalledTimes(2)
  })
})

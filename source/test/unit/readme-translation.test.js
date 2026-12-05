import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { getEngine } from '@/services/llm/index.js'
import { resetGenerated } from '@/services/generated.js'
import ReadmeTranslation from '@/components/ReadmeTranslation.vue'

vi.mock('@/services/llm/index.js', () => ({ getEngine: vi.fn() }))

const HTML = '<h2>Install</h2><p>Run the installer and follow the steps on the screen.</p>'
const PT_HTML = '<p>Execute o instalador e siga os passos que aparecem na tela do computador.</p>'

function engineAnswering(text) {
  return {
    load: vi.fn(async () => {}),
    complete: vi.fn(async () => ({ text, interrupted: false })),
    stop: vi.fn(async () => {}),
  }
}

// Mounts the bar over a rendered document, like the details sheet does.
async function open(html, key = '1') {
  const article = document.createElement('article')
  article.innerHTML = html
  document.body.append(article)
  const wrapper = mount(ReadmeTranslation, {
    props: {
      repoId: 1,
      source: { key, html: `<article>${html}</article>` },
      article,
      scroller: null,
    },
  })
  await flushPromises()
  return { wrapper, article }
}

beforeEach(() => {
  localStorage.clear()
  resetGenerated()
  document.body.innerHTML = ''
})

describe('ReadmeTranslation', () => {
  it('stays hidden for a document already in Portuguese', async () => {
    const { wrapper } = await open(PT_HTML)
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('says the language, translates in place and shows the original on request', async () => {
    getEngine.mockReturnValue(
      engineAnswering('# Instalação\nExecute o instalador e siga os passos na tela.'),
    )
    const { wrapper, article } = await open(HTML)
    expect(wrapper.text()).toContain('Este documento está em inglês.')

    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Traduzido do inglês no aparelho')
    expect(article.querySelector('h2').textContent).toBe('Instalação')

    const toggle = wrapper.findAll('button').find((b) => b.text() === 'Ver original')
    await toggle.trigger('click')
    expect(article.querySelector('h2').textContent).toBe('Install')
    expect(toggle.text()).toBe('Ver tradução')
  })

  it('opens a document translated before already translated, from the device', async () => {
    const engine = engineAnswering('# Instalação\nExecute o instalador e siga os passos na tela.')
    getEngine.mockReturnValue(engine)
    const first = await open(HTML, 'doc')
    await first.wrapper.find('button').trigger('click')
    await flushPromises()
    first.wrapper.unmount()

    const { wrapper, article } = await open(HTML, 'doc')
    expect(article.querySelector('h2').textContent).toBe('Instalação')
    expect(wrapper.text()).toContain('Traduzido do inglês no aparelho')
    expect(engine.complete).toHaveBeenCalledTimes(1)
  })

  it('Parar stops on the spot, even while the model is still answering', async () => {
    const engine = {
      load: vi.fn(async () => {}),
      // An answer that never comes, like a phone that takes long to give the engine back.
      complete: vi.fn(() => new Promise(() => {})),
      stop: vi.fn(() => new Promise(() => {})),
    }
    getEngine.mockReturnValue(engine)
    const { wrapper, article } = await open(HTML)
    await wrapper.find('button').trigger('click')
    await flushPromises()
    expect(article.querySelector('.tr-working')).not.toBe(null)

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Parar')
      .trigger('click')
    expect(wrapper.text()).toContain('Tradução pausada')
    expect(wrapper.findAll('button').some((b) => b.text() === 'Parar')).toBe(false)
    expect(article.querySelector('.tr-working')).toBe(null)
    expect(engine.stop).toHaveBeenCalled()
  })
})

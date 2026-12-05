import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { QLayout, QPageContainer } from 'quasar'
import ProjectCard from '@/components/ProjectCard.vue'
import DiscoverPage from '@/pages/DiscoverPage.vue'
import { searchRepositories } from '@/services/github-api.js'
import { useDetailsStore } from '@/stores/details-store.js'
import { useGarimpoStore } from '@/stores/garimpo-store.js'
import { makeRepo } from './helpers.js'

vi.mock('@/services/github-api.js', async (importOriginal) => ({
  ...(await importOriginal()),
  searchRepositories: vi.fn(),
}))

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useRealTimers()
})

describe('ProjectCard', () => {
  it('shows the project, its metrics and licence', () => {
    const wrapper = mount(ProjectCard, {
      props: { repo: makeRepo({ name: 'n8n', stargazers_count: 209400, topics: ['a', 'b'] }) },
    })
    expect(wrapper.find('h2').text()).toBe('n8n')
    expect(wrapper.findAll('.topic').map((t) => t.text())).toEqual(['a', 'b'])
    expect(wrapper.text()).toContain('Licença MIT')
    expect(wrapper.find('.reason-pill').exists()).toBe(false)
  })

  it('tells which interest brought the card', () => {
    const wrapper = mount(ProjectCard, { props: { repo: makeRepo({ _reason: 'awesome' }) } })
    expect(wrapper.find('.reason-pill').text()).toBe('awesome')
  })

  it('shows the stamp of the decision being made', () => {
    const wrapper = mount(ProjectCard, { props: { repo: makeRepo(), stamp: 'super' } })
    expect(wrapper.find('.swipe-stamp').text()).toBe('SUPER MATCH')
  })
})

// QPage only renders inside a QLayout.
function mountDiscover() {
  const Host = defineComponent({
    setup: () => () =>
      h(QLayout, null, () => h(QPageContainer, null, () => h(DiscoverPage, { ref: 'page' }))),
  })
  return mount(Host, { attachTo: document.body })
}

describe('DiscoverPage', () => {
  it('loads a card, saves a Match and shows the next project', async () => {
    const repos = [makeRepo({ name: 'first' }), makeRepo({ name: 'second' })]
    searchRepositories.mockImplementation(async ({ page }) => (page === 1 ? repos : []))
    const wrapper = mountDiscover()
    await flushPromises()

    const shown = wrapper.find('.project-card h2').text()
    expect(['first', 'second']).toContain(shown)

    vi.useFakeTimers()
    await wrapper.find('.action-button.like').trigger('click')
    vi.advanceTimersByTime(200)
    vi.useRealTimers()
    await flushPromises()

    const garimpo = useGarimpoStore()
    expect(garimpo.collection.map((r) => r.name)).toEqual([shown])
    const next = wrapper.find('.project-card h2').text()
    expect(next).not.toBe(shown)
    wrapper.unmount()
  })

  it('opens the details sheet on "explore" without adding to the collection', async () => {
    searchRepositories.mockResolvedValue([makeRepo({ name: 'explored' })])
    const wrapper = mountDiscover()
    await flushPromises()

    await wrapper.find('.action-button.explore').trigger('click')
    const details = useDetailsStore()
    expect(details.open).toBe(true)
    expect(details.repo.name).toBe('explored')
    expect(useGarimpoStore().collectionCount).toBe(0)
    wrapper.unmount()
  })

  it('shows the end-of-round state when GitHub has nothing new', async () => {
    searchRepositories.mockResolvedValue([])
    const wrapper = mountDiscover()
    await flushPromises()
    expect(wrapper.text()).toContain('Você chegou ao fim desta rodada.')
    wrapper.unmount()
  })
})

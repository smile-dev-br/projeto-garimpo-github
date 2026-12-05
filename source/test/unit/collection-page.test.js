import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { h } from 'vue'
import { QLayout, QPageContainer } from 'quasar'
import CollectionPage from '@/pages/CollectionPage.vue'
import { useGarimpoStore } from '@/stores/garimpo-store.js'
import { makeRepo } from './helpers.js'

// QPage only renders inside a QLayout.
function mountPage() {
  return mount({
    render: () => h(QLayout, null, () => h(QPageContainer, null, () => h(CollectionPage))),
  })
}

beforeEach(() => {
  setActivePinia(createPinia())
  const garimpo = useGarimpoStore()
  garimpo.saveDecision(makeRepo({ id: 1, name: 'comum-a' }), 'matched')
  garimpo.saveDecision(makeRepo({ id: 2, name: 'estrela' }), 'super_matched')
  garimpo.saveDecision(makeRepo({ id: 3, name: 'comum-b' }), 'matched')
})

const names = (wrapper) => wrapper.findAll('.mini-card h3').map((el) => el.text())

describe('CollectionPage', () => {
  it('marks Super Match cards with the gold badge', () => {
    const wrapper = mountPage()
    const supers = wrapper.findAll('.mini-card.super')
    expect(supers).toHaveLength(1)
    expect(supers[0].find('h3').text()).toBe('estrela')
    expect(supers[0].find('.super-badge').text()).toBe('SUPER')
    expect(wrapper.findAll('.super-badge')).toHaveLength(1)
  })

  it('filters by Todos, Super and Match, with the count of each', async () => {
    const wrapper = mountPage()
    const chips = wrapper.findAll('.collection-filter .chip')
    expect(chips.map((c) => c.text())).toEqual(['Todos3', 'Super1', 'Match2'])
    expect(names(wrapper)).toHaveLength(3)

    await chips[1].trigger('click')
    expect(names(wrapper)).toEqual(['estrela'])
    expect(chips[1].attributes('aria-pressed')).toBe('true')

    await chips[2].trigger('click')
    expect(names(wrapper).sort()).toEqual(['comum-a', 'comum-b'])
  })

  it('says so when a filter has nothing to show', async () => {
    useGarimpoStore().removeDecision(2)
    const wrapper = mountPage()
    await wrapper.findAll('.collection-filter .chip')[1].trigger('click')
    expect(wrapper.find('.collection-filter-empty').text()).toBe('Nenhum Super Match ainda.')
  })
})

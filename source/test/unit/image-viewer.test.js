import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ImageViewer from '@/components/ImageViewer.vue'
import { opensInViewer } from '@/services/readme.js'

function image(html) {
  const div = document.createElement('div')
  div.innerHTML = html
  return div.querySelector('img')
}

describe('opensInViewer', () => {
  it('opens loose images and images linked to their own file', () => {
    expect(
      opensInViewer(image('<img src="https://raw.githubusercontent.com/o/r/main/a.png">')),
    ).toBe(true)
    expect(
      opensInViewer(
        image(
          '<a href="https://github.com/o/r/blob/main/assets/demo.gif"><img src="https://raw.githubusercontent.com/o/r/main/assets/demo.gif"></a>',
        ),
      ),
    ).toBe(true)
  })

  it('keeps the link of an image that leads somewhere else', () => {
    expect(
      opensInViewer(
        image('<a href="https://arxiv.org/abs/1"><img src="https://img.shields.io/x.svg"></a>'),
      ),
    ).toBe(false)
  })
})

const touch = (points) => ({ touches: points.map(([clientX, clientY]) => ({ clientX, clientY })) })

describe('ImageViewer', () => {
  const open = () =>
    mount(ImageViewer, { props: { src: 'a.png', alt: 'demo' }, attachTo: document.body })
  const viewer = () => document.querySelector('.image-viewer')
  const img = () => viewer().querySelector('img')

  it('shows the image over everything and closes on a tap', async () => {
    const wrapper = open()
    expect(img().getAttribute('src')).toBe('a.png')
    viewer().click()
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('zooms with a pinch, without closing', async () => {
    const wrapper = open()
    const el = viewer()
    el.dispatchEvent(
      Object.assign(
        new Event('touchstart'),
        touch([
          [100, 100],
          [200, 100],
        ]),
      ),
    )
    el.dispatchEvent(
      Object.assign(
        new Event('touchmove', { cancelable: true }),
        touch([
          [50, 100],
          [250, 100],
        ]),
      ),
    )
    el.dispatchEvent(Object.assign(new Event('touchend'), touch([])))
    await wrapper.vm.$nextTick()
    expect(img().style.transform).toContain('scale(2)')
    el.click()
    expect(wrapper.emitted('close')).toBeUndefined()
    wrapper.unmount()
  })
})

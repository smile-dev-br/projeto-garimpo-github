import { describe, expect, it, vi } from 'vitest'
import { isWebUrl, openLinksOutside } from '../../src-electron/links.js'

function fakeWebContents() {
  const handlers = {}
  return {
    handlers,
    setWindowOpenHandler: (fn) => (handlers.open = fn),
    on: (name, fn) => (handlers[name] = fn),
  }
}

describe('links no desktop', () => {
  it('reconhece só endereços http e https', () => {
    expect(isWebUrl('https://github.com/o/r')).toBe(true)
    expect(isWebUrl('http://exemplo.com')).toBe(true)
    expect(isWebUrl('file:///etc/passwd')).toBe(false)
    expect(isWebUrl('javascript:alert(1)')).toBe(false)
    expect(isWebUrl('não é url')).toBe(false)
  })

  it('link com target="_blank" abre no navegador e nunca numa janela do app', () => {
    const wc = fakeWebContents()
    const open = vi.fn()
    openLinksOutside(wc, open)
    expect(wc.handlers.open({ url: 'https://github.com/o/r' })).toEqual({ action: 'deny' })
    expect(open).toHaveBeenCalledWith('https://github.com/o/r')
    expect(wc.handlers.open({ url: 'file:///x' })).toEqual({ action: 'deny' })
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('link comum não tira a janela do app, mas o servidor de dev continua valendo', () => {
    const wc = fakeWebContents()
    const open = vi.fn()
    openLinksOutside(wc, open, 'http://localhost:9300/')

    const leave = { preventDefault: vi.fn() }
    wc.handlers['will-navigate'](leave, 'https://github.com/o/r')
    expect(leave.preventDefault).toHaveBeenCalled()
    expect(open).toHaveBeenCalledWith('https://github.com/o/r')

    const reload = { preventDefault: vi.fn() }
    wc.handlers['will-navigate'](reload, 'http://localhost:9300/#/colecao')
    expect(reload.preventDefault).not.toHaveBeenCalled()
  })
})

import { describe, expect, it } from 'vitest'
import {
  anchorTargetId,
  makeResolver,
  parseRepoLink,
  readmeErrorMessage,
  renderReadme,
} from '@/services/readme.js'
import { makeRepo } from './helpers.js'

const repo = makeRepo({ name: 'dumbtv', owner: { login: 'humblemuzzu' } })

// Shape of GitHub's rendered README (application/vnd.github.html+json).
const GITHUB_HTML = `<div id="readme" class="md" data-path="README.md"><article class="markdown-body">
  <p align="center"><picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo-light.svg" alt="logo" style="max-width: 100%;">
  </picture></p>
  <div class="markdown-heading"><h2 class="heading-element">The story</h2><a id="user-content-the-story" class="anchor" href="#the-story">#</a></div>
  <p><a href="AGENTS.md">agents</a> · <a href="#thanks">thanks</a> · <a href="https://dumbtv.org">site</a></p>
  <table><tr><th>Device</th></tr><tr><td>Fire TV</td></tr></table>
  <details open class="details-reset"><summary>demo.webm</summary>
    <video src="https://private-user-images.githubusercontent.com/1/demo.webm" controls="controls" muted="muted" style="max-height:640px; min-height: 200px"></video>
  </details>
  <img src="x.png" onerror="alert(1)">
  <script>alert(1)</script>
  <a href="javascript:alert(1)">bad</a>
</article></div>`

describe('makeResolver', () => {
  const resolve = makeResolver(repo)

  it('points relative images to raw and relative links to the blob view', () => {
    expect(resolve('docs/a.png', 'image')).toBe(
      'https://raw.githubusercontent.com/humblemuzzu/dumbtv/main/docs/a.png',
    )
    expect(resolve('./AGENTS.md#setup', 'link')).toBe(
      'https://github.com/humblemuzzu/dumbtv/blob/main/AGENTS.md#setup',
    )
  })

  it('keeps absolute URLs and resolves root and protocol-relative ones', () => {
    expect(resolve('https://x.dev/a', 'link')).toBe('https://x.dev/a')
    expect(resolve('//cdn.dev/a.png', 'image')).toBe('https://cdn.dev/a.png')
    expect(resolve('/humblemuzzu/dumbtv/raw/main/a.png', 'image')).toBe(
      'https://github.com/humblemuzzu/dumbtv/raw/main/a.png',
    )
  })

  it('resolves relative to the README folder', () => {
    const nested = makeResolver(repo, 'docs/README.md')
    expect(nested('../LICENSE', 'link')).toBe(
      'https://github.com/humblemuzzu/dumbtv/blob/main/LICENSE',
    )
    expect(nested('img/a.png', 'image')).toBe(
      'https://raw.githubusercontent.com/humblemuzzu/dumbtv/main/docs/img/a.png',
    )
  })

  it('falls back to HEAD when the default branch is unknown', () => {
    const resolveHead = makeResolver({ ...repo, default_branch: undefined })
    expect(resolveHead('a.png', 'image')).toContain('/dumbtv/HEAD/a.png')
  })
})

describe('renderReadme', () => {
  const doc = new DOMParser().parseFromString(renderReadme(repo, GITHUB_HTML), 'text/html')

  it('strips scripts, event handlers, inline styles and javascript: links', () => {
    expect(doc.querySelector('script')).toBeNull()
    expect(doc.querySelector('[onerror]')).toBeNull()
    expect(doc.querySelector('[style]')).toBeNull()
    expect([...doc.querySelectorAll('a')].some((a) => a.href.startsWith('javascript:'))).toBe(false)
  })

  it('rewrites images, theme-aware sources and links', () => {
    expect(doc.querySelector('img').getAttribute('src')).toBe(
      'https://raw.githubusercontent.com/humblemuzzu/dumbtv/main/docs/logo-light.svg',
    )
    expect(doc.querySelector('source').getAttribute('srcset')).toBe(
      'https://raw.githubusercontent.com/humblemuzzu/dumbtv/main/docs/logo-dark.svg',
    )
    const agents = [...doc.querySelectorAll('a')].find((a) => a.textContent === 'agents')
    expect(agents.getAttribute('href')).toBe(
      'https://github.com/humblemuzzu/dumbtv/blob/main/AGENTS.md',
    )
    expect(agents.getAttribute('target')).toBe('_blank')
  })

  it('keeps in-page anchors and moves heading ids off the permalink icon', () => {
    const thanks = [...doc.querySelectorAll('a')].find((a) => a.textContent === 'thanks')
    expect(thanks.dataset.anchor).toBe('thanks')
    expect(doc.querySelector('a.anchor')).toBeNull()
    expect(doc.querySelector('.markdown-heading').id).toBe('user-content-the-story')
  })

  it('keeps README videos, loading only their metadata and playing inline', () => {
    const video = doc.querySelector('details video')
    expect(video.getAttribute('src')).toBe(
      'https://private-user-images.githubusercontent.com/1/demo.webm',
    )
    expect(video.hasAttribute('controls')).toBe(true)
    expect(video.getAttribute('preload')).toBe('metadata')
    expect(video.hasAttribute('playsinline')).toBe(true)
  })

  it('wraps tables so wide ones scroll sideways', () => {
    expect(doc.querySelector('.table-wrap > table')).not.toBeNull()
  })
})

describe('parseRepoLink', () => {
  const ai = makeRepo({ name: 'ai-agents-for-beginners', owner: { login: 'microsoft' } })
  const parse = (href) => parseRepoLink(ai, href)
  const base = 'https://github.com/microsoft/ai-agents-for-beginners'

  it('opens documents of the same repository, keeping branch and section', () => {
    expect(parse(`${base}/blob/HEAD/translations/pt-BR/README.md`)).toEqual({
      path: 'translations/pt-BR/README.md',
      ref: 'HEAD',
      dir: false,
      hash: '',
    })
    expect(parse(`${base}/blob/main/docs/Guia%20R%C3%A1pido.md#instala%C3%A7%C3%A3o`)).toEqual({
      path: 'docs/Guia Rápido.md',
      ref: 'main',
      dir: false,
      hash: 'instalação',
    })
  })

  it('treats folders as their README and leaves extensionless names to GitHub', () => {
    expect(parse(`${base}/tree/main/translations/pt-BR`)).toMatchObject({ dir: true })
    expect(parse(`${base}/blob/main/translations/pt-BR/`)).toMatchObject({ dir: true })
    expect(parse(`${base}/blob/main/LICENSE`)).toMatchObject({ path: 'LICENSE', dir: false })
  })

  it('points the project itself back to its README, in any letter case', () => {
    expect(parse(base)).toEqual({ path: '', hash: '' })
    expect(parse('https://github.com/Microsoft/AI-Agents-For-Beginners#lessons')).toEqual({
      path: '',
      hash: 'lessons',
    })
  })

  it('leaves code, images, other pages, other repositories and other sites outside', () => {
    expect(parse(`${base}/blob/main/src/app.py`)).toBeNull()
    expect(parse(`${base}/blob/main/images/banner.png`)).toBeNull()
    expect(parse(`${base}/issues`)).toBeNull()
    expect(parse(`${base}/releases`)).toBeNull()
    expect(parse(`${base}/blob/main/README.md?plain=1`)).toBeNull()
    expect(parse('https://github.com/microsoft/other/blob/main/README.md')).toBeNull()
    expect(parse('https://example.com/microsoft/ai-agents-for-beginners')).toBeNull()
    expect(parse('mailto:dev@example.com')).toBeNull()
  })
})

describe('helpers', () => {
  it('maps anchors to GitHub user-content ids', () => {
    expect(anchorTargetId('thanks')).toBe('user-content-thanks')
    expect(anchorTargetId('user-content-fn-1')).toBe('user-content-fn-1')
  })

  it('explains a document that is not there', () => {
    expect(readmeErrorMessage({ status: 404 }, { doc: true })).toMatch(/documento não foi/)
  })

  it('explains README errors', () => {
    expect(readmeErrorMessage({ status: 404 })).toBe('Este repositório não tem README.')
    expect(readmeErrorMessage({ status: 403, message: 'Limite' })).toBe('Limite')
    expect(readmeErrorMessage(new Error('x'))).toMatch(/Não foi possível/)
  })
})

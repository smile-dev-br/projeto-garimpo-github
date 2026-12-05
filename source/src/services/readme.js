import DOMPurify from 'dompurify'

// Turns README-relative paths into absolute GitHub URLs: images go to raw, links go to
// the blob view. readmePath matters for READMEs that live in a subfolder.
export function makeResolver(repo, readmePath = 'README.md') {
  const owner = repo.owner.login
  const name = repo.name
  const branch = repo.default_branch || 'HEAD'
  const dir = readmePath.includes('/') ? readmePath.slice(0, readmePath.lastIndexOf('/') + 1) : ''

  return (url, kind) => {
    if (!url || /^(https?:|mailto:|data:)/i.test(url)) return url
    if (url.startsWith('//')) return `https:${url}`
    if (url.startsWith('/')) return `https://github.com${url}`
    const rel = new URL(url, `https://repo.invalid/${dir}`)
    const path = rel.pathname.slice(1)
    return kind === 'image'
      ? `https://raw.githubusercontent.com/${owner}/${name}/${branch}/${path}`
      : `https://github.com/${owner}/${name}/blob/${branch}/${path}${rel.hash}`
  }
}

// GitHub already renders the README (GFM, tables, code highlight); we sanitize it, fix
// relative URLs and keep in-page anchors (#section) working inside our scroll container.
export function renderReadme(repo, rawHtml) {
  const source = new DOMParser().parseFromString(rawHtml, 'text/html')
  const readmePath = source.querySelector('[data-path]')?.dataset.path || 'README.md'
  const article = source.querySelector('article') || source.body
  const clean = DOMPurify.sanitize(article.innerHTML, {
    USE_PROFILES: { html: true },
    ADD_TAGS: ['picture', 'source'],
    ADD_ATTR: ['srcset', 'media', 'align', 'target'],
    FORBID_ATTR: ['style'],
    RETURN_DOM_FRAGMENT: true,
  })
  const resolve = makeResolver(repo, readmePath)

  clean.querySelectorAll('a.anchor').forEach((a) => {
    if (a.id && a.parentElement) a.parentElement.id = a.id
    a.remove()
  })
  clean.querySelectorAll('img[src]').forEach((img) => {
    img.src = resolve(img.getAttribute('src'), 'image')
    img.loading = 'lazy'
    img.decoding = 'async'
  })
  // Only metadata up front (no full download on mobile data), and play inside the panel.
  clean.querySelectorAll('video').forEach((video) => {
    video.setAttribute('preload', 'metadata')
    video.setAttribute('playsinline', '')
  })
  clean.querySelectorAll('source[srcset]').forEach((el) => {
    el.srcset = el
      .getAttribute('srcset')
      .split(',')
      .map((part) => {
        const [url, ...rest] = part.trim().split(/\s+/)
        return [resolve(url, 'image'), ...rest].join(' ')
      })
      .join(', ')
  })
  clean.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href')
    if (href.startsWith('#')) {
      a.dataset.anchor = decodeURIComponent(href.slice(1))
      return
    }
    a.href = resolve(href, 'link')
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
  })
  clean.querySelectorAll('table').forEach((table) => {
    const wrap = document.createElement('div')
    wrap.className = 'table-wrap'
    table.replaceWith(wrap)
    wrap.append(table)
  })

  const container = document.createElement('div')
  container.append(clean)
  return container.innerHTML
}

// Formats GitHub renders as a document. Code, images and other files stay on GitHub.
const DOC_EXTENSIONS = /\.(md|markdown|mdown|mkdn|mkd|mdx|rst|adoc|asciidoc|org|txt)$/i

// A link to a document of this same repository, which the details sheet can show itself:
//   github.com/<owner>/<repo>                     → { path: '' } (the project's README)
//   github.com/<owner>/<repo>/blob/<ref>/a/b.md   → { path: 'a/b.md', ref }
//   github.com/<owner>/<repo>/tree/<ref>/docs     → { path: 'docs', ref, dir: true }
// A name without extension (LICENSE, docs) may be a file or a folder; GitHub decides.
// Anything else (issues, code, other repositories, other sites) returns null.
export function parseRepoLink(repo, href) {
  let url
  try {
    url = new URL(href)
  } catch {
    return null
  }
  if (url.hostname !== 'github.com' || url.search) return null
  const [owner, name, kind, ref, ...rest] = url.pathname.split('/').filter(Boolean)
  const same = (a, b) => a?.toLowerCase() === b?.toLowerCase()
  if (!same(owner, repo.owner.login) || !same(name, repo.name)) return null
  const hash = decodeURIComponent(url.hash.slice(1))
  if (!kind) return { path: '', hash }
  if ((kind !== 'blob' && kind !== 'tree') || !ref) return null

  const path = rest.map(decodeURIComponent).join('/')
  if (!path) return { path: '', hash }
  const dir = kind === 'tree' || url.pathname.endsWith('/')
  const last = rest.at(-1)
  if (!dir && !DOC_EXTENSIONS.test(last) && last.includes('.')) return null
  return { path, ref, dir, hash }
}

// The README's own path ("README.md", "docs/README.md"), from GitHub's rendered HTML.
export function docPath(rawHtml) {
  return new DOMParser().parseFromString(rawHtml, 'text/html').querySelector('[data-path]')?.dataset
    .path
}

export function anchorTargetId(anchor) {
  return anchor.startsWith('user-content-') ? anchor : `user-content-${anchor}`
}

export function readmeErrorMessage(error, { doc = false } = {}) {
  if (error?.status === 404) {
    return doc ? 'Este documento não foi encontrado no GitHub.' : 'Este repositório não tem README.'
  }
  if (error?.status === 403 || error?.status === 429) return error.message
  return 'Não foi possível carregar o README agora. Tente novamente em instantes.'
}

const IMAGE_FILE = /\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i

// Whether a tap on a README image opens it full screen. A loose image does, and so does
// one whose link only points at the image file itself (GitHub wraps images that way).
// An image that links somewhere else (a badge to the docs, a logo to the site) keeps its
// link.
export function opensInViewer(img) {
  const link = img.closest('a[href]')
  if (!link) return true
  try {
    const href = new URL(link.href)
    return href.href === img.src || IMAGE_FILE.test(href.pathname)
  } catch {
    return false
  }
}

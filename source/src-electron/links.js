// Links to the web open in the computer's browser, never in a window of the app.
// Both ways a page can leave: a link with target="_blank" (window.open) and a plain
// link that would navigate the app's own window.

export function isWebUrl(url) {
  try {
    const { protocol } = new URL(url)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

// appUrl: where the app itself is served (the dev server); navigating inside it is fine.
export function openLinksOutside(webContents, openExternal, appUrl = '') {
  webContents.setWindowOpenHandler(({ url }) => {
    if (isWebUrl(url)) void openExternal(url)
    return { action: 'deny' }
  })

  webContents.on('will-navigate', (event, url) => {
    if (appUrl && url.startsWith(appUrl)) return
    event.preventDefault()
    if (isWebUrl(url)) void openExternal(url)
  })
}

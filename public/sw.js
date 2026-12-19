// WorkNest service worker: keeps the app shell available after the first visit.
// Domain data lives in IndexedDB; this cache only covers the shell and static assets.
// The Vite build stamps a deterministic build id and the active base path into the
// placeholders below so every release activates a fresh cache and removes caches from
// previous builds. On GitHub Pages BASE_PATH is /Frontend-Project-WorkNest/ so every
// request and cache entry stays inside this repository's scope.
const BUILD_ID = '__WORKNEST_BUILD_ID__'
const BASE_PATH = '__WORKNEST_BASE_PATH__'
const CACHE_NAME = `worknest-shell-${BUILD_ID}`
const INDEX_URL = `${BASE_PATH}index.html`
const APP_SHELL = [
  BASE_PATH,
  INDEX_URL,
  `${BASE_PATH}manifest.webmanifest`,
  `${BASE_PATH}favicon.svg`,
  `${BASE_PATH}icon-192.png`,
  `${BASE_PATH}icon-512.png`,
  `${BASE_PATH}apple-touch-icon.png`,
]
// The Vite build replaces the marker below with the emitted entry JS/CSS and the
// on-demand IndexedDB chunk, so a freshly updated worker can serve the app offline
// immediately after activation without waiting for another online navigation.
const PRECACHE_ASSETS = /* @__WORKNEST_PRECACHE__ */ []

async function precacheShell() {
  const cache = await caches.open(CACHE_NAME)
  await cache.addAll(APP_SHELL)
  const assets = new Set(PRECACHE_ASSETS)
  const shell = await cache.match(INDEX_URL)
  if (shell) {
    const html = await shell.clone().text()
    for (const match of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)) {
      const assetUrl = new URL(match[1], self.location.origin).pathname
      if (assetUrl.startsWith(BASE_PATH)) assets.add(assetUrl)
    }
  }
  if (assets.size > 0) await cache.addAll([...assets])
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheShell()
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('worknest-shell-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  // Stay inside the deployed base path: a project-site worker on GitHub Pages must
  // never answer requests belonging to the user's other projects on the same origin.
  if (!url.pathname.startsWith(BASE_PATH)) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, copy))
            return response
          }
          if (response.status === 404) {
            // GitHub Pages answers unknown nested routes with 404.html; once the shell
            // is cached, serve it directly so the SPA can render the route with HTTP 200.
            return caches
              .match(INDEX_URL)
              .then((cached) => cached || caches.match(BASE_PATH))
              .then((cached) => cached || response)
          }
          return response
        })
        .catch(() =>
          caches
            .match(INDEX_URL)
            .then((cached) => cached || caches.match(BASE_PATH))
            .then((cached) => cached || Response.error()),
        ),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          }
          return response
        })
        .catch(() => cached || Response.error())
      return cached || networkFetch
    }),
  )
})

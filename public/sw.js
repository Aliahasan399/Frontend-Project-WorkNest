// WorkNest service worker: keeps the app shell available after the first visit.
// Domain data lives in IndexedDB; this cache only covers the shell and static assets.
// The Vite build stamps a deterministic build id into the placeholder below so every
// release activates a fresh cache and removes caches from previous builds.
const BUILD_ID = '__WORKNEST_BUILD_ID__'
const CACHE_NAME = `worknest-shell-${BUILD_ID}`
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
]
// The Vite build replaces the marker below with the emitted entry JS/CSS and the
// on-demand IndexedDB chunk, so a freshly updated worker can serve the app offline
// immediately after activation without waiting for another online navigation.
const PRECACHE_ASSETS = /* @__WORKNEST_PRECACHE__ */ []

async function precacheShell() {
  const cache = await caches.open(CACHE_NAME)
  await cache.addAll(APP_SHELL)
  const assets = new Set(PRECACHE_ASSETS)
  const shell = await cache.match('/index.html')
  if (shell) {
    const html = await shell.clone().text()
    for (const match of html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)) {
      assets.add(match[1])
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

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy))
          }
          return response
        })
        .catch(() =>
          caches
            .match('/index.html')
            .then((cached) => cached || caches.match('/'))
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

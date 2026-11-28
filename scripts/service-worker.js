const prefix = 'haltestelle-hui:' + new URL(self.registration.scope).pathname + ':'
const cacheName = prefix + '__BUILD_ID__'
const assets = __PRECACHE__
let legacyCache

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(assets.map(path => new Request(new URL(path, self.registration.scope), { cache: 'reload' })))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const previous = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName)
    // Keep the previous bundle available to tabs that were open during the update.
    legacyCache = previous.at(-1)
    await Promise.all(previous.slice(0, -1).map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    if (request.mode === 'navigate') {
      const shell = await cache.match(new URL('./index.html', self.registration.scope))
      return shell || fetch(request)
    }
    // The static build is identical for module requests with or without an Origin header.
    const match = { ignoreVary: true }
    const saved = await cache.match(request, match)
    if (saved) return saved
    if (request.url.startsWith(new URL('./assets/', self.registration.scope).href)) {
      legacyCache ??= (await caches.keys()).find(name => name.startsWith(prefix) && name !== cacheName)
      if (legacyCache) {
        const olderAsset = await (await caches.open(legacyCache)).match(request, match)
        if (olderAsset) return olderAsset
      }
    }
    return fetch(request)
  })())
})

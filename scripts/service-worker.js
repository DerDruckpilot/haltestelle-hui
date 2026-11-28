const prefix = 'haltestelle-hui:' + new URL(self.registration.scope).pathname + ':'
const cacheName = prefix + '__BUILD_ID__'
const assets = __PRECACHE__

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(assets.map(path => new Request(new URL(path, self.registration.scope), { cache: 'reload' })))
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)))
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
    const saved = await cache.match(request, { ignoreVary: true })
    return saved || fetch(request)
  })())
})

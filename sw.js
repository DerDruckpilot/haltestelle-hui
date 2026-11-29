const prefix = 'haltestelle-hui:' + new URL(self.registration.scope).pathname + ':'
const cacheName = prefix + '075c6f18cc3b6ca5'
const assets = ["./","./index.html","./assets/index-DVyMi7s_.js","./assets/world-rRSb3vqK.js","./assets/index-CFUwQtft.css","./art/bluetenranke.webp","./art/blumenpark-pavillon.webp","./art/blumenpark.webp","./art/districts/herbstwald.webp","./art/districts/kristallgrotte.webp","./art/districts/polarlichtstation.webp","./art/districts/sonnenbucht.webp","./art/districts/sterneninsel.webp","./art/districts/vulkanhafen.webp","./art/districts/wolkenviertel.webp","./art/kreisel/blumenpark.webp","./art/kreisel/herbstwald.webp","./art/kreisel/kristallgrotte.webp","./art/kreisel/polarlichtstation.webp","./art/kreisel/sonnenbucht.webp","./art/kreisel/sterneninsel.webp","./art/kreisel/vulkanhafen.webp","./art/kreisel/wolkenviertel.webp","./art/materialien/asphalt.webp","./art/materialien/karosserie.webp","./art/materialien/kleidung.webp","./art/materialien/paving.webp","./art/panoramen/blumenpark.webp","./art/panoramen/herbstwald.webp","./art/panoramen/kristallgrotte.webp","./art/panoramen/polarlichtstation.webp","./art/panoramen/sonnenbucht.webp","./art/panoramen/sterneninsel.webp","./art/panoramen/vulkanhafen.webp","./art/panoramen/wolkenviertel.webp","./art/titelbild.webp","./fonts/BRICOLAGE-GROTESQUE-LICENSE.txt","./fonts/NUNITO-LICENSE.txt","./fonts/body.woff2","./fonts/display.woff2","./icons/hui-180.png","./icons/hui-192.png","./icons/hui-512.png","./icons/hui-maskable.png","./manifest.webmanifest","./models/KENNEY-LICENSE.txt","./models/Textures/texture-a.png","./models/Textures/texture-b.png","./models/city-bus.glb","./models/city-car.glb","./models/minibus.glb","./models/passenger-a.glb","./models/passenger-b.glb"]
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

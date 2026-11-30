const prefix = 'haltestelle-hui:' + new URL(self.registration.scope).pathname + ':'
const cacheName = prefix + '__BUILD_ID__'
const assets = __PRECACHE__
const scope = self.registration.scope
const manifestURL = new URL('./__hui_offline_manifest__', scope)
const match = { ignoreVary: true }
let legacyCache

async function previousCaches() {
  const names = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName)
  return names.reverse()
}

async function matchesRevision(response, revision) {
  const hash = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
  const hex = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
  return hex === revision
}

async function cachedRelease(name) {
  const cache = await caches.open(name)
  const manifest = await cache.match(manifestURL)
  return { cache, revisions: manifest ? await manifest.json().catch(() => null) : null }
}

async function responseFor(path, revision, previous) {
  const url = new URL(path, scope)
  for (const { cache, revisions } of previous) {
    // Older workers did not record revisions. Hash the stored response once
    // to preserve unchanged art when updating from those versions.
    if (revisions && revisions[path] !== revision) continue
    const response = await cache.match(url, match)
    if (response?.ok && (revisions || await matchesRevision(response, revision))) return response
  }
  const response = await fetch(new Request(url, { cache: 'reload' }))
  if (!response.ok || !await matchesRevision(response, revision)) {
    throw new Error('Offline asset is unavailable or from a different release: ' + path)
  }
  return response
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const previous = await Promise.all((await previousCaches()).map(cachedRelease))
    try {
      const cache = await caches.open(cacheName)
      const entries = Object.entries(assets)
      for (let offset = 0; offset < entries.length; offset += 6) {
        await Promise.all(entries.slice(offset, offset + 6).map(async ([path, revision]) =>
          cache.put(new URL(path, scope), await responseFor(path, revision, previous))))
      }
      await cache.put(manifestURL, new Response(JSON.stringify(assets), { headers: { 'content-type': 'application/json' } }))
    } catch (error) {
      await caches.delete(cacheName)
      throw error
    }
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const previous = await previousCaches()
    // Keep the previous bundle available to tabs that were open during the update.
    legacyCache = previous[0]
    await Promise.all(previous.slice(1).map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    if (request.mode === 'navigate') {
      const shell = await cache.match(new URL('./index.html', scope))
      return shell || fetch(request)
    }
    // The static build is identical for module requests with or without an Origin header.
    const saved = await cache.match(request, match)
    if (saved) return saved
    if (request.url.startsWith(new URL('./assets/', scope).href)) {
      legacyCache ??= (await previousCaches())[0]
      if (legacyCache) {
        const olderAsset = await (await caches.open(legacyCache)).match(request, match)
        if (olderAsset) return olderAsset
      }
    }
    return fetch(request)
  })())
})

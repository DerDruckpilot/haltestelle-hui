const prefix = 'haltestelle-hui:' + new URL(self.registration.scope).pathname + ':'
const cacheName = prefix + '9074cf707ecdb0c1'
const assets = {"./assets/index-v9joQBQu.js":"12cdf5083ca6a1d984eadc5b25915b46ab3d27dcb5a90635c05966baea884901","./assets/world-CmvBJ5oo.js":"cf9f4eb7a50664b06d198f5f85fcc6bfc30e84ceb85f2f90edb3ec43d2063707","./assets/index-ubEWtggr.css":"6595740f648621b032734f635e626236f4dbe1bdd150e46937deaea885d26d43","./index.html":"1946cfd3950b86362ff4c9cb7f620e0a7498b54ac36d05d0235cc9ef8d94cb62","./art/kreisel/bambusgarten.webp":"d3352cc1bf61a4325810ba6d722d71a58718ca0aede3d1fd2507344db6695e82","./art/kreisel/blumenpark.webp":"00694082167730ef1802aa39af6345a25c698a08b282e2c114460ec5edc6aae8","./art/kreisel/herbstwald.webp":"f560a554eb51c97a8082bdc57d5346effa139ab20902e8c9ec1bb281420dec5f","./art/kreisel/korallenreich.webp":"81a412bcceebb169d7d0f4f687e5214b7082ff3bfcc751b7b5ff7520ffdb6267","./art/kreisel/kristallgrotte.webp":"f21527ff5b3a9825c7ffb1d855cafce2544e71c65f0a94184c724b64bfa020be","./art/kreisel/polarlichtstation.webp":"5401eaf7b0880142604c60940deb263b91fdf07da426de6720e216aecd4ca109","./art/kreisel/sonnenbucht.webp":"541be6cdbfa1278100f6c523e5ec23e145434fb1128117de70e54875356b9842","./art/kreisel/sterneninsel.webp":"9dcfb4875b969af60785506043b6f0935a0c43abad76aece23e46991028301e8","./art/kreisel/uhrwerkstadt.webp":"e2984cccaccd1b9f2d6bb7a6aef880683ad857661e1b7d6fd9f7ebea048b2db2","./art/kreisel/vulkanhafen.webp":"8b362d9f906a24e959158e920e6142a77505939ebb2b3adc38b067fae3e7533e","./art/kreisel/wolkenviertel.webp":"3e0d464f4fd5e7b264a6240a4d6c227c5da9fe0a83b4de352517bae980073d11","./art/kreisel/wuestenoase.webp":"cd8570213ed59aaa0dc1dfcc2e82d0c093a41dc94b6825e3c6e6645572911a1a","./art/materialien/asphalt.webp":"738b4f3bc5f58431fe26530c94b78d25a39b47aa619d52536fd6608d3435de2f","./art/materialien/karosserie.webp":"6d7af0d00f7e4c3cb782db62e6835ecc100e04e44d5d9e0f4ad9d314bc62d760","./art/materialien/kleidung.webp":"d743c6b404d617a2973cf0d5cbbda6856f55f24e7c2f6208b79f774aa1d19cbf","./art/materialien/paving.webp":"8874721e937380e8300eeed4e60177781e9ca8db14102e5a3d195ef93c643687","./art/panoramen/bambusgarten.webp":"1d50195866d1eae064a72c11c9d764f67743c784d07a61f3faf0ba4c386daf07","./art/panoramen/blumenpark.webp":"373a9172b51326a1c8fa49ff0cbf2c14ae2171753e54e9438f4db0729d92496b","./art/panoramen/herbstwald.webp":"a521bf987a9ddb0d1a75c7452854b52f6db776e666cd9368ef10a45447534075","./art/panoramen/korallenreich.webp":"246066160a2059e4de5f1f0d9cbd8fc8cfc149aca4bc59065bf894d351636623","./art/panoramen/kristallgrotte.webp":"2d4387a05aa0d18cab1fedd38f4746fde4a10f556ede17241744b4e249e20fdf","./art/panoramen/polarlichtstation.webp":"52af8b6dfd15a16b055153435689f1803fac679fc60c5233da6c5af62cf9eff5","./art/panoramen/sonnenbucht.webp":"e70139bf9e97e24a87affc41c70d51db632f3827be1cab4bffb556855b2ce325","./art/panoramen/sterneninsel.webp":"01a800cb8b862ce1758b1f6af3ab4140f4283177c18db7256a3faee8a0678161","./art/panoramen/uhrwerkstadt.webp":"e6b15aca3b1a724b2d91ca2481675162916d7b05d40c96c82a5de2ced915b56a","./art/panoramen/vulkanhafen.webp":"40fc3746dd53d51a0ed410f339bf35eedc957b25b3ec505f918470d5c312842c","./art/panoramen/wolkenviertel.webp":"e68b78e6cd90455b970539c8e7f26c23881df2a3d917929079b44c7da63da02a","./art/panoramen/wuestenoase.webp":"64e552a9a1d485a30a985b6ee626d2f48b5e29cdfd1365d7946e5312fb828ee5","./art/titelbild.webp":"b7580e44de29e1c517bf4563c1495a693e055db5839194d6ee8e1ba32ad6fb7f","./fonts/body.woff2":"ba344451eab25b217a165363b1982048a5e5830a0daf36577973955a04cac793","./fonts/display.woff2":"a97804dc9fbe5fc972a08018c5eda4dab7ef2346f64c57e61419d05e6de4ea1c","./icons/hui-180.png":"6ce8f6f2912f6c3291829da99fde41527ebc60ea856095068036e428e7f899f0","./icons/hui-192.png":"b2b7a7ecf3f289f5536fa0514010396a5201030feaff8aeb6b32fd4397ea8289","./icons/hui-512.png":"6b3f718c0dc3f699b10655fc9ea2eaa58d5221ab677838a6b39722280a9f3283","./icons/hui-maskable.png":"6b3f718c0dc3f699b10655fc9ea2eaa58d5221ab677838a6b39722280a9f3283","./manifest.webmanifest":"18cbc45ed2445fef31e911ae2881ece4e6c9b68ce9040af4f1858c306a233303"}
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

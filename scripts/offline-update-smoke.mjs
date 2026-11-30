import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { testServer } from './preview-server.mjs'

const hash = contents => createHash('sha256').update(contents).digest('hex')
const legacy = process.env.HUI_LEGACY_DIST
const dir = await mkdtemp(join(tmpdir(), 'hui-update-'))
const unchanged = 'art/panoramen/korallenreich.webp'
const changed = 'manifest.webmanifest'
let server
let browser
try {
  if (!legacy) {
    await cp('dist', dir, { recursive: true })
    const manifest = JSON.parse(await readFile(join(dir, changed), 'utf8'))
    const bytes = JSON.stringify({ ...manifest, description: 'Test der nächsten Version' })
    await writeFile(join(dir, changed), bytes)
    const source = await readFile(join(dir, 'sw.js'), 'utf8')
    const worker = source.replace(/const assets = (\{[^\n]+\})/, (_, paths) => {
      const assets = JSON.parse(paths)
      assets['./' + changed] = hash(bytes)
      return 'const assets = ' + JSON.stringify(assets)
    }).replace(/const cacheName = prefix \+ '[a-f0-9]+'/, "const cacheName = prefix + '" + hash(source + bytes).slice(0, 16) + "'")
    await writeFile(join(dir, 'sw.js'), worker)
  }
  server = await testServer(legacy || 'dist', '/game/')
  browser = await chromium.launch()
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto(server.url)
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await page.evaluate(() => {
    window.huiOldWorker = navigator.serviceWorker.controller
  })
  server.use(legacy ? 'dist' : dir)
  server.requests.clear()
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('The updated worker did not activate')), 15000)
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (navigator.serviceWorker.controller === window.huiOldWorker) return
        clearTimeout(timeout)
        resolve()
      }, { once: true })
      registration.update().catch(reject)
    })
  })
  assert.equal(server.requests.get(unchanged) ?? 0, 0, 'The unchanged panorama must come from the previous cache')
  assert.equal(server.requests.get(changed) ?? 0, legacy ? 0 : 1, 'Manifest requests: ' + JSON.stringify([...server.requests]))
  assert.equal(server.requests.get('art/titelbild.webp') ?? 0, 0, 'The title art should also be reused')
  const reusableFonts = [...server.requests.keys()].filter(name => name.startsWith('fonts/'))
  assert.deepEqual(reusableFonts, [], 'Existing fonts should be reused')
  await context.setOffline(true)
  await page.reload()
  await page.locator('.depot').waitFor()
  const lookups = await page.evaluate(async ({ unchanged, changed }) => {
    const [art, info] = await Promise.all([fetch(unchanged), fetch(changed)])
    return { art: (await art.arrayBuffer()).byteLength, description: (await info.json()).description }
  }, { unchanged, changed })
  assert.ok(lookups.art > 10000)
  if (!legacy) assert.equal(lookups.description, 'Test der nächsten Version')
  console.log(legacy ? 'A previous installation reused its art, models and fonts.' : 'Only the changed file was downloaded; the updated build works offline.')
} finally {
  await browser?.close()
  await server?.close()
  await rm(dir, { recursive: true, force: true })
}

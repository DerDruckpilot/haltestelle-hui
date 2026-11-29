import assert from 'node:assert/strict'
import { devices, webkit } from 'playwright'
import { blockers, getLevel } from '../src/game.js'
import { createTraffic } from '../src/traffic.js'

const level = getLevel(1)
const start = createTraffic(level)
const free = level.buses.filter(bus => blockers(level, start, bus).length === 0).slice(0, 4).map(bus => bus.id)
const phone = devices['iPhone 16 Pro Max']
const browser = await webkit.launch()
try {
  const page = await browser.newPage({ ...phone, viewport: phone.screen, deviceScaleFactor: 1.25, serviceWorkers: 'block' })
  page.setDefaultTimeout(20000)
  const artwork = Promise.withResolvers()
  await page.route('**/art/kreisel/blumenpark.webp', async route => {
    await artwork.promise
    await route.continue()
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true })
    window.startedTones = []
    const { prototype } = window.AudioContext || window.webkitAudioContext
    const create = prototype.createOscillator
    prototype.createOscillator = function () {
      const oscillator = create.call(this)
      const start = oscillator.start.bind(oscillator)
      oscillator.start = time => {
        if (this.state === 'running') window.startedTones.push(oscillator.type)
        start(time)
      }
      return oscillator
    }
  })
  await page.goto(process.env.HUI_URL || 'http://127.0.0.1:4187/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Einstellungen', exact: true }).tap()
  await page.waitForFunction(() => window.startedTones.includes('sine'))
  await page.getByRole('checkbox', { name: /^Musik/ }).tap()
  await page.waitForFunction(() => window.startedTones.includes('triangle'))
  await page.getByRole('button', { name: 'Schließen' }).tap()
  await page.getByRole('button', { name: 'Losspielen' }).tap()
  await page.locator('.level-loader').waitFor()
  assert.equal(await page.locator('.field').isVisible(), false)
  artwork.resolve()
  await page.locator('.world[data-centerpiece=blumenpark] canvas').waitFor()
  await page.locator('.level-loader').waitFor({ state: 'hidden' })
  const stencil = await page.locator('.world canvas').evaluate(canvas => {
    const gl = canvas.getContext('webgl2')
    return gl.getParameter(gl.STENCIL_BITS)
  })
  assert.ok(stencil > 0)
  await page.addStyleTag({ content: '.play-stage { --game-safe-top: 62px; --game-safe-bottom: 34px; }' })
  const frame = await page.evaluate(() => {
    const field = document.querySelector('.field')
    const header = document.querySelector('.game-head')
    const panorama = document.querySelector('.park-horizon')
    return {
      top: field.getBoundingClientRect().top,
      panoramaTop: panorama.getBoundingClientRect().top,
      height: field.getBoundingClientRect().height,
      viewport: innerHeight,
      controls: header.getBoundingClientRect().top,
      veil: getComputedStyle(field, '::before').content,
      filter: getComputedStyle(panorama).filter,
    }
  })
  assert.equal(frame.top, 0)
  assert.equal(frame.panoramaTop, 0)
  assert.equal(frame.height, frame.viewport)
  assert.ok(frame.controls >= 82)
  assert.equal(frame.veil, 'none')
  assert.equal(frame.filter, 'none')
  for (const [width, height, top, bottom] of [[320, 568, 20, 0], [375, 667, 20, 0], [390, 844, 47, 34], [440, 884, 0, 34], [440, 956, 62, 34]]) {
    await page.setViewportSize({ width, height })
    await page.locator('.play-stage').evaluate((stage, insets) => {
      stage.style.setProperty('--game-safe-top', insets[0] + 'px')
      stage.style.setProperty('--game-safe-bottom', insets[1] + 'px')
      window.dispatchEvent(new Event('resize'))
    }, [top, bottom])
    const layout = await page.evaluate(() => {
      const panorama = document.querySelector('.park-horizon').getBoundingClientRect()
      return {
        bottom: document.querySelector('.field').getBoundingClientRect().bottom,
        undo: document.querySelector('.game-foot button').getBoundingClientRect().bottom,
        backdrop: [panorama.x, panorama.y, panorama.width, panorama.height],
        outside: getComputedStyle(document.body).backgroundColor,
      }
    })
    assert.equal(layout.bottom, height)
    assert.ok(layout.undo <= height - bottom)
    assert.deepEqual(layout.backdrop, [0, 0, width, width * .75])
    assert.equal(layout.outside, 'rgb(38, 45, 43)')
  }

  const dispatches = await page.evaluate(ids => {
    for (const id of ids) document.querySelector('[data-bus="' + id + '"]').click()
    const reservations = [...document.querySelectorAll('.bay-on-way')].map(tag => +tag.closest('[data-slot]').dataset.slot)
    const fourthWaits = Boolean(document.querySelector('[data-bus="' + ids.at(-1) + '"]'))
    document.querySelector('[data-action="pause"]').click()
    return { reservations, fourthWaits }
  }, free)
  assert.deepEqual(dispatches, { reservations: [0, 1, 2], fourthWaits: true })
  assert.equal(await page.locator('.bay-on-way').count(), 3)
  await page.getByRole('button', { name: 'Weiterfahren' }).tap()
  await page.waitForFunction(() => !document.querySelector('.bay-on-way'), undefined, { timeout: 25000 })
  await page.getByRole('button', { name: 'Zurück', exact: true }).tap()
  assert.equal(await page.locator('.bay-on-way').count(), 0)
  assert.equal(await page.locator('[data-bus="' + free[2] + '"]').count(), 1)
  assert.deepEqual(errors, [])
  console.log('WebKit · Spielgeräusch, Musik, drei gleichzeitige Fahrten, Pause und Undo geprüft')
} finally {
  await browser.close()
}

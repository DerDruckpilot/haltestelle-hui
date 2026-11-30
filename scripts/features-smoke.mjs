import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium, devices, webkit } from 'playwright'
import { getLevel } from '../src/game.js'
import { defaults, makeBackup, readBackup } from '../src/storage.js'
import { createTraffic, dispatch, serializeTraffic, settleTraffic } from '../src/traffic.js'
import { observeFrames } from './frame-probe.mjs'
import { testServer } from './preview-server.mjs'

const level = getLevel(46)
const traffic = createTraffic(level, 7)
for (let turn = 0; traffic.boarded < level.queue.length / 4; turn++) {
  assert.ok(dispatch(level, traffic, turn).slot != null, 'The fixture must reach a real landmark milestone')
  settleTraffic(level, traffic)
}
const data = defaults()
data.profiles[0].stars = Object.fromEntries(Array.from({ length: level.id - 1 }, (_, i) => [i + 1, 3]))
data.profiles[0].upgrades = 4
Object.assign(data.profiles[0].settings, { sounds: false, ambient: 48, reduced: false })
data.profiles[0].run = { id: level.id, layout: level.layout, traffic: serializeTraffic(traffic), undo: [], helps: 0 }

const server = await testServer()
let browser
try {
  browser = process.env.HUI_FEATURE_ENGINE === 'webkit' ? await webkit.launch()
    : await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const phone = devices['iPhone 16 Pro Max']
  const page = await browser.newPage({ ...phone, viewport: phone.screen, deviceScaleFactor: 1, serviceWorkers: 'block' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(18000)
  await page.addInitScript(observeFrames)
  await page.addInitScript(data => {
    if (!localStorage.getItem('haltestelle-hui.v1')) localStorage.setItem('haltestelle-hui.v1', JSON.stringify(data))
    sessionStorage.setItem('hui:opened', '1')
    const proto = (window.AudioContext || window.webkitAudioContext).prototype
    const makeSource = proto.createBufferSource
    const createGain = proto.createGain
    window.huiAmbience = { started: 0, ended: 0 }
    proto.createGain = function () {
      window.huiAudio = this
      return createGain.call(this)
    }
    proto.createBufferSource = function () {
      const node = makeSource.call(this)
      const start = node.start.bind(node)
      node.start = (...args) => {
        if (node.loop) window.huiAmbience.started++
        start(...args)
      }
      node.addEventListener('ended', () => { window.huiAmbience.ended++ })
      return node
    }
  }, data)

  const button = name => page.getByRole('button', { name, exact: true })
  await page.goto(server.url)
  await button('Level wählen').tap()
  assert.equal(await page.locator('.route-world[data-complete] .route-landmark').count(), 9)
  assert.equal(await page.locator('.route-world[data-destination]').getAttribute('data-district'), '9')
  const ride = page.locator('.route-world[data-destination] .route-bus')
  assert.ok((await ride.evaluate(node => getComputedStyle(node).animationName)).includes('atlas-drive'))
  assert.ok(await page.locator('.route-bus.leaving').count())
  if (process.env.HUI_ATLAS_SCREENSHOT) await page.screenshot({ path: process.env.HUI_ATLAS_SCREENSHOT })

  await page.locator('[data-action="level"][data-id="46"]').tap()
  await page.locator('.world[data-centerpiece=wuestenoase] canvas').waitFor()
  await page.locator('.field[data-landmark-stage="1"]').waitFor()
  assert.match(await page.locator('#landmark-status').textContent(), /Wasserbecken/)
  await page.waitForFunction(() => window.huiAmbience.started > 0)
  if (process.env.HUI_GAME_SCREENSHOT) await page.screenshot({ path: process.env.HUI_GAME_SCREENSHOT })

  await button('Reisegruppen erklären').tap()
  assert.equal(await page.locator('.group-marks span').count(), 5)
  const pausedFrames = await page.evaluate(() => window.huiFrames.total)
  await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => window.huiFrames.total), pausedFrames, 'The board should not redraw in a dialog')
  await page.waitForFunction(() => window.huiAmbience.ended > 0)
  await button('Schließen').tap()
  await page.waitForFunction(() => window.huiAmbience.started > 1)

  await button('Pause').tap()
  await button('Einstellungen').tap()
  const battery = page.getByRole('checkbox', { name: /^Akkumodus/ })
  await battery.check()
  const volume = page.getByRole('slider', { name: /Umgebungsgeräusche/ })
  await volume.fill('65')
  assert.match(await page.locator('.volume-preference output').textContent(), /65%/)
  await button('Schließen').tap()
  await button('Weiterfahren').tap()
  const frames = await page.evaluate(() => window.huiFrames.total)
  await page.waitForTimeout(1700)
  const batteryFrames = await page.evaluate(() => window.huiFrames.total)
  assert.ok(batteryFrames > frames && batteryFrames - frames <= 57, 'The battery mode must keep drawing within its 30 fps budget')
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
  const backgroundFrames = await page.evaluate(() => window.huiFrames.total)
  await page.waitForFunction(() => window.huiAudio.state === 'suspended')
  await page.waitForTimeout(350)
  assert.equal(await page.evaluate(() => window.huiFrames.total), backgroundFrames, 'Backgrounding must freeze the WebGL frame')
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow')))
  await page.waitForFunction(count => window.huiFrames.total > count && window.huiAudio.state === 'running', backgroundFrames)

  await button('Pause').tap()
  await button('Einstellungen').tap()
  await button('Spielstände übertragen').tap()
  const saved = page.waitForEvent('download')
  await button('Datei exportieren').tap()
  const downloaded = await saved
  const copy = readBackup(await readFile(await downloaded.path(), 'utf8'))
  assert.equal(copy.profiles[0].run.id, 46)
  assert.equal(copy.profiles[0].settings.battery, true)
  assert.equal(copy.profiles[0].settings.ambient, 65)
  await page.locator('#backup-file').setInputFiles({ name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await page.getByText('Das ist keine unterstützte Spielstand-Datei.').waitFor()
  copy.profiles[2].name = 'Reiseprofil'
  copy.active = 2
  await page.locator('#backup-file').setInputFiles({ name: 'spielstand.json', mimeType: 'application/json', buffer: Buffer.from(makeBackup(copy)) })
  await page.getByRole('heading', { name: 'Spielstände übernehmen?' }).waitFor()
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('haltestelle-hui.v1')).active), 0)
  await button('Alle drei Profile ersetzen').tap()
  await page.locator('.depot').waitFor()
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('haltestelle-hui.v1')).active), 2)
  assert.match(await page.locator('.profile-button').textContent(), /Reiseprofil/)

  await page.getByRole('button', { name: /Profile wechseln/ }).tap()
  await button('Stern auswählen').tap()
  await button('Einstellungen').tap()
  await page.getByRole('checkbox', { name: /Weniger Bewegung/ }).check()
  await button('Schließen').tap()
  await button('Lernfahrten').tap()
  assert.equal(await page.locator('.lesson-choice').count(), 3)
  await page.locator('[data-action="lesson-pick"][data-lesson="gate"]').tap()
  await page.locator('.play-stage[data-lesson="gate"]:not([data-loading])').waitFor()
  assert.equal(await page.locator('.bus-target').count(), 4)
  assert.equal(await page.locator('.bay-lock').count(), 0)
  assert.match(await page.locator('#lesson-tip').textContent(), /türkise Fahrzeug/)
  if (process.env.HUI_LESSON_SCREENSHOT) await page.screenshot({ path: process.env.HUI_LESSON_SCREENSHOT })
  await page.locator('[data-bus="1"]').tap()
  assert.match(await page.locator('#field-note').textContent(), /Schranke A/)
  for (const id of [0, 1, 2, 3]) await page.locator('[data-bus="' + id + '"]').tap()
  await page.getByRole('heading', { name: 'Lernfahrt geschafft!' }).waitFor()
  const savedProfile = await page.evaluate(() => JSON.parse(localStorage.getItem('haltestelle-hui.v1')).profiles[0])
  assert.equal(savedProfile.lessons.gate, true)
  assert.equal(savedProfile.run.id, 46)
  assert.equal(Object.keys(savedProfile.stars).length, 45)
  await button('Nächste Lernfahrt').tap()
  await page.locator('.play-stage[data-lesson="group"]:not([data-loading])').waitFor()
  assert.match(await page.locator('#lesson-tip').textContent(), /Zwei Plätze/)
  assert.equal(await page.locator('[data-slot="0"] .bay-seat-count').textContent(), '2')
  assert.deepEqual(errors, [])
  console.log('World map, milestone, suitcase guide, audio, battery mode, pause, backup transfer and lessons passed.')
} finally {
  await browser?.close()
  await server.close()
}

import assert from 'node:assert/strict'
import { chromium, devices, webkit } from 'playwright'
import { blockers, getLevel } from '../src/game.js'
import { createTraffic, dispatch, settleTraffic } from '../src/traffic.js'

const origin = process.env.HUI_URL || 'http://127.0.0.1:4187/'
const level = getLevel(1)
const start = createTraffic(level)
const blocked = level.buses.find(bus => blockers(level, start, bus).length)
const waiting = level.buses.find(bus => bus.color >= level.colors - 3)
const waitingTraffic = createTraffic(level)
dispatch(level, waitingTraffic, waiting.id)
settleTraffic(level, waitingTraffic)
const proMax = devices['iPhone 16 Pro Max']
const launch = [
  [chromium, { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }, { viewport: { width: 1440, height: 900 } }, 'Chromium'],
  [webkit, {}, { ...proMax, viewport: proMax.screen, deviceScaleFactor: 1.5 }, 'WebKit · iPhone 16 Pro Max'],
]

for (const [engine, options, device, name] of launch) {
  const browser = await engine.launch(options)
  try {
    const context = await browser.newContext({ ...device, reducedMotion: 'reduce' })
    if (device.hasTouch) await context.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    const page = await context.newPage()
    page.setDefaultTimeout(30000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => {
      if (response.url().startsWith(origin) && response.status() >= 400) errors.push(response.status() + ' ' + response.url())
    })
    const button = (label, root = page) => root.getByRole('button', { name: label, exact: typeof label === 'string' })
    const bus = id => page.locator('[data-bus="' + id + '"]')
    const map = () => button('Levelübersicht', page.locator('.game-head'))
    const boarded = async () => Number(await page.locator('#boarded-number').textContent())
    const send = id => device.hasTouch ? bus(id).tap() : bus(id).click()

    await page.goto(origin)
    await page.locator('.depot-art').evaluate(img => img.decode())
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
    await button('Level wählen').click()
    assert.equal(await page.locator('.route-stop').count(), 60)
    assert.equal(await page.locator('.route-stop:enabled').count(), 1)
    await button(/^Level 1,/).click()
    if (device.hasTouch) await page.addStyleTag({ content: '.play-stage { --game-safe-top: 62px; --game-safe-bottom: 34px }' })
    await page.locator('.world > canvas').waitFor()
    await page.locator('.world[data-centerpiece=blumenpark]').waitFor()
    const panorama = await page.locator('.park-horizon').evaluate(async image => {
      await image.decode()
      const style = getComputedStyle(image)
      return { width: image.naturalWidth, opacity: style.opacity, mask: style.maskImage }
    })
    assert.deepEqual(panorama, { width: 1448, opacity: '1', mask: 'none' })
    assert.equal(await page.locator('[data-bus]').count(), 34)
    assert.equal(await page.locator('[data-slot]').count(), 7)
    const fit = await page.evaluate(() => {
      const stage = document.querySelector('.play-stage').getBoundingClientRect()
      const field = document.querySelector('.field').getBoundingClientRect()
      const world = document.querySelector('.field .world').getBoundingClientRect()
      const tools = document.querySelector('.tools').getBoundingClientRect()
      const header = document.querySelector('.game-head')
      return { viewport: innerHeight, bottom: stage.bottom, field: field.height / innerHeight, controls: tools.bottom,
        sideGap: field.width - world.width, top: field.top,
        overlays: getComputedStyle(header).position === 'absolute' && getComputedStyle(document.querySelector('.game-foot')).position === 'absolute',
        headerColor: getComputedStyle(header).backgroundColor }
    })
    assert.equal(fit.bottom, fit.viewport)
    assert.equal(fit.field, 1)
    assert.equal(fit.top, 0)
    assert.ok(fit.controls <= fit.viewport)
    assert.equal(fit.sideGap, 0)
    assert.equal(fit.overlays, true)
    assert.equal(fit.headerColor, 'rgba(0, 0, 0, 0)')
    if (device.hasTouch) {
      assert.equal(await page.locator('meta[name="apple-mobile-web-app-status-bar-style"]').getAttribute('content'), 'black-translucent')
      assert.ok(fit.sideGap < 1)
      const reducedHeight = await page.evaluate(() => {
        const visible = innerHeight - 62
        Object.defineProperty(visualViewport, 'height', { value: visible, configurable: true })
        visualViewport.dispatchEvent(new Event('resize'))
        const footer = document.querySelector('.game-foot').getBoundingClientRect().bottom
        delete visualViewport.height
        visualViewport.dispatchEvent(new Event('resize'))
        return { footer, visible }
      })
      assert.ok(reducedHeight.footer <= reducedHeight.visible - 34)
    }
    assert.equal(await page.locator('#vehicle-targets .seat-tag, [data-slot][data-number]').count(), 0)
    const field = page.locator('.field')
    await field.dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 41, isPrimary: true, button: 0, clientX: 20, clientY: 20 })
    await page.locator('.play-stage[data-speed="2"]').waitFor()
    await field.dispatchEvent('pointercancel', { pointerType: 'touch', pointerId: 41 })
    await page.locator('.play-stage[data-speed="1"]').waitFor()
    assert.equal(await page.locator('.bay-lock').count(), 4)
    await send(waiting.id)
    assert.equal(await page.locator('.bay-seat-count').innerText(), String(waitingTraffic.parked[0].left))
    await button('Zurück').click()
    assert.equal(await page.locator('.bay-seat-count').count(), 0)
    await page.locator('.bay-lock').first().click()
    assert.equal(await button('Für 80 Münzen freischalten').isDisabled(), true)
    await button('Schließen').click()
    await send(blocked.id)
    assert.match(await page.locator('#field-note').textContent(), /noch ein Fahrzeug im Weg/)
    await button('Pause').click()
    await button('Tipp').click()
    assert.equal(await bus(0).evaluate(el => el.classList.contains('hinted')), true)
    await send(0)
    assert.equal(await boarded(), 16)
    await button('Zurück').click()
    assert.equal(await boarded(), 0)
    await send(0)
    await map().click()
    await button('Hauptmenü').click()
    await button(/^Profile wechseln/).click()
    await page.getByRole('textbox', { name: 'Name für Profil 2' }).fill('Mama')
    await page.getByRole('textbox', { name: 'Name für Profil 2' }).press('Tab')
    await button('Mama auswählen').click()
    await button('Losspielen').click()
    assert.equal(await boarded(), 0)
    await map().click()
    await button('Hauptmenü').click()
    await button(/^Profile wechseln/).click()
    await button('Stern auswählen').click()

    await context.setOffline(true)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('.depot-art').evaluate(img => img.decode())
    await button('Weiterspielen').click()
    await page.locator('.world > canvas').waitFor()
    await page.locator('.world[data-centerpiece=blumenpark]').waitFor()
    await page.locator('.park-horizon').evaluate(image => image.decode())
    const textures = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter(entry => entry.name.includes('/art/materialien/')).length)
    assert.equal(textures, 4)
    assert.equal(await boarded(), 16)
    for (const { id } of level.buses.slice(1)) await send(id)
    await page.getByRole('heading', { name: 'Hui, alle an Bord!' }).waitFor()
    assert.match(await page.locator('.coin-reward').textContent(), /40 Münzen/)
    await button('Nächstes Level').click()
    assert.equal(await page.locator('#coin-balance').textContent(), '40')
    for (const { id } of getLevel(2).buses) await send(id)
    await page.getByRole('heading', { name: 'Hui, alle an Bord!' }).waitFor()
    await button('Nächstes Level').click()
    assert.equal(await page.locator('#coin-balance').textContent(), '80')
    await page.locator('.bay-lock').first().click()
    await button('Für 80 Münzen freischalten').click()
    assert.equal(await page.locator('#coin-balance').textContent(), '0')
    assert.equal(await page.locator('.bay-lock').count(), 3)
    await button('Pause').click()
    await button('Einstellungen', page.locator('dialog')).click()
    await page.getByLabel(/Spielgeräusche/).uncheck()
    await button('Schließen').click()
    await button('Hauptmenü', page.locator('dialog')).click()
    await page.reload({ waitUntil: 'domcontentloaded' })
    await button('Nächste Fahrt').click()
    assert.equal(await page.locator('.bay-lock').count(), 3)
    await map().click()
    assert.equal(await page.locator('.route-stop:enabled').count(), 3)
    await button(/^Level 1,/).click()
    assert.equal(await boarded(), 0)
    assert.equal(await page.locator('.bay-lock').count(), 3)
    assert.deepEqual(errors, [])
    console.log(name + ' · Layout, Touch, Undo, Offline-Start, zwei Münzprämien und Profilfreischaltung geprüft')
  } finally {
    await browser.close()
  }
}

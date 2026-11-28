import assert from 'node:assert/strict'
import { chromium, devices, webkit } from 'playwright'

const origin = process.env.HUI_URL || 'http://127.0.0.1:4187/'
const launch = [
  [chromium, { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }, { viewport: { width: 1440, height: 900 } }, 'Chromium'],
  [webkit, {}, devices['iPhone 13'], 'WebKit · iPhone 13'],
]

for (const [engine, options, device, name] of launch) {
  const browser = await engine.launch(options)
  try {
    const context = await browser.newContext({ ...device, reducedMotion: 'reduce' })
    const page = await context.newPage()
    page.setDefaultTimeout(9000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => {
      if (response.url().startsWith(origin) && response.status() >= 400) errors.push(response.status() + ' ' + response.url())
    })
    const button = (label, root = page) => root.getByRole('button', { name: label, exact: typeof label === 'string' })
    const bus = id => page.locator('[data-bus="' + id + '"]')
    const map = () => button('Levelübersicht', page.locator('.game-head'))
    const progress = () => page.locator('.passenger-progress strong').textContent()

    await page.goto(origin)
    await page.locator('.hero canvas').waitFor()
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
    await button('Level wählen').click()
    assert.equal(await page.locator('.level-card').count(), 20)
    assert.equal(await page.locator('.level-card:enabled').count(), 1)
    await button(/^Level 1,/).click()
    await page.locator('.field canvas').waitFor()
    await bus(4).click()
    assert.match(await page.locator('#field-note').textContent(), /noch ein Bus im Weg/)

    for (const id of [1, 2, 3, 4]) await bus(id).click()
    await page.getByRole('heading', { name: 'Kleiner Stau!' }).waitFor()
    await button('Zug zurück').click()
    assert.equal(await bus(4).count(), 1)
    assert.match(await progress(), /^0/)
    await button('Pause').click()
    await button('Einstellungen', page.locator('dialog')).click()
    await page.getByLabel(/Spielgeräusche/).uncheck()
    await button('Schließen').click()
    await button('Neu starten').click()
    await button('Tipp').click()
    assert.equal(await bus(0).evaluate(el => el.classList.contains('hinted')), true)
    await bus(0).click()
    assert.match(await progress(), /^4/)
    await map().click()
    await button('Hauptmenü').click()
    await button(/^Profile wechseln/).click()
    await page.getByRole('textbox', { name: 'Name für Profil 2' }).fill('Mama')
    await page.getByRole('textbox', { name: 'Name für Profil 2' }).press('Tab')
    await button('Mama auswählen').click()
    await button('Losspielen').click()
    assert.match(await progress(), /^0/)
    await map().click()
    await button('Hauptmenü').click()
    await button(/^Profile wechseln/).click()
    await button('Stern auswählen').click()

    await context.setOffline(true)
    await page.reload()
    await page.locator('.hero canvas').waitFor()
    await button('Weiterspielen').click()
    assert.match(await progress(), /^4/)
    for (const id of [1, 2, 3, 4]) await bus(id).click()
    await page.getByRole('heading', { name: 'Hui, alle an Bord!' }).waitFor()
    await button('Nächstes Level').click()
    await map().click()
    assert.equal(await page.locator('.level-card:enabled').count(), 2)
    await button(/^Level 1,/).click()
    await page.getByRole('heading', { name: 'Erste Fahrt' }).waitFor()
    assert.match(await progress(), /^0/)
    assert.deepEqual(errors, [])
    console.log(name + ' · 3D, Touch-Layout, Stau, Pause, Einstellungen, Profile, Levelwechsel und Offline-Start geprüft')
  } finally {
    await browser.close()
  }
}

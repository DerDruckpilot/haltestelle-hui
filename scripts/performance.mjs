import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { chromium, devices } from 'playwright'
import { getLevel } from '../src/game.js'
import { createTraffic, dispatch } from '../src/traffic.js'
import { observeFrames } from './frame-probe.mjs'
import { testServer } from './preview-server.mjs'

const level = getLevel(60)
const traffic = createTraffic(level, 7)
const vehicles = []
for (const bus of level.buses) {
  if (dispatch(level, traffic, bus.id).slot != null) vehicles.push(bus.id)
  if (vehicles.length === 4) break
}
assert.equal(vehicles.length, 4)

const test = process.env.HUI_PERF_URL ? null : await testServer(process.env.HUI_PERF_DIST)
let browser
try {
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const phone = devices['iPhone 16 Pro Max']
  const page = await browser.newPage({ ...phone, viewport: phone.screen, deviceScaleFactor: 1, serviceWorkers: 'block' })
  page.setDefaultTimeout(20000)
  await page.addInitScript(observeFrames)
  await page.addInitScript(id => {
    sessionStorage.setItem('hui:opened', '1')
    const stars = Object.fromEntries(Array.from({ length: id - 1 }, (_, index) => [index + 1, 3]))
    localStorage.setItem('haltestelle-hui.v1', JSON.stringify({ active: 0, profiles: [{ stars, upgrades: 4,
      settings: { reduced: false, sounds: false, music: false, ambient: 0, battery: false } }] }))
  }, level.id)
  await page.goto(process.env.HUI_PERF_URL || test.url)
  await page.locator('[data-action="levels"]').tap()
  const startMs = await page.evaluate(id => new Promise((resolve, reject) => {
    const start = performance.now()
    const timeout = setTimeout(() => reject(new Error('Level 60 never finished loading')), 18000)
    const observer = new MutationObserver(() => {
      if (document.querySelector('.play-stage:not([data-loading])')) {
        observer.disconnect()
        clearTimeout(timeout)
        resolve(performance.now() - start)
      }
    })
    observer.observe(document.querySelector('#screen'), { childList: true, subtree: true, attributes: true, attributeFilter: ['data-loading'] })
    document.querySelector('[data-action="level"][data-id="' + id + '"]').click()
  }), level.id)
  await page.locator('.world[data-centerpiece=korallenreich] canvas').waitFor()
  assert.equal(await page.locator('.graphics-lost').count(), 0, 'Benchmark must use the 3D renderer')
  const simultaneous = await page.evaluate(ids => {
    const trace = window.huiFrames
    trace.capture = true
    trace.start = performance.now()
    for (const id of ids) document.querySelector('[data-bus="' + id + '"]').click()
    return document.querySelectorAll('.slot-label:has(.bay-on-way)').length
  }, vehicles)
  assert.equal(simultaneous, 4)
  await page.waitForTimeout(6500)
  const result = await page.evaluate(() => {
    const trace = window.huiFrames
    trace.capture = false
    return { frames: trace.frames, windowMs: performance.now() - trace.start,
      quality: Number(document.querySelector('.world').dataset.renderQuality || 0) }
  })
  const intervals = result.frames.slice(1).map((time, i) => time - result.frames[i]).sort((a, b) => a - b)
  assert.ok(intervals.length, 'No WebGL frame intervals were measured')
  const percentile = share => Math.round(intervals[Math.ceil(intervals.length * share) - 1])
  const report = {
    level: level.id, vehicles: level.count, simultaneous, timestamp: new Date().toISOString(),
    renderer: 'Chromium SwiftShader', startMs: Math.round(startMs), renderedFrames: result.frames.length,
    frameRate: Math.round(10000 * result.frames.length / result.windowMs) / 10,
    p50Ms: percentile(.5), p95Ms: percentile(.95), worstMs: percentile(1),
    over100Ms: intervals.filter(ms => ms > 100).length, adaptiveQuality: result.quality,
  }
  console.log(JSON.stringify(report, null, 2))
  if (process.env.HUI_PERF_REPORT) await writeFile(process.env.HUI_PERF_REPORT, JSON.stringify(report, null, 2) + '\n')
  if (!process.env.HUI_PERF_MEASURE_ONLY) {
    assert.ok(report.startMs <= 10000, 'Level loader exceeded 10 seconds on the software renderer')
    assert.ok(report.frameRate >= 4, 'Fewer than four real WebGL frames per second during the software-rendered route')
    assert.ok(report.p95Ms <= 1400, 'More than 5% of captured frames exceeded 1400ms on the software renderer')
    if (process.env.HUI_PERF_BASELINE) {
      const baseline = JSON.parse(await readFile(process.env.HUI_PERF_BASELINE, 'utf8'))
      assert.equal(baseline.level, report.level)
      assert.ok(report.startMs <= baseline.startMs * 1.4 + 200, 'Level startup regressed against the reference run')
      assert.ok(report.frameRate >= baseline.frameRate * .75, 'Actual frame rate regressed against the reference run')
      assert.ok(report.p95Ms <= baseline.p95Ms * 1.35 + 50, 'Frame delays regressed against the reference run')
    }
  }
} finally {
  await browser?.close()
  await test?.close()
}

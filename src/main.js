import {
  ArrowDown, ArrowDownLeft, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft, ArrowUpRight, Asterisk, Bus, Check, ChevronDown, ChevronLeft, ChevronRight,
  Circle, Cloud, Coins, Diamond, Plus, Flower2, Grid2X2, Heart, Hexagon, House, Lightbulb, Lock, Moon, Square,
  Map as MapIcon, Music2, Pause, Play, RotateCcw, Settings2, Smartphone, Sparkles,
  Star, Sun, Triangle, Undo2, Users, Volume2, X, Zap, Wind,
} from 'lucide'
import { blockers, busSections, closedGate, COLORS, CURRENT_LAYOUT, DIRECTIONS, DISTRICTS, gateLabel, getLevel, LEVELS, MYSTERY_INK, mysteryHidden, onBoard, remaining, VEHICLES } from './game.js'
import { STATION_PALETTES, districtArt, districtCenter } from './districts.js'
import { AVATARS, balance, buyPlace, cleared, nextLevel, placesFor, readData, writeData } from './storage.js'
import { LEVEL_COINS, PLACE_PRICES, START_PLACES, copyTraffic, createTraffic, dispatch, freeBay, loadTraffic, serializeTraffic, settleTraffic, tickTraffic, trafficHint } from './traffic.js'
import { Sound } from './sound.js'
import { BAY_COUNT, BAY_Z, LOT_Z, bayX, lotGrid, projectGround, sceneBounds } from './walkway.js'
import './style.css'
import './menus.css'

const icons = {
  bus: Bus, play: Play, map: MapIcon, star: Star, cloud: Cloud, zap: Zap, settings: Settings2,
  chevron: ChevronDown, left: ChevronLeft, right: ChevronRight, pause: Pause, close: X,
  lock: Lock, check: Check, coins: Coins, plus: Plus, 'flower-2': Flower2, sun: Sun, sparkles: Sparkles, heart: Heart,
  diamond: Diamond, circle: Circle, users: Users, help: Lightbulb, undo: Undo2,
  reset: RotateCcw, home: House, volume: Volume2, music: Music2, wind: Wind, phone: Smartphone,
  grid: Grid2X2, 0: ArrowUp, 1: ArrowRight, 2: ArrowDown, 3: ArrowLeft,
  4: ArrowUpRight, 5: ArrowDownRight, 6: ArrowDownLeft, 7: ArrowUpLeft,
  triangle: Triangle,
  asterisk: Asterisk, hexagon: Hexagon, moon: Moon, square: Square,
}

function icon(name, size = 22, className = '') {
  const inside = icons[name].map(([tag, attrs]) => '<' + tag + ' ' + Object.entries(attrs)
    .filter(([key]) => key !== 'key').map(([key, value]) => key + '="' + value + '"').join(' ') + '/>').join('')
  return '<svg aria-hidden="true" class="icon ' + className + '" width="' + size + '" height="' + size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">' + inside + '</svg>'
}

function escape(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
}

const app = document.querySelector('#app')
app.innerHTML = '<div id="screen"></div><dialog id="dialog"></dialog><div id="notice" class="notice" role="status"></div>'
const screen = document.querySelector('#screen')
const dialog = document.querySelector('#dialog')
const themeColor = document.querySelector('meta[name="theme-color"]')
const defaultThemeColor = themeColor.content
const data = readData()
const profile = () => data.profiles[data.active]
const sound = new Sound(() => profile().settings)
const savedSnapshots = new WeakMap()
const decodedImages = new Map()
let page = 'home'
let world
let fieldFrame
let round
let hintId = null
let blockedIds = []
let feedback = ''
let modal
let settingsReturn
let renderId = 0
let noticeTimer
let focusBeforeDialog
let gameFrame
let lastTick = 0
let lastSave = 0
let lastBoardSound = 0
let lastHaptic = -Infinity
let playbackRate = 1
let heldPointer
let holdTimer
let previewId
let previewTimer
let suppressBusClick

function tempo(rate) {
  playbackRate = rate
  const stage = document.querySelector('.play-stage')
  if (stage) stage.dataset.speed = rate
}

function releaseTempo(event) {
  if (event?.pointerId != null && heldPointer?.id !== event.pointerId) return
  clearTimeout(holdTimer)
  if (heldPointer?.bus != null && heldPointer.bus === previewId) {
    if (event?.type === 'pointerup') {
      suppressBusClick = { id: heldPointer.bus, until: performance.now() + 500 }
      previewTimer = setTimeout(clearRoute, 900)
    } else clearRoute()
  } else if (!event || event.type === 'blur' || event.type === 'pagehide') clearRoute()
  heldPointer = undefined
  tempo(1)
}

function clearRoute() {
  clearTimeout(previewTimer)
  previewId = undefined
  document.querySelector('.route-preview')?.replaceChildren()
  document.querySelectorAll('.route-blocker, .route-source').forEach(item => item.classList.remove('route-blocker', 'route-source'))
}

function showRoute(id) {
  if (!onBoard(round.state, id)) return
  previewId = id
  const { level, state } = round
  const bus = level.buses[id]
  const origin = document.querySelector('[data-bus="' + id + '"]')
  if (!origin) return
  origin.classList.add('route-source')
  const obstructions = blockers(level, state, bus)
  for (const item of obstructions) document.querySelector('[data-bus="' + item.id + '"]')?.classList.add('route-blocker')
  const gate = closedGate(level, state, bus)
  if (gate) document.querySelector('[data-gate="' + gate.id + '"]')?.classList.add('route-blocker')
  const direction = DIRECTIONS[bus.direction]
  const x = parseFloat(origin.style.left)
  const y = parseFloat(origin.style.top)
  const dx = direction.x
  const dy = direction.y * fieldFrame.width / fieldFrame.height
  const stretch = Math.min(dx === 0 ? Infinity : ((dx > 0 ? 96 : 4) - x) / dx, dy === 0 ? Infinity : ((dy > 0 ? 90 : 50) - y) / dy)
  const [a, b] = world?.previewLine(bus) ?? [{ x, y }, { x: x + stretch * dx, y: y + stretch * dy }]
  const blocked = Boolean(gate || obstructions.length)
  document.querySelector('.route-preview').innerHTML = '<svg aria-hidden="true"><line x1="' + a.x + '%" y1="' + a.y +
    '%" x2="' + b.x + '%" y2="' + b.y + '%" class="' + (blocked ? 'obstructed' : '') + '"/><circle cx="' +
    b.x + '%" cy="' + b.y + '%" r="4" class="' + (blocked ? 'obstructed' : '') + '"/></svg>'
}

function startTempo(event) {
  const field = event.target.closest('.field')
  const action = event.target.closest('[data-action]')
  if (!field || event.button !== 0 || !event.isPrimary || (action && action.dataset.action !== 'bus') ||
      modal || round?.state.result !== 'playing' || heldPointer) return
  clearRoute()
  suppressBusClick = undefined
  const bus = action ? +action.dataset.bus : undefined
  heldPointer = { id: event.pointerId, x: event.clientX, y: event.clientY, bus }
  holdTimer = setTimeout(() => {
    if (bus != null) {
      showRoute(bus)
      return
    }
    tempo(2)
    try { field.setPointerCapture(event.pointerId) } catch { /* synthetic pointers may lack capture */ }
  }, bus == null ? 220 : 360)
}

function decodeArtwork(url) {
  if (decodedImages.has(url)) return decodedImages.get(url)
  const image = new Image()
  image.src = url
  const decoded = image.decode().then(() => image, () => {
    if (decodedImages.get(url) === decoded) decodedImages.delete(url)
    return null
  })
  decodedImages.set(url, decoded)
  if (decodedImages.size > 4) decodedImages.delete(decodedImages.keys().next().value)
  return decoded
}

function loadGameRenderer() {
  return import('./world.js').then(async renderer => {
    await renderer.loadFinishes()
    return renderer
  })
}

const centerArtUrl = district => new URL(import.meta.env.BASE_URL + districtCenter(district), document.baseURI).href
let preparedLevel
function prepareLevel(id) {
  if (!LEVELS[id - 1]) return
  if (preparedLevel?.id === id) return preparedLevel.promise
  const district = DISTRICTS[LEVELS[id - 1].district]
  const promise = Promise.all([loadGameRenderer(), decodeArtwork(themeArtUrl(district)), decodeArtwork(centerArtUrl(district))]).then(([renderer]) => {
    const level = getLevel(id)
    renderer.warmVehicleForms(new Set(level.buses.map(bus => bus.type)))
  })
  preparedLevel = { id, promise }
  promise.catch(() => { if (preparedLevel?.promise === promise) preparedLevel = undefined })
  return promise
}

const whenIdle = callback => window.requestIdleCallback ? window.requestIdleCallback(callback, { timeout: 800 }) : setTimeout(callback, 100)

app.addEventListener('pointerdown', startTempo)
window.addEventListener('pointermove', event => {
  if (heldPointer?.id === event.pointerId && playbackRate === 1 &&
      Math.hypot(event.clientX - heldPointer.x, event.clientY - heldPointer.y) > 12) releaseTempo(event)
})
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'pagehide']) {
  window.addEventListener(name, releaseTempo)
}
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseTempo() })
app.addEventListener('contextmenu', event => {
  if (event.target.closest('.field')) event.preventDefault()
})
app.addEventListener('keydown', event => {
  if (event.code === 'Space' && event.target.matches('.field') && !modal && round.state.result === 'playing') {
    event.preventDefault()
    tempo(2)
  }
})
window.addEventListener('keyup', event => {
  if (event.code === 'Space' && !heldPointer) releaseTempo()
})

function save() {
  if (!writeData(data)) notice('Der Browser konnte den Fortschritt gerade nicht speichern.')
}

function notice(message) {
  const el = document.querySelector('#notice')
  el.textContent = message
  el.classList.add('shown')
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => el.classList.remove('shown'), 2900)
}

const avatar = (index, size = '') => {
  const a = AVATARS[index]
  return '<span class="avatar ' + size + '" style="--avatar:' + a.fill + ';--avatar-ink:' + a.ink + '">' + icon(a.icon, 20) + '</span>'
}

function control(action, label, glyph, type = 'secondary', extra = '') {
  return '<button type="button" class="button ' + type + '" data-action="' + action + '" ' + extra + '>' + icon(glyph) + '<span>' + label + '</span></button>'
}

function iconControl(action, label, glyph, extra = '') {
  return '<button class="icon-button" type="button" data-action="' + action + '" aria-label="' + label + '" title="' + label + '" ' + extra + '>' + icon(glyph, 21) + '</button>'
}

function accountControls() {
  return '<div class="top-actions">' +
    '<button class="profile-button" type="button" data-action="profiles" aria-label="Profile wechseln. Aktiv: ' + escape(profile().name) + '">' +
    avatar(data.active) + '<span>' + escape(profile().name) + '</span>' + icon('chevron', 17) + '</button>' +
    iconControl('settings', 'Einstellungen', 'settings') + '</div>'
}

function stars(score, size = 17) {
  return '<span class="stars" aria-label="' + score + ' von 3 Sternen">' +
    [1, 2, 3].map(i => icon('star', size, i <= score ? 'filled-star' : 'empty-star')).join('') + '</span>'
}

const themeArtUrl = district => new URL(import.meta.env.BASE_URL + districtArt(district), document.baseURI).href

function home() {
  const player = profile()
  const count = cleared(player)
  const active = player.run
  const destination = LEVELS[(active?.id ?? nextLevel(player)) - 1]
  const district = DISTRICTS[destination.district]
  const label = active && (active.undo.length || active.traffic.boarded) ? 'Weiterspielen' : count > 0 ? 'Nächste Fahrt' : 'Losspielen'
  return '<main class="depot">' +
    '<img class="depot-art" src="' + import.meta.env.BASE_URL + 'art/titelbild.webp" alt="" fetchpriority="high">' +
    '<header class="depot-nav"><span class="depot-insignia" aria-hidden="true">' + icon('bus', 25) + '</span>' + accountControls() + '</header>' +
    '<div class="depot-main"><div class="depot-title"><h1>Haltestelle <em>Hui!</em></h1></div>' +
    '<section class="depot-departures" aria-label="Nächste Fahrt">' +
    '<div class="departure-board" style="--destination:' + district.rim + '">' + icon(district.icon, 22) +
    '<div><small>' + district.name + '</small><strong>' + destination.name + '</strong></div>' +
    '<span class="departure-number" aria-label="Level ' + destination.id + '">' + destination.id + '</span></div>' +
    '<div class="departure-actions"><button class="departure-ticket" type="button" data-action="play">' + icon('play', 21) +
    '<span>' + label + '</span></button><button class="atlas-ticket" type="button" data-action="levels">' + icon('map', 20) +
    '<span>Level wählen</span></button></div>' +
    '<div class="depot-progress">' + icon('star', 18) + '<span>' + count + ' von ' + LEVELS.length + ' Leveln</span>' +
    '<div class="mini-progress" aria-hidden="true"><i style="width:' + count / LEVELS.length * 100 + '%"></i></div></div></section></div>' +
    '<footer class="depot-services"><button type="button" data-action="install">' + icon('phone', 18) + '<span>Installieren</span></button>' +
    '<button type="button" data-action="bays">' + icon('coins', 18) + '<span>Stellplätze</span></button>' +
    '<button type="button" data-action="rules">' + icon('help', 18) + '<span>So geht’s</span></button></footer></main>'
}

function levelMap() {
  const player = profile()
  const next = nextLevel(player)
  const chapters = DISTRICTS.map((district, index) => {
    const stops = LEVELS.slice(index * 5, index * 5 + 5).map(level => {
      const score = player.stars[level.id]
      const locked = level.id > next
      const status = score ? 'Geschafft' : locked ? 'Gesperrt' : 'Spielbereit'
      return '<button class="route-stop' + (!score && !locked ? ' current' : '') + '" data-action="level" data-id="' + level.id +
        '" type="button" aria-label="Level ' + level.id + ', ' + level.name + ', ' + status + '"' + (locked ? ' disabled' : '') + '>' +
        '<span class="stop-pin">' + level.id + '</span><strong>' + level.name + '</strong>' +
        (score ? stars(score, 11) : '<span class="stop-state">' + icon(locked ? 'lock' : 'play', 15) + '</span>') + '</button>'
    }).join('')
    return '<section class="route-world" aria-labelledby="world-title-' + index + '" style="--route-ink:' + district.base +
      ';--route-paper:' + district.color + ';--route-gold:' + district.rim + '">' +
      '<img src="' + themeArtUrl(district) + '" alt="" decoding="async"' + (index > 1 ? ' loading="lazy"' : '') + '>' +
      '<header><span class="route-crest" aria-hidden="true">' + icon(district.icon, 23) + '</span><h2 id="world-title-' + index + '">' +
      district.name + '</h2></header><div class="route-stops">' + stops + '</div></section>'
  }).join('')
  return '<main class="atlas"><header class="atlas-nav">' + iconControl('home', 'Hauptmenü', 'left') +
    '<h1>Fahrtrouten</h1><span class="atlas-progress">' + icon('star', 17) + ' ' + cleared(player) + ' / ' +
    LEVELS.length + '</span></header><div class="atlas-courses">' + chapters + '</div></main>'
}

function gameScreen() {
  const district = DISTRICTS[round.level.district]
  const artwork = themeArtUrl(district)
  return '<main class="play-stage" data-speed="1" data-loading aria-busy="true">' +
    '<div class="level-loader" role="status">' + icon(district.icon, 29) + '<strong>' + round.level.name + '</strong><span>Level wird vorbereitet …</span></div>' +
    '<section class="field" tabindex="0" aria-label="3D-Busbahnhof. Halten für doppeltes Tempo.">' +
    '<div class="park-layer"><img class="park-horizon" src="' + artwork + '" alt="" fetchpriority="high"></div>' +
    '<div id="world" class="world"></div>' +
    '<div class="field-legend"><span>Fahrgastring</span><span>Bahnsteige</span></div>' +
    '<div id="board" class="board" aria-label="Fahrzeuge und Stellplätze"><div class="route-preview"></div>' +
    '<div id="vehicle-targets"></div><div id="bay-targets"></div><div id="gate-labels"></div><div id="departure-effects" aria-hidden="true"></div></div></section>' +
    '<header class="game-head">' + iconControl('game-levels', 'Levelübersicht', 'map') +
    '<div class="game-heading"><p>' + icon(district.icon, 14) + ' Level ' + round.level.id + '</p><h1>' + round.level.name + '</h1>' +
    '<div id="game-status" class="game-status"><span class="sr-only">Guthaben <b id="coin-balance"></b> Münzen</span>' +
    '<span class="sr-only bay-occupancy"></span><div class="passenger-progress">' + icon('users', 14) +
    '<strong><b id="boarded-number"></b><span> / ' + round.level.queue.length + '</span><span class="sr-only"> eingestiegen</span></strong>' +
    '<div class="mini-progress" aria-hidden="true"><i></i></div></div></div></div>' + iconControl('pause', 'Pause', 'pause') + '</header>' +
    '<div class="game-foot"><div class="tools">' + iconControl('undo', 'Zurück', 'undo') + '</div>' +
    '<div id="field-note" class="field-note" role="status"></div><span class="tempo-flag" aria-label="Doppeltes Tempo">' +
    icon('zap', 14) + ' 2×</span></div></main>'
}

function fitGameToViewport() {
  if (page !== 'game') return
  const viewport = window.visualViewport
  const height = viewport?.scale === 1 && viewport.height > 0 ? viewport.height : window.innerHeight
  const stage = document.querySelector('.play-stage')
  if (!stage) return
  stage.toggleAttribute('data-ios-home', navigator.standalone === true)
  stage.style.setProperty('--game-viewport-height', height + 'px')
  const box = stage.getBoundingClientRect()
  if (!box.width || !box.height) return
  const bottomInset = parseFloat(getComputedStyle(stage).getPropertyValue('--game-safe-bottom')) || 0
  fieldFrame = sceneBounds(box.width, box.height, bottomInset)
  stage.style.setProperty('--panorama-depth', fieldFrame.panorama + 'px')
  if (world) world.resize(fieldFrame)
  else positionBoard()
}

window.addEventListener('resize', fitGameToViewport)
window.visualViewport?.addEventListener('resize', fitGameToViewport)
window.addEventListener('pageshow', fitGameToViewport)

function mount(nextPage) {
  if (page === 'game' && nextPage !== 'game') persistRound()
  cancelAnimationFrame(gameFrame)
  releaseTempo()
  clearRoute()
  lastTick = 0
  page = nextPage
  const id = ++renderId
  world?.destroy()
  world = undefined
  document.body.dataset.page = page
  const district = page === 'game' ? DISTRICTS[round.level.district] : null
  if (district) {
    const { sky, edge } = STATION_PALETTES[round.level.district]
    app.style.setProperty('--game-sky', sky)
    document.documentElement.style.setProperty('--game-edge', edge)
    themeColor.content = edge
    app.dataset.theme = district.art
    for (const key of ['base', 'control', 'rim', 'road', 'color', 'ink']) app.style.setProperty('--theme-' + key, district[key])
  } else {
    document.documentElement.style.removeProperty('--game-edge')
    themeColor.content = defaultThemeColor
    delete app.dataset.theme
    app.removeAttribute('style')
  }
  document.body.classList.toggle('reduced', profile().settings.reduced)
  screen.innerHTML = page === 'home' ? home() : page === 'levels' ? levelMap() : gameScreen()
  if (page !== 'game') {
    window.scrollTo(0, 0)
    const warmNext = () => {
      if (renderId !== id) return
      prepareLevel(profile().run?.id ?? nextLevel(profile()))
    }
    whenIdle(warmNext)
    return
  }
  window.scrollTo(0, 0)
  fitGameToViewport()
  updateGame()
  const host = document.querySelector('#world')
  const stage = document.querySelector('.play-stage')
  const panorama = stage.querySelector('.park-horizon')
  Promise.all([
    loadGameRenderer(), decodeArtwork(centerArtUrl(district)), panorama.decode().catch(() => {}),
    new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  ]).then(async ([{ World }, centerImage]) => {
    if (id !== renderId) return
    world = new World(host, {
      level: round.level,
      state: round?.state,
      centerImage,
      frame: fieldFrame,
      reduceMotion: profile().settings.reduced,
      showSymbols: profile().settings.symbols,
      clockRate: () => modal || document.hidden ? 0 : playbackRate,
      onFrame: view => { if (page === 'game') positionBoard(view) },
    })
    await world.firstFrame()
  }).catch(() => {
    if (id !== renderId) return
    world?.destroy()
    world = undefined
    host.classList.add('graphics-lost')
    round.fallback = true
    positionBoard()
  }).finally(() => {
    if (id !== renderId) return
    stage.removeAttribute('data-loading')
    stage.removeAttribute('aria-busy')
    gameFrame = requestAnimationFrame(stepGame)
  })
}

function gameText() {
  if (feedback) return feedback
  if (round.state.boarding.length) return 'Fahrgäste gehen zu ihren Fahrzeugen.'
  if (!round.history.length && round.level.plannedPlaces > round.state.places) return round.level.plannedPlaces + ' Stellplätze empfohlen.'
  if (!round.history.length && round.level.gates?.length) return 'Voller Schlüsselbus öffnet seine Schranke.'
  if (!round.history.length && round.level.id <= 4) return 'Freie Fläche halten für 2× Tempo.'
  return 'Dachpfeile zeigen die Ausfahrt.'
}

function updateGame(vehiclesChanged = true) {
  if (page !== 'game') return
  const { level, state } = round
  document.querySelector('#coin-balance').textContent = balance(profile())
  document.querySelector('.bay-occupancy').textContent = state.parked.filter(Boolean).length + '/' + state.places + ' belegt'
  document.querySelector('#boarded-number').textContent = state.boarded
  document.querySelector('.passenger-progress .mini-progress i').style.width = state.boarded / level.queue.length * 100 + '%'
  let route
  if (vehiclesChanged) {
    route = previewId != null && onBoard(state, previewId) ? previewId : undefined
    clearRoute()
    document.querySelector('#vehicle-targets').innerHTML = remaining(level, state).map(bus => {
      const hidden = mysteryHidden(level, state, bus)
      const color = hidden ? MYSTERY_INK : COLORS[bus.color]
      const back = !hidden && bus.sections ? COLORS[bus.sections[1].color] : undefined
      const keys = bus.keys?.map(gateLabel).join(', ')
      return '<button type="button" data-action="bus" data-bus="' + bus.id +
        '" class="bus-target' + (hidden ? ' mystery' : '') + (hintId === bus.id ? ' hinted' : '') + (blockedIds.includes(bus.id) ? ' blocked' : '') +
        '" style="--bus-color:' + color.hex + ';--bus-ink:' + color.dark + (back ? ';--bus-back:' + back.hex : '') +
        '" aria-label="' + color.name + (back ? ' und ' + back.name : '') + ', ' +
        VEHICLES[bus.type].name + ', Richtung ' + DIRECTIONS[bus.direction].name + (keys ? ', Schlüssel für Schranke ' + keys : '') + '">' +
        '<span class="bus-fallback">' + icon(bus.direction, 19) + (hidden || profile().settings.symbols ? icon(color.mark, 13) : '') +
        '</span>' + (keys ? '<span class="gate-key" aria-hidden="true">' + keys + '</span>' : '') + '</button>'
    }).join('')
    document.querySelector('#gate-labels').innerHTML = (level.gates ?? []).filter(gate => !(state.openedGates & (1 << gate.id))).map(gate =>
      '<span class="gate-label" data-gate="' + gate.id + '" aria-label="Geschlossene Schranke ' + gateLabel(gate.id) + '">' + gateLabel(gate.id) + '</span>').join('')
  }
  const bays = document.querySelector('#bay-targets')
  state.parked.forEach((bus, index) => {
    const locked = index >= state.places
    const farewell = !bus && round.farewells.has(index)
    const stamp = locked ? 'locked' : bus ? bus.id + '/' + bus.left + '/' + bus.arriving : farewell ? 'farewell' : 'free'
    const old = bays.children[index]
    if (old?.dataset.stamp === stamp) return
    let html
    if (locked) {
      const price = PLACE_PRICES[index - START_PLACES]
      html = '<button type="button" class="bay-lock" data-action="bays" data-slot="' + index +
        '" aria-label="Weiteren Stellplatz freischalten, ' + price +
        ' Münzen">' + icon('plus', 22) + '</button>'
    } else {
      const sections = bus ? busSections(level.buses[bus.id]) : []
      const seats = sections.map((section, i) => ({ color: COLORS[section.color], left: bus.leftBySection?.[i] ?? bus.left }))
      const available = seats.map(({ color, left }) => color.name + ' ' + left + ' frei').join(', ')
      html = '<span class="slot-label' + (bus ? ' occupied' : '') + (farewell ? ' farewell' : '') + '" data-slot="' + index + '" aria-label="' +
        (bus ? (bus.arriving ? 'Fahrzeug unterwegs, ' : '') + available : farewell ? 'Gute Fahrt!' : 'Freier Stellplatz') +
        '" title="' + (bus ? available : farewell ? 'Gute Fahrt!' : 'Frei') + '">' +
        (farewell ? '<span class="bay-farewell">' + icon('check', 12) + ' Gute Fahrt!</span>' : '') +
        seats.map(({ color, left }) => '<span class="bay-seat-count' + (bus.arriving ? ' bay-on-way' : '') +
          '" style="--slot:' + color.light + ';--slot-bright:' + color.hex + ';--slot-ink:' + color.dark +
          '" aria-hidden="true">' + icon(color.mark, 12) + (bus.arriving ? '…' : left) + '</span>').join('') + '</span>'
    }
    if (old) old.outerHTML = html
    else bays.insertAdjacentHTML('beforeend', html)
    bays.children[index].dataset.stamp = stamp
  })
  positionBoard(world, vehiclesChanged)
  if (route != null) {
    showRoute(route)
    if (heldPointer?.bus !== route) previewTimer = setTimeout(clearRoute, 900)
  }
  document.querySelector('#field-note').textContent = gameText()
  document.querySelector('[data-action="undo"]').disabled = pendingArrivals(state) || !round.history.length
}

const toPercent = number => number + '%'

function positionBoard(view, vehiclesChanged = true) {
  const board = document.querySelector('#board')
  if (!board || page !== 'game') return
  const { level } = round
  const frame = fieldFrame
  const { cellX, cellZ } = lotGrid(level)
  board.classList.toggle('projected', !!view)
  for (const button of vehiclesChanged ? board.querySelectorAll('[data-bus]') : []) {
    const bus = level.buses[+button.dataset.bus]
    const step = DIRECTIONS[bus.direction]
    const back = (bus.length - 1) / 2
    const pos = view?.busBox(bus) || {
      ...projectGround((bus.x - step.x * back - (level.width - 1) / 2) * cellX, .34,
        LOT_Z + (bus.y - step.y * back - (level.height - 1) / 2) * cellZ, frame),
      width: (step.x ? bus.length : 1) * cellX / frame.width * 95,
      height: (step.y ? bus.length : 1) * cellZ / frame.height * 81,
    }
    button.style.left = toPercent(pos.x)
    button.style.top = toPercent(pos.y)
    button.style.width = toPercent(pos.width)
    button.style.height = toPercent(pos.height)
  }
  for (const slot of board.querySelectorAll('[data-slot]')) {
    const index = +slot.dataset.slot
    const point = view?.slotPoint(index)
    const locked = slot.classList.contains('bay-lock')
    if (point && locked) point.z -= .07
    if (point && !locked) {
      point.z += .99
      point.x += .24
    }
    const pos = point ? view.project(point) : projectGround(bayX(index) + (locked ? 0 : .24), .055, BAY_Z + (locked ? -.07 : .99), frame)
    slot.style.left = toPercent(pos.x)
    slot.style.top = toPercent(pos.y)
  }
  for (const label of board.querySelectorAll('[data-gate]')) {
    const gate = level.gates[+label.dataset.gate]
    const x = (gate.cell % level.width - (level.width - 1) / 2) * cellX
    const z = LOT_Z + (Math.floor(gate.cell / level.width) - (level.height - 1) / 2) * cellZ
    const point = view?.gatePoint(gate)
    if (point) point.y += .32
    const pos = point ? view.project(point) : projectGround(x, .345, z, frame)
    label.style.left = toPercent(pos.x)
    label.style.top = toPercent(pos.y)
  }
}

function begin(id, resume = false) {
  if (id < 1 || id > nextLevel(profile())) return
  const player = profile()
  const run = resume && player.run?.id === id ? player.run : null
  const level = getLevel(id, run?.layout ?? CURRENT_LAYOUT)
  const places = placesFor(player)
  const state = loadTraffic(level, run?.traffic, places) ?? createTraffic(level, places)
  const history = (run?.undo ?? []).map(item => loadTraffic(level, item, places)).filter(Boolean)
  round = { level, state, history, helps: run?.helps ?? 0, wave: 0, farewells: new Map() }
  feedback = ''
  hintId = null
  blockedIds = []
  persistRound()
  closeDialog()
  mount('game')
  if (state.result === 'lost') openDialog('lost')
  else if (profile().settings.reduced) resolveTraffic()
}

function persistRound() {
  const player = profile()
  const { level, state, helps, history } = round
  if (state.result === 'won') {
    const score = helps === 0 ? 3 : helps <= 2 ? 2 : 1
    if (round.reward == null) round.reward = player.stars[level.id] ? 0 : LEVEL_COINS
    player.stars[level.id] = Math.max(player.stars[level.id] || 0, score)
    round.score = score
    player.run = null
  } else {
    const undo = history.map(snapshot => {
      if (!savedSnapshots.has(snapshot)) savedSnapshots.set(snapshot, serializeTraffic(snapshot))
      return savedSnapshots.get(snapshot)
    })
    player.run = { id: level.id, layout: level.layout, traffic: serializeTraffic(state), undo, helps }
  }
  lastSave = performance.now()
  save()
}

function stepGame(time) {
  gameFrame = requestAnimationFrame(stepGame)
  const { state, level } = round
  if (document.hidden || modal || state.result !== 'playing') {
    lastTick = 0
    return
  }
  if (!lastTick) lastTick = time
  const elapsed = time - lastTick
  if (elapsed < 32) return
  lastTick = time
  if (profile().settings.reduced || round.fallback || world?.contextLost) {
    if (!pendingArrivals(state) && (round.settleAfterSettings || state.boarding.length || state.entering.length)) {
      round.settleAfterSettings = false
      resolveTraffic()
    }
    return
  }
  // Keep walking speed independent of rendering and check turns between slower frames.
  let remaining = Math.min(1, elapsed / 1000) * playbackRate
  let events
  while (remaining > 0 && state.result === 'playing') {
    const step = Math.min(.075, remaining)
    const recent = tickTraffic(level, state, step)
    if (recent) {
      events ??= { boarded: 0, departures: [], boardingSlots: [] }
      events.boarded += recent.boarded
      for (const vehicle of recent.departures) events.departures.push(vehicle)
      events.boardingSlots.push(...recent.boardingSlots)
    }
    remaining -= step
  }
  if (events) handleTraffic(events)
  if (!modal) world?.paintCrowd(state)
}

function resolveTraffic() {
  handleTraffic(settleTraffic(round.level, round.state))
}

const spectacles = [
  ['petals', '#ff9cbe', '#fff3ab'], ['beam', '#fff5ba', '#ff9e6f'],
  ['ripple', '#b9e9ff', '#ffecef'], ['star', '#ffe099', '#ca9aff'],
  ['crystal', '#89f4ff', '#d0a7ff'], ['leaves', '#ffd469', '#f58a43'],
  ['embers', '#ff9b55', '#ffe290'], ['aurora', '#84ffd4', '#c59dff'],
  ['lanterns', '#fff09f', '#b9fa7f'], ['spray', '#80f8f2', '#ffd680'],
  ['cogs', '#f4b975', '#58ddd2'], ['bubbles', '#c5ffff', '#ff9fb0'],
]

function celebrateDeparture() {
  const holder = document.querySelector('#departure-effects')
  if (!holder || holder.childElementCount >= 2 || profile().settings.reduced || world?.quality > 0) return
  const [kind, first, second] = spectacles[round.level.district]
  const center = world?.celebrationPoint() ?? { x: 50, y: 30 }
  const effect = document.createElement('div')
  effect.className = 'departure-effect'
  effect.dataset.effect = kind
  effect.style.cssText = 'left:' + center.x + '%;top:' + center.y + '%;--first:' + first + ';--second:' + second +
    ';--burst-time:' + (playbackRate === 2 ? 600 : 1200) + 'ms'
  effect.innerHTML = Array.from({ length: kind === 'beam' || kind === 'aurora' ? 3 : 9 }, (_, index) => {
    const angle = index * Math.PI * 2 / 9
    return '<i style="--x:' + (Math.cos(angle) * 73).toFixed(1) + 'px;--y:' + (Math.sin(angle) * 51 - 24).toFixed(1) +
      'px;--spin:' + index * 63 + 'deg;--delay:' + (index % 3) * 33 + 'ms"></i>'
  }).join('')
  holder.append(effect)
  setTimeout(() => effect.remove(), 1300)
}

function departureBanners(departures) {
  const current = round
  for (const { slot } of departures) {
    const ticket = {}
    current.farewells.set(slot, ticket)
    setTimeout(() => {
      if (round !== current || current.farewells.get(slot) !== ticket) return
      current.farewells.delete(slot)
      if (page === 'game') updateGame(false)
    }, 1550)
  }
}

function handleTraffic(events) {
  const { state } = round
  const places = Math.max(placesFor(profile()), state.parked.findLastIndex(Boolean) + 1)
  const placesChanged = places !== state.places
  state.places = places
  if (events.departures.length) {
    round.chain = (state.clock - (round.lastDeparture ?? -Infinity) < 7 ? round.chain : 0) + events.departures.length
    round.lastDeparture = state.clock
    for (const departure of events.departures) world?.depart(departure)
    departureBanners(events.departures)
    celebrateDeparture()
    world?.updateState(state)
  }
  if (events.boarded) {
    const now = performance.now()
    if (now - lastBoardSound > 350) {
      sound.play('board')
      lastBoardSound = now
    }
    if (profile().settings.haptics && now - lastHaptic > 110 && typeof navigator.vibrate === 'function') {
      navigator.vibrate(14)
      lastHaptic = now
    }
    round.wave += events.boarded
    const keys = events.departures.flatMap(departure => departure.keys ?? [])
    feedback = keys.length ? 'Schranke ' + keys.map(gateLabel).join(', ') + ' ist offen.'
      : events.departures.length && round.chain >= 2 ? round.chain + ' Abfahrten in Folge!'
      : '+' + round.wave + (round.wave === 1 ? ' Fahrgast an Bord!' : ' Fahrgäste an Bord!')
    updateGame(Boolean(keys.length))
    for (const slot of new Set(events.boardingSlots)) {
      world?.flashDoor(slot)
      const sign = document.querySelector('.slot-label.occupied[data-slot="' + slot + '"]')
      if (!profile().settings.reduced) sign?.animate?.(
        [{ filter: 'brightness(1.40)' }, { filter: 'brightness(1)' }], { duration: 230 })
    }
    if (!profile().settings.reduced) document.querySelector('.game-status').animate?.(
      [{ outlineColor: 'var(--theme-rim)', outlineOffset: '0px' }, { outlineColor: 'transparent', outlineOffset: '4px' }],
      { duration: 240, easing: 'ease-out' })
  } else if (!round.wave && state.boarding.length && feedback !== 'Fahrgäste gehen zu ihren Fahrzeugen.') {
    feedback = 'Fahrgäste gehen zu ihren Fahrzeugen.'
    document.querySelector('#field-note').textContent = feedback
  }
  if (placesChanged) {
    world?.updateState(state)
    updateGame(false)
  }
  if (state.result === 'won' || state.result === 'lost') {
    persistRound()
    sound.play(state.result === 'won' ? 'win' : 'blocked')
    openDialog(state.result)
  } else if (performance.now() - lastSave >= 900) persistRound()
}

const pendingArrivals = state => state.parked.some(bay => bay?.arriving)

async function sendBus(id) {
  if (modal || round.state.result !== 'playing') return
  const { level, state } = round
  const mounting = renderId
  const stillCurrent = () => mounting === renderId && round.state === state
  const before = copyTraffic(state)
  const result = dispatch(level, state, id)
  hintId = null
  if (result.reason === 'gate') {
    sound.play('blocked')
    feedback = 'Schranke ' + gateLabel(result.gate) + ' wartet auf ihren vollen Schlüsselbus.'
    updateGame(false)
    return
  }
  if (result.reason === 'blocked') {
    sound.play('blocked')
    feedback = 'Da steht noch ein Fahrzeug im Weg.'
    const highlighted = [id, ...result.blocked]
    blockedIds = highlighted
    updateGame()
    await world?.bump(level.buses[id])
    if (stillCurrent() && blockedIds === highlighted) {
      blockedIds = []
      updateGame()
    }
    return
  }
  if (result.reason === 'full') {
    feedback = 'Alle Stellplätze sind belegt.'
    updateGame(false)
    return
  }
  if (result.reason) return
  const bay = state.parked[result.slot]
  round.farewells.delete(result.slot)
  round.history.push(before)
  round.wave = 0
  blockedIds = []
  feedback = 'Fahrzeug unterwegs …'
  sound.play('drive')
  try {
    const trip = world?.slide(level.buses[id], result.slot)
    persistRound()
    world?.updateState(state)
    updateGame()
    await trip
  } finally {
    if (stillCurrent() && state.parked[result.slot] === bay) {
      bay.arriving = false
      if (feedback === 'Fahrzeug unterwegs …' && !pendingArrivals(state)) {
        feedback = 'Wartet auf passende Fahrgäste.'
      }
      world?.updateState(state)
      updateGame()
      persistRound()
      if (profile().settings.reduced || round.fallback || world?.contextLost) {
        if (!pendingArrivals(state)) resolveTraffic()
      } else if (!modal) {
        const events = tickTraffic(level, state, 0)
        if (events) handleTraffic(events)
      }
    }
  }
}

function undo() {
  if (pendingArrivals(round.state) || !round.history.length) return
  round.state = round.history.pop()
  for (const bay of round.state.parked) if (bay) bay.arriving = false
  round.wave = 0
  round.chain = 0
  round.lastDeparture = undefined
  round.farewells.clear()
  round.state.places = Math.max(placesFor(profile()), round.state.parked.findLastIndex(Boolean) + 1)
  round.helps++
  hintId = null
  blockedIds = []
  feedback = 'Das Fahrzeug ist zurück auf dem Parkplatz.'
  persistRound()
  closeDialog()
  world?.updateState(round.state)
  updateGame()
  if (profile().settings.reduced) resolveTraffic()
}

function findNext() {
  if (round.state.result !== 'playing') return
  if (freeBay(round.state) < 0) {
    feedback = 'Warte auf die Fahrgäste an den Stellplätzen.'
    updateGame(false)
    return
  }
  hintId = trafficHint(round.level, round.state)
  blockedIds = []
  if (hintId === null) feedback = 'Ein Schritt zurück kann helfen.'
  else {
    round.helps++
    const bus = round.level.buses[hintId]
    feedback = round.state.ring.some(id => round.level.queue[id] === bus.color)
      ? 'Im Ring laufen passende Fahrgäste.' : 'Dieses Fahrzeug macht Platz für die nächste Fahrt.'
    persistRound()
  }
  sound.play('hint')
  updateGame()
}

function unlockBay() {
  if (!buyPlace(profile())) return
  if (page === 'game') {
    const { state } = round
    state.places = Math.max(state.places, placesFor(profile()))
    if (state.result === 'lost') state.result = 'playing'
    feedback = 'Ein neuer Stellplatz ist frei!'
    persistRound()
    closeDialog()
    world?.updateState(state)
    updateGame()
  } else {
    save()
    openDialog('bays')
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && page === 'game') persistRound()
})
window.addEventListener('pagehide', () => {
  if (page === 'game') persistRound()
})

const preferenceRows = [
  ['sounds', 'Spielgeräusche', 'Busse, Tipps und Jingles', 'volume'],
  ['music', 'Musik', 'Eine leise Melodie zum Spielen', 'music'],
  ['symbols', 'Symbole auf Bussen', 'Farben zusätzlich an Formen erkennen', 'diamond'],
  ...(typeof navigator.vibrate === 'function' ? [['haptics', 'Vibration', 'Kurzer Impuls beim Einsteigen', 'zap']] : []),
  ['reduced', 'Weniger Bewegung', 'Kurze Übergänge und ruhigeres Spiel', 'wind'],
]

function titleBlock(name, body, glyph, tone = '') {
  return '<div class="dialog-title"><span class="dialog-emblem ' + tone + '">' + icon(glyph, 28) + '</span>' +
    '<h2 id="dialog-title">' + name + '</h2><p>' + body + '</p></div>'
}

function dialogContent(type) {
  if (type === 'profiles') {
    return titleBlock('Wer fährt heute?', 'Jedes Profil hat seine eigenen Level und Sterne.', 'users') +
      '<div class="profiles">' + data.profiles.map((player, index) => '<div class="profile-row' + (index === data.active ? ' selected' : '') +
        '">' + avatar(index, 'large') + '<div class="profile-details"><label for="profile-' + index + '" class="sr-only">Name für Profil ' +
        (index + 1) + '</label><input id="profile-' + index + '" type="text" maxlength="18" data-name-index="' + index +
        '" value="' + escape(player.name) + '" autocomplete="off"><small>' + cleared(player) + ' / ' + LEVELS.length + ' Level</small></div>' +
        '<button type="button" class="pick-profile" data-action="profile-pick" data-id="' + index +
        '" aria-label="' + escape(player.name) + ' auswählen">' + (index === data.active ? icon('check', 17) + ' Aktiv' : 'Spielen') + '</button></div>').join('') + '</div>'
  }
  if (type === 'settings') {
    return titleBlock('Einstellungen', 'Für Profil ' + escape(profile().name), 'settings') +
      '<div class="preferences">' + preferenceRows.map(([key, name, description, glyph]) =>
        '<label class="preference">' + icon(glyph, 22) + '<span><strong>' + name + '</strong><small>' + description +
        '</small></span><input type="checkbox" data-setting="' + key + '"' + (profile().settings[key] ? ' checked' : '') +
        '><i class="switch" aria-hidden="true"></i></label>').join('') + '</div>'
  }
  if (type === 'bays') {
    const player = profile()
    const coins = balance(player)
    const price = PLACE_PRICES[player.upgrades]
    return titleBlock('Stellplätze', 'Für ein erstmals gelöstes Level bekommst du ' + LEVEL_COINS + ' Münzen.', 'coins', 'gold') +
      '<div class="garage-balance">' + icon('coins', 18) + '<strong>' + coins + ' Münzen</strong><span>' + placesFor(player) + ' von ' + BAY_COUNT + ' Plätzen frei</span></div>' +
      '<ol class="garage-list">' + PLACE_PRICES.map((cost, index) => '<li>' +
        icon(index < player.upgrades ? 'check' : 'lock', 16) + '<span>Zusätzlicher Stellplatz</span><strong>' +
        (index < player.upgrades ? 'Frei' : cost + ' Münzen') + '</strong></li>').join('') + '</ol>' +
      (price ? '<div class="dialog-buttons">' + control('buy-bay', 'Für ' + price + ' Münzen freischalten', 'coins',
        'primary', coins < price ? 'disabled' : '') +
        (coins < price ? '<p class="garage-shortfall">Dir fehlen noch ' + (price - coins) + ' Münzen.</p>' : '') + '</div>' : '')
  }
  if (type === 'pause') {
    const planned = round.level.plannedPlaces
    return titleBlock('Pause', planned > round.state.places ? planned + ' Stellplätze für diese Fahrt empfohlen.' : 'Deine Fahrt wartet auf dich.', 'pause') + '<div class="dialog-buttons">' +
      control('resume', 'Weiterfahren', 'play', 'primary') + control('hint', 'Tipp', 'help') +
      control('bays', 'Stellplätze', 'coins') + control('restart', 'Neu starten', 'reset') +
      control('settings', 'Einstellungen', 'settings') + control('rules', 'So geht’s', 'help') + control('home', 'Hauptmenü', 'home', 'quiet') + '</div>'
  }
  if (type === 'lost') {
    return titleBlock('Kleiner Stau!', 'Die Bahnsteige sind voll. Gehe einen Zug zurück und probiere einen anderen Bus.', 'bus', 'peach') +
      '<div class="dialog-buttons">' + control('undo', 'Zug zurück', 'undo', 'primary') +
      (profile().upgrades < PLACE_PRICES.length ? control('bays', 'Stellplatz freischalten', 'coins') : '') +
      control('restart', 'Neu starten', 'reset') + control('levels', 'Levelübersicht', 'grid', 'quiet') + '</div>'
  }
  if (type === 'won') {
    const last = round.level.id === LEVELS.length
    return titleBlock(last ? 'Alle Level geschafft!' : 'Hui, alle an Bord!', last ? 'Du hast die große Hui-Parade gemeistert.' :
      'Du hast alle Fahrgäste in die richtigen Busse gebracht.', 'sparkles', 'gold') +
      '<div class="big-stars">' + stars(round.score, 40) + '</div>' +
      (round.reward ? '<p class="coin-reward">' + icon('coins', 18) + ' +' + round.reward + ' Münzen</p>' : '') +
      '<div class="dialog-buttons">' +
      (last ? control('levels', 'Levelübersicht', 'grid', 'primary') : control('next', 'Nächstes Level', 'play', 'primary')) +
      control('restart', 'Noch einmal', 'reset') + (!last ? control('levels', 'Levelübersicht', 'grid', 'quiet') : '') + '</div>'
  }
  if (type === 'install') {
    return titleBlock('Auf dem iPhone spielen', 'So kommt Haltestelle Hui! auf deinen Home-Bildschirm.', 'phone') +
      '<ol class="dialog-steps"><li>Öffne das Spiel in Safari.</li><li>Tippe auf <strong>Teilen</strong> und dann auf <strong>Zum Home-Bildschirm</strong>.</li>' +
      '<li>Aktiviere bei Bedarf <strong>Als Web-App öffnen</strong> und tippe auf <strong>Hinzufügen</strong>.</li></ol>'
  }
  return titleBlock('So geht’s', 'Alle Fahrgäste sollen mitfahren.', 'help', 'gold') +
    '<ol class="dialog-steps"><li>Tippe auf ein Fahrzeug mit freier Ausfahrt. Solange Stellplätze frei sind, kannst du mehrere nacheinander losschicken. Der Dachpfeil zeigt seine Richtung. Schwarze Fahrzeuge zeigen ihre Farbe, sobald der Weg frei ist.</li>' +
    '<li>Fahrgäste biegen vom unteren Rundlauf zu einem passenden freien Sitz ab.</li>' +
    '<li>Am Stellplatz steht, wie viele Fahrgäste fehlen. Für spätere Fahrten kannst du weitere Plätze mit Münzen freischalten.</li>' +
    '<li>Halte ein Fahrzeug gedrückt, um seine Ausfahrt und blockierende Fahrzeuge oder Schranken zu sehen.</li>' +
    '<li>Ein markierter Bus öffnet seine Schranke erst bei der Abfahrt. Zweifarbige Gelenkbusse fahren los, sobald beide Hälften voll sind.</li>' +
    '<li>Halte eine freie Stelle auf dem Spielfeld, um vorübergehend doppelt so schnell zu spielen.</li>' +
    '<li>Bei Stau kannst du Züge zurücknehmen.</li></ol>'
}

function openDialog(type) {
  releaseTempo()
  if (!dialog.open) focusBeforeDialog = document.activeElement
  modal = type
  if (type === 'won') {
    const next = round.level.id + 1
    whenIdle(() => { if (modal === 'won') prepareLevel(next) })
  }
  dialog.innerHTML = '<div class="dialog-panel" aria-labelledby="dialog-title">' +
    iconControl('close', 'Schließen', 'close', 'autofocus') + dialogContent(type) + '</div>'
  dialog.setAttribute('aria-labelledby', 'dialog-title')
  if (!dialog.open) dialog.showModal()
  else dialog.querySelector('[autofocus]').focus()
}

function closeDialog() {
  if (dialog.open) dialog.close()
  modal = undefined
  if (focusBeforeDialog?.isConnected) focusBeforeDialog.focus({ preventScroll: true })
}

function dismiss() {
  if (modal === 'settings' && settingsReturn === 'pause') {
    settingsReturn = undefined
    openDialog('pause')
  } else if (modal === 'bays' && page === 'game' && round.state.result === 'lost') {
    openDialog('lost')
  } else if (modal === 'won' || modal === 'lost') {
    closeDialog()
    mount('levels')
  } else closeDialog()
}

dialog.addEventListener('cancel', event => {
  event.preventDefault()
  dismiss()
})

app.addEventListener('change', event => {
  const { target } = event
  if (target.dataset.setting) {
    const settings = profile().settings
    settings[target.dataset.setting] = target.checked
    sound.unlock()
    save()
    sound.play('click')
    sound.sync()
    if (target.dataset.setting === 'symbols' || target.dataset.setting === 'reduced') {
      if (page === 'game') {
        for (const bay of round.state.parked) if (bay) bay.arriving = false
        round.settleAfterSettings = settings.reduced
        persistRound()
      }
      mount(page)
    }
  }
  if ('nameIndex' in target.dataset) {
    const index = +target.dataset.nameIndex
    data.profiles[index].name = target.value.trim().slice(0, 18) || AVATARS[index].name
    target.value = data.profiles[index].name
    target.closest('.profile-row').querySelector('.pick-profile').setAttribute('aria-label', target.value + ' auswählen')
    save()
    mount(page)
  }
})

app.addEventListener('pointerup', event => {
  if (event.isTrusted && event.isPrimary) sound.unlock()
}, { capture: true })

app.addEventListener('click', event => {
  const button = event.target.closest('[data-action]')
  if (!button || button.disabled) return
  const action = button.dataset.action
  if (action === 'bus' && event.detail && suppressBusClick?.id === +button.dataset.bus && performance.now() < suppressBusClick.until) {
    suppressBusClick = undefined
    return
  }
  sound.unlock()
  if (action !== 'bus' && action !== 'hint') sound.play('click')
  switch (action) {
    case 'play': {
      const run = profile().run
      begin(run?.id || nextLevel(profile()), !!run)
      break
    }
    case 'home':
      closeDialog()
      mount('home')
      break
    case 'levels':
    case 'game-levels':
      closeDialog()
      mount('levels')
      break
    case 'level':
      begin(+button.dataset.id, true)
      break
    case 'pause':
      openDialog('pause')
      break
    case 'bays':
      openDialog('bays')
      break
    case 'buy-bay':
      unlockBay()
      break
    case 'resume':
      closeDialog()
      break
    case 'profiles':
    case 'install':
    case 'rules':
      openDialog(action)
      break
    case 'settings':
      settingsReturn = modal === 'pause' ? 'pause' : undefined
      openDialog('settings')
      break
    case 'close':
      dismiss()
      break
    case 'profile-pick':
      data.active = +button.dataset.id
      sound.unlock()
      sound.sync()
      save()
      closeDialog()
      mount(page)
      break
    case 'restart':
      begin(round.level.id)
      break
    case 'next':
      begin(round.level.id + 1)
      break
    case 'undo':
      undo()
      break
    case 'hint':
      if (modal === 'pause') closeDialog()
      findNext()
      break
    case 'bus':
      sendBus(+button.dataset.bus)
      break
  }
})

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !modal && page === 'game' && round.state.result === 'playing') openDialog('pause')
})

mount('home')

let firstLaunch = true
try {
  firstLaunch = !sessionStorage.getItem('hui:opened')
  sessionStorage.setItem('hui:opened', '1')
} catch {
  // The game still opens when the browser restricts storage.
}
if (firstLaunch && !profile().settings.reduced) {
  const splash = document.createElement('div')
  splash.className = 'splash'
  splash.setAttribute('aria-hidden', 'true')
  splash.innerHTML = '<span class="brand-logo">' + icon('bus', 38) + '</span><strong>Haltestelle <em>Hui!</em></strong>'
  app.append(splash)
  setTimeout(() => splash.remove(), 850)
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('./sw.js', window.location.href)).catch(() => {})
  })
}

import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bus, Check, ChevronDown, ChevronLeft, ChevronRight,
  Circle, Cloud, Diamond, Flower2, Grid2X2, Heart, House, Lightbulb, Lock,
  Map as MapIcon, Music2, Navigation, Pause, Play, RotateCcw, Settings2, Smartphone, Sparkles,
  Star, Sun, Triangle, Undo2, Users, Volume2, X, Zap, Wind,
} from 'lucide'
import { blockers, COLORS, DIRECTIONS, DISTRICTS, findHint, getLevel, initialState, LEVELS, move, restore } from './game.js'
import { AVATARS, cleared, nextLevel, readData, writeData } from './storage.js'
import { Sound } from './sound.js'
import './style.css'

const icons = {
  bus: Bus, play: Play, map: MapIcon, star: Star, cloud: Cloud, zap: Zap, settings: Settings2,
  chevron: ChevronDown, left: ChevronLeft, right: ChevronRight, pause: Pause, close: X,
  lock: Lock, check: Check, 'flower-2': Flower2, sun: Sun, sparkles: Sparkles, heart: Heart,
  diamond: Diamond, circle: Circle, users: Users, help: Lightbulb, undo: Undo2,
  reset: RotateCcw, home: House, volume: Volume2, music: Music2, wind: Wind, phone: Smartphone,
  grid: Grid2X2, navigation: Navigation, 0: ArrowUp, 1: ArrowRight, 2: ArrowDown, 3: ArrowLeft,
  triangle: Triangle,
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
const data = readData()
const profile = () => data.profiles[data.active]
const sound = new Sound(() => profile().settings)
let page = 'home'
let world
let round
let busy = false
let hintId = null
let blockedIds = []
let feedback = ''
let modal
let settingsReturn
let renderId = 0
let noticeTimer
let focusBeforeDialog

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

function brand() {
  return '<button class="brand" data-action="home" type="button" aria-label="Haltestelle Hui! Hauptmenü">' +
    '<span class="brand-logo">' + icon('bus', 24) + '</span><span>Haltestelle <b>Hui!</b></span></button>'
}

function header() {
  return '<header class="topbar">' + brand() + '<div class="top-actions">' +
    '<button class="profile-button" type="button" data-action="profiles" aria-label="Profile wechseln. Aktiv: ' + escape(profile().name) + '">' +
    avatar(data.active) + '<span>' + escape(profile().name) + '</span>' + icon('chevron', 17) + '</button>' +
    iconControl('settings', 'Einstellungen', 'settings') + '</div></header>'
}

function stars(score, size = 17) {
  return '<span class="stars" aria-label="' + score + ' von 3 Sternen">' +
    [1, 2, 3].map(i => icon('star', size, i <= score ? 'filled-star' : 'empty-star')).join('') + '</span>'
}

function home() {
  const player = profile()
  const count = cleared(player)
  const active = player.run
  const label = active?.moves.length ? 'Weiterspielen' : count > 0 ? 'Nächste Fahrt' : 'Losspielen'
  return header() + '<main class="home-stage"><article class="home-copy">' +
    '<div class="game-kind"><span></span> DEIN 3D-BUS-PUZZLE</div>' +
    '<h1>Haltestelle<br><em>Hui<span>!</span></em>' + icon('sparkles', 45, 'title-sparkle') + '</h1>' +
    '<p>Schick die bunten Busse los und bring alle Fahrgäste ans Ziel.</p>' +
    '<div class="home-buttons">' + control('play', label, 'play', 'primary') +
    control('levels', 'Level wählen', 'grid') + '</div>' +
    '<div class="home-progress">' + icon('star', 19) + '<span><strong>' + count +
    ' von 20</strong> Leveln geschafft</span><div class="mini-progress" aria-hidden="true"><i style="width:' + (count * 5) +
    '%"></i></div></div></article>' +
    '<div class="hero" aria-label="Ein bunter 3D-Busbahnhof mit Bussen, Bäumen und Fahrgästen">' +
    '<div class="hero-ring ring-outer"></div><div class="hero-ring ring-inner"></div>' +
    '<span class="hero-glint glint-one">✦</span><span class="hero-glint glint-two">✦</span><span class="hero-glint glint-three">✧</span>' +
    '<div id="world" class="world hero-world"></div><div class="hero-location">' + icon('flower-2', 16) +
    '<span>Blumenpark</span></div></div></main>' +
    '<footer class="home-footer"><button type="button" data-action="install">' + icon('phone', 16) + ' Auf dem iPhone installieren</button>' +
    '<button type="button" data-action="rules">' + icon('help', 16) + ' So geht’s</button></footer>'
}

function levelMap() {
  const player = profile()
  const next = nextLevel(player)
  const groups = DISTRICTS.map((district, i) => {
    const cards = LEVELS.slice(i * 5, i * 5 + 5).map(level => {
      const score = player.stars[level.id]
      const locked = level.id > next
      const status = score ? 'Geschafft' : locked ? 'Gesperrt' : 'Spielbereit'
      return '<button class="level-card' + (!score && !locked ? ' current' : '') + '" data-action="level" data-id="' + level.id +
        '" type="button" aria-label="Level ' + level.id + ', ' + level.name + ', ' + status + '"' + (locked ? ' disabled' : '') + '>' +
        '<span class="level-number">' + level.id + '</span><strong>' + level.name + '</strong>' +
        (score ? stars(score, 13) : '<span class="level-card-state">' + icon(locked ? 'lock' : 'play', 15) + ' ' + status + '</span>') + '</button>'
    }).join('')
    return '<section class="district" style="--district:' + district.color + ';--district-ink:' + district.ink + '"><h2>' +
      '<span>' + icon(district.icon, 23) + '</span>' + district.name + '</h2><div class="level-grid">' + cards + '</div></section>'
  }).join('')
  return header() + '<main class="level-stage">' + control('home', 'Hauptmenü', 'left', 'quiet') +
    '<div class="map-title"><div><h1>Level wählen</h1><p>Schließe eine Fahrt ab, um die nächste freizuschalten.</p></div>' +
    '<span class="map-score">' + icon('star', 19) + ' ' + cleared(player) + ' / 20</span></div>' + groups + '</main>'
}

function gameScreen() {
  const district = DISTRICTS[round.level.district]
  return '<main class="play-stage" style="--district:' + district.color + ';--district-ink:' + district.ink + '">' +
    '<header class="game-head">' + iconControl('game-levels', 'Levelübersicht', 'grid') +
    '<div class="game-heading"><p>' + icon(district.icon, 14) + ' Level ' + round.level.id + ' · ' + district.name + '</p>' +
    '<h1>' + round.level.name + '</h1></div>' + iconControl('pause', 'Pause', 'pause') + '</header>' +
    '<div id="game-status" class="game-status"></div>' +
    '<section class="field" aria-label="3D-Busbahnhof">' +
    '<div id="world" class="world"></div><div class="field-legend"><span>Warteschlange</span><span>Busbahnhof</span></div>' +
    '<div id="board" class="board" aria-label="Busse und freie Bahnsteige"></div>' +
    '<div id="field-note" class="field-note" role="status"></div></section>' +
    '<div class="game-foot"><div class="game-help">' + icon('navigation', 19) + '<span>Tippe einen Bus an.</span></div>' +
    '<div class="tools"><button data-action="undo" type="button" class="tool">' + icon('undo', 20) + '<span>Zurück</span></button>' +
    '<button data-action="hint" type="button" class="tool hint-tool">' + icon('help', 20) + '<span>Tipp</span></button></div></div></main>'
}

function mount(nextPage) {
  page = nextPage
  const id = ++renderId
  world?.destroy()
  world = undefined
  document.body.dataset.page = page
  document.body.classList.toggle('reduced', profile().settings.reduced)
  screen.innerHTML = page === 'home' ? home() : page === 'levels' ? levelMap() : gameScreen()
  if (page === 'levels') {
    window.scrollTo(0, 0)
    return
  }
  if (page === 'game') updateGame()
  const host = document.querySelector('#world')
  import('./world.js').then(async ({ loadModels, World }) => {
    const models = await loadModels()
    if (id !== renderId) return
    world = new World(host, models, {
      level: page === 'game' ? round.level : undefined,
      state: round?.state,
      reduceMotion: profile().settings.reduced,
      showSymbols: profile().settings.symbols,
      onFrame: view => { if (page === 'game') positionBoard(view) },
    })
  }).catch(() => {
    if (id !== renderId) return
    host.classList.add('graphics-lost')
    if (page === 'home') host.insertAdjacentHTML('beforeend', '<div class="hero-fallback">' + icon('bus', 165) + '</div>')
  })
}

function gameText() {
  if (feedback) return feedback
  if (round.level.id === 1 && round.moves.length < 2) {
    return round.moves.length === 0 ? 'Findest du den korallfarbenen Bus mit dem Herz?' : 'Schau, welche Farbe vorne wartet.'
  }
  return 'Folge den Pfeilen auf den Busdächern.'
}

function updateGame() {
  if (page !== 'game') return
  const { level, state } = round
  const nextColor = COLORS[level.queue[state.cursor]]
  const status = document.querySelector('#game-status')
  status.innerHTML = '<div><span class="status-label">Als Nächstes</span>' +
    (nextColor ? '<strong class="next-color" style="--ink:' + nextColor.dark + ';--light:' + nextColor.light + '">' +
      (profile().settings.symbols ? icon(nextColor.mark, 16) : '<i style="background:' + nextColor.hex + '"></i>') + nextColor.name + '</strong>'
      : '<strong class="next-color all-aboard">' + icon('check', 16) + ' Alle an Bord!</strong>') +
    '</div><div class="passenger-progress"><strong>' + state.cursor + '<span> / ' + level.queue.length +
    '</span></strong><span>eingestiegen</span><div class="mini-progress" aria-hidden="true"><i style="width:' +
    state.cursor / level.queue.length * 100 + '%"></i></div></div>'

  const remaining = level.buses.filter(bus => state.mask & (1 << bus.id))
  const board = document.querySelector('#board')
  board.innerHTML = remaining.map(bus => {
    const color = COLORS[bus.color]
    return '<button type="button" data-action="bus" data-bus="' + bus.id +
      '" class="bus-target' + (hintId === bus.id ? ' hinted' : '') + (blockedIds.includes(bus.id) ? ' blocked' : '') +
      '" style="--bus-color:' + color.hex + ';--bus-ink:' + color.dark + '" aria-label="' + color.name + ', ' + bus.seats +
      ' Plätze, Richtung ' + DIRECTIONS[bus.direction].name + ', Bus ' + (bus.id + 1) + '">' +
      '<span class="bus-fallback">' + icon(bus.direction, 19) +
      (profile().settings.symbols ? icon(color.mark, 13) : '') + '</span></button>'
  }).join('') + state.parked.map((bus, index) => {
    const item = level.buses[bus?.id]
    const color = COLORS[item?.color]
    return '<span class="slot-label' + (bus ? ' occupied' : '') + '" data-slot="' + index + '" aria-label="' +
      (bus ? color.name + ': ' + bus.left + ' freie Sitze' : 'Freier Bahnsteig ' + (index + 1)) +
      '" style="' + (color ? '--slot:' + color.light + ';--slot-ink:' + color.dark : '') + '">' +
      (bus ? bus.left : index + 1) + '</span>'
  }).join('')
  positionBoard(world)
  document.querySelector('#field-note').textContent = gameText()
  document.querySelector('[data-action="undo"]').disabled = busy || !round.moves.length
  document.querySelector('[data-action="hint"]').disabled = busy || state.result !== 'playing'
  document.querySelector('[data-action="pause"]').disabled = busy
  document.querySelector('[data-action="game-levels"]').disabled = busy
}

const toPercent = number => number + '%'

function positionBoard(view) {
  const board = document.querySelector('#board')
  if (!board || page !== 'game') return
  const { level } = round
  board.classList.toggle('projected', !!view)
  for (const button of board.querySelectorAll('[data-bus]')) {
    const bus = level.buses[+button.dataset.bus]
    const step = DIRECTIONS[bus.direction]
    const back = (bus.length - 1) / 2
    const pos = view?.busBox(bus) || {
      x: 9 + (bus.x - step.x * back + .5) * 82 / level.width,
      y: 31 + (bus.y - step.y * back + .5) * 62 / level.height,
      width: (step.x ? bus.length : 1) * 78 / level.width,
      height: (step.y ? bus.length : 1) * 57 / level.height,
    }
    button.style.left = toPercent(pos.x)
    button.style.top = toPercent(pos.y)
    button.style.width = toPercent(pos.width)
    button.style.height = toPercent(pos.height)
  }
  for (const slot of board.querySelectorAll('[data-slot]')) {
    const index = +slot.dataset.slot
    const point = view?.slotPoint(index)
    if (point) point.z += .80
    const pos = point ? view.project(point) : { x: 50 + (index - (level.slots - 1) / 2) * 16, y: 27 }
    slot.style.left = toPercent(pos.x)
    slot.style.top = toPercent(pos.y)
  }
}

function begin(id, resume = false) {
  if (id < 1 || id > nextLevel(profile())) return
  const level = getLevel(id)
  const player = profile()
  const run = resume && player.run?.id === id ? player.run : { id, moves: [], helps: 0 }
  const history = restore(level, run.moves)
  round = { level, state: history.at(-1), moves: [...run.moves], history, helps: run.helps }
  busy = false
  feedback = ''
  hintId = null
  blockedIds = []
  persistRound()
  closeDialog()
  mount('game')
  if (round.state.result === 'lost') openDialog('lost')
}

function persistRound() {
  const player = profile()
  const { level, state, helps, moves } = round
  if (state.result === 'won') {
    const score = helps === 0 ? 3 : helps <= 2 ? 2 : 1
    player.stars[level.id] = Math.max(player.stars[level.id] || 0, score)
    round.score = score
    player.run = null
  } else player.run = { id: level.id, moves: [...moves], helps }
  save()
}

async function sendBus(id) {
  if (busy || modal || round.state.result !== 'playing') return
  const current = round
  const { level, state } = current
  const bus = level.buses[id]
  const result = move(level, state, id)
  hintId = null
  if (result.reason === 'blocked') {
    sound.play('blocked')
    feedback = 'Da steht noch ein Bus im Weg.'
    blockedIds = [id, ...result.blocked]
    busy = true
    updateGame()
    try {
      await world?.bump(bus)
    } finally {
      busy = false
      blockedIds = []
      updateGame()
    }
    return
  }
  if (!result.state) return
  busy = true
  blockedIds = []
  feedback = 'Der Bus fährt zum Bahnsteig …'
  sound.play('drive')
  updateGame()
  try {
    await world?.slide(bus, result)
  } finally {
    if (round === current && page === 'game') {
      current.state = result.state
      current.moves.push(id)
      current.history.push(result.state)
      persistRound()
      busy = false
      world?.updateState(result.state)
      feedback = result.boarded.length ? result.boarded.length + ' Fahrgäste sind eingestiegen!' : 'Der Bus wartet auf seine Fahrgäste.'
      updateGame()
      if (result.state.result === 'won') {
        sound.play('win')
        openDialog('won')
      } else if (result.state.result === 'lost') {
        sound.play('blocked')
        openDialog('lost')
      } else if (result.boarded.length) sound.play('board')
    }
  }
}

function undo() {
  if (busy || round.moves.length === 0) return
  round.moves.pop()
  round.history.pop()
  round.state = round.history.at(-1) || initialState(round.level)
  round.helps++
  hintId = null
  blockedIds = []
  feedback = 'Der letzte Bus ist wieder auf dem Parkplatz.'
  persistRound()
  closeDialog()
  world?.updateState(round.state)
  updateGame()
}

function findNext() {
  if (busy || round.state.result !== 'playing') return
  hintId = findHint(round.level, round.state)
  blockedIds = []
  if (hintId === null) feedback = 'Ein Schritt zurück kann helfen.'
  else {
    round.helps++
    const bus = round.level.buses[hintId]
    const waits = bus.color !== round.level.queue[round.state.cursor]
    feedback = waits ? 'Dieser Bus macht Platz für die nächste Fahrt.' : 'Dieser Bus passt zur Warteschlange.'
    persistRound()
  }
  sound.play('hint')
  updateGame()
}

const preferenceRows = [
  ['sounds', 'Spielgeräusche', 'Busse, Tipps und Jingles', 'volume'],
  ['music', 'Musik', 'Eine leise Melodie zum Spielen', 'music'],
  ['symbols', 'Symbole auf Bussen', 'Farben zusätzlich an Formen erkennen', 'diamond'],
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
        '" value="' + escape(player.name) + '" autocomplete="off"><small>' + cleared(player) + ' / 20 Level</small></div>' +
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
  if (type === 'pause') {
    return titleBlock('Pause', 'Deine Fahrt wartet auf dich.', 'pause') + '<div class="dialog-buttons">' +
      control('resume', 'Weiterfahren', 'play', 'primary') + control('restart', 'Neu starten', 'reset') +
      control('settings', 'Einstellungen', 'settings') + control('home', 'Hauptmenü', 'home', 'quiet') + '</div>'
  }
  if (type === 'lost') {
    return titleBlock('Kleiner Stau!', 'Die Bahnsteige sind voll. Gehe einen Zug zurück und probiere einen anderen Bus.', 'bus', 'peach') +
      '<div class="dialog-buttons">' + control('undo', 'Zug zurück', 'undo', 'primary') +
      control('restart', 'Neu starten', 'reset') + control('levels', 'Levelübersicht', 'grid', 'quiet') + '</div>'
  }
  if (type === 'won') {
    const last = round.level.id === LEVELS.length
    return titleBlock(last ? 'Alle Level geschafft!' : 'Hui, alle an Bord!', last ? 'Du hast die große Hui-Parade gemeistert.' :
      'Du hast alle Fahrgäste in die richtigen Busse gebracht.', 'sparkles', 'gold') +
      '<div class="big-stars">' + stars(round.score, 40) + '</div><div class="dialog-buttons">' +
      (last ? control('levels', 'Levelübersicht', 'grid', 'primary') : control('next', 'Nächstes Level', 'play', 'primary')) +
      control('restart', 'Noch einmal', 'reset') + (!last ? control('levels', 'Levelübersicht', 'grid', 'quiet') : '') + '</div>'
  }
  if (type === 'install') {
    return titleBlock('Auf dem iPhone spielen', 'So kommt Haltestelle Hui! auf deinen Home-Bildschirm.', 'phone') +
      '<ol class="dialog-steps"><li>Öffne das Spiel in Safari.</li><li>Tippe auf <strong>Teilen</strong> und dann auf <strong>Zum Home-Bildschirm</strong>.</li>' +
      '<li>Aktiviere bei Bedarf <strong>Als Web-App öffnen</strong> und tippe auf <strong>Hinzufügen</strong>.</li></ol>'
  }
  return titleBlock('So geht’s', 'Alle Fahrgäste sollen mitfahren.', 'help', 'gold') +
    '<ol class="dialog-steps"><li>Schau, welche Farbe vorne in der Schlange wartet.</li>' +
    '<li>Tippe auf einen Bus mit freier Ausfahrt. Der Dachpfeil zeigt seine Fahrtrichtung.</li>' +
    '<li>Die Fahrgäste steigen der Reihe nach farblich passend ein. Volle Busse fahren ab und geben den Bahnsteig frei.</li>' +
    '<li>Bei einem Stau kannst du Züge zurücknehmen. Es gibt kein Zeitlimit.</li></ol>'
}

function openDialog(type) {
  if (!dialog.open) focusBeforeDialog = document.activeElement
  modal = type
  dialog.innerHTML = '<div class="dialog-panel" aria-labelledby="dialog-title">' +
    iconControl('close', 'Schließen', 'close', 'autofocus') + dialogContent(type) + '</div>'
  dialog.setAttribute('aria-labelledby', 'dialog-title')
  if (!dialog.open) dialog.showModal()
  else dialog.querySelector('[autofocus]').focus()
  sound.paused = type === 'pause' || type === 'settings' && page === 'game'
  sound.sync()
}

function closeDialog() {
  if (dialog.open) dialog.close()
  modal = undefined
  sound.paused = false
  sound.sync()
  if (focusBeforeDialog?.isConnected) focusBeforeDialog.focus({ preventScroll: true })
}

function dismiss() {
  if (modal === 'settings' && settingsReturn === 'pause') {
    settingsReturn = undefined
    openDialog('pause')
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
    sound.unlock()
    const settings = profile().settings
    settings[target.dataset.setting] = target.checked
    save()
    sound.play('click')
    sound.sync()
    if (target.dataset.setting === 'symbols' || target.dataset.setting === 'reduced') mount(page)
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

app.addEventListener('click', event => {
  const button = event.target.closest('[data-action]')
  if (!button || button.disabled) return
  const action = button.dataset.action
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
      if (busy) break
      closeDialog()
      mount('levels')
      break
    case 'level':
      begin(+button.dataset.id, true)
      break
    case 'pause':
      if (!busy) openDialog('pause')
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
      findNext()
      break
    case 'bus':
      sendBus(+button.dataset.bus)
      break
  }
})

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !modal && page === 'game' && !busy && round.state.result === 'playing') openDialog('pause')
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

import { RING_SIZE } from './walkway.js'

export const COLORS = [
  { name: 'Koralle', hex: '#e92962', dark: '#a82c56', light: '#ffe0e7', mark: 'heart' },
  { name: 'Gelb', hex: '#ffc415', dark: '#89541a', light: '#fff1c5', mark: 'star' },
  { name: 'Türkis', hex: '#00ac9b', dark: '#136d65', light: '#d1f6e9', mark: 'diamond' },
  { name: 'Blau', hex: '#1769e9', dark: '#2855af', light: '#dbeaff', mark: 'circle' },
  { name: 'Lila', hex: '#8a5ae4', dark: '#5e35a7', light: '#ece2ff', mark: 'flower-2' },
  { name: 'Orange', hex: '#f47a41', dark: '#9e4720', light: '#ffe6d6', mark: 'sun' },
  { name: 'Grün', hex: '#7cb84d', dark: '#466329', light: '#e7f6d5', mark: 'triangle' },
  { name: 'Pink', hex: '#ec78b7', dark: '#a33774', light: '#ffdef2', mark: 'asterisk' },
  { name: 'Braun', hex: '#a4683e', dark: '#63402b', light: '#f3dbc3', mark: 'hexagon' },
  { name: 'Dunkelblau', hex: '#343f91', dark: '#202554', light: '#e1e5ff', mark: 'moon' },
  { name: 'Creme', hex: '#f3deb1', dark: '#8a6952', light: '#fff6df', mark: 'square' },
]

export const COLOR_GLYPHS = ['♥', '★', '◆', '●', '✿', '☀', '▲', '✱', '⬢', '☾', '■']

export const DIRECTIONS = [
  { x: 0, y: -1, name: 'oben', rotation: 0 },
  { x: 1, y: 0, name: 'rechts', rotation: -Math.PI / 2 },
  { x: 0, y: 1, name: 'unten', rotation: Math.PI },
  { x: -1, y: 0, name: 'links', rotation: Math.PI / 2 },
]

export const DISTRICTS = [
  { name: 'Blumenpark', icon: 'flower-2', color: '#d5f4d7', ink: '#247154', turf: '#9fdf9a', road: '#8287a2' },
  { name: 'Sonnenbucht', icon: 'sun', color: '#fff0c5', ink: '#916021', turf: '#f2d7a1', road: '#85879a' },
  { name: 'Wolkenviertel', icon: 'cloud', color: '#dfeaff', ink: '#4c61a1', turf: '#a6dcca', road: '#777fa7' },
  { name: 'Sterneninsel', icon: 'sparkles', color: '#ede2ff', ink: '#7253a1', turf: '#bcb6e9', road: '#73739a' },
]

// Vehicle counts, board dimensions, colours, platforms and largest queue group.
const originalPlans = [
  ['Erste Fahrt',      5,  6, 6, 3, 4, 1],
  ['Kleine Runde',     6,  6, 6, 3, 4, 2],
  ['Links und rechts', 7,  6, 6, 3, 4, 2],
  ['Bunte Gasse',      8,  6, 7, 4, 4, 2],
  ['Parkparade',       9,  6, 7, 4, 4, 3],
  ['Bucht in Sicht',  10,  7, 7, 4, 4, 3],
  ['Eis am Hafen',    11,  7, 7, 5, 4, 3],
  ['Auf zwei Spuren', 12,  7, 7, 5, 4, 3],
  ['Sonnenstau',      13,  7, 7, 5, 3, 3],
  ['Hafentag',        14,  7, 8, 5, 3, 3],
  ['Über den Dächern',15,  7, 8, 5, 3, 3],
  ['Wolkenkreuzung',  16,  8, 8, 6, 3, 3],
  ['Dicke Brummer',   17,  8, 8, 6, 3, 3],
  ['Viele Wege',      18,  8, 8, 6, 3, 3],
  ['Wolkenwirbel',    19,  8, 8, 6, 3, 3],
  ['Inselverkehr',    20,  8, 8, 6, 3, 3],
  ['Blick aufs Meer', 21,  8, 9, 7, 3, 3],
  ['Glitzerstau',     22,  8, 9, 7, 3, 3],
  ['Großer Fahrplan', 23,  9, 9, 7, 3, 3],
  ['Hui-Parade',      24,  9, 9, 7, 3, 3],
]

export const VEHICLES = {
  car: { name: 'Kleinwagen', seats: 8, cells: 2, length: 1.62, width: .80, height: .55 },
  van: { name: 'Kleinbus', seats: 16, cells: 2, length: 1.91, width: .86, height: .65 },
  bus: { name: 'Stadtbus', seats: 28, cells: 3, length: 2.87, width: .90, height: .72 },
}

export const CURRENT_LAYOUT = 4
const expandedPlans = [
  [11, 7, 8, 3, 5, 1], [16, 8, 9, 4, 5, 2], [20, 9, 9, 4, 5, 2],
  [21, 9, 9, 4, 5, 2], [22, 9, 9, 5, 4, 2],
  [23, 9, 9, 5, 4, 2], [24, 9, 10, 5, 4, 3], [25, 9, 10, 5, 4, 3],
  [26, 9, 10, 5, 4, 3], [27, 9, 10, 5, 4, 3],
  [28, 9, 10, 6, 4, 3], [29, 10, 10, 6, 4, 3], [30, 10, 10, 6, 4, 3],
  [31, 10, 10, 6, 4, 3], [32, 10, 11, 6, 4, 3],
  [33, 10, 11, 7, 4, 3], [34, 10, 11, 7, 4, 3], [35, 10, 12, 7, 4, 3],
  [36, 10, 12, 7, 4, 3], [38, 10, 12, 7, 4, 3],
]

function describeLevel([name, count, width, height, colors, slots, batch], index, layout) {
  return { id: index + 1, name, count, width, height, colors, slots, batch, layout, district: Math.floor(index / 5) }
}

const originalLevels = originalPlans.map((plan, i) => describeLevel(plan, i, 1))
const expandedLevels = expandedPlans.map((plan, i) => describeLevel([originalPlans[i][0], ...plan], i, 2))
const colorsByLevel = [6, 6, 7, 7, 7, 8, 8, 8, 8, 9, 9, 9, 9, 10, 10, 10, 10, 11, 11, 11]
const challengeLevels = expandedLevels.map((level, i) => ({ ...level, colors: colorsByLevel[i], layout: 3 }))
export const LEVELS = challengeLevels.map((level, i) => ({ ...level,
  count: 34 + i, width: i < 11 ? 14 : 15, height: i < 5 ? 14 : i < 14 ? 15 : 16,
  colors: Math.max(8, level.colors), layout: CURRENT_LAYOUT,
}))

function vehicleOrder(level) {
  const typePattern = ['van', 'car', 'bus', 'van', 'car', 'van', 'bus', 'bus', 'van', 'car']
  return Array.from({ length: level.count }, (_, index) => typePattern[index % typePattern.length])
}

function randomWith(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const shuffled = (list, random) => {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function placement(level, x, y, direction, length) {
  const step = DIRECTIONS[direction]
  const inside = (col, row) => col >= 0 && col < level.width && row >= 0 && row < level.height
  const cells = []
  const travel = []
  for (let i = 0; i < length; i++) {
    const col = x - i * step.x
    const row = y - i * step.y
    if (!inside(col, row)) return null
    cells.push(row * level.width + col)
  }
  for (let i = 1; inside(x + i * step.x, y + i * step.y); i++) {
    travel.push((y + i * step.y) * level.width + x + i * step.x)
  }
  return { x, y, direction, length, cells, travel }
}

function candidateBuses(level) {
  const options = { 2: [], 3: [] }
  for (const length of [2, 3]) {
    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        for (let direction = 0; direction < 4; direction++) {
          const bus = placement(level, x, y, direction, length)
          if (bus) options[length].push(bus)
        }
      }
    }
  }
  return options
}

function buildParkingLot(level, random, types) {
  const options = candidateBuses(level)
  const targetLong = Math.floor(Math.max(0, level.id - 2) / 2)
  for (let attempt = 0; attempt < 90; attempt++) {
    const ordered = []
    const occupied = new Set()
    const waitingRoutes = new Set()
    const dense = level.layout === CURRENT_LAYOUT
    const pockets = [[.19, .19], [.51, .26], [.82, .17], [.24, .52], [.68, .53], [.17, .83], [.57, .81], [.84, .84]]
    for (let index = level.count - 1; index >= 0; index--) {
      const long = types ? VEHICLES[types[index]].cells === 3
        : targetLong > 0 && (index * targetLong % level.count) + targetLong >= level.count
      let choice
      let high = -Infinity
      for (const candidate of options[long ? 3 : 2]) {
        if (candidate.cells.some(cell => occupied.has(cell)) || candidate.travel.some(cell => occupied.has(cell))) continue
        const blocks = candidate.cells.filter(cell => waitingRoutes.has(cell)).length
        const middle = Math.min(candidate.x, candidate.y, level.width - 1 - candidate.x, level.height - 1 - candidate.y)
        const pressure = dense ? 1.6 + level.id / 18 : types ? .18 + level.id / 15 : .5 + level.id / 16
        const dx = DIRECTIONS[candidate.direction].x * (candidate.length - 1) / 2
        const dy = DIRECTIONS[candidate.direction].y * (candidate.length - 1) / 2
        const cluster = dense ? Math.min(...pockets.map(([x, y]) =>
          Math.hypot((candidate.x - dx) / (level.width - 1) - x, (candidate.y - dy) / (level.height - 1) - y))) : 0
        const score = 4 * random() + blocks * pressure + middle * .15 + candidate.travel.length * .10 - cluster * 10
        if (score > high) {
          high = score
          choice = candidate
        }
      }
      if (!choice) break
      ordered.unshift(choice)
      choice.cells.forEach(cell => occupied.add(cell))
      choice.travel.forEach(cell => waitingRoutes.add(cell))
    }
    if (ordered.length === level.count) return ordered
  }
  throw new Error('Kein gültiger Parkplatz für Level ' + level.id)
}

function challengePuzzle(level) {
  const types = vehicleOrder(level)
  const total = types.reduce((sum, type) => sum + VEHICLES[type].seats, 0)
  let parking
  let delayed
  let random
  for (let attempt = 0; attempt < 90; attempt++) {
    random = randomWith(16414 + level.id * 53271 + attempt * 8191 + (level.layout === CURRENT_LAYOUT ? 27001 : 0))
    parking = buildParkingLot(level, random, types)
    const across = parking.filter(bus => DIRECTIONS[bus.direction].x).length
    if (Math.min(across, parking.length - across) < 3) continue
    if (level.layout === CURRENT_LAYOUT) {
      const sections = new Set(parking.map(({ x, y }) => Math.floor(y * 3 / level.height) * 3 + Math.floor(x * 3 / level.width)))
      if ([0, 2, 6, 8].some(section => !sections.has(section))) continue
    }
    const occupied = new Set(parking.flatMap(bus => bus.cells))
    const exits = parking.flatMap((bus, id) => !bus.travel.some(cell => occupied.has(cell)) ? [id] : [])
    if (level.layout === CURRENT_LAYOUT && exits.length > Math.max(8, Math.ceil(level.count * .26) - Math.floor(level.id / 7))) continue
    delayed = exits.filter(id => id >= 5).slice(-3)
    const delayedSeats = delayed.reduce((sum, id) => sum + VEHICLES[types[id]].seats, 0)
    if (delayed.length === 3 && total - delayedSeats >= RING_SIZE) break
    delayed = null
  }
  if (!delayed) throw new Error('Kein gültiger Fahrplan für Level ' + level.id)

  const earlyColors = Array.from({ length: level.colors - delayed.length }, (_, color) => color)
  const delayedColors = Array.from({ length: delayed.length }, (_, i) => earlyColors.length + i)
  const regularPassengers = []
  const waves = []
  let regular = 0
  let colors = earlyColors
  const buses = parking.map((spot, id) => {
    const type = types[id]
    const seats = VEHICLES[type].seats
    const late = delayed.indexOf(id)
    let color
    if (late >= 0) {
      color = delayedColors[late]
      waves.push({ color, seats: seats - 4 })
    } else {
      if (regular > 0 && regular % earlyColors.length === 0) colors = shuffled(earlyColors, random)
      color = colors[regular++ % earlyColors.length]
      regularPassengers.push(...Array(seats).fill(color))
    }
    return { ...spot, id, color, type, seats }
  })
  const queue = regularPassengers.splice(0, RING_SIZE)
  // A few riders for each late bus are already visible. Parking all three before
  // freeing space in the ring leaves too few matching riders to fill any of them.
  for (let i = 0; i < 12; i++) queue.splice(5 + i * 8, 0, delayedColors[i % delayedColors.length])
  for (const { color, seats } of waves) queue.push(...Array(seats).fill(color))
  queue.push(...regularPassengers)
  return { ...level, buses, queue }
}

function makePuzzle(level) {
  if (level.layout >= 3) return challengePuzzle(level)
  const expanded = level.layout === 2
  const types = expanded ? vehicleOrder(level) : null
  const random = randomWith(7313 + level.id * 53271 + (expanded ? 9101 : 0))
  const layout = !expanded && level.id === 1
    ? [[1, 1, 0], [4, 2, 1], [1, 4, 3], [3, 4, 2], [4, 3, 0]].map(([x, y, dir]) => placement(level, x, y, dir, 2))
    : buildParkingLot(level, random, types)
  const buses = []
  const queue = []
  let lastColor = -1
  for (let index = 0; index < level.count;) {
    const groupSize = Math.min(level.count - index, index === 0 && level.id <= 5 ? 1 : level.batch)
    const colors = shuffled(Array.from({ length: level.colors }, (_, i) => i), random)
    if (!expanded && level.id === 1) colors[0] = [0, 1, 2, 1, 2][index]
    else if (expanded && level.id === 1 && index === 0) colors[0] = 0
    else if (colors[0] === lastColor) colors.push(colors.shift())
    const batch = layout.slice(index, index + groupSize).map((bus, i) => {
      const type = types?.[index + i] ?? 'bus'
      return { ...bus, id: index + i, color: colors[i], type, seats: expanded ? VEHICLES[type].seats : bus.length === 3 ? 6 : 4 }
    })
    buses.push(...batch)
    const gate = batch.at(-1)
    const others = shuffled(batch.slice(0, -1), random)
    const enqueue = (bus, count) => queue.push(...Array(count).fill(bus.color))
    if (others.length && level.id >= 7) {
      const split = bus => expanded ? Math.floor(bus.seats / 2) : 2
      enqueue(gate, split(gate))
      for (const bus of others) enqueue(bus, split(bus))
      enqueue(gate, gate.seats - split(gate))
      for (const bus of others) enqueue(bus, bus.seats - split(bus))
    } else {
      enqueue(gate, gate.seats)
      for (const bus of others) enqueue(bus, bus.seats)
    }
    lastColor = queue.at(-1)
    index += groupSize
  }
  return { ...level, buses, queue }
}

const puzzles = new Map()
export function getLevel(id, layout = CURRENT_LAYOUT) {
  const metadata = (layout === 1 ? originalLevels : layout === 2 ? expandedLevels : layout === 3 ? challengeLevels : LEVELS)[id - 1]
  if (!metadata) throw new RangeError('Unbekanntes Level')
  const key = metadata.layout + ':' + id
  if (!puzzles.has(key)) puzzles.set(key, makePuzzle(metadata))
  return puzzles.get(key)
}

const vehicleBit = id => 1n << BigInt(id)
export const onBoard = (state, id) => (state.mask & vehicleBit(id)) !== 0n

export function initialState(level) {
  return { mask: (1n << BigInt(level.count)) - 1n, cursor: 0, parked: Array(level.slots).fill(null), result: 'playing' }
}

export function remaining(level, state) {
  return level.buses.filter(bus => onBoard(state, bus.id))
}

export function blockers(level, state, bus) {
  return remaining(level, state).filter(other => other.id !== bus.id && other.cells.some(cell => bus.travel.includes(cell)))
}

export function move(level, state, id) {
  const bus = level.buses[id]
  if (!bus || state.result !== 'playing' || !onBoard(state, id)) return { reason: 'unavailable' }
  const blocked = blockers(level, state, bus)
  if (blocked.length) return { reason: 'blocked', blocked: blocked.map(other => other.id) }

  const parked = state.parked.map(item => item && { ...item })
  const slot = parked.indexOf(null)
  if (slot === -1) return { reason: 'full' }
  parked[slot] = { id, left: bus.seats }
  let cursor = state.cursor
  const boarded = []
  while (cursor < level.queue.length) {
    const lane = parked.findIndex(item => item && level.buses[item.id].color === level.queue[cursor])
    if (lane === -1) break
    const riding = parked[lane]
    riding.left--
    boarded.push({ id: riding.id, slot: lane, color: level.queue[cursor], full: riding.left === 0 })
    if (riding.left === 0) parked[lane] = null
    cursor++
  }
  const mask = state.mask & ~vehicleBit(id)
  const result = cursor === level.queue.length ? 'won'
    : (parked.every(Boolean) || mask === 0n) ? 'lost' : 'playing'
  return { state: { mask, cursor, parked, result }, slot, boarded }
}

export function restore(level, moves) {
  let state = initialState(level)
  const history = [state]
  for (const id of moves) {
    const next = move(level, state, id).state
    if (!next) break
    state = next
    history.push(state)
  }
  return history
}

export function findHint(level, state, budget = 9000) {
  const seen = new Set()
  function solve(current) {
    if (current.result === 'won') return []
    if (current.result === 'lost' || seen.size >= budget) return null
    const key = [current.mask, current.cursor, ...current.parked.map(item => item ? item.id + '/' + item.left : '-')].join(':')
    if (seen.has(key)) return null
    seen.add(key)
    for (const bus of remaining(level, current)) {
      const next = move(level, current, bus.id).state
      if (!next) continue
      const path = solve(next)
      if (path) return [bus.id, ...path]
    }
    return null
  }
  return solve(state)?.[0] ?? null
}

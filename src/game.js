import { LEGACY_RING_SIZE, RING_SIZE } from './walkway.js'
import { withTravelGroups } from './travel-groups.js'
export { DISTRICTS } from './districts.js'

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
  { x: 1, y: -1, name: 'rechts oben', rotation: -Math.PI / 4 },
  { x: 1, y: 1, name: 'rechts unten', rotation: -Math.PI * .75 },
  { x: -1, y: 1, name: 'links unten', rotation: Math.PI * .75 },
  { x: -1, y: -1, name: 'links oben', rotation: Math.PI / 4 },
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
  shuttle: { name: 'Express-Shuttle', seats: 12, cells: 2, length: 1.79, width: .83, height: .61 },
  articulated: { name: 'Gelenkbus', seats: 36, cells: 4, length: 3.72, width: .89, height: .73 },
}

export const CURRENT_LAYOUT = 6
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
const denseLevels = challengeLevels.map((level, i) => ({ ...level,
  count: 34 + i, width: i < 11 ? 14 : 15, height: i < 5 ? 14 : i < 14 ? 15 : 16,
  colors: Math.max(8, level.colors), layout: 4,
}))
const newNames = [
  'Funkelgang', 'Blaue Ader', 'Unter Tage', 'Prismenkreuzung', 'Die große Druse',
  'Goldener Pfad', 'Blätterwirbel', 'Am Holzsteg', 'Kastanienfahrt', 'Kupferabend',
  'Am Basaltkai', 'Rote Bucht', 'Durch die Glut', 'Kran am Krater', 'Feuer und Wasser',
  'Erste Spur im Schnee', 'Eiskristall', 'Die Polarnacht', 'Grünes Leuchten', 'Letzte Fahrt im Nordlicht',
]
const expertNames = [
  'Das Jadentor', 'Koi-Kreuzung', 'Durch den Bambus', 'Doppelte Runde', 'Gartenmeister',
  'Tor zur Oase', 'Dünenlinien', 'Karawane', 'Zwischen den Palmen', 'Oasenlabyrinth',
  'Erster Takt', 'Zahnradwechsel', 'Doppelpendel', 'Die letzte Weiche', 'Volles Uhrwerk',
  'Tor zum Riff', 'Strömungswechsel', 'Korallenknoten', 'Riffspur', 'Abfahrt aus der Tiefe',
]
// These layouts were checked with the live traffic clock and the planned number of bays.
const seedOffsets = { 4: 24578, 12: 12289, 14: 12289, 17: 12289, 27: 36867, 30: 12289,
  32: 24578, 34: 36867, 36: 49156, 39: 12289, 40: 24578 }
export const LEVELS = [...denseLevels, ...newNames.map((name, i) => ({
  id: i + 21, name, count: 44 + Math.floor(i * .6), width: 15 + Number(i >= 10), height: 16 + Number(i >= 10),
  colors: i < 5 ? 9 : i < 15 ? 10 : 11, district: 4 + Math.floor(i / 5), slots: 4,
})), ...expertNames.map((name, i) => ({
  id: i + 41, name, count: 59 + Math.floor(i * .67), width: 17 + Math.floor(i / 10),
  height: 18 + Math.floor(i / 10), colors: 11, district: 8 + Math.floor(i / 5), slots: 5,
  gateCount: i < 3 ? 1 : i < 14 ? 2 : 3,
}))].map(level => ({ ...level, layout: CURRENT_LAYOUT, ringSize: RING_SIZE,
  plannedPlaces: level.id < 26 ? 3 : level.id < 36 ? 4 : level.id < 41 ? 5 : level.id < 51 ? 6 : 7 }))

export const MYSTERY_INK = { name: 'Verdecktes Fahrzeug', hex: '#292a37', dark: '#141520', light: '#c1accb', mark: 'help' }
export const MYSTERY_COLOR = COLORS.length

export const busSections = bus => bus.sections ?? [{ color: bus.color, seats: bus.seats }]
export const gateLabel = index => String.fromCharCode(65 + index)

export function closedGate(level, state, bus) {
  return level.gates?.find(gate => !((state.openedGates ?? 0) & (1 << gate.id)) && bus.travel.includes(gate.cell))
}

function vehicleOrder(level) {
  const typePattern = ['van', 'car', 'bus', 'van', 'car', 'van', 'bus', 'bus', 'van', 'car']
  if (level.layout === CURRENT_LAYOUT && level.id > 20) {
    typePattern[3] = 'shuttle'
    typePattern[6] = level.id >= 27 ? 'articulated' : 'shuttle'
  }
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

export function placement(level, x, y, direction, length) {
  const step = DIRECTIONS[direction]
  const inside = (col, row) => col >= 0 && col < level.width && row >= 0 && row < level.height
  const cells = []
  const travel = []
  const diagonal = Boolean(step.x && step.y)
  for (let i = 0; i < length; i++) {
    const col = x - i * step.x
    const row = y - i * step.y
    if (!inside(col, row)) return null
    cells.push(row * level.width + col)
    // Reserve both corners between successive diagonal cells.
    if (diagonal && i) cells.push(row * level.width + col + step.x, (row + step.y) * level.width + col)
  }
  for (let i = 1; inside(x + i * step.x, y + i * step.y); i++) {
    const col = x + i * step.x
    const row = y + i * step.y
    travel.push(row * level.width + col)
    if (diagonal) travel.push(row * level.width + col - step.x, (row - step.y) * level.width + col)
  }
  return { x, y, direction, length, cells, travel }
}

const parkingClusters = [[.19, .19], [.51, .26], [.82, .17], [.24, .52], [.68, .53], [.17, .83], [.57, .81], [.84, .84]]

function candidateBuses(level) {
  const options = { 2: [], 3: [], 4: [] }
  const current = level.layout === CURRENT_LAYOUT
  for (const length of current && level.id >= 27 ? [2, 3, 4] : [2, 3]) {
    for (let y = 0; y < level.height; y++) {
      for (let x = 0; x < level.width; x++) {
        for (let direction = 0; direction < (current && level.id >= 6 && length < 4 ? 8 : 4); direction++) {
          const bus = placement(level, x, y, direction, length)
          if (!bus) continue
          const { x: dx, y: dy } = DIRECTIONS[direction]
          const back = (bus.length - 1) / 2
          const cluster = level.layout >= 4 ? Math.min(...parkingClusters.map(([cx, cy]) =>
            Math.hypot((x - dx * back) / (level.width - 1) - cx, (y - dy * back) / (level.height - 1) - cy))) : 0
          const middle = Math.min(x, y, level.width - 1 - x, level.height - 1 - y)
          options[length].push({ bus, cluster, middle })
        }
      }
    }
  }
  return options
}

function buildParkingLot(level, random, types, options = candidateBuses(level)) {
  const targetLong = Math.floor(Math.max(0, level.id - 2) / 2)
  for (let attempt = 0; attempt < 90; attempt++) {
    const ordered = []
    const occupied = new Set()
    const waitingRoutes = new Set()
    const dense = level.layout >= 4
    for (let index = level.count - 1; index >= 0; index--) {
      const length = types ? VEHICLES[types[index]].cells
        : targetLong > 0 && (index * targetLong % level.count) + targetLong >= level.count ? 3 : 2
      const angle = level.layout === CURRENT_LAYOUT && level.id >= 6 && index >= 6 && length < 4
        && (index + level.id) % (level.id > 20 ? 11 : 13) === 0
      let choice
      let high = -Infinity
      for (const { bus: candidate, cluster, middle } of options[length]) {
        if ((candidate.direction >= 4) !== angle) continue
        if (candidate.cells.some(cell => occupied.has(cell)) || candidate.travel.some(cell => occupied.has(cell))) continue
        const blocks = candidate.cells.filter(cell => waitingRoutes.has(cell)).length
        const pressure = dense ? 1.6 + level.id / 18 : types ? .18 + level.id / 15 : .5 + level.id / 16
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
  const options = candidateBuses(level)
  const capacity = level.ringSize ?? LEGACY_RING_SIZE
  const compact = level.layout === CURRENT_LAYOUT
  const sample = compact ? 2 : 4
  const firstWaiting = level.plannedPlaces > 3 ? level.plannedPlaces - 1 : 0
  const total = types.reduce((sum, type) => sum + VEHICLES[type].seats, 0)
  let parking
  let delayed
  let gates
  let random
  for (let attempt = 0; attempt < 90; attempt++) {
    const offset = level.layout === CURRENT_LAYOUT ? seedOffsets[level.id] ?? 0 : 0
    random = randomWith(16414 + level.id * 53271 + attempt * 8191 + (level.layout >= 4 ? 27001 : 0) + offset)
    parking = buildParkingLot(level, random, types, options)
    const across = parking.filter(bus => DIRECTIONS[bus.direction].x).length
    if (Math.min(across, parking.length - across) < 3) continue
    if (level.layout >= 4) {
      const sections = new Set(parking.map(({ x, y }) => Math.floor(y * 3 / level.height) * 3 + Math.floor(x * 3 / level.width)))
      if ([0, 2, 6, 8].some(section => !sections.has(section))) continue
    }
    const occupied = new Set(parking.flatMap(bus => bus.cells))
    const exits = parking.flatMap((bus, id) => !bus.travel.some(cell => occupied.has(cell)) ? [id] : [])
    if (level.layout >= 4 && exits.length > Math.max(8, Math.ceil(level.count * .26) - Math.floor(Math.min(level.id, 20) / 7))) continue
    delayed = exits.filter(id => id >= 5).slice(-3)
    const delayedSeats = delayed.reduce((sum, id) => sum + VEHICLES[types[id]].seats, 0)
    if (delayed.length === 3 && total - delayedSeats >= capacity) {
      gates = level.gateCount ? stationGates(level, parking, occupied, delayed, firstWaiting) : []
      if (gates.length === (level.gateCount ?? 0)) break
    }
    delayed = null
  }
  if (!delayed) throw new Error('Kein gültiger Fahrplan für Level ' + level.id)

  const earlyColors = Array.from({ length: level.colors - delayed.length - firstWaiting }, (_, color) => color + firstWaiting)
  const delayedColors = Array.from({ length: delayed.length }, (_, i) => level.colors - delayed.length + i)
  const regularPassengers = []
  const waitingPassengers = []
  const waves = []
  let regular = 0
  let colors = earlyColors
  const buses = parking.map((spot, id) => {
    const type = types[id]
    const seats = VEHICLES[type].seats
    const late = delayed.indexOf(id)
    let color
    if (id < firstWaiting) {
      color = id
      waitingPassengers.push(...Array(seats).fill(color))
    } else if (late >= 0) {
      color = delayedColors[late]
      waves.push({ color, seats: seats - sample })
    } else {
      if (regular > 0 && regular % earlyColors.length === 0) colors = shuffled(earlyColors, random)
      color = colors[regular++ % earlyColors.length]
      regularPassengers.push(...Array(seats).fill(color))
    }
    const keys = gates.filter(gate => gate.keyBus === id).map(gate => gate.id)
    const mystery = keys.length === 0 && level.layout === CURRENT_LAYOUT && level.id >= 11 && id > 4
      && (id * 7 + level.id * 3) % (level.id >= 21 ? 9 : 13) === 0
    const bus = { ...spot, id, color, type, seats, mystery }
    if (keys.length) bus.keys = keys
    if (level.id >= 43 && type === 'articulated' && id > firstWaiting && late < 0 && id % 20 !== 16) {
      const other = earlyColors[(earlyColors.indexOf(color) + 1) % earlyColors.length]
      bus.sections = [{ color, seats: seats / 2 }, { color: other, seats: seats / 2 }]
    }
    return bus
  })
  if (compact) {
    const line = passengerLine(level, buses.slice(firstWaiting), delayed, sample)
    const visible = line.splice(0, capacity - sample * delayed.length)
    for (let i = 0; i < sample * delayed.length; i++) visible.splice(5 + i * 5, 0, delayedColors[i % delayedColors.length])
    return { ...level, buses, gates, queue: [...visible, ...waitingPassengers, ...line] }
  }
  const queue = regularPassengers.splice(0, capacity)
  // A few riders for each late bus are already visible. Parking all three before
  // freeing space in the ring leaves too few matching riders to fill any of them.
  for (let i = 0; i < sample * delayed.length; i++) queue.splice(5 + i * (level.ringSize ? 5 : 8), 0, delayedColors[i % delayedColors.length])
  queue.push(...waitingPassengers)
  for (const { color, seats } of waves) queue.push(...Array(seats).fill(color))
  queue.push(...regularPassengers)
  return { ...level, buses, queue }
}

function stationGates(level, parking, occupied, delayed, firstWaiting) {
  const gates = []
  const protectedRoute = new Set()
  let checked = 0
  for (let id = 0; id < level.gateCount; id++) {
    const keyBus = firstWaiting + 2 + id * 12 + (level.id - 41) % 3
    if (delayed.includes(keyBus)) return []
    // Give the key bus and the current boarding group a guaranteed way out.
    const clearThrough = Math.min(parking.length - 2, keyBus + 4)
    while (checked <= clearThrough) {
      for (const cell of parking[checked++].travel) protectedRoute.add(cell)
    }
    for (const bus of delayed) for (const cell of parking[bus].travel) protectedRoute.add(cell)
    const candidates = new Map()
    for (let i = clearThrough + 1; i < parking.length; i++) {
      const bus = parking[i]
      for (const cell of new Set(bus.travel)) {
        if (occupied.has(cell) || protectedRoute.has(cell) || gates.some(gate => gate.cell === cell)) continue
        const score = candidates.get(cell)
        if (score) score.frequency++
        else candidates.set(cell, { cell, direction: bus.direction, frequency: 1, distance: i - keyBus })
      }
    }
    const best = [...candidates.values()].sort((a, b) => b.frequency - a.frequency || a.distance - b.distance || a.cell - b.cell)[0]
    if (!best) return []
    gates.push({ id, keyBus, cell: best.cell, direction: best.direction })
  }
  return gates
}

function passengerLine(level, buses, delayed, sample) {
  const riders = buses.map(bus => busSections(bus).flatMap(({ color, seats }) =>
    Array(seats - (delayed.includes(bus.id) ? sample : 0)).fill(color)))
  if (level.id < 41) return riders.flat()
  const groupSize = level.id < 51 ? 2 : 3
  const line = riders.slice(0, 4).flat()
  for (let index = 4; index < riders.length; index += groupSize) {
    const group = riders.slice(index, index + groupSize)
    const split = queue => Math.floor(queue.length / 2)
    for (const queue of group) line.push(...queue.slice(0, split(queue)))
    for (const queue of group) line.push(...queue.slice(split(queue)))
  }
  return line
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
  const metadata = ([null, originalLevels, expandedLevels, challengeLevels, denseLevels][layout] ?? LEVELS)[id - 1]
  if (!metadata) throw new RangeError('Unbekanntes Level')
  const key = metadata.layout + ':' + id
  if (!puzzles.has(key)) {
    const level = makePuzzle(metadata)
    puzzles.set(key, layout === CURRENT_LAYOUT ? withTravelGroups(level) : level)
  }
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
  return level.buses.filter(other => other.id !== bus.id && onBoard(state, other.id) && other.cells.some(cell => bus.travel.includes(cell)))
}

export const mysteryHidden = (level, state, bus) => bus.mystery && (blockers(level, state, bus).length > 0 || Boolean(closedGate(level, state, bus)))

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

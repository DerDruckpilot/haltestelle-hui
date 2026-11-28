export const COLORS = [
  { name: 'Koralle', hex: '#ea547c', dark: '#a82c56', light: '#ffe0e7', mark: 'heart' },
  { name: 'Gelb', hex: '#ffbf37', dark: '#89541a', light: '#fff1c5', mark: 'star' },
  { name: 'Türkis', hex: '#03ae9f', dark: '#136d65', light: '#d1f6e9', mark: 'diamond' },
  { name: 'Blau', hex: '#4680e7', dark: '#2855af', light: '#dbeaff', mark: 'circle' },
  { name: 'Lila', hex: '#8a5ae4', dark: '#5e35a7', light: '#ece2ff', mark: 'flower-2' },
  { name: 'Orange', hex: '#f47a41', dark: '#9e4720', light: '#ffe6d6', mark: 'sun' },
  { name: 'Grün', hex: '#7cb84d', dark: '#466329', light: '#e7f6d5', mark: 'triangle' },
]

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
const plans = [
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

export const LEVELS = plans.map(([name, count, width, height, colors, slots, batch], index) => ({
  id: index + 1, name, count, width, height, colors, slots, batch, district: Math.floor(index / 5),
}))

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

function buildParkingLot(level, random) {
  const options = candidateBuses(level)
  const targetLong = Math.floor(Math.max(0, level.id - 2) / 2)
  for (let attempt = 0; attempt < 90; attempt++) {
    const ordered = []
    const occupied = new Set()
    const waitingRoutes = new Set()
    for (let index = level.count - 1; index >= 0; index--) {
      const long = targetLong > 0 && (index * targetLong % level.count) + targetLong >= level.count
      let choice
      let high = -Infinity
      for (const candidate of options[long ? 3 : 2]) {
        if (candidate.cells.some(cell => occupied.has(cell)) || candidate.travel.some(cell => occupied.has(cell))) continue
        const blocks = candidate.cells.filter(cell => waitingRoutes.has(cell)).length
        const middle = Math.min(candidate.x, candidate.y, level.width - 1 - candidate.x, level.height - 1 - candidate.y)
        const score = 4 * random() + blocks * (0.5 + level.id / 16) + middle * 0.15 + candidate.travel.length * 0.10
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

function makePuzzle(level) {
  const random = randomWith(7313 + level.id * 53271)
  const layout = level.id === 1
    ? [[1, 1, 0], [4, 2, 1], [1, 4, 3], [3, 4, 2], [4, 3, 0]].map(([x, y, dir]) => placement(level, x, y, dir, 2))
    : buildParkingLot(level, random)
  const buses = []
  const queue = []
  let lastColor = -1
  for (let index = 0; index < level.count;) {
    const groupSize = Math.min(level.count - index, index === 0 && level.id <= 5 ? 1 : level.batch)
    const colors = shuffled(Array.from({ length: level.colors }, (_, i) => i), random)
    if (level.id === 1) colors[0] = [0, 1, 2, 1, 2][index]
    else if (colors[0] === lastColor) colors.push(colors.shift())
    const batch = layout.slice(index, index + groupSize).map((bus, i) => ({
      ...bus, id: index + i, color: colors[i], seats: bus.length === 3 ? 6 : 4,
    }))
    buses.push(...batch)
    const gate = batch.at(-1)
    const others = shuffled(batch.slice(0, -1), random)
    const enqueue = (bus, count) => queue.push(...Array(count).fill(bus.color))
    if (others.length && level.id >= 7) {
      enqueue(gate, 2)
      for (const bus of others) enqueue(bus, 2)
      enqueue(gate, gate.seats - 2)
      for (const bus of others) enqueue(bus, bus.seats - 2)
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
export function getLevel(id) {
  const metadata = LEVELS[id - 1]
  if (!metadata) throw new RangeError('Unbekanntes Level')
  if (!puzzles.has(id)) puzzles.set(id, makePuzzle(metadata))
  return puzzles.get(id)
}

export function initialState(level) {
  return { mask: (1 << level.count) - 1, cursor: 0, parked: Array(level.slots).fill(null), result: 'playing' }
}

export function remaining(level, state) {
  return level.buses.filter(bus => state.mask & (1 << bus.id))
}

export function blockers(level, state, bus) {
  return remaining(level, state).filter(other => other.id !== bus.id && other.cells.some(cell => bus.travel.includes(cell)))
}

export function move(level, state, id) {
  const bus = level.buses[id]
  if (!bus || state.result !== 'playing' || !(state.mask & (1 << id))) return { reason: 'unavailable' }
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
  const mask = state.mask & ~(1 << id)
  const result = cursor === level.queue.length ? 'won'
    : (parked.every(Boolean) || mask === 0) ? 'lost' : 'playing'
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

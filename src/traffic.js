import { blockers, busSections, closedGate, onBoard, remaining } from './game.js'
import { travelGroup } from './travel-groups.js'
import { BAY_COUNT, BOARDING_SPEED, FEEDER_SPEED, RING_SIZE, ROUTE_VERSION, boardingPath, canBoard, enteringPath, mergeIn, nextBoardingTime, pathOf, ringPosition } from './walkway.js'

export const START_PLACES = 3
export const PLACE_PRICES = [80, 140, 220, 320]
export const LEVEL_COINS = 40
const bit = id => 1n << BigInt(id)
const openLimit = value => Math.max(START_PLACES, Math.min(BAY_COUNT, value))
const noRider = -1
const ringCapacity = level => level.ringSize ?? RING_SIZE

export function createTraffic(level, places = START_PLACES, legacy) {
  const boarded = legacy?.cursor ?? 0
  const size = ringCapacity(level)
  const ring = Array.from({ length: size }, (_, i) => i + boarded < level.queue.length ? i + boarded : noRider)
  const parked = Array(BAY_COUNT).fill(null)
  // Keep any vehicles already parked when an older round is resumed.
  const prior = legacy?.parked.filter(Boolean) ?? []
  prior.forEach(({ id, left }, i) => { parked[i] = { id, left, reserved: 0, arriving: false } })
  return {
    mask: legacy?.mask ?? (1n << BigInt(level.count)) - 1n,
    boarded, places: openLimit(Math.max(places, prior.length)), parked, ring, clock: 0,
    next: [boarded + size, boarded + size + 1],
    boarding: [], entering: [], openedGates: 0, groupsEnabled: !legacy && Boolean(level.groups?.size),
    result: 'playing', routeVersion: ROUTE_VERSION,
  }
}

export const freeBay = state => state.parked.findIndex((value, i) => i < state.places && !value)

export function dispatch(level, state, id) {
  const bus = level.buses[id]
  if (!bus || state.result !== 'playing' || !onBoard(state, id)) return { reason: 'unavailable' }
  const blocked = blockers(level, state, bus)
  if (blocked.length) return { reason: 'blocked', blocked: blocked.map(item => item.id) }
  const gate = closedGate(level, state, bus)
  if (gate) return { reason: 'gate', gate: gate.id }
  const slot = freeBay(state)
  if (slot < 0) return { reason: 'full' }
  state.mask &= ~bit(id)
  state.parked[slot] = { id, left: bus.seats, reserved: 0, arriving: true }
  if (bus.sections) {
    state.parked[slot].leftBySection = bus.sections.map(section => section.seats)
    state.parked[slot].reservedBySection = bus.sections.map(() => 0)
  }
  return { slot }
}

function nextSide(level, state, seat) {
  const side = seat % 2
  if (state.next[side] < level.queue.length) return side
  if (state.next[1 - side] < level.queue.length) return 1 - side
  return -1
}

const available = bay => bay && !bay.arriving && bay.left > bay.reserved
function seatSection(level, bay, color, seats) {
  if (!available(bay)) return -1
  if (!bay.leftBySection) return level.buses[bay.id].color === color && bay.left - bay.reserved >= seats ? 0 : -1
  return level.buses[bay.id].sections.findIndex((section, index) =>
    section.color === color && bay.leftBySection[index] - bay.reservedBySection[index] >= seats)
}

function matchingBay(level, state, color, seats) {
  let best
  let fewest = Infinity
  for (let slot = 0; slot < state.parked.length; slot++) {
    const bay = state.parked[slot]
    if (!available(bay) || bay.left - bay.reserved >= fewest) continue
    const section = seatSection(level, bay, color, seats)
    if (section < 0) continue
    fewest = bay.left - bay.reserved
    best = { slot, section }
  }
  return best
}

function groupSeats(level, state, id, seat) {
  return travelGroup(level, state, id)?.members.map(rider => state.ring.indexOf(rider)) ?? [seat]
}

function bookGroup(level, state, seats, slot, section, merging) {
  const { clock, ring } = state
  const { district } = level
  const bay = state.parked[slot]
  bay.reserved += seats.length
  if (bay.reservedBySection) bay.reservedBySection[section] += seats.length
  const walks = seats.map(seat => {
    const start = nextBoardingTime(seat, clock, ring.length, district)
    const path = boardingPath(ringPosition(seat, start, {}, ring.length, district), slot)
    const id = ring[seat]
    ring[seat] = noRider
    if (start > clock) merging.add(seat)
    return { id, slot, section, start, path, ...(seats.length > 1 && { seat }) }
  })
  if (walks.length > 1) {
    const togetherAt = Math.max(...walks.map(walk => walk.start + walk.path.distance / BOARDING_SPEED))
    for (const walk of walks) walk.togetherAt = togetherAt
  }
  state.boarding.push(...walks)
}

function boardPassenger(level, state, events, slot, section, booked) {
  const bay = state.parked[slot]
  bay.left--
  if (booked) bay.reserved--
  if (bay.leftBySection) {
    bay.leftBySection[section]--
    if (booked) bay.reservedBySection[section]--
  }
  events.boarded++
  if (!events.boardingSlots.includes(slot)) events.boardingSlots.push(slot)
  if (bay.left) return
  const bus = level.buses[bay.id]
  events.departures.push({ id: bus.id, slot, keys: bus.keys })
  for (const key of bus.keys ?? []) state.openedGates |= 1 << key
  state.parked[slot] = null
}
const arrived = (walk, time, speed) => walk.start + walk.path.distance / speed <= time

function status(level, state) {
  if (state.boarded === level.queue.length) return 'won'
  const emptyBay = freeBay(state) >= 0 && state.mask !== 0n
  if (emptyBay && !(level.gates?.length)) return 'playing'
  if (state.boarding.length || state.entering.length || state.parked.some(bay => bay?.arriving)) return 'playing'
  if (state.ring.some((id, seat) => {
    if (id === noRider) return false
    const seats = groupSeats(level, state, id, seat)
    return !seats.includes(noRider) && state.parked.some(bay => seatSection(level, bay, level.queue[id], seats.length) >= 0)
  })) return 'playing'
  if (state.ring.includes(noRider) && state.next.some(id => id < level.queue.length)) return 'playing'
  if (emptyBay && remaining(level, state).some(bus => !closedGate(level, state, bus) && !blockers(level, state, bus).length)) return 'playing'
  return 'lost'
}

export function tickTraffic(level, state, elapsed) {
  if (state.result !== 'playing') return null
  state.clock += elapsed
  const events = { boarded: 0, departures: [], boardingSlots: [] }
  let changed = false
  const onTheWay = []
  const merging = new Set()
  for (const walk of state.boarding) {
    if (state.clock < (walk.togetherAt ?? walk.start + walk.path.distance / BOARDING_SPEED)) {
      onTheWay.push(walk)
      if (walk.seat != null && walk.start > state.clock) merging.add(walk.seat)
      continue
    }
    boardPassenger(level, state, events, walk.slot, walk.section ?? 0, true)
    state.boarded++
    changed = true
  }
  state.boarding = onTheWay

  state.entering = state.entering.filter(walk => {
    if (arrived(walk, state.clock, FEEDER_SPEED)) {
      state.ring[walk.seat] = walk.id
      changed = true
      return false
    }
    merging.add(walk.seat)
    return true
  })

  const ready = state.parked.some(available)
  const feed = state.next.some(id => id < level.queue.length)
  if (ready || feed) {
    const point = {}
    for (let seat = 0; seat < state.ring.length; seat++) {
      const id = state.ring[seat]
      if (id !== noRider && ready) {
        ringPosition(seat, state.clock, point, state.ring.length, level.district)
        if (!canBoard(point)) continue
        const seats = groupSeats(level, state, id, seat)
        if (seats.includes(noRider)) continue
        const color = level.queue[id]
        const match = matchingBay(level, state, color, seats.length)
        if (!match) continue
        bookGroup(level, state, seats, match.slot, match.section, merging)
        changed = true
      } else if (id === noRider && feed && !merging.has(seat)) {
        const side = nextSide(level, state, seat)
        if (side < 0) continue
        const wait = mergeIn(seat, state.clock, side, state.ring.length, level.district)
        if (wait > 5) continue
        const path = enteringPath(side, state.next[side], seat, level.district)
        const duration = path.distance / FEEDER_SPEED
        if (wait > duration + .015 || wait < duration - Math.max(elapsed, .04) - .02) continue
        state.entering.push({ id: state.next[side], side, seat, start: state.clock + wait - duration, path })
        state.next[side] += 2
        changed = true
      }
    }
  }
  const result = status(level, state)
  changed ||= result !== state.result
  state.result = result
  return changed ? events : null
}

export function copyTraffic(state) {
  return {
    ...state, parked: state.parked.map(bay => bay && (bay.leftBySection
      ? { ...bay, leftBySection: [...bay.leftBySection], reservedBySection: [...bay.reservedBySection] }
      : { ...bay })), ring: [...state.ring], next: [...state.next],
    boarding: [...state.boarding], entering: [...state.entering],
  }
}

// Resolve future passages without animation for reduced motion and for testing possible moves.
export function settleTraffic(level, state) {
  const events = { boarded: 0, departures: [], boardingSlots: [] }
  for (const bay of state.parked) if (bay) bay.arriving = false
  for (const walk of state.entering) state.ring[walk.seat] = walk.id
  state.entering = []
  for (const walk of state.boarding) boardPassenger(level, state, events, walk.slot, walk.section ?? 0, true)
  state.boarding = []
  let changing
  do {
    changing = false
    for (let seat = 0; seat < state.ring.length; seat++) {
      if (state.ring[seat] === noRider) {
        const side = nextSide(level, state, seat)
        if (side < 0) continue
        state.ring[seat] = state.next[side]
        state.next[side] += 2
        changing = true
      }
      const id = state.ring[seat]
      const seats = groupSeats(level, state, id, seat)
      if (seats.includes(noRider)) continue
      const match = matchingBay(level, state, level.queue[id], seats.length)
      if (!match) continue
      for (const memberSeat of seats) {
        state.ring[memberSeat] = noRider
        boardPassenger(level, state, events, match.slot, match.section, false)
      }
      changing = true
    }
  } while (changing)
  state.boarded += events.boarded
  state.result = status(level, state)
  return events
}

export function trafficHint(level, current) {
  const seen = new Set()
  function search(state) {
    if (state.result === 'won') return []
    if (state.result === 'lost' || seen.size >= 2500) return null
    const key = [state.mask, state.openedGates, state.parked.map(bay => bay ? bay.id + '/' + (bay.leftBySection ?? bay.left) : '-'), state.next, state.ring].join(':')
    if (seen.has(key)) return null
    seen.add(key)
    for (const bus of remaining(level, state)) {
      const next = copyTraffic(state)
      if (dispatch(level, next, bus.id).slot == null) continue
      settleTraffic(level, next)
      const path = search(next)
      if (path) return [bus.id, ...path]
    }
    return null
  }
  const future = copyTraffic(current)
  settleTraffic(level, future)
  return search(future)?.[0] ?? null
}

export function serializeTraffic(state) {
  return { ...copyTraffic(state), mask: String(state.mask) }
}

export function loadTraffic(level, saved, places) {
  const size = ringCapacity(level)
  if (!saved || ![5, 6, ROUTE_VERSION].includes(saved.routeVersion) || typeof saved.mask !== 'string' || saved.mask.length > Math.ceil(level.count * .302) ||
      !/^\d+$/.test(saved.mask) || !Array.isArray(saved.ring) || saved.ring.length !== size ||
      !Array.isArray(saved.parked) || saved.parked.length !== BAY_COUNT || !Array.isArray(saved.next) ||
      saved.next.length !== 2 || !Array.isArray(saved.boarding) || !Array.isArray(saved.entering) ||
      !Number.isFinite(saved.clock) || saved.clock < 0 ||
      !Number.isInteger(saved.boarded) || saved.boarded < 0 || saved.boarded > level.queue.length) return null
  const validRider = id => Number.isInteger(id) && id >= 0 && id < level.queue.length
  const validWalk = walk => walk && validRider(walk.id) && Number.isFinite(walk.start) &&
    Array.isArray(walk.path?.points) && walk.path.points.length >= 2 && walk.path.points.length <= 24 &&
    walk.path.points.every(point => Number.isFinite(point?.x) && Number.isFinite(point?.z))
  if (!saved.ring.every(id => id === noRider || validRider(id)) ||
      !saved.next.every(id => Number.isInteger(id) && id >= 0 && id <= level.queue.length + size + 2) ||
      !saved.parked.every(bay => bay == null || (level.buses[bay.id] && Number.isInteger(bay.left) &&
        bay.left > 0 && bay.left <= level.buses[bay.id].seats && Number.isInteger(bay.reserved) &&
        bay.reserved >= 0 && bay.reserved <= bay.left)) ||
      !saved.boarding.every(walk => validWalk(walk) && saved.parked[walk.slot]) ||
      !saved.entering.every(walk => validWalk(walk) && Number.isInteger(walk.seat) &&
        walk.seat >= 0 && walk.seat < size && (walk.side === 0 || walk.side === 1))) return null
  const mask = BigInt(saved.mask)
  if (mask >= 1n << BigInt(level.count)) return null
  const openedGates = saved.openedGates ?? 0
  if (!Number.isInteger(openedGates) || openedGates < 0 || openedGates >= 1 << (level.gates?.length ?? 0)) return null
  for (const bay of saved.parked.filter(Boolean)) {
    const bus = level.buses[bay.id]
    if (!bus.sections) {
      if (bay.leftBySection != null || bay.reservedBySection != null) return null
      continue
    }
    if (bay.leftBySection?.length !== bus.sections.length || bay.reservedBySection?.length !== bus.sections.length ||
        !Array.isArray(bay.leftBySection) || !Array.isArray(bay.reservedBySection) ||
        !bus.sections.every((section, index) => Number.isInteger(bay.leftBySection[index]) && bay.leftBySection[index] >= 0 &&
          bay.leftBySection[index] <= section.seats && Number.isInteger(bay.reservedBySection[index]) &&
          bay.reservedBySection[index] >= 0 && bay.reservedBySection[index] <= bay.leftBySection[index]) ||
        bay.leftBySection.reduce((sum, value) => sum + value, 0) !== bay.left ||
        bay.reservedBySection.reduce((sum, value) => sum + value, 0) !== bay.reserved) return null
  }
  const state = copyTraffic({ ...saved, mask, openedGates, groupsEnabled: saved.groupsEnabled === true && Boolean(level.groups?.size) })
  const reservedSeats = new Set(state.entering.map(walk => walk.seat))
  for (const walk of state.boarding) {
    const group = travelGroup(level, state, walk.id)
    if (!group) {
      if (walk.seat != null || walk.togetherAt != null) return null
      continue
    }
    if (!Number.isInteger(walk.seat) || walk.seat < 0 || walk.seat >= size ||
        !Number.isFinite(walk.togetherAt) || walk.togetherAt < walk.start || walk.togetherAt > saved.clock + 50 ||
        !group.members.every(id => state.boarding.some(member => member.id === id && member.slot === walk.slot && member.togetherAt === walk.togetherAt))) return null
    if (walk.start > state.clock) {
      if (state.ring[walk.seat] !== noRider || reservedSeats.has(walk.seat)) return null
      reservedSeats.add(walk.seat)
    }
  }
  const parkedIds = new Set()
  for (let slot = 0; slot < state.parked.length; slot++) {
    const bay = state.parked[slot]
    if (!bay) continue
    const walks = state.boarding.filter(walk => walk.slot === slot)
    const sections = busSections(level.buses[bay.id])
    if (parkedIds.has(bay.id) || onBoard(state, bay.id) || walks.length !== bay.reserved ||
        walks.some(walk => sections[walk.section ?? 0]?.color !== level.queue[walk.id]) ||
        bay.reservedBySection?.some((count, index) => walks.filter(walk => walk.section === index).length !== count)) return null
    parkedIds.add(bay.id)
  }
  if (level.gates?.some(gate => Boolean(openedGates & (1 << gate.id)) ===
      (onBoard(state, gate.keyBus) || parkedIds.has(gate.keyBus)))) return null
  if (remaining(level, state).reduce((sum, bus) => sum + bus.seats, 0) +
      state.parked.reduce((sum, bay) => sum + (bay?.left || 0), 0) !== level.queue.length - state.boarded) return null
  const repair = walk => ({ ...walk, path: pathOf(walk.path.points) })
  state.boarding = state.boarding.map(repair)
  state.entering = state.entering.map(repair)
  if (saved.routeVersion !== ROUTE_VERSION) {
    state.entering = state.entering.map(walk => {
      const path = enteringPath(walk.side, walk.id, walk.seat, level.district)
      return { ...walk, path, start: walk.start + (walk.path.distance - path.distance) / FEEDER_SPEED }
    })
    state.routeVersion = ROUTE_VERSION
  }
  const used = state.parked.findLastIndex(Boolean) + 1
  state.places = openLimit(Math.max(places, used))
  for (const bay of state.parked) if (bay) bay.arriving = false
  state.result = status(level, state)
  return state
}

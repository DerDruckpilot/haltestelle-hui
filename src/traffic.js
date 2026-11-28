import { blockers, onBoard, remaining } from './game.js'
import { BAY_COUNT, BOARDING_SPEED, FEEDER_SPEED, LEGACY_RING_SIZE, RING_SIZE, RING_SPEED, ROUTE_VERSION, SCENE_FRAME, boardingPath, canBoard, enteringPath, mergeIn, pathOf, ringPosition, walkAt } from './walkway.js'

export const START_PLACES = 3
export const PLACE_PRICES = [80, 140, 220, 320]
export const LEVEL_COINS = 40
const bit = id => 1n << BigInt(id)
const openLimit = value => Math.max(START_PLACES, Math.min(BAY_COUNT, value))
const noRider = -1
const ringCapacity = level => level.ringSize ?? (level.layout ? LEGACY_RING_SIZE : RING_SIZE)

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
    boarding: [], entering: [], result: 'playing', routeVersion: ROUTE_VERSION,
  }
}

export const freeBay = state => state.parked.findIndex((value, i) => i < state.places && !value)

export function dispatch(level, state, id) {
  const bus = level.buses[id]
  if (!bus || state.result !== 'playing' || !onBoard(state, id)) return { reason: 'unavailable' }
  const blocked = blockers(level, state, bus)
  if (blocked.length) return { reason: 'blocked', blocked: blocked.map(item => item.id) }
  const slot = freeBay(state)
  if (slot < 0) return { reason: 'full' }
  state.mask &= ~bit(id)
  state.parked[slot] = { id, left: bus.seats, reserved: 0, arriving: true }
  return { slot }
}

function nextSide(level, state, seat) {
  const side = seat % 2
  if (state.next[side] < level.queue.length) return side
  if (state.next[1 - side] < level.queue.length) return 1 - side
  return -1
}

const available = bay => bay && !bay.arriving && bay.left > bay.reserved
const colorOf = (level, bay) => level.buses[bay.id].color
const arrived = (walk, time, speed) => walk.start + walk.path.distance / speed <= time

function status(level, state) {
  if (state.boarded === level.queue.length) return 'won'
  if (freeBay(state) >= 0 && state.mask !== 0n) return 'playing'
  if (state.boarding.length || state.entering.length || state.parked.some(bay => bay?.arriving)) return 'playing'
  const colors = new Set(state.parked.filter(available).map(bay => colorOf(level, bay)))
  if (state.ring.some(id => id !== noRider && colors.has(level.queue[id]))) return 'playing'
  if (state.ring.includes(noRider) && state.next.some(id => id < level.queue.length)) return 'playing'
  return 'lost'
}

export function tickTraffic(level, state, elapsed) {
  if (state.result !== 'playing') return null
  state.clock += elapsed
  const events = { boarded: 0, departures: [] }
  let changed = false
  const onTheWay = []
  for (const walk of state.boarding) {
    if (!arrived(walk, state.clock, BOARDING_SPEED)) {
      onTheWay.push(walk)
      continue
    }
    const bay = state.parked[walk.slot]
    bay.reserved--
    bay.left--
    state.boarded++
    events.boarded++
    if (bay.left === 0) {
      events.departures.push({ id: bay.id, slot: walk.slot })
      state.parked[walk.slot] = null
    }
    changed = true
  }
  state.boarding = onTheWay

  const merging = new Set()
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
        ringPosition(seat, state.clock, point, state.ring.length)
        if (!canBoard(point)) continue
        const color = level.queue[id]
        const slot = state.parked.findIndex(bay => available(bay) && colorOf(level, bay) === color)
        if (slot < 0) continue
        state.parked[slot].reserved++
        state.boarding.push({ id, slot, start: state.clock, path: boardingPath(point, slot) })
        state.ring[seat] = noRider
        changed = true
      } else if (id === noRider && feed && !merging.has(seat)) {
        const side = nextSide(level, state, seat)
        if (side < 0) continue
        const wait = mergeIn(seat, state.clock, side, state.ring.length)
        if (wait > 5) continue
        const path = enteringPath(side, state.next[side], seat)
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
    ...state, parked: state.parked.map(bay => bay && { ...bay }), ring: [...state.ring], next: [...state.next],
    boarding: [...state.boarding], entering: [...state.entering],
  }
}

// Resolve future passages without animation for reduced motion and for testing possible moves.
export function settleTraffic(level, state) {
  const events = { boarded: 0, departures: [] }
  for (const bay of state.parked) if (bay) bay.arriving = false
  for (const walk of state.entering) state.ring[walk.seat] = walk.id
  state.entering = []
  for (const walk of state.boarding) {
    const bay = state.parked[walk.slot]
    bay.left--
    bay.reserved--
    events.boarded++
    if (bay.left === 0) {
      events.departures.push({ id: bay.id, slot: walk.slot })
      state.parked[walk.slot] = null
    }
  }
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
      const color = level.queue[state.ring[seat]]
      const slot = state.parked.findIndex(bay => available(bay) && colorOf(level, bay) === color)
      if (slot < 0) continue
      const bay = state.parked[slot]
      state.ring[seat] = noRider
      bay.left--
      events.boarded++
      changing = true
      if (bay.left === 0) {
        events.departures.push({ id: bay.id, slot })
        state.parked[slot] = null
      }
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
    const key = [state.mask, state.parked.map(bay => bay ? bay.id + '/' + bay.left : '-'), state.next, state.ring].join(':')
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
  if (!saved || !/^\d+$/.test(saved.mask) || !Array.isArray(saved.ring) || saved.ring.length !== size ||
      !Array.isArray(saved.parked) || ![BAY_COUNT, BAY_COUNT - 1].includes(saved.parked.length) || !Array.isArray(saved.next) ||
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
  const previousBays = saved.parked.length < BAY_COUNT
  const previousGeometry = saved.routeVersion !== ROUTE_VERSION
  const state = copyTraffic({ ...saved, mask, routeVersion: ROUTE_VERSION })
  const pastRingSpeed = saved.routeVersion === 3 ? .86 : saved.routeVersion === 2 ? .65 : .525
  if (previousGeometry) state.clock *= pastRingSpeed / RING_SPEED * SCENE_FRAME.plazaScale
  if (previousBays) state.parked.push(null)
  const parkedIds = new Set()
  for (let slot = 0; slot < state.parked.length; slot++) {
    const bay = state.parked[slot]
    if (!bay) continue
    if (parkedIds.has(bay.id) || onBoard(state, bay.id) ||
        state.boarding.filter(walk => walk.slot === slot).length !== bay.reserved) return null
    parkedIds.add(bay.id)
  }
  if (remaining(level, state).reduce((sum, bus) => sum + bus.seats, 0) +
      state.parked.reduce((sum, bay) => sum + (bay?.left || 0), 0) !== level.queue.length - state.boarded) return null
  const repair = walk => ({ ...walk, path: pathOf(walk.path.points) })
  state.boarding = state.boarding.map(repair).map(walk => {
    if (!previousGeometry && !previousBays) return walk
    const speed = !previousGeometry ? BOARDING_SPEED : saved.routeVersion === 3 ? 1.85 : saved.routeVersion === 2 ? 1.10 : .525
    const current = walkAt(walk.path, (saved.clock - walk.start) * speed)
    return { ...walk, start: state.clock, path: boardingPath(current, walk.slot) }
  })
  if (previousGeometry || previousBays) {
    for (const walk of state.entering) state.ring[walk.seat] = walk.id
    state.entering = []
  } else state.entering = state.entering.map(repair)
  const used = state.parked.findLastIndex(Boolean) + 1
  state.places = openLimit(Math.max(places, used))
  for (const bay of state.parked) if (bay) bay.arriving = false
  state.result = status(level, state)
  return state
}

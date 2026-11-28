import assert from 'node:assert/strict'
import test from 'node:test'
import { blockers, getLevel, LEVELS, mysteryHidden, onBoard, VEHICLES } from '../src/game.js'
import { balance, buyPlace, defaults, nextLevel, placesFor, readData, writeData } from '../src/storage.js'
import { copyTraffic, createTraffic, dispatch, freeBay, loadTraffic, serializeTraffic, settleTraffic, tickTraffic, trafficHint } from '../src/traffic.js'
import { BAY_COUNT, BAY_DOOR_Z, BOARDING_SPEED, RING_SIZE, boardingPath, canBoard, enteringPath, ringPosition, toPlate, walkAt } from '../src/walkway.js'

test('all 40 levels can be won with the planned spaces while people circulate and refill from both sides', () => {
  assert.equal(LEVELS.length, 40)
  for (const { id } of LEVELS) {
    const level = getLevel(id)
    const cells = level.buses.flatMap(bus => bus.cells)
    assert.equal(new Set(cells).size, cells.length)
    assert.equal(level.queue.length, level.buses.reduce((sum, bus) => sum + bus.seats, 0))
    assert.equal(new Set(level.buses.map(bus => bus.color)).size, level.colors)
    assert.ok(level.colors >= 6)
    for (const bus of level.buses) assert.equal(bus.seats, VEHICLES[bus.type].seats)
    const state = createTraffic(level, level.plannedPlaces)
    assert.ok(level.buses.length >= 34)
    assert.ok(level.buses.filter(bus => blockers(level, state, bus).length).length / level.count >= .70)
    const next = [...state.next]
    assert.equal(state.ring.length, 72)
    assert.equal(state.places, level.plannedPlaces)
    assert.ok(onBoard(state, level.buses.at(-1).id))
    assert.equal(trafficHint(level, state), 0)
    let turn = 0
    for (let step = 0; step < 26000 && state.result === 'playing'; step++) {
      if (turn < level.count && freeBay(state) >= 0 && step % 14 === 0) {
        const result = dispatch(level, state, turn++)
        assert.ok(Number.isInteger(result.slot))
        state.parked[result.slot].arriving = false
      }
      tickTraffic(level, state, .075)
    }
    assert.equal(state.result, 'won', 'Level ' + id)
    assert.equal(state.boarded, level.queue.length)
    assert.equal(state.mask, 0n)
    assert.ok(state.parked.every(slot => slot === null))
    assert.ok(state.next[0] > next[0] && state.next[1] > next[1])
  }
})

test('later levels introduce angle-specific travel, concealed cars and affordable additional bays', () => {
  const level = getLevel(36)
  const state = createTraffic(level, level.plannedPlaces)
  const diagonal = level.buses.find(bus => bus.direction >= 4)
  assert.ok(diagonal.cells.length > diagonal.length)
  const secret = level.buses.find(bus => mysteryHidden(level, state, bus))
  assert.ok(secret)
  const blocked = blockers(level, state, secret)
  for (const bus of blocked) state.mask &= ~(1n << BigInt(bus.id))
  assert.equal(mysteryHidden(level, state, secret), false)
  for (const id of [26, 36]) {
    const stage = getLevel(id)
    const driver = defaults().profiles[0]
    driver.stars = Object.fromEntries(Array.from({ length: id - 1 }, (_, index) => [index + 1, 1]))
    while (placesFor(driver) < stage.plannedPlaces) assert.ok(buyPlace(driver))
    const tight = createTraffic(stage, stage.plannedPlaces - 1)
    for (let i = 0; i < tight.places; i++) {
      assert.ok(Number.isInteger(dispatch(stage, tight, i).slot))
      settleTraffic(stage, tight)
    }
    assert.equal(freeBay(tight), -1)
  }
})

test('parking three vehicles with small waiting groups can block all three starting spaces', () => {
  for (const { id } of LEVELS) {
    const level = getLevel(id)
    const state = createTraffic(level)
    const decoys = level.buses.filter(bus => bus.color >= level.colors - 3)
    assert.equal(decoys.length, 3)
    for (const bus of decoys) {
      assert.ok(Number.isInteger(dispatch(level, state, bus.id).slot))
      settleTraffic(level, state)
    }
    assert.equal(state.result, 'lost', 'Level ' + id)
    assert.equal(freeBay(state), -1)
  }
})

test('matching riders can leave elsewhere in the ring, reserve a seat and board at walking pace', () => {
  const level = { count: 2, queue: [0, 0, 0, 0, 1, 1], buses: [
    { id: 0, seats: 4, color: 0, cells: [], travel: [] },
    { id: 1, seats: 2, color: 1, cells: [], travel: [] },
  ] }
  const state = createTraffic(level)
  assert.equal(dispatch(level, state, 1).slot, 0)
  assert.equal(state.parked[0].arriving, true)
  tickTraffic(level, state, .02)
  assert.equal(state.boarding.length, 0)
  state.parked[0].arriving = false
  tickTraffic(level, state, .02)
  assert.deepEqual(state.boarding.map(walk => walk.id), [4, 5])
  assert.equal(state.ring[0], 0)
  assert.equal(state.boarded, 0)
  assert.equal(state.parked[0].reserved, 2)
  const route = state.boarding[0].path
  const start = walkAt(route, 0)
  const later = walkAt(route, BOARDING_SPEED * .5)
  assert.ok(Math.abs(Math.hypot(start.x - later.x, start.z - later.z) - BOARDING_SPEED * .5) < .0001)
  const frozen = serializeTraffic(state)
  tickTraffic(level, state, 20)
  assert.equal(state.boarded, 2)
  assert.equal(state.parked[0], null)
  const restored = loadTraffic(level, frozen, 3)
  assert.equal(restored.boarding.length, 2)
  assert.equal(restored.boarded, 0)
  assert.equal(restored.parked[0].reserved, 2)
})

test('walkers enter on the dark ring and take the central exit past the benches', () => {
  const paths = []
  for (let lane = 0; lane < 4; lane++) {
    assert.ok(toPlate(ringPosition(lane + Math.floor(RING_SIZE / 8) * 4, 0)).v < .32)
    for (let side = 0; side < 2; side++) paths.push(enteringPath(side, side, lane))
    for (let time = 0; time < 36; time += .12) {
      const from = ringPosition(lane, time)
      if (canBoard(from)) {
        const { u, v } = toPlate(from)
        assert.ok(u > .35 && u < .65 && v > .77)
        paths.push(boardingPath(from, 0), boardingPath(from, BAY_COUNT - 1))
      }
    }
  }
  for (const path of paths) for (let distance = 0; distance < path.distance; distance += .04) {
    const { u, v } = toPlate(walkAt(path, distance))
    assert.ok(!(v > .84 && v < .962 && ((u > .16 && u < .26) || (u > .75 && u < .845))))
    assert.ok(!(u > .39 && u < .47 && v > .58 && v < .67))
  }
})

test('a fourth vehicle cannot use a locked spot and undo does not mutate its snapshot', () => {
  const level = getLevel(1)
  const state = createTraffic(level)
  const blocked = level.buses.find(bus => blockers(level, state, bus).length)
  assert.equal(dispatch(level, state, blocked.id).reason, 'blocked')
  const snapshot = copyTraffic(state)
  const free = level.buses.filter(bus => !blockers(level, state, bus).length)
  assert.ok(free.length >= 4)
  for (const bus of free.slice(0, 3)) assert.ok(Number.isInteger(dispatch(level, state, bus.id).slot))
  assert.equal(dispatch(level, state, free[3].id).reason, 'full')
  assert.equal(snapshot.parked.filter(Boolean).length, 0)
  state.places = 4
  assert.equal(dispatch(level, state, free[3].id).slot, 3)
  const settled = settleTraffic(level, state)
  assert.ok(settled.boarded > 0)
})

test('earned coins and parking unlocks belong to a single profile and persist', () => {
  const memory = new Map()
  const storage = { getItem: key => memory.get(key), setItem: (key, value) => memory.set(key, value) }
  const saved = defaults()
  const player = saved.profiles[0]
  assert.equal(buyPlace(player), false)
  player.stars = { 1: 3, 2: 2, 5: 3 }
  assert.equal(balance(player), 120)
  player.stars = { 1: 3, 2: 2 }
  assert.equal(balance(player), 80)
  assert.equal(buyPlace(player), true)
  assert.equal(buyPlace(player), false)
  player.settings.sounds = false
  saved.profiles[1].name = 'Mama'
  saved.active = 1
  assert.equal(writeData(saved, storage), true)
  const restored = readData(storage)
  assert.equal(restored.active, 1)
  assert.equal(nextLevel(restored.profiles[0]), 3)
  assert.equal(restored.profiles[0].settings.sounds, false)
  assert.equal(balance(restored.profiles[0]), 0)
  assert.equal(placesFor(restored.profiles[0]), 4)
  assert.equal(restored.profiles[1].name, 'Mama')
  assert.equal(placesFor(restored.profiles[1]), 3)
  assert.equal(balance(restored.profiles[1]), 0)
  assert.equal(nextLevel(restored.profiles[1]), 1)
})

test('saved rounds from both older layouts retain passengers, parking and undo', () => {
  const saved = defaults()
  saved.profiles[0].stars = { 1: 3 }
  saved.profiles[0].run = { id: 2, layout: 2, moves: [0, 1], helps: 1 }
  saved.profiles[1].run = { id: 1, moves: [0], helps: 0 }
  const restored = readData({ getItem: () => JSON.stringify(saved) })
  assert.equal(restored.profiles[0].run.traffic.boarded, 16)
  assert.equal(restored.profiles[0].run.traffic.parked[0].left, 8)
  assert.equal(restored.profiles[0].run.undo.length, 2)
  assert.equal(restored.profiles[0].run.helps, 1)
  assert.equal(restored.profiles[0].stars[1], 3)
  assert.equal(restored.profiles[1].run.layout, 1)
  assert.equal(restored.profiles[1].run.traffic.boarded, 4)
})

test('an unopened old puzzle starts with the new colours while an active round retains its layout', () => {
  const saved = defaults()
  const level = getLevel(1, 2)
  const state = createTraffic(level)
  saved.profiles[0].run = { id: 1, layout: 2, traffic: serializeTraffic(state) }
  const previous = getLevel(1, 3)
  const active = createTraffic(previous)
  dispatch(previous, active, 0)
  settleTraffic(previous, active)
  saved.profiles[1].run = { id: 1, layout: 3, traffic: serializeTraffic(active) }
  const restored = readData({ getItem: () => JSON.stringify(saved) })
  assert.equal(restored.profiles[0].run.layout, getLevel(1).layout)
  assert.equal(restored.profiles[1].run.layout, 3)
  assert.equal(restored.profiles[1].run.traffic.boarded, active.boarded)
})


test('six-bay saves retain active boarding when the seventh bay is added', () => {
  const level = { count: 2, queue: [0, 0, 0, 0, 1, 1], buses: [
    { id: 0, seats: 4, color: 0, cells: [], travel: [] },
    { id: 1, seats: 2, color: 1, cells: [], travel: [] },
  ] }
  const state = createTraffic(level, 6)
  const { slot } = dispatch(level, state, 1)
  state.parked[slot].arriving = false
  tickTraffic(level, state, .04)
  const data = serializeTraffic(state)
  data.parked.pop()
  const saved = loadTraffic(level, data, 6)
  assert.equal(saved.parked.length, BAY_COUNT)
  assert.equal(saved.places, 6)
  assert.equal(saved.parked[slot].reserved, 2)
  assert.equal(saved.boarding[0].path.points.at(-1).z, BAY_DOOR_Z)
  tickTraffic(level, saved, 25)
  assert.equal(saved.boarded, 2)
})

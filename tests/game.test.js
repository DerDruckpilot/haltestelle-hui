import assert from 'node:assert/strict'
import test from 'node:test'
import { blockers, busSections, closedGate, DISTRICTS, getLevel, LEVELS, mysteryHidden, onBoard, VEHICLES } from '../src/game.js'
import { balance, buyPlace, defaults, makeBackup, nextLevel, placesFor, readBackup, readData, writeData } from '../src/storage.js'
import { copyTraffic, createTraffic, dispatch, freeBay, loadTraffic, serializeTraffic, settleTraffic, tickTraffic, trafficHint } from '../src/traffic.js'
import { APRON_EDGE, BAY_COUNT, BAY_DOOR_Z, BOARDING_SPEED, FEEDER_SPEED, LOT_REAR, RING_LANES, RING_SIZE, ROUTE_VERSION, TERMINAL, boardingPath, canBoard, enteringPath, feederWalk, pathOf, projectGround, ringBoundary, ringPosition, sceneBounds } from '../src/walkway.js'
import { LESSONS, lessonTraffic } from '../src/lessons.js'
import { DISTRICT_VEHICLES } from '../src/district-vehicles.js'

test('all 60 levels can be won with the planned spaces while people circulate and refill from both sides', () => {
  assert.equal(LEVELS.length, 60)
  for (const { id } of LEVELS) {
    const level = getLevel(id)
    const cells = level.buses.flatMap(bus => bus.cells)
    assert.equal(new Set(cells).size, cells.length)
    assert.equal(level.queue.length, level.buses.reduce((sum, bus) => sum + bus.seats, 0))
    assert.equal(new Set(level.buses.map(bus => bus.color)).size, level.colors)
    assert.ok(level.colors >= 6)
    for (const bus of level.buses) {
      assert.equal(bus.seats, VEHICLES[bus.type].seats)
      assert.equal(busSections(bus).reduce((sum, section) => sum + section.seats, 0), bus.seats)
    }
    const state = createTraffic(level, level.plannedPlaces)
    if (id > 1) assert.ok(state.groupsEnabled && level.groups.size >= 4)
    assert.ok(level.buses.length >= 34)
    assert.ok(level.buses.filter(bus => blockers(level, state, bus).length).length / level.count >= .70)
    const next = [...state.next]
    assert.equal(state.ring.length, 42)
    assert.equal(state.places, level.plannedPlaces)
    assert.ok(onBoard(state, level.buses.at(-1).id))
    assert.equal(trafficHint(level, state), 0)
    let turn = 0
    for (let step = 0; step < 26000 && state.result === 'playing'; step++) {
      if (turn < level.count && freeBay(state) >= 0 && step % 14 === 0) {
        const result = dispatch(level, state, turn)
        if (result.reason !== 'gate') {
          assert.ok(Number.isInteger(result.slot), 'Level ' + id + ', vehicle ' + turn + ': ' + result.reason)
          state.parked[result.slot].arriving = false
          turn++
        }
      }
      tickTraffic(level, state, .075)
    }
    assert.equal(state.result, 'won', 'Level ' + id)
    assert.equal(state.boarded, level.queue.length)
    assert.equal(state.mask, 0n)
    assert.ok(state.parked.every(slot => slot === null))
    if (id > 40) {
      assert.equal(state.openedGates, (1 << level.gates.length) - 1)
      assert.ok(level.plannedPlaces >= 6 && level.buses.length >= 59)
    }
    assert.ok(state.next[0] > next[0] && state.next[1] > next[1])
  }
})

test('a travel group rejects a full pair of seats, books the same section and boards together after a reload', () => {
  const members = [0, 4, 8]
  const group = { mark: 1, members }
  const level = {
    count: 3, district: 0, groups: new Map(members.map(id => [id, group])),
    queue: [0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 0],
    buses: [
      { id: 0, seats: 2, color: 0, cells: [], travel: [] },
      { id: 1, seats: 3, color: 0, cells: [], travel: [] },
      { id: 2, seats: 6, color: 1, cells: [], travel: [] },
    ],
  }
  const state = createTraffic(level)
  state.ring[4] = -1
  state.ring[20] = 4
  const first = dispatch(level, state, 0)
  state.parked[first.slot].arriving = false
  tickTraffic(level, state, .02)
  assert.ok(state.boarding.every(walk => !members.includes(walk.id)))
  const second = dispatch(level, state, 1)
  state.parked[second.slot].arriving = false
  tickTraffic(level, state, .02)
  const party = state.boarding.filter(walk => members.includes(walk.id))
  assert.equal(party.length, 3)
  assert.ok(party.some(walk => walk.start > state.clock))
  assert.ok(party.every(walk => walk.slot === second.slot && walk.togetherAt === party[0].togetherAt))
  assert.equal(state.parked[second.slot].reserved, 3)
  const restored = loadTraffic(level, serializeTraffic(state), 3)
  assert.ok(restored?.groupsEnabled)
  const wait = party[0].togetherAt - restored.clock
  tickTraffic(level, restored, wait - .01)
  assert.equal(restored.parked[second.slot].left, 3)
  assert.equal(tickTraffic(level, restored, .02).boarded, 3)
  assert.equal(restored.parked[second.slot], null)
  const legacy = serializeTraffic(createTraffic(level))
  delete legacy.groupsEnabled
  assert.equal(loadTraffic(level, legacy, 3).groupsEnabled, false)
})

test('the ready matching vehicle with the least room gets the first passenger in both traffic modes', () => {
  const level = {
    count: 3, district: 0, queue: [0],
    buses: [{ id: 0, seats: 8, color: 0 }, { id: 1, seats: 8, color: 0 }, { id: 2, seats: 8, color: 0 }],
  }
  const state = createTraffic(level)
  state.parked[0] = { id: 0, left: 5, reserved: 0, arriving: false }
  state.parked[1] = { id: 1, left: 2, reserved: 0, arriving: false }
  state.parked[2] = { id: 2, left: 1, reserved: 0, arriving: true }
  const reduced = copyTraffic(state)
  reduced.parked[2] = null
  tickTraffic(level, state, .02)
  assert.equal(state.boarding[0].slot, 1)
  settleTraffic(level, reduced)
  assert.equal(reduced.parked[1].left, 1)
  assert.equal(reduced.parked[0].left, 5)
})

test('a group needs space in one matching section and compares free space across entire vehicles', () => {
  const group = { mark: 0, members: [0, 1, 2] }
  const level = {
    count: 3, district: 0, queue: [0, 0, 0], groups: new Map(group.members.map(id => [id, group])),
    buses: [{ id: 0, color: 0, seats: 36, sections: [{ color: 0, seats: 18 }, { color: 1, seats: 18 }] },
      { id: 1, seats: 8, color: 0 }, { id: 2, seats: 8, color: 0 }],
  }
  const state = createTraffic(level)
  state.parked[0] = {
    id: 0, left: 12, reserved: 0, arriving: false, leftBySection: [4, 8], reservedBySection: [0, 0],
  }
  state.parked[1] = { id: 1, left: 2, reserved: 0, arriving: false }
  state.parked[2] = { id: 2, left: 6, reserved: 0, arriving: false }
  tickTraffic(level, state, .02)
  assert.deepEqual(state.boarding.map(walk => walk.slot), [2, 2, 2])
})

test('the three short lessons use the campaign mechanics and can each be fully played', () => {
  for (const lesson of LESSONS) {
    const state = lessonTraffic(lesson)
    const first = onBoard(state, 0) ? 0 : 1
    assert.ok(lesson.count >= 4 && lesson.count <= 6)
    if (lesson.lesson === 'gate') assert.equal(dispatch(lesson, copyTraffic(state), 1).reason, 'gate')
    if (lesson.lesson === 'group') {
      tickTraffic(lesson, state, .02)
      assert.equal(state.parked[0].left, 2)
      assert.equal(state.boarding.length, 0)
    }
    if (lesson.lesson === 'split') {
      const preview = copyTraffic(state)
      dispatch(lesson, preview, 0)
      settleTraffic(lesson, preview)
      assert.deepEqual(preview.parked[0].leftBySection, [0, 18])
    }
    let turn = first
    for (let tick = 0; tick < 2400 && state.result === 'playing'; tick++) {
      if (turn < lesson.count && tick % 16 === 0 && freeBay(state) >= 0) {
        const result = dispatch(lesson, state, turn)
        if (result.slot != null) {
          state.parked[result.slot].arriving = false
          turn++
        }
      }
      tickTraffic(lesson, state, .075)
    }
    assert.equal(state.result, 'won', lesson.lesson)
    assert.equal(state.boarded, lesson.queue.length)
  }
  assert.equal(DISTRICT_VEHICLES.length, DISTRICTS.length)
  assert.equal(new Set(DISTRICT_VEHICLES.map(design => design.style)).size, DISTRICTS.length)
})

test('a backup round trip preserves all three profiles, optional settings and the unfinished round', () => {
  const data = defaults()
  data.active = 1
  data.profiles[0].name = 'Mara'
  data.profiles[1].name = 'Mira'
  data.profiles[2].name = 'Nora'
  const player = data.profiles[1]
  player.settings.battery = true
  player.settings.ambient = 71
  player.stars = { 1: 3, 2: 2, 3: 1 }
  assert.ok(buyPlace(player))
  const level = getLevel(4)
  const state = createTraffic(level, 4)
  const undo = serializeTraffic(state)
  const move = dispatch(level, state, 0)
  state.parked[move.slot].arriving = false
  tickTraffic(level, state, .12)
  player.run = { id: 4, layout: level.layout, traffic: serializeTraffic(state), undo: [undo], helps: 1 }
  const backup = makeBackup(data)
  assert.deepEqual(readBackup(backup), data)
  assert.throws(() => readBackup(backup.replace('"version":1', '"version":2')), /Spielstand-Datei/)
  assert.throws(() => readBackup(backup.replace('"upgrades":1', '"upgrades":4')), /ungültigen Spielstand/)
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
  const times = state.boarding.map(walk => walk.path.distance / BOARDING_SPEED)
  const first = Math.min(...times)
  const last = Math.max(...times)
  tickTraffic(level, state, first - .01)
  assert.equal(state.boarded, 0)
  const frozen = serializeTraffic(state)
  tickTraffic(level, state, last - first + .02)
  assert.equal(state.boarded, 2)
  assert.equal(state.parked[0], null)
  const restored = loadTraffic(level, frozen, 3)
  assert.equal(restored.boarding.length, 2)
  assert.equal(restored.boarded, 0)
  assert.equal(restored.parked[0].reserved, 2)
})

test('the twelve course shapes feed walkers into the ring and lead them out toward the bays', () => {
  const shapes = []
  for (let district = 0; district < DISTRICTS.length; district++) {
    const right = ringBoundary(.25, 1, district)
    const left = ringBoundary(.75, 1, district)
    assert.ok(right.x - left.x < 4.65)
    shapes.push(JSON.stringify([right, left, ringBoundary(.125, .5, district)]))
    for (const side of [0, 1]) {
      const entrance = feederWalk(side, district).points.at(-1)
      assert.ok(side ? entrance.x > 6 : entrance.x < -6)
      assert.ok(entrance.z < TERMINAL.z - 1)
    }
    for (let lane = 0; lane < RING_LANES; lane++) {
      assert.ok(ringPosition(lane + RING_SIZE / 2, 0, {}, RING_SIZE, district).z < TERMINAL.z)
      for (let side = 0; side < 2; side++) {
        const path = enteringPath(side, side * 5, lane, district)
        assert.ok(path.distance > .7)
        assert.ok(Math.abs(path.points.at(-1).x) < 2.4)
      }
      for (let t = 0; t < 16; t += .13) {
        const from = ringPosition(lane, t, {}, RING_SIZE, district)
        if (!canBoard(from)) continue
        const route = boardingPath(from, district % BAY_COUNT)
        assert.equal(route.points.at(-1).z, BAY_DOOR_Z)
        assert.ok(route.points.every((point, index) => index === 0 || point.z >= route.points[index - 1].z))
      }
    }
  }
  assert.equal(new Set(shapes).size, 12)
})

test('a two-color bus saves both section counts and only releases its gate once both halves are full', () => {
  const bus = { id: 0, type: 'articulated', color: 0, seats: 36, keys: [0], sections: [{ color: 0, seats: 18 }, { color: 1, seats: 18 }], cells: [0], travel: [] }
  const gate = { id: 0, cell: 7, keyBus: 0, direction: 0 }
  const behind = { id: 1, color: 1, seats: 8, cells: [8], travel: [7] }
  const level = { size: 9, count: 2, ringSize: 42, district: 0, gates: [gate], buses: [bus, behind],
    queue: [...Array(18).fill(0), ...Array(26).fill(1)] }
  const state = createTraffic(level)
  assert.deepEqual(dispatch(level, state, 1), { reason: 'gate', gate: 0 })
  assert.equal(dispatch(level, state, 0).slot, 0)
  state.parked[0].arriving = false
  for (let step = 0; step < 200 && state.parked[0]?.left === 36; step++) tickTraffic(level, state, .075)
  assert.ok(state.parked[0].left > 0 && state.parked[0].left < 36)
  assert.deepEqual(closedGate(level, state, behind), gate)
  const restored = loadTraffic(level, serializeTraffic(state), 3)
  assert.deepEqual(restored.parked[0].leftBySection, state.parked[0].leftBySection)
  assert.deepEqual(restored.parked[0].reservedBySection, state.parked[0].reservedBySection)
  const result = settleTraffic(level, restored)
  assert.deepEqual(result.departures, [{ id: 0, slot: 0, keys: [0] }])
  assert.equal(restored.openedGates, 1)
  assert.equal(dispatch(level, restored, 1).slot, 0)
  settleTraffic(level, restored)
  assert.equal(restored.result, 'won')
})

test('portrait framing joins the panorama to the platform and leaves room for the bottom controls', () => {
  for (const [width, height, bottom] of [[320, 568, 0], [375, 667, 0], [390, 844, 34], [430, 860, 34], [440, 956, 34]]) {
    const frame = sceneBounds(width, height, bottom)
    const seam = projectGround(0, .012, APRON_EDGE, frame).y * height / 100
    const lotEnd = projectGround(0, .012, LOT_REAR + .38, frame).y * height / 100
    assert.ok(Math.abs(seam - frame.panorama) < 1e-6)
    assert.ok(frame.panorama <= width * .75)
    assert.ok(height - lotEnd >= Math.max(bottom, 12) + 60)
  }
})

test('three vehicles reserve different bays before arrival while a fourth has to wait', () => {
  const level = getLevel(1)
  const state = createTraffic(level)
  const blocked = level.buses.find(bus => blockers(level, state, bus).length)
  assert.equal(dispatch(level, state, blocked.id).reason, 'blocked')
  const snapshot = copyTraffic(state)
  const free = level.buses.filter(bus => !blockers(level, state, bus).length)
  assert.ok(free.length >= 4)
  for (const [slot, bus] of free.slice(0, 3).entries()) assert.equal(dispatch(level, state, bus.id).slot, slot)
  assert.deepEqual(state.parked.slice(0, 3).map(bay => bay.id), free.slice(0, 3).map(bus => bus.id))
  assert.ok(state.parked.slice(0, 3).every(bay => bay.arriving))
  tickTraffic(level, state, .05)
  assert.equal(state.boarding.length, 0)
  assert.equal(state.result, 'playing')
  assert.equal(dispatch(level, state, free[3].id).reason, 'full')
  assert.equal(snapshot.parked.filter(Boolean).length, 0)
  state.places = 4
  assert.equal(dispatch(level, state, free[3].id).slot, 3)
  const settled = settleTraffic(level, state)
  assert.ok(settled.boarded > 0)
})

test('saved passengers on the former feeders keep their merge timing on the new paths', () => {
  const level = getLevel(1)
  const state = createTraffic(level)
  const { slot } = dispatch(level, state, 0)
  state.parked[slot].arriving = false
  for (let step = 0; !state.entering.length && step < 300; step++) tickTraffic(level, state, .075)
  const frozen = serializeTraffic(state)
  const walk = frozen.entering[0]
  assert.ok(walk)
  frozen.routeVersion = 5
  const former = pathOf([{ x: 5, z: -12 }, ...walk.path.points])
  frozen.entering[0] = { ...walk, path: former }
  const migrated = loadTraffic(level, frozen, 3)
  assert.equal(migrated.routeVersion, ROUTE_VERSION)
  assert.deepEqual(migrated.entering[0].path.points, walk.path.points)
  const time = record => record.start + record.path.distance / FEEDER_SPEED
  assert.ok(Math.abs(time(migrated.entering[0]) - time(frozen.entering[0])) < 1e-8)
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

test('older active rounds are retired while stars, coins and purchases carry forward', () => {
  const saved = defaults()
  const profile = saved.profiles[0]
  profile.name = 'Mama'
  profile.stars = { 1: 3, 2: 2, 3: 1 }
  assert.ok(buyPlace(profile))
  profile.run = { id: 4, layout: 5, helps: 1, traffic: { boarded: 31 } }
  const restored = readData({ getItem: () => JSON.stringify(saved) }).profiles[0]
  assert.equal(restored.run, null)
  assert.equal(restored.name, 'Mama')
  assert.deepEqual(restored.stars, { 1: 3, 2: 2, 3: 1 })
  assert.equal(nextLevel(restored), 4)
  assert.equal(balance(restored), 40)
  assert.equal(placesFor(restored), 4)
})

test('a current save retains active boarding and available bays', () => {
  const level = { count: 2, queue: [0, 0, 0, 0, 1, 1], buses: [
    { id: 0, seats: 4, color: 0, cells: [], travel: [] },
    { id: 1, seats: 2, color: 1, cells: [], travel: [] },
  ] }
  const state = createTraffic(level, 6)
  const { slot } = dispatch(level, state, 1)
  state.parked[slot].arriving = false
  tickTraffic(level, state, .04)
  const data = serializeTraffic(state)
  const saved = loadTraffic(level, data, 6)
  assert.equal(saved.parked.length, BAY_COUNT)
  assert.equal(saved.places, 6)
  assert.equal(saved.parked[slot].reserved, 2)
  assert.equal(saved.boarding[0].path.points.at(-1).z, BAY_DOOR_Z)
  tickTraffic(level, saved, 25)
  assert.equal(saved.boarded, 2)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { blockers, findHint, getLevel, initialState, LEVELS, move, onBoard, restore, VEHICLES } from '../src/game.js'
import { CROWD_LIMIT, queueZone } from '../src/crowd.js'
import { defaults, nextLevel, readData, writeData } from '../src/storage.js'

test('all 20 levels have unique free spaces and a complete winning route', () => {
  assert.equal(LEVELS.length, 20)
  let previousTotal = 0
  for (const { id } of LEVELS) {
    const level = getLevel(id)
    const cells = level.buses.flatMap(bus => bus.cells)
    assert.equal(new Set(cells).size, cells.length, 'overlapping buses in level ' + id)
    assert.equal(level.queue.length, level.buses.reduce((sum, bus) => sum + bus.seats, 0))
    assert.ok(level.queue.length > previousTotal)
    previousTotal = level.queue.length
    assert.deepEqual(new Set(level.buses.map(bus => bus.type)), new Set(Object.keys(VEHICLES)))
    for (const bus of level.buses) assert.equal(bus.seats, VEHICLES[bus.type].seats)
    const zones = new Set(level.queue.slice(0, CROWD_LIMIT).map((_, rank) => queueZone(rank)))
    assert.deepEqual(zones, new Set(['gate', 'ring', 'east', 'west']))
    let state = initialState(level)
    assert.ok(onBoard(state, level.buses.at(-1).id))
    for (const bus of level.buses) {
      assert.deepEqual(blockers(level, state, bus), [], 'blocked solution in level ' + id)
      assert.equal(findHint(level, state), bus.id)
      state = move(level, state, bus.id).state
      assert.ok(state)
    }
    assert.equal(state.result, 'won')
    assert.equal(state.cursor, level.queue.length)
    assert.equal(state.mask, 0n)
    assert.ok(state.parked.every(slot => slot === null))
  }
})

test('blocked moves preserve the board and a full terminal can be undone', () => {
  const level = getLevel(1)
  const initial = initialState(level)
  const blockedBus = level.buses.find(bus => blockers(level, initial, bus).length)
  const blocked = move(level, initial, blockedBus.id)
  assert.equal(blocked.reason, 'blocked')
  assert.ok(blocked.blocked.length)
  assert.ok(onBoard(initial, blockedBus.id))
  const moves = [0, 1, 2, 4, 6, 3, 7, 8, 9]
  const history = restore(level, moves)
  assert.equal(history.at(-1).result, 'lost')
  assert.ok(history.at(-1).cursor < level.queue.length)
  assert.ok(history.at(-1).parked.every(Boolean))
  const undo = history.at(-2)
  assert.equal(undo.result, 'playing')
  assert.ok(onBoard(undo, moves.at(-1)))
})

test('profiles retain independent levels, settings and in-progress boards', () => {
  const memory = new Map()
  const storage = { getItem: key => memory.get(key), setItem: (key, value) => memory.set(key, value) }
  const saved = defaults()
  saved.profiles[0].stars = { 1: 3, 2: 2, 5: 3 }
  saved.profiles[0].run = { id: 3, layout: 2, moves: [0], helps: 1 }
  saved.profiles[0].settings.sounds = false
  saved.profiles[1].name = 'Mama'
  saved.active = 1
  assert.equal(writeData(saved, storage), true)
  const restored = readData(storage)
  assert.equal(restored.active, 1)
  assert.equal(nextLevel(restored.profiles[0]), 3)
  assert.equal(restored.profiles[0].settings.sounds, false)
  assert.deepEqual(restored.profiles[0].run, saved.profiles[0].run)
  assert.equal(restored.profiles[1].name, 'Mama')
  assert.equal(nextLevel(restored.profiles[1]), 1)
  assert.equal(restored.profiles[1].settings.sounds, true)
  assert.equal(restored.profiles[1].run, null)
  assert.equal(nextLevel(restored.profiles[2]), 1)
})

test('a saved half-played original round keeps its layout while a fresh one uses the expanded level', () => {
  const saved = defaults()
  saved.profiles[0].stars = { 1: 3 }
  saved.profiles[0].run = { id: 2, moves: [0], helps: 1 }
  saved.profiles[1].run = { id: 1, moves: [], helps: 0 }
  const restored = readData({ getItem: () => JSON.stringify(saved) })
  assert.deepEqual(restored.profiles[0].run, { id: 2, layout: 1, moves: [0], helps: 1 })
  assert.equal(restored.profiles[1].run.layout, 2)
  assert.equal(restored.profiles[0].stars[1], 3)
  const legacy = getLevel(2, restored.profiles[0].run.layout)
  assert.equal(legacy.queue.length, 24)
  assert.equal(getLevel(2).queue.length, 264)
})

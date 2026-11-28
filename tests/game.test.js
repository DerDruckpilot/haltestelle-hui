import assert from 'node:assert/strict'
import test from 'node:test'
import { blockers, findHint, getLevel, initialState, LEVELS, move, restore } from '../src/game.js'
import { defaults, nextLevel, readData, writeData } from '../src/storage.js'

test('all 20 levels have unique free spaces and a complete winning route', () => {
  assert.equal(LEVELS.length, 20)
  for (const { id } of LEVELS) {
    const level = getLevel(id)
    const cells = level.buses.flatMap(bus => bus.cells)
    assert.equal(new Set(cells).size, cells.length, 'overlapping buses in level ' + id)
    assert.equal(level.queue.length, level.buses.reduce((sum, bus) => sum + bus.seats, 0))
    let state = initialState(level)
    for (const bus of level.buses) {
      assert.deepEqual(blockers(level, state, bus), [], 'blocked solution in level ' + id)
      assert.equal(findHint(level, state), bus.id)
      state = move(level, state, bus.id).state
      assert.ok(state)
    }
    assert.equal(state.result, 'won')
    assert.equal(state.cursor, level.queue.length)
    assert.equal(state.mask, 0)
    assert.ok(state.parked.every(slot => slot === null))
  }
})

test('blocked moves preserve the board and a full terminal can be undone', () => {
  const level = getLevel(1)
  const initial = initialState(level)
  const blocked = move(level, initial, 4)
  assert.deepEqual(blocked, { reason: 'blocked', blocked: [1] })
  const moves = [1, 2, 3, 4]
  const history = restore(level, moves)
  assert.equal(history.at(-1).result, 'lost')
  assert.equal(history.at(-1).cursor, 0)
  assert.ok(history.at(-1).parked.every(Boolean))
  const undo = history.at(-2)
  assert.equal(undo.result, 'playing')
  assert.equal(move(level, undo, 0).state.cursor, 16)
})

test('profiles retain independent levels, settings and in-progress boards', () => {
  const memory = new Map()
  const storage = { getItem: key => memory.get(key), setItem: (key, value) => memory.set(key, value) }
  const saved = defaults()
  saved.profiles[0].stars = { 1: 3, 2: 2, 5: 3 }
  saved.profiles[0].run = { id: 3, moves: [0], helps: 1 }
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

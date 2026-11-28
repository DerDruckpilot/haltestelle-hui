import { CURRENT_LAYOUT, LEVELS, getLevel, restore } from './game.js'
import { LEVEL_COINS, PLACE_PRICES, START_PLACES, createTraffic, loadTraffic, serializeTraffic } from './traffic.js'

const KEY = 'haltestelle-hui.v1'
export const AVATARS = [
  { name: 'Stern', icon: 'star', fill: '#ffe1a1', ink: '#754c13' },
  { name: 'Wolke', icon: 'cloud', fill: '#dcdeff', ink: '#524cb5' },
  { name: 'Blitz', icon: 'zap', fill: '#bff0dc', ink: '#28785c' },
]

const settings = () => ({
  sounds: true, music: false, symbols: true, haptics: true,
  reduced: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
})

export function defaults() {
  return { active: 0, profiles: AVATARS.map(({ name }) => ({ name, settings: settings(), stars: {}, upgrades: 0, run: null })) }
}

export const cleared = profile => Object.keys(profile.stars).length
export const balance = profile => cleared(profile) * LEVEL_COINS - PLACE_PRICES.slice(0, profile.upgrades).reduce((total, cost) => total + cost, 0)
export const placesFor = profile => START_PLACES + profile.upgrades

export function buyPlace(profile) {
  const price = PLACE_PRICES[profile.upgrades]
  if (!price || balance(profile) < price) return false
  profile.upgrades++
  return true
}

export function nextLevel(profile) {
  return LEVELS.find(level => !profile.stars[level.id])?.id ?? LEVELS.length
}

export function readData(storage) {
  const data = defaults()
  try {
    const saved = JSON.parse((storage ?? globalThis.localStorage).getItem(KEY))
    if (!Array.isArray(saved?.profiles)) return data
    if (Number.isInteger(saved.active) && AVATARS[saved.active]) data.active = saved.active
    data.profiles.forEach((profile, i) => {
      const source = saved.profiles[i]
      if (!source) return
      if (typeof source.name === 'string' && source.name.trim()) profile.name = source.name.trim().slice(0, 18)
      for (const key of Object.keys(profile.settings)) {
        if (typeof source.settings?.[key] === 'boolean') profile.settings[key] = source.settings[key]
      }
      for (const { id } of LEVELS) {
        const score = source.stars?.[id]
        if (![1, 2, 3].includes(score)) break
        profile.stars[id] = score
      }
      const upgrades = Number.isInteger(source.upgrades) ? source.upgrades : 0
      while (profile.upgrades < upgrades && buyPlace(profile)) {
        // Reject purchases that exceed the earned balance.
      }
      const run = source.run
      if (!run || !Number.isInteger(run.id) || run.id < 1 || run.id > nextLevel(profile)) return
      let layout = [1, 2, 3, 4].includes(run.layout) && run.id <= 20 ? run.layout
        : run.layout == null && run.moves?.length && run.id <= 20 ? 1 : CURRENT_LAYOUT
      const level = getLevel(run.id, layout)
      const places = placesFor(profile)
      const current = loadTraffic(level, run.traffic, places)
      let history
      let state
      if (current) {
        history = Array.isArray(run.undo) ? run.undo.slice(-level.count).map(item => loadTraffic(level, item, places)).filter(Boolean) : []
        state = current
      } else {
        const moves = Array.isArray(run.moves) ? run.moves.slice(0, level.count) : []
        const legacy = restore(level, moves)
        if (legacy.at(-1).result === 'won') return
        history = legacy.slice(0, -1).map(item => createTraffic(level, places, item))
        state = createTraffic(level, places, legacy.at(-1))
      }
      if (state.result === 'won') return
      if (layout !== CURRENT_LAYOUT && !state.boarded && !history.length && !state.parked.some(Boolean)) {
        layout = CURRENT_LAYOUT
        state = createTraffic(getLevel(run.id, layout), places)
      }
      profile.run = {
        id: run.id, layout,
        traffic: serializeTraffic(state),
        undo: history.map(serializeTraffic),
        helps: Number.isInteger(run.helps) ? Math.max(0, run.helps) : 0,
      }
    })
  } catch {
    return data
  }
  return data
}

export function writeData(data, storage) {
  try {
    const target = storage ?? globalThis.localStorage
    target.setItem(KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

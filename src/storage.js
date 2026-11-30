import { CURRENT_LAYOUT, LEVELS, getLevel } from './game.js'
import { LEVEL_COINS, PLACE_PRICES, START_PLACES, loadTraffic, serializeTraffic } from './traffic.js'
import { LESSONS } from './lessons.js'

const KEY = 'haltestelle-hui.v1'
const BACKUP_FORMAT = 'haltestelle-hui-backup'
export const MAX_BACKUP_BYTES = 5_100_000
export const AVATARS = [
  { name: 'Stern', icon: 'star', fill: '#ffe1a1', ink: '#754c13' },
  { name: 'Wolke', icon: 'cloud', fill: '#dcdeff', ink: '#524cb5' },
  { name: 'Blitz', icon: 'zap', fill: '#bff0dc', ink: '#28785c' },
]

const settings = () => ({
  sounds: true, music: false, symbols: true, haptics: true,
  ambient: 28, battery: false,
  reduced: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
})

export function defaults() {
  return { active: 0, profiles: AVATARS.map(({ name }) => ({ name, settings: settings(), stars: {}, lessons: {}, upgrades: 0, run: null })) }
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

function normalize(saved) {
  const data = defaults()
  if (!Array.isArray(saved?.profiles)) return data
  if (Number.isInteger(saved.active) && AVATARS[saved.active]) data.active = saved.active
  data.profiles.forEach((profile, i) => {
    const source = saved.profiles[i]
    if (!source) return
    if (typeof source.name === 'string' && source.name.trim()) profile.name = source.name.trim().slice(0, 18)
    for (const key of Object.keys(profile.settings)) {
      if (typeof profile.settings[key] === 'boolean' && typeof source.settings?.[key] === 'boolean') profile.settings[key] = source.settings[key]
    }
    if (Number.isInteger(source.settings?.ambient)) profile.settings.ambient = Math.max(0, Math.min(100, source.settings.ambient))
    for (const { lesson } of LESSONS) {
      if (source.lessons?.[lesson] === true) profile.lessons[lesson] = true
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
    if (run?.layout !== CURRENT_LAYOUT || !Number.isInteger(run.id) || run.id < 1 || run.id > nextLevel(profile)) return
    const level = getLevel(run.id)
    const places = placesFor(profile)
    const state = loadTraffic(level, run.traffic, places)
    if (!state || state.result === 'won') return
    const history = Array.isArray(run.undo) ? run.undo.slice(-level.count).map(item => loadTraffic(level, item, places)).filter(Boolean) : []
    profile.run = {
      id: run.id, layout: CURRENT_LAYOUT,
      traffic: serializeTraffic(state),
      undo: history.map(serializeTraffic),
      helps: Number.isInteger(run.helps) ? Math.max(0, run.helps) : 0,
    }
  })
  return data
}

export function readData(storage) {
  try {
    return normalize(JSON.parse((storage ?? globalThis.localStorage).getItem(KEY)))
  } catch {
    return defaults()
  }
}

export function makeBackup(data) {
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, data })
}

export function readBackup(raw) {
  if (raw.length > MAX_BACKUP_BYTES) throw new Error('Die Datei ist zu groß.')
  const { format, version, data } = JSON.parse(raw) ?? {}
  if (format !== BACKUP_FORMAT || version !== 1 || !Number.isInteger(data?.active) || !AVATARS[data.active] ||
      !Array.isArray(data.profiles) || data.profiles.length !== AVATARS.length ||
      !data.profiles.every(profile => typeof profile?.name === 'string' && profile.name.trim().length > 0 &&
        profile.stars && typeof profile.stars === 'object' && !Array.isArray(profile.stars) &&
        Number.isInteger(profile.upgrades) && profile.upgrades >= 0 && profile.upgrades <= PLACE_PRICES.length)) {
    throw new Error('Das ist keine unterstützte Spielstand-Datei.')
  }
  const restored = normalize(data)
  if (data.profiles.some((source, index) => {
    const player = restored.profiles[index]
    return Object.keys(source.stars).length !== cleared(player) || source.upgrades !== player.upgrades ||
      (source.run && (!player.run || player.run.undo.length !== source.run.undo?.length))
  })) throw new Error('Die Datei enthält einen unvollständigen oder ungültigen Spielstand.')
  return restored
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

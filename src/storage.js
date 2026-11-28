import { CURRENT_LAYOUT, LEVELS, getLevel, restore } from './game.js'

const KEY = 'haltestelle-hui.v1'
export const AVATARS = [
  { name: 'Stern', icon: 'star', fill: '#ffe1a1', ink: '#754c13' },
  { name: 'Wolke', icon: 'cloud', fill: '#dcdeff', ink: '#524cb5' },
  { name: 'Blitz', icon: 'zap', fill: '#bff0dc', ink: '#28785c' },
]

const settings = () => ({
  sounds: true, music: false, symbols: true,
  reduced: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
})

export function defaults() {
  return { active: 0, profiles: AVATARS.map(({ name }) => ({ name, settings: settings(), stars: {}, run: null })) }
}

export const cleared = profile => Object.keys(profile.stars).length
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
      const run = source.run
      if (!run || !Number.isInteger(run.id) || run.id < 1 || run.id > nextLevel(profile) || !Array.isArray(run.moves)) return
      const layout = run.layout === 1 || (run.layout == null && run.moves.length) ? 1 : CURRENT_LAYOUT
      const level = getLevel(run.id, layout)
      const moves = run.moves.slice(0, level.count)
      const history = restore(level, moves)
      if (history.at(-1).result === 'won') return
      profile.run = {
        id: run.id, layout,
        moves: moves.slice(0, history.length - 1),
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

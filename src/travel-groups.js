export const GROUP_MARKS = ['diamond', 'star', 'triangle', 'heart', 'circle']

export function withTravelGroups(level) {
  if (level.id < 2) return level
  const groups = new Map()
  const stops = level.id < 11 ? [8, .49] : [8, .26, .48, .72, .88]
  for (const [mark, stop] of stops.entries()) {
    const from = stop < 1 ? Math.floor(level.queue.length * stop) : stop
    const size = level.id >= 11 && mark % 2 ? 3 : 2
    const until = Math.min(from + 28, level.queue.length - size + 1, stop >= 1 ? level.ringSize - size + 1 : Infinity)
    for (let id = from; id < until; id++) {
      const members = Array.from({ length: size }, (_, index) => id + index)
      if (members.some(rider => groups.has(rider) || level.queue[rider] !== level.queue[id])) continue
      const group = { mark, members }
      for (const rider of members) groups.set(rider, group)
      break
    }
  }
  return { ...level, groups }
}

export const travelGroup = (level, state, id) => state.groupsEnabled ? level.groups?.get(id) : undefined

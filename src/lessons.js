import { CURRENT_LAYOUT, placement, VEHICLES } from './game.js'
import { createTraffic, START_PLACES } from './traffic.js'
import { RING_SIZE } from './walkway.js'

const riders = (color, count) => Array(count).fill(color)
const plans = [
  {
    lesson: 'gate', name: 'Die erste Schranke', icon: 'lock', district: 0,
    brief: 'Ein voll besetzter Schlüsselbus öffnet Schranke A.',
    buses: [
      [2, 2, 0, 'car', 2, { keys: [0] }], [8, 6, 0, 'car', 1],
      [4, 8, 3, 'car', 0], [10, 1, 1, 'car', 3],
    ],
    gate: [8, 3],
    queue: [2, 1, 0, 3, 2, 1, 0, 3].flatMap(color => riders(color, 4)),
  },
  {
    lesson: 'group', name: 'Drei reisen zusammen', icon: 'users', district: 8,
    brief: 'Drei Reisende mit gleichen Koffern brauchen drei Plätze im selben Fahrzeug.',
    buses: [
      [2, 2, 0, 'car', 5], [8, 3, 0, 'car', 5],
      [3, 5, 3, 'van', 0], [8, 6, 1, 'van', 2], [9, 8, 2, 'car', 4],
    ],
    queue: [...riders(5, 9), ...riders(0, 16), ...riders(2, 16), ...riders(4, 8), ...riders(5, 7)],
  },
  {
    lesson: 'split', name: 'Ein Bus, zwei Abteile', icon: 'diamond', district: 10, ringSize: 24,
    brief: 'Der Gelenkbus fährt erst ab, wenn beide farbigen Abteile voll sind.',
    buses: [
      [5, 1, 0, 'articulated', 2, { sections: [{ color: 2, seats: 18 }, { color: 4, seats: 18 }] }],
      [2, 5, 3, 'car', 0], [9, 3, 1, 'car', 1], [9, 8, 2, 'car', 3],
    ],
    queue: [...riders(2, 18), ...riders(0, 8), ...riders(1, 8), ...riders(3, 8), ...riders(4, 18)],
  },
]

export const LESSONS = plans.map((plan, index) => {
  const level = {
    id: -(index + 1), lesson: plan.lesson, name: plan.name, brief: plan.brief, icon: plan.icon, district: plan.district,
    width: 12, height: 11, layout: CURRENT_LAYOUT, ringSize: plan.ringSize ?? RING_SIZE, plannedPlaces: START_PLACES, count: plan.buses.length,
    queue: plan.queue, gates: [],
  }
  level.buses = plan.buses.map(([x, y, direction, type, color, features], id) =>
    ({ ...placement(level, x, y, direction, VEHICLES[type].cells), id, type, color, seats: VEHICLES[type].seats, ...features }))
  if (plan.gate) level.gates.push({ id: 0, cell: plan.gate[1] * level.width + plan.gate[0], direction: 0, keyBus: 0 })
  if (plan.lesson === 'group') {
    const group = { mark: 0, members: [6, 7, 8] }
    level.groups = new Map(group.members.map(id => [id, group]))
  }
  return level
})

export function lessonTraffic(level) {
  if (level.lesson !== 'group') return createTraffic(level)
  const state = createTraffic(level, START_PLACES, {
    cursor: 6, mask: (1n << BigInt(level.count)) - 2n, parked: [{ id: 0, left: 2 }],
  })
  state.groupsEnabled = true
  return state
}

export function lessonInstruction(level, state) {
  if (level.lesson === 'gate') {
    if (state.openedGates) return 'Schranke A ist offen. Jetzt ist die Ausfahrt frei.'
    if (state.parked.some(bay => bay?.id === 0)) return 'Sobald alle türkisen Fahrgäste drin sind, öffnet sich Schranke A.'
    return 'Schick das türkise Fahrzeug mit dem A zur Haltestelle.'
  }
  if (level.lesson === 'group') {
    if (state.boarding.some(walk => walk.togetherAt != null)) return 'Die drei Reisenden steigen jetzt gemeinsam ein.'
    if (state.mask & 2n) return 'Zwei Plätze reichen der Dreiergruppe nicht. Schick das zweite orange Auto los.'
    return 'Schick auch die anderen Farben los. So rücken die restlichen Fahrgäste nach.'
  }
  if (state.mask & 1n) return 'Schick den zweifarbigen Gelenkbus zur Haltestelle.'
  const bay = state.parked.find(item => item?.id === 0)
  if (bay?.leftBySection[0] === 0) return 'Türkis ist voll. Andere Fahrzeuge machen im Kreisel Platz für Lila.'
  return 'Beide Abteile haben eigene Anzeigen. Erst wenn beide voll sind, fährt der Bus.'
}

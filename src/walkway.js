export const WALK_SPEED = .525
export const TERMINAL = { xRadius: 3.16, zRadius: 2.33, z: -7.10 }
export const RING_ROWS = 28
export const RING_SIZE = RING_ROWS * 4
export const INLET_VISIBLE = 45
export const CROWD_LIMIT = RING_SIZE + INLET_VISIBLE * 2
export const BAY_COUNT = 7
export const BAY_Z = -1.67
export const BAY_ANGLE = .24

const samplesPerLap = 168
const tau = Math.PI * 2

export const bayX = slot => (slot - (BAY_COUNT - 1) / 2) * 1.47 + .18
export const inletPoints = side => [
  { x: side * 3.31, z: -8.20 }, { x: side * 4.48, z: -8.91 },
  { x: side * 4.86, z: -10.21 }, { x: side * 4.60, z: -12.51 },
]

export function pathOf(points) {
  let distance = 0
  const marks = points.map((point, i) => {
    if (i) distance += Math.hypot(point.x - points[i - 1].x, point.z - points[i - 1].z)
    return distance
  })
  return { points, marks, distance }
}

export function walkAt(path, distance, out = {}) {
  const position = Math.max(0, Math.min(path.distance, distance))
  let lo = 0
  let hi = path.marks.length - 1
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1
    if (path.marks[mid] < position) lo = mid
    else hi = mid
  }
  const a = path.points[lo]
  const b = path.points[hi]
  const from = path.marks[lo]
  const amount = (position - from) / (path.marks[hi] - from || 1)
  out.x = a.x + (b.x - a.x) * amount
  out.z = a.z + (b.z - a.z) * amount
  out.yaw = Math.atan2(a.x - b.x, a.z - b.z)
  return out
}

const mod = (a, b) => ((a % b) + b) % b
const lanes = Array.from({ length: 4 }, (_, lane) => {
  const offset = (lane - 1.5) * .235
  return pathOf(Array.from({ length: samplesPerLap + 1 }, (_, i) => {
    const angle = i / samplesPerLap * tau
    return { x: Math.sin(angle) * (TERMINAL.xRadius + offset), z: TERMINAL.z + Math.cos(angle) * (TERMINAL.zRadius + offset) }
  }))
})

export function ringPosition(seat, time, out) {
  const lap = lanes[seat % 4]
  const distance = mod(time * WALK_SPEED + lap.distance * (.037 - (seat >> 2) / RING_ROWS), lap.distance)
  return walkAt(lap, distance, out)
}

const merges = [-1, 1].map(side => lanes.map(lap => {
  const from = inletPoints(side)[0]
  let index = 0
  let best = Infinity
  lap.points.forEach((point, i) => {
    const d = Math.hypot(point.x - from.x, point.z - from.z)
    if (d < best) {
      best = d
      index = i
    }
  })
  return { mark: lap.marks[index], point: lap.points[index] }
}))

export function mergeIn(seat, time, side) {
  const lane = seat % 4
  const lap = lanes[lane]
  const { mark, point } = merges[side][lane]
  const distance = time * WALK_SPEED + lap.distance * (.037 - (seat >> 2) / RING_ROWS)
  return { point, wait: mod(mark - distance, lap.distance) / WALK_SPEED }
}

export function boardingPath(from, slot) {
  const x = bayX(slot)
  return pathOf([{ x: from.x, z: from.z },
    { x: from.x * .43 + x * .57, z: Math.max(from.z, -3.63) }, { x: x - .48, z: BAY_Z + .03 }])
}

const feederPaths = [-1, 1].map(side => pathOf(inletPoints(side)))
export const FEEDER_START = .74
export const FEEDER_GAP = .33

export function inletPosition(side, id, distance, out) {
  const target = walkAt(feederPaths[side], distance, out)
  const column = ((id >> 1) % 3 - 1) * .27
  target.x += Math.cos(target.yaw) * column
  target.z -= Math.sin(target.yaw) * column
  return target
}

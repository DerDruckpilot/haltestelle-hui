export const RING_SPEED = 1.02
export const FEEDER_SPEED = 1.98
export const BOARDING_SPEED = 2.15
export const ROUTE_VERSION = 4
export const SCENE_FRAME = { width: 12.24, height: 20.58, top: 11.40, plazaTop: .59, plazaHeight: 6.665446, plazaScale: .84, cameraY: 24, cameraZ: 17.4, centerZ: 1.47 }
export const TERMINAL = { z: -7.10 }
export const RING_ROWS = 18
export const RING_SIZE = RING_ROWS * 4
export const LEGACY_RING_SIZE = 112
export const INLET_VISIBLE = 45
export const CROWD_LIMIT = LEGACY_RING_SIZE + INLET_VISIBLE * 2
export const BAY_COUNT = 7
export const BAY_Z = -2.02
export const BAY_DOOR_Z = -1.64
export const BAY_ANGLE = .24

const samplesPerLap = 192
const tau = Math.PI * 2
const center = { u: .493, v: .531 }
const tilt = Math.atan2(SCENE_FRAME.cameraZ - SCENE_FRAME.centerZ, SCENE_FRAME.cameraY)
const ground = .11
const plateTop = SCENE_FRAME.top - SCENE_FRAME.plazaTop
const scale = SCENE_FRAME.plazaScale

// Radial limits of the asphalt in the Blumenpark image, clockwise from the lower exit.
const inner = [.57,.57,.57,.58,.59,.60,.61,.61,.63,.64,.65,.67,.69,.70,.71,.71,
  .71,.71,.71,.71,.70,.69,.67,.66,.64,.62,.61,.60,.59,.57,.57,.56]
const outer = [.91,.91,.91,.91,.91,.92,.92,.94,.94,.95,.96,.96,.96,.96,.95,.93,
  .93,.93,.94,.95,.96,.96,.96,.95,.95,.94,.92,.91,.90,.90,.91,.91]

export const bayX = slot => (slot - (BAY_COUNT - 1) / 2) * 1.47 + .18

function fromPlate(u, v) {
  return {
    x: (u - .5) * SCENE_FRAME.width * scale,
    z: SCENE_FRAME.centerZ + ((1 - scale + v * scale) * SCENE_FRAME.plazaHeight - plateTop + ground * Math.sin(tilt)) / Math.cos(tilt),
  }
}

export function toPlate({ x, z }) {
  return {
    u: x / (SCENE_FRAME.width * scale) + .5,
    v: ((plateTop + (z - SCENE_FRAME.centerZ) * Math.cos(tilt) - ground * Math.sin(tilt)) / SCENE_FRAME.plazaHeight - 1 + scale) / scale,
  }
}

const inletCoordinates = [
  [.231, .428], [.188, .402], [.143, .348], [.108, .287], [.099, .207], [.108, .123], [.145, -.01], [.174, -.20],
]

export const inletPoints = side => inletCoordinates.map(([u, v]) => fromPlate(side < 0 ? u : 1 - u, v))

export function pathOf(points) {
  let distance = 0
  const marks = points.map((point, i) => {
    if (i) distance += Math.hypot(point.x - points[i - 1].x, point.z - points[i - 1].z)
    return distance
  })
  return { points, marks, distance }
}

function indexAt(path, distance) {
  const position = Math.max(0, Math.min(path.distance, distance))
  let lo = 0
  let hi = path.marks.length - 1
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1
    if (path.marks[mid] < position) lo = mid
    else hi = mid
  }
  return lo + (position - path.marks[lo]) / (path.marks[hi] - path.marks[lo] || 1)
}

function pointAt(points, index, out = {}) {
  const i = Math.min(points.length - 2, Math.floor(index))
  const a = points[i]
  const b = points[i + 1]
  const amount = index - i
  out.x = a.x + (b.x - a.x) * amount
  out.z = a.z + (b.z - a.z) * amount
  out.yaw = Math.atan2(a.x - b.x, a.z - b.z)
  return out
}

export function walkAt(path, distance, out) {
  return pointAt(path.points, indexAt(path, distance), out)
}

const mod = (a, b) => ((a % b) + b) % b
const lerp = (a, b, t) => a + (b - a) * t
const laneOffsets = [.25, .42, .59, .76]

export function ringBoundary(phase, lane) {
  const index = mod(phase, 1) * inner.length
  const lo = Math.floor(index)
  const hi = (lo + 1) % inner.length
  const radius = lerp(lerp(inner[lo], inner[hi], index - lo), lerp(outer[lo], outer[hi], index - lo), lane)
  const angle = phase * tau
  return fromPlate(center.u + .33 * Math.sin(angle) * radius, center.v + .391 * Math.cos(angle) * radius)
}

const samples = lane => Array.from({ length: samplesPerLap + 1 }, (_, i) => ringBoundary(i / samplesPerLap, lane))
const lanes = laneOffsets.map(samples)
const median = pathOf(samples(.5))
const ringDistance = (seat, time, size) => time * RING_SPEED + median.distance * (.037 - (seat >> 2) * 4 / size)

export function ringPosition(seat, time, out, size = RING_SIZE) {
  const index = indexAt(median, mod(ringDistance(seat, time, size), median.distance))
  return pointAt(lanes[seat % 4], index, out)
}

const mergeEntrySamples = [137, 51]
const mergeEndSamples = [145, 59]

export function mergeIn(seat, time, side, size) {
  return mod(median.marks[mergeEndSamples[side]] - ringDistance(seat, time, size), median.distance) / RING_SPEED
}

export function canBoard(point) {
  const { u, v } = toPlate(point)
  return v > .775 && Math.abs(u - .5) < .145
}

export function boardingPath(from, slot) {
  const door = { x: bayX(slot) - .48, z: BAY_DOOR_Z }
  const walkway = -3.45
  const exitX = Math.max(-1.74, Math.min(1.74, from.x))
  const start = from.z < walkway && !canBoard(from)
    ? { x: exitX, z: Math.max(from.z, -4.85) } : { x: from.x, z: from.z }
  if (start.z >= -3.04) return pathOf([start, door])
  return pathOf([start,
    { x: exitX, z: Math.max(start.z, walkway) },
    { x: door.x, z: -3.04 },
    door,
  ])
}

function softPath(points) {
  const smoothed = [points[0]]
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1]
    const b = points[i]
    const c = points[i + 1]
    const entry = { x: lerp(b.x, a.x, .23), z: lerp(b.z, a.z, .23) }
    const exit = { x: lerp(b.x, c.x, .23), z: lerp(b.z, c.z, .23) }
    for (let n = 0; n <= 5; n++) {
      const t = n / 5
      smoothed.push({ x: lerp(lerp(entry.x, b.x, t), lerp(b.x, exit.x, t), t),
        z: lerp(lerp(entry.z, b.z, t), lerp(b.z, exit.z, t), t) })
    }
  }
  return pathOf([...smoothed, points.at(-1)])
}

const feederPaths = [-1, 1].map(side => softPath(inletPoints(side)))
export const FEEDER_START = .71
export const FEEDER_GAP = .33

export function inletPosition(side, id, distance, out) {
  const target = walkAt(feederPaths[side], distance, out)
  const column = ((id >> 1) % 3 - 1) * .22
  target.x += Math.cos(target.yaw) * column
  target.z -= Math.sin(target.yaw) * column
  return target
}

export function enteringPath(side, id, seat) {
  const points = [.71, .48, .25, 0].map(distance => inletPosition(side, id, distance))
  const first = mergeEntrySamples[side]
  const last = mergeEndSamples[side]
  for (let i = first; i <= last; i++) {
    const lane = lerp(.82, laneOffsets[seat % 4], (i - first) / (last - first))
    points.push(ringBoundary(i / samplesPerLap, lane))
  }
  return pathOf(points)
}

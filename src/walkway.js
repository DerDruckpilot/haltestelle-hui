export const RING_SPEED = 1.02
export const FEEDER_SPEED = 1.98
export const BOARDING_SPEED = 2.15
export const ROUTE_VERSION = 7
export const SCENE_FRAME = { width: 12.24, cameraY: 24, cameraZ: 17.4, centerZ: 1.47 }
export const TERMINAL = { z: -6.54 }
export const RING_LANES = 3
export const RING_SIZE = 14 * RING_LANES
export const LEGACY_RING_SIZE = 112
export const INLET_VISIBLE = 45
export const CROWD_LIMIT = RING_SIZE + INLET_VISIBLE * 2
export const LOT_FRONT = 1.08
export const LOT_REAR = 12.51
export const LOT_Z = (LOT_FRONT + LOT_REAR) * .5
export const DRIVE_LANE_Z = .40
export const LOT_SIDE_X = 5.70
export const BAY_COUNT = 7
export const BAY_Z = -2.02
export const BAY_DOOR_Z = -1.64
export const BAY_ANGLE = .24
export const APRON_EDGE = -4.32

// Radius, render shape, and phase of the district walks. Rendering and
// crowd movement sample the same curves, including where the queues join.
const courses = [
  [2.17, 1.66, 1, .018, 5], [2.23, 1.54, .98, .043, 3], [2.11, 1.60, .84, .025, 4],
  [2.13, 1.63, 1.08, .034, 5], [2.15, 1.57, .88, .035, 6], [2.22, 1.53, .96, .027, 5],
  [2.09, 1.64, .93, .050, 4], [2.20, 1.53, .87, .026, 6],
  [2.14, 1.52, 1.06, .025, 4], [2.18, 1.54, .93, .032, 3],
  [2.15, 1.54, .83, .036, 6], [2.12, 1.58, .97, .041, 5],
]
const samplesPerLap = 144
const mergeEntrySamples = [105, 38]
const mergeEndSamples = [111, 44]
const laneOffsets = [.23, .50, .77]
const tilt = Math.atan2(SCENE_FRAME.cameraZ - SCENE_FRAME.centerZ, SCENE_FRAME.cameraY)
const depthScale = Math.cos(tilt)
const verticalScale = Math.sin(tilt)
const mod = (a, b) => ((a % b) + b) % b
const lerp = (a, b, t) => a + (b - a) * t
const power = (value, exponent) => Math.sign(value) * Math.abs(value) ** exponent

export const bayX = slot => (slot - (BAY_COUNT - 1) / 2) * 1.47 + .18

export function lotGrid(level) {
  return {
    cellX: Math.min(10.8 / level.width, 1.37),
    cellZ: Math.min((LOT_REAR - LOT_FRONT - .70) / level.height, 1.54),
  }
}

export function sceneBounds(width, height, bottomInset = 0) {
  const panorama = Math.min(width * .75, height * .39)
  const footer = Math.max(12, bottomInset) + Math.min(63, height * .14)
  const roadDepth = (LOT_REAR + .38 - APRON_EDGE) * depthScale
  const visibleRoad = Math.max(1, height - panorama - footer)
  const sceneWidth = Math.max(SCENE_FRAME.width, roadDepth * width / visibleRoad)
  const sceneHeight = sceneWidth * height / width
  const top = panorama * sceneWidth / width - (APRON_EDGE - SCENE_FRAME.centerZ) * depthScale + .012 * verticalScale
  return { width: sceneWidth, height: sceneHeight, top, panorama }
}

export function projectGround(x, y, z, frame) {
  return {
    x: 50 + x / frame.width * 100,
    y: (frame.top + (z - SCENE_FRAME.centerZ) * depthScale - y * verticalScale) / frame.height * 100,
  }
}

export function ringBoundary(phase, lane, district = 0) {
  const [rx, rz, exponent, ripple, lobes] = courses[district]
  const angle = phase * Math.PI * 2
  const radius = 1 + ripple * Math.cos(angle * lobes + district * .44)
  return {
    x: (rx - .87 * (1 - lane)) * power(Math.sin(angle), exponent) * radius,
    z: TERMINAL.z + (rz - .78 * (1 - lane)) * power(Math.cos(angle), exponent) * radius,
  }
}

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
    const mid = (lo + hi) >> 1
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
  out.x = lerp(a.x, b.x, amount)
  out.z = lerp(a.z, b.z, amount)
  out.yaw = Math.atan2(a.x - b.x, a.z - b.z)
  return out
}

export function walkAt(path, distance, out) {
  return pointAt(path.points, indexAt(path, distance), out)
}

function smoothPath(points) {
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

function courseFeed(side, district) {
  const sign = side ? 1 : -1
  const join = ringBoundary(mergeEntrySamples[side] / samplesPerLap, .83, district)
  return smoothPath([
    join, { x: join.x + sign * .64, z: join.z - .08 },
    { x: sign * 3.70, z: TERMINAL.z - .43 }, { x: sign * 5.15, z: TERMINAL.z - .86 },
    { x: sign * 8.25, z: TERMINAL.z - 1.22 }, { x: sign * 34, z: TERMINAL.z - 1.22 },
  ])
}

const walks = courses.map((_, district) => {
  const samples = lane => Array.from({ length: samplesPerLap + 1 }, (_, i) => ringBoundary(i / samplesPerLap, lane, district))
  return { lanes: laneOffsets.map(samples), median: pathOf(samples(.5)), inlets: [courseFeed(0, district), courseFeed(1, district)] }
})
export const feederWalk = (side, district = 0) => walks[district].inlets[side]

const ringDistance = (seat, time, size, median) =>
  time * RING_SPEED + median.distance * (.034 - Math.floor(seat / RING_LANES) * RING_LANES / size)

export function ringPosition(seat, time, out, size = RING_SIZE, district = 0) {
  const { lanes, median } = walks[district]
  const distance = mod(ringDistance(seat, time, size, median), median.distance)
  return pointAt(lanes[seat % RING_LANES], indexAt(median, distance), out)
}

export function mergeIn(seat, time, side, size, district = 0) {
  const { median } = walks[district]
  return mod(median.marks[mergeEndSamples[side]] - ringDistance(seat, time, size, median), median.distance) / RING_SPEED
}

export function canBoard(point) {
  return point.z > TERMINAL.z + .67 && Math.abs(point.x) < 1.23
}

export function nextBoardingTime(seat, time, size, district = 0) {
  const lap = walks[district].median.distance / RING_SPEED
  const point = {}
  for (let delay = 0; delay <= lap; delay += .075) {
    if (canBoard(ringPosition(seat, time + delay, point, size, district))) return time + delay
  }
  return time + lap
}

export function boardingPath(from, slot) {
  const door = { x: bayX(slot) - .48, z: BAY_DOOR_Z }
  if (from.z >= -3.04) return pathOf([from, door])
  return pathOf([from, { x: from.x, z: -3.64 }, { x: door.x, z: -3.04 }, door])
}

export const FEEDER_START = .76
export const FEEDER_GAP = .35

export function inletPosition(side, id, distance, out, district = 0) {
  const target = walkAt(feederWalk(side, district), distance, out)
  const column = ((id >> 1) % 3 - 1) * .23
  target.x += Math.cos(target.yaw) * column
  target.z -= Math.sin(target.yaw) * column
  return target
}

export function enteringPath(side, id, seat, district = 0) {
  const points = [FEEDER_START, .50, .25, 0].map(distance => inletPosition(side, id, distance, {}, district))
  const first = mergeEntrySamples[side]
  const last = mergeEndSamples[side]
  for (let i = first; i <= last; i++) {
    const lane = lerp(.83, laneOffsets[seat % RING_LANES], (i - first) / (last - first))
    points.push(ringBoundary(i / samplesPerLap, lane, district))
  }
  return pathOf(points)
}

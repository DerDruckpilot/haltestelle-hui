import {
  Color, CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, SphereGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { COLORS } from './game.js'

const vehicleForms = new Map()
const paint = new Map()
const fixedInks = {
  glass: ['#142f48', .19], tint: ['#416881', .24], seal: ['#202d3b', .47],
  rubber: ['#171c24', .62], tireWall: ['#333b43', .55], hub: ['#d9e4ed', .26],
  lamps: ['#fff0bb', .22], rear: ['#ed3261', .28], indicator: ['#ffa921', .33],
  chrome: ['#b5c0cd', .27], plate: ['#f5ecdc', .43],
}

function vehicleMaterial(name, index) {
  const key = name + ':' + index
  if (paint.has(key)) return paint.get(key)
  const main = new Color(COLORS[index].hex)
  const highlight = main.clone().lerp(new Color('#fff2ce'), .095)
  const [color, roughness] = fixedInks[name] ?? [
    name === 'roof' ? highlight : name === 'lip' ? main.clone().multiplyScalar(.72) : main, .27,
  ]
  const material = new MeshPhysicalMaterial({
    color, roughness, clearcoat: name === 'rubber' ? 0 : .38, clearcoatRoughness: .24,
    metalness: name === 'chrome' || name === 'hub' ? .29 : .08,
  })
  if (name === 'lamps' || name === 'rear' || name === 'indicator') {
    material.emissive.set(name === 'lamps' ? '#ffc467' : color)
    material.emissiveIntensity = name === 'lamps' ? .46 : .19
  }
  paint.set(key, material)
  return material
}

function modelParts() {
  const pieces = new Map()
  const add = (name, mesh, x, y, z) => {
    mesh.translate(x, y, z)
    if (!pieces.has(name)) pieces.set(name, [])
    pieces.get(name).push(mesh.index ? mesh.toNonIndexed() : mesh)
    if (mesh.index) mesh.dispose()
  }
  const box = (name, w, h, d, x, y, z, radius, tilt = 0) => {
    const mesh = new RoundedBoxGeometry(w, h, d, radius < .032 ? 1 : 2, radius)
    if (tilt) mesh.rotateX(tilt)
    add(name, mesh, x, y, z)
  }
  const bulb = (name, x, y, z, sx, sy, sz) => {
    const shape = new SphereGeometry(1, 9, 7)
    shape.scale(sx, sy, sz)
    add(name, shape, x, y, z)
  }
  const pack = () => [...pieces].map(([name, collection]) => {
    const merged = mergeGeometries(collection)
    collection.forEach(shape => shape.dispose())
    return [name, merged]
  })
  return { box, bulb, add, pack }
}

function vehicleForm(type) {
  if (vehicleForms.has(type)) return vehicleForms.get(type)
  const { box, bulb, add, pack } = modelParts()
  const car = type === 'car'
  const bus = type === 'bus'
  const roofDepth = car ? .53 : bus ? .91 : .76
  const roofCenter = car ? .033 : bus ? 0 : .035

  box('rubber', .84, .13, .89, 0, .16, 0, .062)
  box('lip', .95, .27, .98, 0, .32, 0, .121)
  box('body', 1, car ? .36 : .49, .99, 0, car ? .50 : .55, 0, .143)
  box('body', .91, car ? .31 : .40, roofDepth, 0, car ? .769 : .779, roofCenter, .13)
  box('roof', .89, car ? .12 : .16, roofDepth * .97, 0, car ? .92 : .913, roofCenter, .074)
  if (car) {
    box('roof', .89, .140, .23, 0, .646, -.350, .066)
    box('body', .91, .126, .15, 0, .64, .408, .056)
  }

  const front = roofCenter - roofDepth / 2
  const back = roofCenter + roofDepth / 2
  const windshieldY = car ? .772 : .737
  box('seal', car ? .78 : .83, .247, .061, 0, windshieldY, front - .006, .045, .17)
  box('glass', car ? .72 : .77, .211, .067, 0, windshieldY, front - .020, .034, .17)
  box('tint', car ? .59 : .64, .036, .017, -.024, windshieldY + .066, front - .054, .012, .17)
  box('seal', .74, .196, .040, 0, .758, back + .010, .032, -.10)
  box('glass', .67, .156, .047, 0, .758, back + .020, .028, -.10)
  // Fine wipers, body seals and sliding-door rails are visible on the parking-angle models.
  for (const sign of [-1, 1]) {
    const points = new RoundedBoxGeometry(.245, .016, .022, 1, .008)
    points.rotateZ(sign * .12)
    add('seal', points, sign * .14, windshieldY - .068, front - .057)
  }
  const panes = bus ? 5 : car ? 2 : 3
  for (const x of [-.459, .459]) {
    const sign = Math.sign(x)
    const rowDepth = roofDepth * .88
    for (let i = 0; i < panes; i++) {
      const z = roofCenter + rowDepth * ((i + .5) / panes - .5)
      box('seal', .036, .239, rowDepth / panes - .009, x, .742, z, .019)
      box('glass', .045, .189, rowDepth / panes - .033, x, .751, z, .017)
      box('tint', .056, .021, rowDepth / panes - .062, x, .813, z, .008)
    }
    const doorZ = car ? -.028 : -.245
    box('seal', .012, .187, .008, sign * .500, .497, doorZ, .005)
    box('chrome', .020, .019, .076, sign * .500, .609, doorZ + .063, .008)
    if (!car) {
      box('seal', .012, .236, .010, sign * .501, .480, doorZ + .187, .006)
      box('chrome', .015, .016, bus ? .146 : .284, sign * .504, .547, doorZ + .171, .007)
    }
    box('lip', .029, .040, .73, x * 1.077, .403, .018, .012)
    box('roof', .026, .014, .67, x * 1.078, .449, .031, .006)
    if (bus) {
      for (let i = 0; i < 4; i++) box('seal', .018, .014, .15, sign * .500, .491 + .025 * i, .344, .006)
    }
  }

  box('seal', .53, .108, .026, 0, .345, -.496, .019)
  box('glass', .45, .075, .031, 0, .352, -.500, .014)
  for (let i = 0; i < 3; i++) box('chrome', .41, .012, .015, 0, .325 + i * .025, -.520, .006)
  box('lip', .83, .088, .058, 0, .269, -.488, .038)
  box('chrome', .57, .022, .033, 0, .268, -.522, .011)
  box('lip', .81, .082, .056, 0, .255, .489, .035)
  box('plate', .20, .063, .019, 0, .373, .501, .009)
  box('chrome', .31, .022, .027, 0, .264, .520, .010)

  for (const side of [-1, 1]) {
    bulb('seal', side * .329, .555, -.486, .133, .110, .044)
    bulb('lamps', side * .334, .572, -.505, .104, .074, .033)
    bulb('chrome', side * .304, .588, -.528, .029, .033, .010)
    bulb('indicator', side * .421, .548, -.493, .034, .041, .027)
    bulb('rear', side * .363, .531, .489, .091, .088, .026)
    bulb('indicator', side * .363, .474, .503, .062, .028, .013)
    box('seal', .095, .049, .049, side * .482, .727, front - .02, .018)
    box('body', .092, .090, .092, side * .538, .742, front - .02, .033)
    box('chrome', .063, .055, .015, side * .545, .752, front + .029, .013)
    for (const axle of [-.317, .324]) {
      const wheel = new CylinderGeometry(.196, .196, .127, 17)
      wheel.scale(1, 1, .56)
      wheel.rotateZ(Math.PI / 2)
      add('rubber', wheel, side * .444, .218, axle)
      const wall = new CylinderGeometry(.159, .159, .026, 15)
      wall.scale(1, 1, .57)
      wall.rotateZ(Math.PI / 2)
      add('tireWall', wall, side * .508, .218, axle)
      const hub = new CylinderGeometry(.103, .103, .024, 14)
      hub.scale(1, 1, .55)
      hub.rotateZ(Math.PI / 2)
      add('hub', hub, side * .527, .216, axle)
      for (let spoke = 0; spoke < 5; spoke++) {
        const angle = spoke * Math.PI * 2 / 5
        bulb('seal', side * .539, .217 + Math.cos(angle) * .073, axle + Math.sin(angle) * .040, .010, .018, .010)
      }
      bulb('chrome', side * .543, .216, axle, .012, .032, .020)
    }
  }
  if (bus) {
    box('roof', .43, .035, .229, 0, .993, .262, .017)
    for (let row = 0; row < 3; row++) box('lip', .331, .013, .017, 0, 1.013, .205 + row * .050, .006)
    box('seal', .34, .054, .027, 0, .861, -.477, .011)
  } else if (!car) {
    box('roof', .41, .019, .197, 0, .996, .278, .009)
    for (const x of [-.130, 0, .130]) box('lip', .016, .010, .119, x, 1.009, .278, .005)
  } else {
    box('chrome', .075, .014, .036, 0, .728, -.410, .009)
  }
  const result = pack()
  vehicleForms.set(type, result)
  return result
}

export function toyVehicle(type, color, width, length, height) {
  const root = new Group()
  root.scale.set(width, height, length)
  for (const [name, shape] of vehicleForm(type)) {
    root.add(new Mesh(shape, vehicleMaterial(name, color)))
  }
  return root
}

export function passengerForm() {
  const { bulb, pack } = modelParts()
  bulb('shirt', 0, 1.03, 0, .35, .42, .225)
  bulb('pants', 0, .64, .012, .29, .23, .215)
  bulb('skin', 0, 1.58, -.012, .265, .30, .235)
  bulb('hair', 0, 1.682, .066, .267, .23, .213)
  bulb('cap', 0, 1.765, -.006, .279, .155, .255)
  bulb('cap', 0, 1.708, -.20, .20, .035, .167)
  for (const side of [-1, 1]) {
    bulb('pants', side * .134, .397, .015, .119, .275, .127)
    bulb('shoe', side * .136, .127, -.047, .127, .114, .179)
    bulb('shirt', side * .317, 1.037, .005, .127, .245, .128)
    bulb('skin', side * .356, .85, -.022, .102, .137, .105)
    bulb('skin', side * .239, 1.542, -.01, .056, .091, .074)
  }
  return Object.fromEntries(pack())
}

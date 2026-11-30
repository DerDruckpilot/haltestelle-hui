import {
  BoxGeometry, CircleGeometry, Color, CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { COLORS, MYSTERY_INK, VEHICLES } from './game.js'
import { finish } from './finishes.js'
import { DISTRICT_VEHICLES, dressVehicle } from './district-vehicles.js'

const vehicleForms = new Map()
const paint = new Map()
const fixedInks = {
  glass: ['#17334e', .13], tint: ['#597993', .20], seal: ['#202d3b', .47],
  rubber: ['#171c24', .62], tireWall: ['#333b43', .55], hub: ['#d9e4ed', .26],
  lamps: ['#fff0bb', .22], rear: ['#ed3261', .28], indicator: ['#ffa921', .33],
  chrome: ['#b5c0cd', .27], plate: ['#f5ecdc', .43],
}

function vehicleMaterial(name, index) {
  const trim = name.startsWith('trim:')
  const fixed = trim ? [DISTRICT_VEHICLES[+name.slice(5)].trim, .31] : fixedInks[name]
  const key = fixed ? name : name + ':' + index
  if (paint.has(key)) return paint.get(key)
  const main = new Color((COLORS[index] ?? MYSTERY_INK).hex)
  const highlight = main.clone().lerp(new Color('#fff2ce'), .095)
  const [color, roughness] = fixed ?? [
    name === 'roof' ? highlight : name === 'lip' ? main.clone().multiplyScalar(.72) : main, .27,
  ]
  const metals = name === 'chrome' || name === 'hub' || trim
  const surface = { color, roughness, metalness: metals ? .46 : .11 }
  const material = fixed && name !== 'glass'
    ? new MeshStandardMaterial(surface)
    : new MeshPhysicalMaterial({ ...surface, clearcoat: .63, clearcoatRoughness: .14 })
  if (!fixed) {
    material.userData.instanceStyle = name
    material.map = material.bumpMap = finish('karosserie')
    material.bumpScale = .011
  }
  if (name === 'lamps' || name === 'rear' || name === 'indicator') {
    material.emissive.set(name === 'lamps' ? '#ffc467' : color)
    material.emissiveIntensity = name === 'lamps' ? .46 : .19
  }
  paint.set(key, material)
  return material
}

function modelParts(unit = { x: 1, y: 1, z: 1 }, split = false) {
  const pieces = new Map()
  const add = (name, mesh, x, y, z) => {
    if (split && z > .05 && ['body', 'lip', 'roof'].includes(name)) name += ':back'
    mesh.translate(x * unit.x, y * unit.y, z * unit.z)
    if (!pieces.has(name)) pieces.set(name, [])
    pieces.get(name).push(mesh.index ? mesh.toNonIndexed() : mesh)
    if (mesh.index) mesh.dispose()
  }
  const box = (name, w, h, d, x, y, z, radius, tilt = 0, roll = 0) => {
    const dimensions = [w * unit.x, h * unit.y, d * unit.z]
    const mesh = radius < .028 ? new BoxGeometry(...dimensions) : new RoundedBoxGeometry(...dimensions, 1, radius * unit.x)
    if (tilt) mesh.rotateX(tilt)
    if (roll) mesh.rotateZ(roll)
    add(name, mesh, x, y, z)
  }
  const bulb = (name, x, y, z, sx, sy, sz) => {
    const shape = new SphereGeometry(1, 8, 5)
    shape.scale(sx * unit.x, sy * unit.y, sz * Math.min(unit.z, unit.x * 1.15))
    add(name, shape, x, y, z)
  }
  const port = (name, x, y, z, radius, depth) => {
    const shape = new CircleGeometry(1, 12)
    shape.rotateY(Math.sign(x) * Math.PI / 2)
    shape.scale(unit.x, radius * unit.y, depth * unit.z)
    add(name, shape, x, y, z)
  }
  const pack = () => [...pieces].map(([name, collection]) => {
    const merged = mergeGeometries(collection)
    collection.forEach(shape => shape.dispose())
    return [name, merged]
  })
  return { box, bulb, port, add, pack }
}

function vehicleForm(type, district) {
  const key = district + ':' + type
  if (vehicleForms.has(key)) return vehicleForms.get(key)
  const design = DISTRICT_VEHICLES[district]
  const trim = 'trim:' + district
  const { length, width, height } = VEHICLES[type]
  // Build each solid in physical dimensions before beveling it. A long bus
  // has a longer body, while its wheels and the curvature of its edges stay round.
  const parts = modelParts({ x: width, y: height, z: length }, type === 'articulated')
  const { box, bulb, port, add, pack } = parts
  const car = type === 'car'
  const articulated = type === 'articulated'
  const bus = type === 'bus' || articulated
  const roofDepth = car ? .53 : bus ? .91 : .76
  const roofCenter = car ? .033 : bus ? 0 : .035

  box('rubber', .84, .13, .89, 0, .16, 0, .062)
  if (articulated) {
    box('rubber', .78, .68, .26, 0, .60, .01, .12)
    for (const z of [-.278, .277]) {
      box('lip', .95, .27, .43, 0, .32, z, .11)
      box('body', 1, .53, .43, 0, .58, z, .115)
      box('body', design.cabin, .40, .40, 0, .776, z, design.bevel)
      box('roof', design.cabin - .02, .16, .38, 0, .913, z, Math.min(.087, design.bevel))
    }
    for (const z of [-.069, -.030, .009, .048, .087]) {
      box('seal', .84, .68, .021, 0, .61, z, .076)
    }
  } else {
    box('lip', .95, .27, .98, 0, .32, 0, .121)
    box('body', 1, car ? .36 : .49, .99, 0, car ? .50 : .55, 0, .143)
    box('body', design.cabin, car ? .31 : .40, roofDepth, 0, car ? .769 : .779, roofCenter, design.bevel)
    box('roof', design.cabin - .02, car ? .12 : .16, roofDepth * .97, 0, car ? .92 : .913, roofCenter, Math.min(.087, design.bevel))
  }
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
    box('seal', .245, .016, .022, sign * .14, windshieldY - .068, front - .038, .008, 0, sign * .12)
  }
  const panes = (articulated ? 7 : bus ? 5 : car ? 2 : 3) - Number(!car && design.windows === 'wide')
  const windowX = design.cabin * .5 + .008
  for (const x of [-windowX, windowX]) {
    const sign = Math.sign(x)
    const rowDepth = roofDepth * .88
    for (let i = 0; i < panes; i++) {
      const z = roofCenter + rowDepth * ((i + .5) / panes - .5)
      if (articulated && Math.abs(z) < .145) continue
      if (design.windows === 'port') {
        const diameter = Math.min(rowDepth / panes * .46, height * .128 / length)
        port(trim, x + sign * .017, .754, z, .138, diameter)
        port('glass', x + sign * .028, .754, z, .103, diameter * .75)
      } else {
        box('seal', .036, .239, rowDepth / panes - .009, x, .742, z, .019)
        box('glass', .045, .189, rowDepth / panes - .033, x, .751, z, .017)
        box('tint', .056, .021, rowDepth / panes - .062, x, .813, z, .008)
      }
    }
    const doorZ = car ? -.028 : -.245
    box('seal', .012, .187, .008, sign * .500, .497, doorZ, .005)
    box('chrome', .020, .019, .076, sign * .500, .609, doorZ + .063, .008)
    if (!car) {
      box('seal', .012, .236, .010, sign * .501, .480, doorZ + .187, .006)
      box('chrome', .015, .016, bus ? .146 : .284, sign * .504, .547, doorZ + .171, .007)
      box('roof', .018, .035, .83, sign * .495, .591, -.005, .008)
    }
    box('lip', .029, .040, .73, sign * .494, .403, .018, .012)
    box('chrome', .013, .014, .65, sign * .504, .449, .031, .006)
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
    for (const axle of articulated ? [-.36, -.17, .36] : [-.317, .324]) {
      const radius = width * (car ? .146 : .165)
      const wheel = new CylinderGeometry(radius, radius, width * .127, 14)
      wheel.rotateZ(Math.PI / 2)
      add('rubber', wheel, side * .444, .218, axle)
      const wall = new CylinderGeometry(radius * .77, radius * .77, width * .026, 14)
      wall.rotateZ(Math.PI / 2)
      add('tireWall', wall, side * .508, .218, axle)
      const hub = new CylinderGeometry(radius * .53, radius * .53, width * .024, 12)
      hub.rotateZ(Math.PI / 2)
      add(design.style === 'clock' ? trim : 'hub', hub, side * .527, .216, axle)
      bulb('seal', side * .544, .216, axle, .018, radius * .29 / height, radius * .29 / (width * 1.15))
    }
  }
  if (bus) {
    box('lip', .61, .019, .158, 0, .999, -.245, .009)
    box('roof', .54, .019, .145, 0, 1.009, -.245, .009)
    box('roof', .43, .035, .229, 0, .993, .262, .017)
    for (let row = 0; row < 3; row++) box('lip', .331, .013, .017, 0, 1.013, .205 + row * .050, .006)
    box('seal', .34, .054, .027, 0, .861, -.477, .011)
  } else if (type === 'shuttle') {
    box('glass', .60, .048, .26, 0, .988, .183, .025)
    box('chrome', .49, .014, .025, 0, 1.020, .178, .009)
  } else if (!car) {
    box('roof', .41, .019, .197, 0, .996, .278, .009)
    for (const x of [-.130, 0, .130]) box('lip', .016, .010, .119, x, 1.009, .278, .005)
  } else {
    box('chrome', .075, .014, .036, 0, .728, -.410, .009)
  }
  const lowDetail = (name, w, h, d, x, y, z, bevel, tilt, roll) =>
    box(name, w, h, d, x, y, z, Math.min(bevel, .027), tilt, roll)
  dressVehicle(design, trim, { box: lowDetail, bulb }, { roofDepth, articulated })
  const result = pack()
  vehicleForms.set(key, result)
  return result
}

export function warmVehicleForms(types, district) {
  for (const type of types) vehicleForm(type, district)
}

export function toyVehicle(type, color, scale, district, backColor = color) {
  const root = new Group()
  root.scale.setScalar(scale)
  for (const [name, shape] of vehicleForm(type, district)) {
    const back = name.endsWith(':back')
    root.add(new Mesh(shape, vehicleMaterial(back ? name.slice(0, -5) : name, back ? backColor : color)))
  }
  return root
}

export const PASSENGER_SHOULDER = [.30, 1.21, 0]

export function passengerForm() {
  const { bulb, pack } = modelParts()
  bulb('shirt', 0, 1.03, 0, .35, .42, .225)
  bulb('shirt', 0, 1.07, .19, .233, .256, .120)
  bulb('pants', 0, .64, .012, .29, .23, .215)
  bulb('skin', 0, 1.58, -.012, .265, .30, .235)
  bulb('hair', 0, 1.682, .066, .267, .23, .213)
  bulb('cap', 0, 1.765, -.006, .279, .155, .255)
  bulb('cap', 0, 1.708, -.20, .20, .035, .167)
  for (const side of [-1, 1]) {
    bulb('pants', side * .134, .397, .015, .119, .275, .127)
    bulb('shoe', side * .136, .127, -.047, .127, .114, .179)
    if (side === -1) {
      bulb('shirt', -.317, 1.037, .005, .127, .245, .128)
      bulb('skin', -.356, .85, -.022, .102, .137, .105)
    }
    bulb('skin', side * .239, 1.542, -.01, .056, .091, .074)
    bulb('hair', side * .083, 1.557, -.230, .024, .025, .013)
    bulb('detail', side * .163, 1.069, -.170, .029, .195, .026)
    bulb('detail', side * .136, .085, -.136, .101, .029, .109)
  }
  bulb('sleeve', .017, -.173, .005, .127, .245, .128)
  bulb('hand', .056, -.36, -.022, .102, .137, .105)
  bulb('watch', .056, -.29, -.095, .085, .042, .038)
  const forms = Object.fromEntries(pack())
  for (const [body, arm] of [['shirt', 'sleeve'], ['skin', 'hand']]) {
    const rest = forms[arm].clone().translate(...PASSENGER_SHOULDER)
    forms[body + 'Rest'] = mergeGeometries([forms[body], rest])
    rest.dispose()
  }
  return forms
}

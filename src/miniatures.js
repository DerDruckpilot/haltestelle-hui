import {
  Color, CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, SphereGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { COLORS } from './game.js'

const vehicleForms = new Map()
const paint = new Map()
const fixedInks = {
  glass: ['#132e49', .21], rubber: ['#1c222d', .53], hub: ['#c3cbd6', .32],
  lamps: ['#fff0bb', .28], rear: ['#f52c59', .30], chrome: ['#a4a9b8', .33],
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
  if (name === 'lamps') {
    material.emissive.set('#ffc467')
    material.emissiveIntensity = .38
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
    const mesh = new RoundedBoxGeometry(w, h, d, 2, radius)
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

  box('rubber', .88, .16, .92, 0, .17, 0, .060)
  box('lip', .95, .27, .98, 0, .32, 0, .121)
  box('body', 1, car ? .36 : .49, .99, 0, car ? .50 : .55, 0, .143)
  box('body', .91, car ? .31 : .40, roofDepth, 0, car ? .769 : .779, roofCenter, .13)
  box('roof', .89, car ? .12 : .16, roofDepth * .97, 0, car ? .92 : .913, roofCenter, .074)
  if (car) {
    box('roof', .89, .140, .23, 0, .646, -.350, .066)
    box('body', .91, .126, .15, 0, .64, .408, .056)
  }

  // Sloped glazing and wraparound trim create the small catchlights on the toy shells.
  const front = roofCenter - roofDepth / 2
  const back = roofCenter + roofDepth / 2
  box('glass', car ? .73 : .78, .226, .064, 0, car ? .772 : .737, front - .012, .033, .17)
  box('glass', .70, .174, .052, 0, .758, back + .007, .031, -.10)
  const panes = bus ? 5 : car ? 2 : 3
  for (const x of [-.459, .459]) {
    const rowDepth = roofDepth * .88
    for (let i = 0; i < panes; i++) {
      box('glass', .038, .213, rowDepth / panes - .023, x, .742, roofCenter + rowDepth * ((i + .5) / panes - .5), .015)
    }
    box('lip', .028, .027, .72, x * 1.075, .435, .012, .011)
  }
  box('glass', .46, .078, .027, 0, .341, -.492, .013)
  box('chrome', .55, .026, .028, 0, .265, -.494, .012)
  box('chrome', .53, .026, .026, 0, .248, .496, .012)

  for (const side of [-1, 1]) {
    bulb('lamps', side * .328, .562, -.488, .116, .095, .044)
    bulb('rear', side * .365, .468, .477, .083, .069, .037)
    if (bus) box('glass', .092, .081, .084, side * .498, .714, -.455, .035)
    for (const axle of [-.317, .324]) {
      const wheel = new CylinderGeometry(.195, .195, .117, 15)
      wheel.scale(1, 1, .53)
      wheel.rotateZ(Math.PI / 2)
      add('rubber', wheel, side * .437, .217, axle)
      const hub = new CylinderGeometry(.094, .094, .026, 11)
      hub.scale(1, 1, .53)
      hub.rotateZ(Math.PI / 2)
      add('hub', hub, side * .495, .217, axle)
    }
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

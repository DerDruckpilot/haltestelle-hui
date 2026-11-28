import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { COLORS, DIRECTIONS, DISTRICTS, onBoard, VEHICLES } from './game.js'
import { Crowd, inletCurve, TERMINAL } from './crowd.js'

const loader = new GLTFLoader()
const root = import.meta.env.BASE_URL
const materials = new Map()
const shapes = new Map()
let modelsPromise

const paint = color => {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .72 }))
  return materials.get(color)
}

function geometry(key, create) {
  if (!shapes.has(key)) shapes.set(key, create())
  return shapes.get(key)
}

function add(parent, shape, ink, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(shape, typeof ink === 'string' ? paint(ink) : ink)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

function box(parent, w, h, d, ink, x, y, z, radius = .09) {
  return add(parent, geometry([w, h, d, radius].join('/'), () => new RoundedBoxGeometry(w, h, d, 1, radius)), ink, x, y, z)
}

function ball(parent, size, ink, x, y, z, sy = 1) {
  const object = add(parent, geometry('sphere', () => new T.SphereGeometry(1, 12, 9)), ink, x, y, z)
  object.scale.set(size, size * sy, size)
  return object
}

function cylinder(parent, width, height, ink, x, y, z, top = width) {
  return add(parent, geometry(['cylinder', width, height, top].join('/'),
    () => new T.CylinderGeometry(top, width, height, 14)), ink, x, y, z)
}

let shadowInk
function shadow(parent, x, z, width, depth, height = .018) {
  if (!shadowInk) {
    const image = document.createElement('canvas')
    image.width = image.height = 64
    const context = image.getContext('2d')
    const gradient = context.createRadialGradient(32, 32, 5, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(21,28,43,.44)')
    gradient.addColorStop(.62, 'rgba(29,34,52,.28)')
    gradient.addColorStop(1, 'rgba(35,44,60,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 64, 64)
    shadowInk = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(image), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    })
  }
  const mesh = add(parent, geometry('shadow-plane', () => new T.PlaneGeometry(2, 2)), shadowInk, x, height, z)
  mesh.rotation.x = -Math.PI / 2
  mesh.scale.set(width, depth, 1)
  return mesh
}

function transformedBuffer(mesh) {
  const buffer = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
  for (const name of Object.keys(buffer.attributes)) {
    if (!['position', 'normal', 'uv'].includes(name)) buffer.deleteAttribute(name)
  }
  return buffer.applyMatrix4(mesh.matrixWorld)
}

function packMeshes(grouped) {
  return [...grouped].map(([key, buffers]) => {
    const merged = mergeGeometries(buffers)
    buffers.forEach(buffer => buffer.dispose())
    return [key, merged]
  })
}

function makeVehicle(scene, kind) {
  const bounds = new T.Box3().setFromObject(scene)
  const grouped = new Map()
  const center = bounds.getCenter(new T.Vector3())
  scene.updateMatrixWorld(true)
  scene.traverse(object => {
    if (!object.isMesh) return
    const name = object.material.name.toLowerCase()
    if (name.includes('seats')) return
    const key = name.includes('paint') || name.includes('terracotta') || name.includes('kit blue') ? 'body'
      : name.includes('accent') ? 'accent'
      : /glass|glazing/.test(name) ? 'glass'
      : /tyre|kit black|trim|kit dark/.test(name) ? 'dark'
      : /rim|metal/.test(name) ? 'metal'
      : /kit red/.test(name) ? 'rear' : 'lamps'
    const buffer = transformedBuffer(object).translate(-center.x, -bounds.min.y, -center.z)
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(buffer)
  })
  return { meshes: packMeshes(grouped), size: bounds.getSize(new T.Vector3()), heading: kind === 'car' ? -Math.PI / 2 : Math.PI / 2 }
}

function makePassenger(scene) {
  scene.updateMatrixWorld(true)
  const outfit = []
  const person = []
  let map
  scene.traverse(object => {
    if (!object.isMesh) return
    const body = /torso|arm/i.test(object.name) || /torso|arm/i.test(object.parent?.name || '')
    ;(body ? outfit : person).push(transformedBuffer(object))
    map ??= object.material.map
  })
  const grouped = new Map([['outfit', outfit], ['person', person]])
  return { ...Object.fromEntries(packMeshes(grouped)), map }
}

export function loadModels() {
  const names = ['city-bus', 'city-car', 'minibus', 'passenger-a', 'passenger-b']
  modelsPromise ??= Promise.all(names.map(name => loader.loadAsync(root + 'models/' + name + '.glb')))
    .then(([bus, car, van, ...passengers]) => ({
      vehicles: { bus: makeVehicle(bus.scene, 'bus'), car: makeVehicle(car.scene, 'car'), van: makeVehicle(van.scene, 'van') },
      passengers: passengers.map(item => item.scene),
      crowd: passengers.map(item => makePassenger(item.scene)),
    }))
    .catch(error => {
      modelsPromise = undefined
      throw error
    })
  return modelsPromise
}

const busInks = { dark: '#24293f', glass: '#1e4260', lamps: '#fff4ba', rear: '#e43f60', metal: '#aaaec4' }
function arrowShape() {
  const shape = new T.Shape()
  shape.moveTo(-.10, -.38)
  shape.lineTo(.10, -.38)
  shape.lineTo(.10, .12)
  shape.lineTo(.24, .12)
  shape.lineTo(0, .41)
  shape.lineTo(-.24, .12)
  shape.lineTo(-.10, .12)
  shape.closePath()
  const shapeGeometry = new T.ShapeGeometry(shape)
  shapeGeometry.rotateX(-Math.PI / 2)
  return shapeGeometry
}

function vehicle(models, color, length, width, direction = 0, hasArrow = true, showSymbols = true, type = 'bus', height = width * .92) {
  const shell = new T.Group()
  const body = new T.Group()
  const palette = COLORS[color]
  const model = models.vehicles[type]
  body.rotation.y = model.heading
  body.scale.set(length / model.size.x, height / model.size.y, width / model.size.z)
  for (const [key, shape] of model.meshes) {
    const ink = key === 'body' ? palette.hex : key === 'accent' ? palette.dark : busInks[key]
    add(body, shape, ink)
  }
  shadow(shell, .10, .12, width * .81, length * .68)
  shell.add(body)
  const y = height + .018
  if (hasArrow) {
    const roofZ = type === 'van' ? length * .095 : -.03
    box(shell, width * .68, .027, Math.min(length * .55, width * .99), palette.dark, 0, y, roofZ, .065)
    const arrow = add(shell, geometry('roof-arrow', arrowShape), '#fff8e7', 0, y + .019, roofZ)
    arrow.scale.setScalar(width * .95)
    if (showSymbols) {
      const badge = new T.Mesh(geometry('color-badge', () => {
        const plane = new T.PlaneGeometry(1, 1)
        plane.rotateX(-Math.PI / 2)
        return plane
      }), symbolMaterial(color))
      badge.position.set(0, y + .015, roofZ + width * .62)
      badge.scale.setScalar(width * .39)
      shell.add(badge)
    }
  } else if (type === 'bus') {
    box(shell, width * .52, .053, length * .29, palette.light, 0, y, length * .14)
    for (let j = 0; j < 3; j++) box(shell, width * .37, .012, .027, palette.dark, 0, y + .03, length * .14 + (j - 1) * .09)
  }
  shell.rotation.y = DIRECTIONS[direction].rotation
  return shell
}

const symbols = new Map()
const glyphs = ['♥', '★', '◆', '●', '✿', '☀', '▲']
function symbolMaterial(color) {
  if (!symbols.has(color)) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 96
    const draw = canvas.getContext('2d')
    draw.fillStyle = COLORS[color].dark
    draw.beginPath()
    draw.arc(48, 48, 46, 0, Math.PI * 2)
    draw.fill()
    draw.fillStyle = '#fffaf0'
    draw.textAlign = 'center'
    draw.textBaseline = 'middle'
    draw.font = '62px sans-serif'
    draw.fillText(glyphs[color], 48, 52)
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    symbols.set(color, new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }))
  }
  return symbols.get(color)
}

function person(models, index, color, height) {
  const wrapper = new T.Group()
  const model = models.passengers[index % models.passengers.length].clone(true)
  model.traverse(object => {
    if (!object.isMesh) return
    if (/torso|arm/i.test(object.name) || /torso|arm/i.test(object.parent?.name || '')) object.material = paint(COLORS[color].hex)
  })
  model.scale.setScalar(height / 2.55)
  wrapper.add(model)
  shadow(wrapper, .04, .04, height * .28, height * .21)
  wrapper.rotation.y = index % 2 === 0 ? .3 : -.2
  return wrapper
}

function tree(parent, x, z, size, tint = '#51b78e', y = 0) {
  shadow(parent, x + .14, z + .12, size * .62, size * .45, y + .014)
  cylinder(parent, size * .10, size * .75, '#ac785a', x, y + size * .35, z)
  ball(parent, size * .52, tint, x, y + size * 1.00, z, 1.23)
  ball(parent, size * .33, '#9ade9d', x - size * .18, y + size * 1.02, z + size * .18, 1.06)
}

function flowers(parent, x, z, count = 3, y = 0) {
  const inks = ['#ff9cb9', '#ffe188', '#e8c7ff']
  for (let i = 0; i < count; i++) {
    const dx = x + Math.sin(i * 2.5) * .29
    const dz = z + Math.cos(i * 2.5) * .23
    const h = .17 + i % 3 * .08
    cylinder(parent, .021, h, '#5eac79', dx, y + h / 2, dz)
    ball(parent, .084, inks[i % 3], dx, y + h, dz, .64)
    ball(parent, .028, '#fff0ad', dx, y + h + .048, dz, .65)
  }
}

function lamppost(parent, x, z, y = 0, reverse = false) {
  cylinder(parent, .12, .09, '#646584', x, y + .04, z)
  cylinder(parent, .038, .95, '#646584', x, y + .48, z)
  const arm = reverse ? -.14 : .14
  box(parent, .34, .07, .11, '#646584', x + arm, y + .94, z)
  box(parent, .15, .054, .15, '#ffe5a1', x + arm * 2, y + .91, z)
}

function bench(parent, x, z, y = 0) {
  for (const side of [-1, 1]) box(parent, .10, .29, .28, '#595b76', x + side * .35, y + .14, z)
  box(parent, .92, .085, .34, '#e5a97e', x, y + .29, z)
  box(parent, .92, .25, .085, '#f1ba86', x, y + .44, z - .16)
}

function stationMarker(parent, x, z, height = 1.1, y = 0) {
  cylinder(parent, .11, .08, '#767191', x, y + .04, z)
  cylinder(parent, .044, height, '#605d7e', x, y + height / 2, z)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const draw = canvas.getContext('2d')
  draw.fillStyle = '#ffe987'
  draw.fillRect(0, 0, 96, 96)
  draw.strokeStyle = '#339583'
  draw.lineWidth = 8
  draw.strokeRect(7, 7, 82, 82)
  draw.fillStyle = '#267060'
  draw.textAlign = 'center'
  draw.textBaseline = 'middle'
  draw.font = 'bold 64px sans-serif'
  draw.fillText('H', 48, 53)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide })
  const plate = add(parent, geometry('station-marker', () => new T.PlaneGeometry(.35, .35)), material, x, y + height, z)
  plate.userData.disposeMaterial = true
}

function shelter(parent, x, z, size = 1, y = 0) {
  const stand = new T.Group()
  stand.position.set(x, y, z)
  stand.scale.setScalar(size)
  parent.add(stand)
  box(stand, 2.15, .14, 1.03, '#f4e9dc', 0, .07, 0)
  box(stand, 2.02, .93, .09, '#a1d8dd', 0, .55, -.40)
  const edge = '#4c5075'
  for (const i of [-1, 1]) {
    for (const side of [-1, 1]) cylinder(stand, .048, .96, edge, i * .95, .57, side * .40)
    box(stand, .055, .76, .73, '#a6d8df', i * .96, .55, -.04)
  }
  bench(stand, 0, -.14, .13)
  box(stand, 2.28, .17, 1.20, '#f36c8c', 0, 1.12, 0)
  for (let i = -2; i <= 2; i++) box(stand, .18, .17, 1.22, '#ffc3c9', i * .42, 1.13, .005, .065)
}

function cone(parent, x, z, y = 0) {
  box(parent, .22, .045, .22, '#f38f69', x, y + .018, z, .02)
  cylinder(parent, .084, .25, '#f47a48', x, y + .14, z, .027)
  cylinder(parent, .064, .050, '#fff1d3', x, y + .137, z, .051)
}

function heroScenery(scene, models) {
  box(scene, 10.3, .28, 8.5, '#af9ed2', 0, -.78, 0, .38)
  box(scene, 10.5, .58, 8.7, '#9ccea6', 0, -.42, 0, .43)
  box(scene, 10.55, .28, 8.75, '#a5dea9', 0, -.12, 0, .35)
  box(scene, 9.37, .10, 7.23, '#fff0d9', 0, .022, .08, .35)
  box(scene, 8.94, .09, 6.78, '#8385a5', 0, .061, .08, .28)
  box(scene, 4.20, .105, 2.45, '#f7dfbb', .25, .099, -.27, .29)
  box(scene, 3.92, .11, 2.16, '#9cdaa8', .25, .151, -.27, .24)

  for (let i = -4; i <= 4; i++) {
    box(scene, .30, .012, .044, '#f3dca9', i * .72, .112, 1.88, .007)
    box(scene, .29, .012, .043, '#ede4d5', i * .74, .112, -2.27, .006)
  }
  for (let i = 0; i < 5; i++) box(scene, .135, .012, .67, '#f7ebd9', 3.00 + i * .19, .113, .87, .008)
  for (let i = 0; i < 6; i++) box(scene, .61, .012, .122, '#f7ebd9', -3.00, .113, -1.62 + .19 * i, .008)

  shelter(scene, .25, -.52, 1.19, .20)
  stationMarker(scene, 1.72, -.08, 1.49, .19)
  tree(scene, -1.34, -.65, .71, '#68bd88', .20)
  flowers(scene, 1.56, -.92, 4, .20)
  flowers(scene, -.90, .53, 5, .20)
  flowers(scene, 3.8, -3.68, 4)
  flowers(scene, 3.91, 3.87, 4)
  flowers(scene, -4.72, 2.36, 3)
  tree(scene, -4.55, -3.31, .87)
  tree(scene, 4.55, -3.13, .78, '#64c68c')
  tree(scene, 4.72, 2.88, .71)
  tree(scene, -4.60, 3.24, .85, '#79c487')
  tree(scene, -3.72, 3.78, .61, '#60bf8f')
  lamppost(scene, 2.93, 3.59, .03, true)
  lamppost(scene, -3.63, -3.59)
  lamppost(scene, 4.59, -.46, 0, true)
  bench(scene, 2.25, 3.96)
  cone(scene, -3.94, -.50, .10)
  cone(scene, -3.94, -.10, .10)

  const buses = [
    [1, 2.81, 1.20, 3, -1.05, 2.23],
    [0, 2.04, 1.06, 2, 3.38, -.58, 'car'],
    [2, 2.45, 1.14, 1, -.51, -2.74],
    [4, 1.92, .94, 0, -3.26, -.10, 'van'],
  ]
  for (const [color, length, width, direction, x, z, type = 'bus'] of buses) {
    const bus = vehicle(models, color, length, width, direction, false, false, type, width * (type === 'car' ? .60 : 1.0))
    bus.position.set(x, .11, z)
    scene.add(bus)
  }

  const people = [[0,1.2,.68], [1,.72,.61], [2,.27,.58], [4,-.13,.63], [3,2.42,1.39], [0,2.77,1.67], [1,-2.34,-1.91]]
  people.forEach(([color, x, z], i) => {
    const rider = person(models, i, color, .67)
    rider.position.set(x, i < 4 ? .20 : .11, z)
    scene.add(rider)
  })
}

function sceneFor(level) {
  const scene = new T.Scene()
  scene.add(new T.HemisphereLight('#fff9ed', '#7c80a5', level ? 1.80 : 2.0))
  const sunshine = new T.DirectionalLight('#fff1df', level ? 1.85 : 2.21)
  sunshine.position.set(-5, 12, 7)
  scene.add(sunshine)
  if (level) {
    const bounce = new T.DirectionalLight('#d8e9ff', .39)
    bounce.position.set(4, 6, -7)
    scene.add(bounce)
  }
  return scene
}

function districtDetails(scene, district, x, z) {
  if (district === 1) {
    cylinder(scene, .045, 1.15, '#ac6f61', x, .60, z)
    cylinder(scene, .54, .18, '#ff9a79', x, 1.16, z, .26)
    cylinder(scene, .37, .15, '#ffdb9e', x, 1.30, z, .08)
    box(scene, .55, .08, .43, '#f1bcab', x, .07, z)
    return
  }
  if (district === 2) {
    for (const [offset, height, color] of [[-.32, 1.27, '#bba9f6'], [0, 1.58, '#f9b6cf'], [.32, 1.35, '#82d5dd']]) {
      cylinder(scene, .015, height, '#7470a2', x + offset, height / 2, z)
      ball(scene, .23, color, x + offset, height, z, 1.27)
    }
    return
  }
  const shape = new T.Shape()
  for (let point = 0; point < 10; point++) {
    const angle = Math.PI / 2 + point * Math.PI / 5
    const radius = point % 2 ? .25 : .52
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (point === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const star = geometry('station-star', () => new T.ExtrudeGeometry(shape, {
    depth: .14, bevelEnabled: true, bevelThickness: .026, bevelSize: .035, bevelSegments: 2,
  }))
  cylinder(scene, .18, .54, '#7f73b1', x, .33, z)
  add(scene, star, '#ffd47c', x, .97, z)
}

function surface(name, color, repeatX, repeatZ, tiles = false) {
  const key = 'surface:' + name
  if (materials.has(key)) return materials.get(key)
  const image = document.createElement('canvas')
  image.width = image.height = 128
  const ctx = image.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 128, 128)
  let seed = 8401
  const noise = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  if (tiles) {
    for (let row = 0; row < 4; row++) {
      for (let column = -1; column < 4; column++) {
        const x = column * 42 + (row % 2) * 21
        const y = row * 32
        ctx.fillStyle = noise() > .43 ? '#ffffff36' : '#77615918'
        ctx.fillRect(x + 2, y + 2, 39, 29)
        ctx.fillStyle = '#ffffff51'
        ctx.fillRect(x + 2, y + 2, 38, 1)
        ctx.fillStyle = '#465f601c'
        ctx.fillRect(x, y + 31, 42, 1)
      }
    }
  }
  for (let i = 0; i < 3900; i++) {
    const x = noise() * 128
    const y = noise() * 128
    ctx.fillStyle = noise() > .57 ? '#f8f1da26' : '#19364418'
    ctx.fillRect(x, y, .65, .95)
  }
  const texture = new T.CanvasTexture(image)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(repeatX, repeatZ)
  texture.anisotropy = 4
  const material = new T.MeshStandardMaterial({ map: texture, roughness: .95 })
  materials.set(key, material)
  return material
}

function floor(parent, width, depth, z, y, material) {
  const mesh = add(parent, geometry('floor:' + width + '/' + depth, () => {
    const plane = new T.PlaneGeometry(width, depth)
    plane.rotateX(-Math.PI / 2)
    return plane
  }), material, 0, y, z)
  return mesh
}

function ring(parent, inner, outer, ink, height) {
  const key = ['terminal-ring', inner, outer].join('/')
  const shape = geometry(key, () => {
    const vertices = []
    const indices = []
    for (let i = 0; i <= 80; i++) {
      const angle = i * Math.PI * 2 / 80
      for (const thickness of [inner, outer]) {
        vertices.push(Math.sin(angle) * (TERMINAL.xRadius + thickness), 0,
          TERMINAL.z + Math.cos(angle) * (TERMINAL.zRadius + thickness))
      }
      if (i < 80) {
        const n = i * 2
        indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
      }
    }
    const mesh = new T.BufferGeometry()
    mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    mesh.setAttribute('uv', new T.Float32BufferAttribute(vertices.flatMap((v, i) => i % 3 === 0 ? [v / 12 + .5, vertices[i + 2] / 12 + .5] : []), 2))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    return mesh
  })
  add(parent, shape, ink, 0, height, 0)
}

function path(parent, side, width, ink, height) {
  const key = ['inlet-surface', side, width].join('/')
  const shape = geometry(key, () => {
    const curve = inletCurve(side)
    const vertices = []
    const indices = []
    for (let i = 0; i <= 40; i++) {
      const center = curve.getPointAt(i / 40)
      const tangent = curve.getTangentAt(i / 40)
      for (const offset of [-width / 2, width / 2]) {
        vertices.push(center.x + tangent.z * offset, 0, center.z - tangent.x * offset)
      }
      if (i < 40) {
        const n = i * 2
        indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3)
      }
    }
    const mesh = new T.BufferGeometry()
    mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    mesh.setAttribute('uv', new T.Float32BufferAttribute(vertices.flatMap((v, i) => i % 3 === 0 ? [v / 12 + .5, vertices[i + 2] / 12 + .5] : []), 2))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    return mesh
  })
  add(parent, shape, ink, 0, height, 0)
}

function plantedIsland(parent, district) {
  const { z } = TERMINAL
  const theme = DISTRICTS[district]
  const lawn = ball(parent, 1, theme.turf, 0, .015, z, .11)
  lawn.scale.set(2.67, .15, 1.86)
  const plant = district === 3 ? '#9371c7' : '#398f67'
  tree(parent, -1.66, z - .59, .68, plant, .13)
  tree(parent, 1.53, z + .63, .52, plant, .12)
  tree(parent, 1.80, z - .66, .43, '#61bc87', .11)
  flowers(parent, -1.48, z + .64, 5, .13)
  flowers(parent, 1.47, z - .04, 5, .13)
  flowers(parent, -.66, z - 1.26, 3, .10)
  bench(parent, -.68, z + .92, .13)
  const x = .18
  const span = district === 1 ? .92 : .76
  cylinder(parent, span + .08, .15, '#f3ddab', x, .17, z)
  cylinder(parent, span, .12, district === 3 ? '#9575dd' : '#479dcd', x, .24, z)
  cylinder(parent, span * .76, .02, district === 3 ? '#b9a7f8' : '#86d8ef', x, .31, z)
  cylinder(parent, .12, .51, '#fff3cd', x, .47, z)
  cylinder(parent, .31, .09, '#fff3cd', x, .70, z, .39)
  cylinder(parent, .32, .026, '#9cdcf1', x, .76, z)
  ball(parent, .084, '#def9ff', x, .86, z)
  for (const side of [-1, 1]) {
    ball(parent, .055, '#c9effa', x + side * .41, .57, z + .18)
    ball(parent, .039, '#d3f2ff', x + side * .52, .40, z + .23)
  }
  if (district > 0) districtDetails(parent, district, -3.1, -10.42)
}

const DOCK_Z = -2.53
const LOT_Z = 3.96

function platformX(count, index) {
  return (index - (count - 1) / 2) * (count === 5 ? 2.13 : 2.53)
}

function gameScenery(group, level) {
  const terminal = surface('plaza:' + level.district, '#d0c6ae', 3.8, 3.8, true)
  const asphalt = surface('asphalt:' + level.district, ['#717f97', '#828696', '#727a9a', '#777496'][level.district], 4.4, 4.1)
  floor(group, 14, 23, -1, -.08, '#70a890')
  floor(group, 12.95, 9.55, -7.66, .012, terminal)
  box(group, 12.75, .18, 1.84, '#f1dcb4', 0, -.012, DOCK_Z, .14)
  box(group, 12.74, .16, 1.57, '#485970', 0, .025, DOCK_Z, .14)

  for (const side of [-1, 1]) {
    path(group, side, 1.48, '#f9dfad', .044)
    path(group, side, 1.28, '#5f7980', .059)
    for (const t of [.22, .50, .79]) {
      const point = inletCurve(side).getPointAt(t)
      cylinder(group, .048, .04, '#ffe4a3', point.x + side * .60, .093, point.z)
    }
  }
  ring(group, -.78, .79, '#fff0cd', .050)
  ring(group, -.65, .66, '#6c898b', .066)
  ring(group, -.54, .55, '#6d858d', .071)
  plantedIsland(group, level.district)

  box(group, 2.30, .105, 1.36, '#f9e6c6', 0, .045, TERMINAL.gate + .20, .14)
  box(group, 1.91, .026, 1.24, '#e3b973', 0, .107, TERMINAL.gate + .19, .13)
  for (const side of [-1, 1]) {
    for (const z of [-4.35, -3.94, -3.63]) cylinder(group, .045, .39, '#fff4d7', side * 1.01, .29, z)
    box(group, .06, .07, .89, '#f7ebcc', side * 1.01, .47, -3.99, .03)
    lamppost(group, side * 4.78, -4.06, .045, side > 0)
    tree(group, side * 5.72, -5.61, .53, '#45a974', .029)
    flowers(group, side * 4.22, -4.91, 5, .06)
    flowers(group, side * 3.48, -10.68, 4, .055)
    cone(group, side * 5.71, -1.61, .06)
  }
  shelter(group, -3.03, -3.83, .61, .035)
  bench(group, 3.18, -3.92, .04)
  stationMarker(group, 2.38, -3.62, .81, .035)
  lamppost(group, .04, -10.98, .02)
  tree(group, .81, -10.55, .54, '#5dcc8a', .02)
  tree(group, -.84, -10.52, .69, '#399471', .02)

  for (let i = 0; i < level.slots; i++) {
    const x = platformX(level.slots, i)
    const width = level.slots === 5 ? 1.82 : 2.20
    box(group, width, .047, 1.20, '#d4d1bd', x, .126, DOCK_Z, .14)
    box(group, width - .105, .034, 1.08, '#627086', x, .153, DOCK_Z, .12)
    for (const side of [-1, 1]) {
      box(group, .123, .048, .29, '#eecb81', x + side * (width / 2 - .12), .180, DOCK_Z + .37, .02)
    }
  }

  box(group, 12.67, .10, 12.42, '#b8cad0', 0, -.02, LOT_Z, .14)
  floor(group, 12.33, 12.18, LOT_Z, .042, asphalt)
  for (const side of [-1, 1]) {
    for (let z = -.78; z < 9.4; z += 1.02) {
      box(group, .05, .014, .42, '#bacccb', side * 5.56, .050, z, .009)
    }
    cone(group, side * 5.65, 8.78, .068)
    cone(group, side * 5.65, 9.20, .068)
    cylinder(group, .23, .03, '#586773', side * 5.15, .046, 8.98)
    for (let i = 0; i < 6; i++) {
      box(group, .23, .014, .72, '#d0d6c5', side * (4.54 + i * .215), .054, -1.12, .01)
    }
  }
  for (let z = -.10; z < 9.1; z += 3.04) {
    for (let x = -4.09; x < 4.2; x += 1.36) {
      box(group, .31, .012, .049, '#a7b5bc', x, .049, z, .007)
    }
  }
  for (let i = -5; i <= 5; i++) box(group, .54, .014, .053, '#bfd0d0', i * .91, .051, 9.69, .006)
}

function mergeScenery(group) {
  const parts = new Map()
  const originals = []
  group.updateMatrixWorld(true)
  group.traverse(mesh => {
    if (!mesh.isMesh || mesh.material.transparent || mesh.userData.disposeMaterial) return
    if (!parts.has(mesh.material)) parts.set(mesh.material, [])
    parts.get(mesh.material).push(transformedBuffer(mesh))
    originals.push(mesh)
  })
  for (const mesh of originals) mesh.removeFromParent()
  for (const [material, shape] of packMeshes(parts)) {
    const mesh = add(group, shape, material)
    mesh.userData.baked = true
  }
}

export class World {
  constructor(host, models, { level, state, reduceMotion = false, showSymbols = true, onFrame } = {}) {
    this.host = host
    this.models = models
    this.level = level
    this.reduceMotion = reduceMotion
    this.showSymbols = showSymbols
    this.onFrame = onFrame
    this.scene = sceneFor(level)
    this.renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8))
    this.renderer.toneMapping = level ? T.NeutralToneMapping : T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = level ? 1.02 : 1.13
    this.renderer.domElement.setAttribute('aria-hidden', 'true')
    this.renderer.domElement.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      this.host.classList.add('graphics-lost')
      this.contextLost = true
    })
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.host.classList.remove('graphics-lost')
      this.contextLost = false
      this.render()
    })
    host.append(this.renderer.domElement)
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 90)
    this.camera.position.set(...(level ? [0, 22, 13.7] : [13, 15.7, 17]))
    this.camera.lookAt(0, 0, level ? -.97 : 0)
    this.buses = new T.Group()
    this.platforms = new T.Group()
    this.scenery = new T.Group()
    this.scene.add(this.scenery, this.buses, this.platforms)
    this.busMeshes = new Map()
    this.parkedMeshes = new Map()
    this.clock = 0
    if (level) {
      this.cellX = Math.min(10.4 / level.width, 1.37)
      this.cellZ = Math.min(10.71 / level.height, 1.35)
      gameScenery(this.scenery, level)
      mergeScenery(this.scenery)
      this.crowd = new Crowd(this.scene, level, models.crowd)
      this.updateState(state)
    } else heroScenery(this.scenery, models)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    this.resize()
    this.refreshLoop()
  }

  resize() {
    const width = this.host.clientWidth
    const height = this.host.clientHeight
    if (!width || !height) return
    const aspect = width / height
    const hero = Math.max(14.8 / aspect, 10.95)
    const viewWidth = this.level ? 12.24 : hero * aspect
    const viewHeight = this.level ? 18.50 : hero
    this.camera.left = -viewWidth / 2
    this.camera.right = viewWidth / 2
    this.camera.top = viewHeight / 2
    this.camera.bottom = -viewHeight / 2
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    this.renderer.setSize(width, height, false)
    this.render()
    this.onFrame?.(this)
  }

  render() {
    if (!this.contextLost) this.renderer.render(this.scene, this.camera)
  }

  setPaused(paused) {
    this.paused = paused
    this.refreshLoop()
  }

  refreshLoop() {
    if (!this.crowd || this.reduceMotion || this.paused || this.disposed || this.state.result !== 'playing') {
      if (this.frame) cancelAnimationFrame(this.frame)
      this.frame = undefined
      return
    }
    if (this.frame) return
    let last = performance.now()
    const tick = time => {
      const elapsed = time - last
      if (elapsed >= 32 && !this.animating && !document.hidden) {
        this.clock += Math.min(.06, elapsed / 1000)
        this.crowd.advance(this.state.cursor, this.clock)
        this.render()
        last = time
      }
      this.frame = requestAnimationFrame(tick)
    }
    this.frame = requestAnimationFrame(tick)
  }

  center(bus, y = .077) {
    const step = DIRECTIONS[bus.direction]
    const back = (bus.length - 1) / 2
    return new T.Vector3(
      (bus.x - step.x * back - (this.level.width - 1) / 2) * this.cellX, y,
      LOT_Z + (bus.y - step.y * back - (this.level.height - 1) / 2) * this.cellZ,
    )
  }

  dimensions(bus) {
    const type = VEHICLES[bus.type]
    const across = Boolean(DIRECTIONS[bus.direction].x)
    const length = this.level.layout === 1 ? bus.length - .16 : type.length
    return {
      length: (across ? this.cellX : this.cellZ) * length,
      width: (across ? this.cellZ : this.cellX) * type.width,
      height: Math.min(this.cellX, this.cellZ) * type.height,
    }
  }

  project(point) {
    const p = point.clone().project(this.camera)
    return { x: (p.x + 1) * 50, y: (1 - p.y) * 50 }
  }

  busBox(bus) {
    const direction = DIRECTIONS[bus.direction]
    const { length, width, height } = this.dimensions(bus)
    const point = this.center(bus, .077 + height * .73)
    const front = point.clone()
    front.x += direction.x * length / 2
    front.z += direction.y * length / 2
    const side = point.clone()
    side.x += direction.y * width / 2
    side.z += direction.x * width / 2
    const a = this.project(front)
    const b = this.project(side)
    const center = this.project(point)
    return {
      ...center,
      width: 2 * Math.max(Math.abs(a.x - center.x), Math.abs(b.x - center.x)),
      height: 2 * Math.max(Math.abs(a.y - center.y), Math.abs(b.y - center.y)),
    }
  }

  slotPoint(index) {
    return new T.Vector3(platformX(this.level.slots, index), .17, DOCK_Z)
  }

  platformVehicle(bus, slot) {
    const dims = { car: [1.23, .55, .40], van: [1.44, .60, .55], bus: [1.66, .63, .61] }[bus.type]
    const parked = vehicle(this.models, bus.color, dims[0], dims[1], slot % 2 === 0 ? 1 : 3,
      false, this.showSymbols, bus.type, dims[2])
    parked.position.copy(this.slotPoint(slot))
    this.platforms.add(parked)
    return parked
  }

  updateState(state) {
    this.state = state
    for (const bus of this.level.buses) {
      const present = onBoard(state, bus.id)
      const object = this.busMeshes.get(bus.id)
      if (present && !object) {
        const { length, width, height } = this.dimensions(bus)
        const busMesh = vehicle(this.models, bus.color, length, width, bus.direction, true, this.showSymbols, bus.type, height)
        busMesh.position.copy(this.center(bus))
        this.busMeshes.set(bus.id, busMesh)
        this.buses.add(busMesh)
      } else if (!present && object) {
        this.busMeshes.delete(bus.id)
        object.removeFromParent()
      }
    }

    this.platforms.clear()
    this.parkedMeshes.clear()
    for (const [slot, parker] of state.parked.entries()) {
      if (parker) this.parkedMeshes.set(parker.id, this.platformVehicle(this.level.buses[parker.id], slot))
    }
    this.crowd.advance(state.cursor, this.clock)
    this.render()
    this.refreshLoop()
  }

  async slide(bus, transition) {
    const object = this.busMeshes.get(bus.id)
    if (this.reduceMotion || !object || this.contextLost) return
    this.animating = true
    const start = object.position.clone()
    const direction = DIRECTIONS[bus.direction]
    const edge = start.clone()
    if (direction.x) edge.x = direction.x * 5.70
    if (direction.y) edge.z = direction.y > 0 ? 9.53 : -1.52
    const slot = this.slotPoint(transition.slot)
    const lane = (direction.x || Math.sign(edge.x) || 1) * 5.70
    const points = [start, edge]
    if (direction.y) points.push(new T.Vector3(lane, .13, edge.z))
    points.push(new T.Vector3(lane, .17, DOCK_Z), slot)
    const path = new T.CurvePath()
    for (let i = 1; i < points.length; i++) {
      if (points[i].distanceToSquared(points[i - 1]) > .0001) path.add(new T.LineCurve3(points[i - 1], points[i]))
    }
    try {
      await this.animate(420 + Math.min(190, path.getLength() * 9), progress => {
        object.position.copy(path.getPoint(progress))
        const tangent = path.getTangent(progress)
        object.rotation.y = Math.atan2(-tangent.x, -tangent.z)
        object.scale.setScalar(1 - .26 * Math.max(0, (progress - .48) / .52))
        this.crowd.advance(this.state.cursor, this.clock)
      })
      if (this.disposed) return
      object.visible = false
      const parked = this.platformVehicle(bus, transition.slot)
      this.parkedMeshes.set(bus.id, parked)
      if (!transition.boarded.length) return

      const docks = this.state.parked.map((_, index) => {
        const point = this.slotPoint(index)
        point.z -= .16
        return point
      })
      const boarding = {
        cursor: transition.state.cursor,
        boarded: transition.boarded,
        docks,
        progress: 0,
      }
      await this.animate(510 + Math.min(760, transition.boarded.length * 15), progress => {
        boarding.progress = progress
        this.crowd.advance(this.state.cursor, this.clock, boarding)
      })
      if (this.disposed) return
      const departures = transition.boarded.filter(passenger => passenger.full).map(passenger => {
        const object = this.parkedMeshes.get(passenger.id)
        return { object, start: object.position.x, direction: passenger.slot % 2 === 0 ? 1 : -1 }
      })
      if (departures.length) {
        await this.animate(205, progress => {
          for (const { object, start, direction } of departures) {
            object.position.x = start + ((direction * 7.2) - start) * progress
            object.position.z = DOCK_Z + Math.sin(progress * (Math.PI / 2)) * .59
          }
          this.crowd.advance(transition.state.cursor, this.clock)
        })
      }
    } finally {
      this.animating = false
    }
  }

  bump(bus) {
    const object = this.busMeshes.get(bus.id)
    if (this.reduceMotion || !object) return Promise.resolve()
    const origin = object.position.clone()
    const step = DIRECTIONS[bus.direction]
    return this.animate(240, progress => {
      const offset = Math.sin(progress * 3 * Math.PI) * (1 - progress) * .18
      object.position.set(origin.x + step.x * offset, origin.y, origin.z + step.y * offset)
    })
  }

  animate(duration, draw) {
    return new Promise(resolve => {
      const start = performance.now()
      let last = start
      const step = time => {
        if (this.disposed) return resolve()
        this.clock += Math.min(.065, (time - last) / 1000)
        last = time
        const progress = Math.min(1, (time - start) / duration)
        draw(progress)
        this.render()
        if (progress === 1) resolve()
        else requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })
  }

  destroy() {
    this.disposed = true
    this.refreshLoop()
    this.crowd?.destroy()
    this.observer.disconnect()
    this.scene.traverse(object => {
      if (object.userData.baked) object.geometry.dispose()
      if (object.userData.disposeMaterial) {
        object.material.map.dispose()
        object.material.dispose()
      }
    })
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}

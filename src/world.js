import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { COLORS, COLOR_GLYPHS, DIRECTIONS, DISTRICTS, MYSTERY_COLOR, MYSTERY_INK, mysteryHidden, onBoard, VEHICLES } from './game.js'
import { COURSE_PALETTES, districtArt, districtCenter } from './districts.js'
import { toyVehicle } from './miniatures.js'
import { Crowd } from './crowd.js'
import { PlazaEffects } from './plaza-effects.js'
import { BAY_ANGLE, BAY_COUNT, BAY_Z, LOT_REAR, LOT_Z, SCENE_FRAME, TERMINAL, bayX, feederWalk, ringBoundary, sceneBounds, walkAt } from './walkway.js'

const loader = new GLTFLoader()
const root = import.meta.env.BASE_URL
const materials = new Map()
const shapes = new Map()
let modelsPromise

const paint = color => {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .66 }))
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
    gradient.addColorStop(0, 'rgba(22,23,36,.69)')
    gradient.addColorStop(.62, 'rgba(26,25,39,.31)')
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

export function loadModels() {
  const names = ['city-bus', 'city-car', 'minibus', 'passenger-a', 'passenger-b']
  modelsPromise ??= Promise.all(names.map(name => loader.loadAsync(root + 'models/' + name + '.glb')))
    .then(([bus, car, van, ...passengers]) => ({
      vehicles: { bus: makeVehicle(bus.scene, 'bus'), car: makeVehicle(car.scene, 'car'), van: makeVehicle(van.scene, 'van') },
      passengers: passengers.map(item => item.scene),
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

function vehicle(models, color, length, width, direction = 0, hasArrow = true, showSymbols = true, type = 'bus', height = width * .92, glossy = true) {
  const shell = new T.Group()
  const palette = COLORS[color] ?? MYSTERY_INK
  if (glossy) {
    shell.add(toyVehicle(type, color, width / VEHICLES[type].width))
  } else {
    const body = new T.Group()
    const model = models.vehicles[type]
    body.rotation.y = model.heading
    body.scale.set(length / model.size.x, height / model.size.y, width / model.size.z)
    for (const [key, shape] of model.meshes) {
      const ink = key === 'body' ? palette.hex : key === 'accent' ? palette.dark : busInks[key]
      add(body, shape, ink)
    }
    shell.add(body)
  }
  shadow(shell, .14, .165, width * .94, length * .70)
  const y = height + .018
  if (hasArrow) {
    const roofZ = type === 'van' ? length * .095 : -.03
    const shadowArrow = add(shell, geometry('roof-arrow', arrowShape), paint(palette.dark), 0, y + .015, roofZ + .023)
    shadowArrow.scale.setScalar(width * .99)
    const arrow = add(shell, geometry('roof-arrow', arrowShape), roofWhite, 0, y + .018, roofZ)
    arrow.scale.setScalar(width * .95)
    if (showSymbols || color === MYSTERY_COLOR) {
      const badge = new T.Mesh(geometry('color-badge', () => {
        const plane = new T.PlaneGeometry(1, 1)
        plane.rotateX(-Math.PI / 2)
        return plane
      }), symbolMaterial(color))
      ball(shell, width * .15, palette.hex, 0, y - .035, roofZ + width * .62, .52)
      badge.position.set(0, y + .061, roofZ + width * .62)
      badge.scale.setScalar(width * .295)
      shell.add(badge)
    }
  } else if (glossy) {
    for (const offset of [-.16, .17]) {
      box(shell, width * .55, .051, length * .178, palette.hex, 0, y -.006, length * offset, .075)
    }
  } else if (type === 'bus') {
    box(shell, width * .52, .053, length * .29, palette.light, 0, y, length * .14)
    for (let j = 0; j < 3; j++) box(shell, width * .37, .012, .027, palette.dark, 0, y + .03, length * .14 + (j - 1) * .09)
  }
  shell.rotation.y = DIRECTIONS[direction].rotation
  return shell
}

const roofWhite = new T.MeshBasicMaterial({ color: '#fffdf1', toneMapped: false })
const symbols = new Map()
function symbolMaterial(color) {
  if (!symbols.has(color)) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 96
    const draw = canvas.getContext('2d')
    draw.fillStyle = '#fffaf0'
    draw.textAlign = 'center'
    draw.textBaseline = 'middle'
    draw.font = '75px sans-serif'
    draw.fillText(COLOR_GLYPHS[color] ?? '?', 48, 52)
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    symbols.set(color, new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false }))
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
    const bus = vehicle(models, color, length, width, direction, false, false, type, width * (type === 'car' ? .60 : 1.0), false)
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
  scene.add(new T.HemisphereLight('#fff9ed', '#a5a6bc', level ? 2.12 : 2.0))
  const sunshine = new T.DirectionalLight('#fff1df', level ? 1.85 : 2.21)
  sunshine.position.set(-6, 11, -4)
  scene.add(sunshine)
  if (level) {
    const bounce = new T.DirectionalLight('#e5f0ff', .54)
    bounce.position.set(5, 8, 8)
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

function ring(parent, district, inner, outer, ink, height) {
  const key = ['terminal-ring', district, inner, outer].join('/')
  const shape = geometry(key, () => {
    const vertices = []
    const indices = []
    for (let i = 0; i <= 80; i++) {
      for (const lane of [inner, outer]) {
        const point = ringBoundary(i / 80, lane, district)
        vertices.push(point.x, 0, point.z)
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

function path(parent, district, side, width, ink, height) {
  const key = ['inlet-surface', district, side, width].join('/')
  const shape = geometry(key, () => {
    const curve = feederWalk(side, district)
    const vertices = []
    const indices = []
    for (let i = 0; i <= 112; i++) {
      const center = walkAt(curve, curve.distance * i / 112)
      for (const offset of [-width / 2, width / 2]) {
        vertices.push(center.x + Math.cos(center.yaw) * offset, 0, center.z - Math.sin(center.yaw) * offset)
      }
      if (i < 112) {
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

function islandSurface(parent, district, color) {
  const shape = geometry('island:' + district, () => {
    const outline = new T.Shape()
    for (let i = 0; i < 96; i++) {
      const { x, z } = ringBoundary(i / 96, .045, district)
      if (i) outline.lineTo(x, -z)
      else outline.moveTo(x, -z)
    }
    outline.closePath()
    return new T.ShapeGeometry(outline).rotateX(-Math.PI / 2)
  })
  add(parent, shape, color, 0, .092)
}

const LOT_FRONT = -.54
const DRIVE_LANE_Z = -.66
const PARKED_SCALE = { car: .96, van: .94, bus: .74, shuttle: .96, articulated: .58 }

function modelSize(type, scale) {
  const { length, width, height } = VEHICLES[type]
  return { length: length * scale, width: width * scale, height: height * scale, type }
}

function groundShape(width, depth, radius, z) {
  const shape = new T.Shape()
  const x = -width / 2
  const y = -depth / 2
  shape.moveTo(x + radius, y)
  shape.lineTo(x + width - radius, y)
  shape.quadraticCurveTo(x + width, y, x + width, y + radius)
  shape.lineTo(x + width, y + depth - radius)
  shape.quadraticCurveTo(x + width, y + depth, x + width - radius, y + depth)
  shape.lineTo(x + radius, y + depth)
  shape.quadraticCurveTo(x, y + depth, x, y + depth - radius)
  shape.lineTo(x, y + radius)
  shape.quadraticCurveTo(x, y, x + radius, y)
  const mesh = new T.ShapeGeometry(shape, 14)
  const position = mesh.getAttribute('position')
  const uv = mesh.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / width + .5, position.getY(i) / depth + .5)
  mesh.rotateX(-Math.PI / 2)
  mesh.translate(0, 0, z)
  return mesh
}

function slab(group, width, depth, radius, z, y, material) {
  const key = ['slab', width, depth, radius, z].join(':')
  return add(group, geometry(key, () => groundShape(width, depth, radius, z)), material, 0, y)
}

function roadMaterial(name, colors, repeatX, repeatZ) {
  if (materials.has(name)) return materials.get(name)
  const canvas = document.createElement('canvas')
  const resolution = 512
  canvas.width = canvas.height = resolution
  const ctx = canvas.getContext('2d')
  const blend = ctx.createLinearGradient(0, 0, resolution, resolution)
  blend.addColorStop(0, colors[0])
  blend.addColorStop(1, colors[1])
  ctx.fillStyle = blend
  ctx.fillRect(0, 0, resolution, resolution)
  let seed = 2126
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  for (let i = 0; i < 15500; i++) {
    const x = random() * resolution
    const y = random() * resolution
    ctx.fillStyle = random() > .46 ? '#d9dae116' : '#3234441b'
    ctx.fillRect(x, y, .45 + random() * .8, .5 + random() * .75)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(repeatX, repeatZ)
  const material = new T.MeshBasicMaterial({ map: texture, toneMapped: false })
  materials.set(name, material)
  return material
}

const lanternGlow = new T.MeshBasicMaterial({ color: '#ffe8a5', toneMapped: false })
function dockLantern(group, x, z) {
  shadow(group, x + .11, z + .19, .28, .29, .094)
  const metal = '#394557'
  cylinder(group, .19, .07, metal, x, .15, z, .14)
  cylinder(group, .115, .14, metal, x, .23, z, .056)
  cylinder(group, .038, 1.01, metal, x, .80, z)
  cylinder(group, .088, .06, metal, x, 1.28, z, .103)
  cylinder(group, .084, .24, lanternGlow, x, 1.39, z, .126)
  cylinder(group, .152, .104, metal, x, 1.53, z, .077)
  ball(group, .060, metal, x, 1.60, z)
}

function flowerPot(group, x, z) {
  cylinder(group, .38, .21, '#c9b4b8', x, .166, z, .45)
  cylinder(group, .45, .062, '#ead5cf', x, .286, z)
  ball(group, .389, '#588534', x, .32, z, .38)
  const blossoms = ['#f67ea9', '#ed5b98', '#ffbccc', '#fbe1a2']
  for (let i = 0; i < 17; i++) {
    const spread = .11 + (i % 4) * .079
    const dx = Math.sin(i * 2.3999) * spread
    const dz = Math.cos(i * 2.3999) * spread
    const top = .50 + Math.cos(i * 2.1) * .083
    ball(group, .078, '#50812f', x + dx * 1.17, .43, z + dz * 1.17, .61)
    ball(group, .067 + (i % 3) * .012, blossoms[i % 4], x + dx, top, z + dz, .77)
    ball(group, .020, '#fff2b3', x + dx, top + .046, z + dz)
  }
}

function terraceMaterial(district, ground, road) {
  const key = 'terrace:' + district
  if (materials.has(key)) return materials.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 384
  const ctx = canvas.getContext('2d')
  const wash = ctx.createLinearGradient(0, 0, 0, 384)
  wash.addColorStop(0, ground + '00')
  wash.addColorStop(.32, ground + '79')
  wash.addColorStop(.57, ground)
  wash.addColorStop(.90, ground)
  wash.addColorStop(1, road)
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, 256, 384)
  ctx.fillStyle = '#fff2cd26'
  for (let y = 124; y < 367; y += 12) {
    ctx.fillRect(0, y, 256, .65)
    for (let x = (y % 24 ? 0 : 10); x < 256; x += 20) ctx.fillRect(x, y, .56, 12)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })
  materials.set(key, material)
  return material
}

function vergeDetails(group, district, theme, color) {
  for (const side of [-1, 1]) {
    const x = side * 3.78
    if (district === 0 || district === 5) {
      tree(group, x, -5.55, .69, district === 0 ? '#e788ac' : '#e58d40', .023)
      flowers(group, x + side * .65, -4.62, 8, .038)
      bench(group, x, -4.36, .031)
    } else if (district === 1) {
      const crown = '#42a67d'
      cylinder(group, .09, 1.2, '#91644b', x, .64, -5.13)
      for (let i = 0; i < 5; i++) {
        const leaf = ball(group, .38, crown, x + Math.cos(i * 1.24) * .31, 1.24, -5.13 + Math.sin(i * 1.24) * .36, .31)
        leaf.scale.x *= 1.4
      }
      box(group, .52, .25, .33, color, x, .15, -4.17, .055)
    } else if (district === 2) {
      for (let i = 0; i < 4; i++) ball(group, .42 + .06 * i, theme.color, x + side * i * .32, .38 + i * .04, -5.16 - i * .13, .63)
      cylinder(group, .28, .12, color, x, .09, -4.27, .23)
    } else {
      for (let i = 0; i < 3; i++) {
        const facet = add(group, geometry('landmark crystal', () => new T.OctahedronGeometry(1)), i === 2 ? theme.control : color,
          x + side * i * .44, .29 + i * .13, -5.11 + i * .25)
        facet.scale.set(.32 - i * .045, .43 + i * .12, .28)
        facet.rotation.z = side * i * .24
      }
    }
    dockLantern(group, side * 2.40, -4.05)
  }
}

function makeRoundabout(group, id, theme) {
  const [ground, track, island, trim] = COURSE_PALETTES[id]
  floor(group, 33, 12.5, -9.40, .007, terraceMaterial(id, ground, theme.road))
  const lining = new T.MeshBasicMaterial({ color: trim, toneMapped: false })
  const pavement = roadMaterial(theme.art + '-roundabout', [track, theme.road], 1, 1)
  for (const side of [0, 1]) {
    path(group, id, side, 1.33, trim, .036)
    path(group, id, side, 1.13, pavement, .050)
  }
  ring(group, id, -.07, 1.11, trim, .054)
  ring(group, id, .008, 1, pavement, .072)
  islandSurface(group, id, island)
  ring(group, id, -.014, .025, lining, .111)

  const tiles = [18, 21, 16, 22, 24, 18, 20, 25][id]
  for (let i = 0; i < tiles; i++) {
    // The two breaks are where the feeder paths merge into the loop.
    const phase = i / tiles
    if (Math.abs(phase - .264) < .065 || Math.abs(phase - .73) < .065) continue
    const { x, z } = ringBoundary(phase, 1.04, id)
    if (id === 0 || id === 5) ball(group, .074, i % 2 ? trim : theme.particle, x, .108, z, .56)
    else if (id === 3 || id === 6) ball(group, .061, lining, x, .115, z, .63)
    else box(group, .11, .045, .095, trim, x, .101, z, .022)
  }
  vergeDetails(group, id, theme, trim)
}

function gameScenery(group, district) {
  const road = new T.Color(district.road)
  const shade = amount => '#' + road.clone().multiplyScalar(amount).getHexString()
  const apron = roadMaterial(district.art + '-apron', [shade(1.14), shade(.84)], 1, 1)
  const dock = roadMaterial(district.art + '-dock', [shade(.75), shade(1.09)], 1, 1)
  const lot = roadMaterial(district.art + '-lot', [shade(.83), shade(.96)], 1, 1)
  floor(group, 34, 24.8, 8.87, .012, apron)
  slab(group, 11.92, 2.73, .76, -2.19, .037, '#9b7d74')
  slab(group, 11.75, 2.62, .72, -2.19, .041, district.rim)
  slab(group, 11.35, 2.42, .66, -2.11, .049, dock)
  const depth = LOT_REAR - LOT_FRONT
  const center = (LOT_REAR + LOT_FRONT) * .5
  slab(group, 12.10, depth, .68, center, .044, '#78656a')
  slab(group, 12.02, depth - .08, .62, center, .056, '#e3ab90')
  slab(group, 11.94, depth - .15, .58, center, .063, district.rim)
  slab(group, 11.75, depth - .37, .49, center, .070, lot)
  for (const side of [-1, 1]) {
    cone(group, side * 5.73, LOT_FRONT + .28, .074)
    cone(group, side * 5.73, LOT_REAR - .26, .074)
    dockLantern(group, side * 5.60, -1.33)
    if (district.art === 'blumenpark' || district.art === 'herbstwald') flowerPot(group, side * 6.08, -2.70)
    else {
      cylinder(group, .34, .11, district.ink, side * 5.98, .15, -2.73)
      const ornament = new T.OctahedronGeometry(.32)
      const gem = add(group, ornament, district.rim, side * 5.98, .47, -2.73)
      gem.scale.set(.74, 1.25, .74)
    }
  }
}

const bayStyles = new Map()

function bayMaterial(accent, locked) {
  const key = accent + ':' + locked
  if (bayStyles.has(key)) return bayStyles.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.beginPath()
  ctx.roundRect(9, 10, 110, 236, 18)
  const fill = ctx.createLinearGradient(0, 0, 93, 245)
  fill.addColorStop(0, locked ? '#343747' : '#384252')
  fill.addColorStop(1, locked ? '#575c71' : '#566178')
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = locked ? 2.3 : 3.6
  ctx.strokeStyle = accent
  if (locked) ctx.setLineDash([8, 5])
  else {
    ctx.shadowBlur = 9
    ctx.shadowColor = accent
  }
  ctx.stroke()
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })
  bayStyles.set(key, material)
  return material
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

function drivingCurve(waypoints) {
  const points = waypoints.filter((point, i) => i === 0 || point.distanceToSquared(waypoints[i - 1]) > .0001)
  const curve = new T.CurvePath()
  let previous = points[0]
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = points.slice(i - 1, i + 2)
    const radius = Math.min(.34, a.distanceTo(b) * .26, c.distanceTo(b) * .26)
    const before = b.clone().lerp(a, radius / b.distanceTo(a))
    const after = b.clone().lerp(c, radius / b.distanceTo(c))
    if (previous.distanceToSquared(before) > .0001) curve.add(new T.LineCurve3(previous, before))
    curve.add(new T.QuadraticBezierCurve3(before, b, after))
    previous = after
  }
  const end = points.at(-1)
  if (previous.distanceToSquared(end) > .0001) curve.add(new T.LineCurve3(previous, end))
  return curve
}

function travelProgress(time) {
  const ramp = .15
  if (time < ramp) return time ** 2 / (2 * ramp * (1 - ramp))
  if (time > 1 - ramp) return 1 - (1 - time) ** 2 / (2 * ramp * (1 - ramp))
  return (time - ramp / 2) / (1 - ramp)
}

export class World {
  constructor(host, models, { level, state, reduceMotion = false, showSymbols = true, onFrame, clockRate = () => 1 } = {}) {
    this.host = host
    this.models = models
    this.level = level
    this.reduceMotion = reduceMotion
    this.showSymbols = showSymbols
    this.onFrame = onFrame
    this.clockRate = clockRate
    this.scene = sceneFor(level)
    this.renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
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
    this.camera.position.set(...(level ? [0, SCENE_FRAME.cameraY, SCENE_FRAME.cameraZ] : [13, 15.7, 17]))
    this.camera.lookAt(0, 0, level ? SCENE_FRAME.centerZ : 0)
    this.buses = new T.Group()
    this.platforms = new T.Group()
    this.scenery = new T.Group()
    this.bays = new T.Group()
    this.scene.add(this.scenery, this.buses, this.platforms, this.bays)
    this.busMeshes = new Map()
    this.parkedMeshes = new Map()
    if (level) {
      const district = DISTRICTS[level.district]
      this.cellX = Math.min(10.8 / level.width, 1.37)
      this.cellZ = Math.min(12.2 / level.height, 1.54)
      makeRoundabout(this.scenery, level.district, district)
      gameScenery(this.scenery, district)
      mergeScenery(this.scenery)
      const horizon = document.createElement('img')
      horizon.className = 'park-horizon'
      horizon.alt = ''
      horizon.src = root + districtArt(district)
      this.horizon = horizon
      host.prepend(horizon)
      const sculpture = new T.Sprite(new T.SpriteMaterial({ transparent: true, alphaTest: .025, toneMapped: false }))
      sculpture.position.set(0, .18, TERMINAL.z - .15)
      sculpture.center.set(.5, .16)
      sculpture.visible = false
      this.centerpiece = sculpture
      this.centerTexture = new T.TextureLoader().load(root + districtCenter(district), texture => {
        if (this.disposed) return
        const ratio = texture.image.width / texture.image.height
        const width = Math.min(2.57, 2.53 * ratio)
        sculpture.scale.set(width, width / ratio, 1)
        sculpture.material.map = texture
        sculpture.material.needsUpdate = true
        sculpture.visible = true
        host.dataset.centerpiece = district.art
        this.render()
      })
      this.centerTexture.colorSpace = T.SRGBColorSpace
      this.scene.add(sculpture)
      this.effects = new PlazaEffects(this.scene, district, level.district)
      this.crowd = new Crowd(this.scene, level)
      this.updateState(state)
    } else heroScenery(this.scenery, models)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    this.resize()
  }

  resize() {
    const { width, height } = this.host.getBoundingClientRect()
    if (!width || !height) return
    const frame = sceneBounds(width, height)
    this.camera.left = -frame.width / 2
    this.camera.right = frame.width / 2
    this.camera.top = frame.top
    this.camera.bottom = frame.top - frame.height
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    this.renderer.setSize(width, height, false)
    this.render()
    this.onFrame?.(this)
  }

  render() {
    if (!this.contextLost) this.renderer.render(this.scene, this.camera)
  }

  paintCrowd(state) {
    if (!this.crowd || this.contextLost) return
    this.crowd.draw(state, this.reduceMotion)
    this.effects?.draw(state.clock, this.reduceMotion)
    this.render()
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
    const type = this.level.layout === 1 && bus.length === 2 ? 'van' : bus.type
    const unit = Math.min(this.cellX, this.cellZ)
    return modelSize(type, this.level.layout >= 4 ? unit * .98 : unit * .91)
  }

  project(point) {
    const p = point.clone().project(this.camera)
    return { x: (p.x + 1) * 50, y: (1 - p.y) * 50 }
  }

  heading(bus) {
    const { x, y } = DIRECTIONS[bus.direction]
    return Math.atan2(-x * this.cellX, -y * this.cellZ)
  }

  busBox(bus) {
    const { length, width, height } = this.dimensions(bus)
    const point = this.center(bus, .077 + height * .73)
    const heading = this.heading(bus)
    const front = point.clone().add(new T.Vector3(-Math.sin(heading) * length / 2, 0, -Math.cos(heading) * length / 2))
    const side = point.clone().add(new T.Vector3(Math.cos(heading) * width / 2, 0, -Math.sin(heading) * width / 2))
    const a = this.project(front)
    const b = this.project(side)
    const center = this.project(point)
    return {
      ...center,
      width: 2 * (Math.abs(a.x - center.x) + Math.abs(b.x - center.x)),
      height: 2 * (Math.abs(a.y - center.y) + Math.abs(b.y - center.y)),
    }
  }

  slotPoint(index) {
    return new T.Vector3(bayX(index), .109, BAY_Z)
  }

  paintBays(state) {
    const stamp = [state.places, ...state.parked.map(bay => bay?.id)].join(':')
    if (this.openBays === stamp) return
    this.openBays = stamp
    this.bays.clear()
    const tile = geometry('bay-tile', () => {
      const plane = new T.PlaneGeometry(1.31, 2.13)
      plane.rotateX(-Math.PI / 2)
      return plane
    })
    for (let i = 0; i < BAY_COUNT; i++) {
      const locked = i >= state.places
      const vehicle = this.level.buses[state.parked[i]?.id]
      const color = vehicle ? COLORS[vehicle.color].hex : locked ? '#d4ced7' : '#c8eaff'
      const bay = add(this.bays, tile, bayMaterial(color, locked))
      bay.position.copy(this.slotPoint(i))
      bay.position.z += .04
      bay.rotation.y = BAY_ANGLE
    }
  }

  platformVehicle(bus, slot) {
    const { type } = this.dimensions(bus)
    const { length, width, height } = modelSize(type, PARKED_SCALE[type])
    const parked = vehicle(this.models, bus.color, length, width, 0, true, this.showSymbols, type, height)
    parked.position.copy(this.slotPoint(slot))
    parked.rotation.y = BAY_ANGLE
    this.platforms.add(parked)
    return parked
  }

  updateState(state) {
    this.state = state
    for (const bus of this.level.buses) {
      const present = onBoard(state, bus.id)
      let object = this.busMeshes.get(bus.id)
      const hidden = present && Boolean(mysteryHidden(this.level, state, bus))
      if (present && object && object.userData.hidden !== hidden) {
        object.removeFromParent()
        object = undefined
      }
      if (present && !object) {
        const { length, width, height, type } = this.dimensions(bus)
        const busMesh = vehicle(this.models, hidden ? MYSTERY_COLOR : bus.color, length, width, bus.direction, true, this.showSymbols, type, height)
        busMesh.position.copy(this.center(bus))
        busMesh.rotation.y = this.heading(bus)
        busMesh.userData.hidden = hidden
        this.busMeshes.set(bus.id, busMesh)
        this.buses.add(busMesh)
      } else if (!present && object && this.driving !== bus.id) {
        this.busMeshes.delete(bus.id)
        object.removeFromParent()
      }
    }

    this.paintBays(state)
    for (const [id, object] of this.parkedMeshes) {
      if (state.parked.some(bay => bay?.id === id)) continue
      this.parkedMeshes.delete(id)
      object.removeFromParent()
    }
    for (const [slot, bay] of state.parked.entries()) {
      if (bay && !bay.arriving && !this.parkedMeshes.has(bay.id)) {
        this.parkedMeshes.set(bay.id, this.platformVehicle(this.level.buses[bay.id], slot))
      }
    }
    this.paintCrowd(state)
  }

  async slide(bus, slotIndex) {
    const object = this.busMeshes.get(bus.id)
    if (this.reduceMotion || !object || this.contextLost) return
    const start = object.position.clone()
    const direction = DIRECTIONS[bus.direction]
    const roadZ = DRIVE_LANE_Z
    const dx = direction.x * this.cellX
    const dz = direction.y * this.cellZ
    const edgeZ = direction.y > 0 ? LOT_REAR - .17 : roadZ
    const across = dx ? (direction.x * 5.70 - start.x) / dx : Infinity
    const depth = dz ? (edgeZ - start.z) / dz : Infinity
    const distance = Math.min(across, depth)
    const edge = new T.Vector3(start.x + distance * dx, start.y, start.z + distance * dz)
    const slot = this.slotPoint(slotIndex)
    const lane = (direction.x || Math.sign(edge.x) || 1) * 5.70
    const points = [start, edge]
    if (depth < across && direction.y > 0) points.push(new T.Vector3(lane, .13, edge.z))
    if (edge.z > roadZ + .01) points.push(new T.Vector3(lane, .15, roadZ))
    const entry = new T.Vector3(slot.x + Math.tan(BAY_ANGLE) * (roadZ - slot.z), .15, roadZ)
    points.push(entry, slot)
    const path = drivingCurve(points)
    const from = this.dimensions(bus)
    const to = modelSize(from.type, PARKED_SCALE[from.type])
    const dockScale = to.width / from.width
    this.driving = bus.id
    try {
      const travelTime = Math.max(760, path.getLength() * 91)
      await this.animate(travelTime, time => {
        const progress = travelProgress(time)
        object.position.copy(path.getPoint(progress))
        const tangent = path.getTangent(progress)
        object.rotation.y = Math.atan2(-tangent.x, -tangent.z)
        const dock = Math.max(0, (progress - .67) / .33)
        object.scale.setScalar(T.MathUtils.lerp(1, dockScale, dock))
      })
    } finally {
      this.driving = undefined
    }
  }

  depart({ id, slot }) {
    const object = this.parkedMeshes.get(id)
    if (!object || this.reduceMotion || this.contextLost) return
    this.parkedMeshes.delete(id)
    const from = object.position.clone()
    const exit = slot < 3 ? -7 : 7
    const road = new T.Vector3(from.x + Math.tan(BAY_ANGLE) * (DRIVE_LANE_Z - from.z), from.y, DRIVE_LANE_Z)
    const path = drivingCurve([from, road, new T.Vector3(exit, from.y, road.z)])
    this.animate(Math.max(710, path.getLength() * 91), time => {
      const progress = travelProgress(time)
      object.position.copy(path.getPoint(progress))
      const tangent = path.getTangent(progress)
      object.rotation.y = Math.atan2(tangent.x, tangent.z)
    }).then(() => object.removeFromParent())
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
      let previous = performance.now()
      let elapsed = 0
      const step = time => {
        if (this.disposed) return resolve()
        elapsed += Math.max(0, Math.min(1000, time - previous)) * this.clockRate()
        previous = time
        const progress = Math.min(1, elapsed / duration)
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
    this.horizon?.remove()
    this.centerTexture?.dispose()
    this.centerpiece?.material.dispose()
    this.effects?.destroy()
  }
}

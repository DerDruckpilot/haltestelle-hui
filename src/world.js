import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { COLORS, DIRECTIONS, DISTRICTS } from './game.js'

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

const shadowInk = new T.MeshBasicMaterial({ color: '#25263d', opacity: .14, transparent: true, depthWrite: false })
function shadow(parent, x, z, width, depth, height = .018) {
  const mesh = add(parent, geometry('shadow', () => new T.CircleGeometry(1, 24)), shadowInk, x, height, z)
  mesh.rotation.x = -Math.PI / 2
  mesh.scale.set(width, depth, 1)
  return mesh
}

function collectMeshes(scene) {
  const grouped = new Map()
  scene.updateMatrixWorld(true)
  scene.traverse(object => {
    if (!object.isMesh) return
    const key = object.name.startsWith('Bus_passenger') ? 'Roof' : object.material.name
    const buffer = (object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone()).applyMatrix4(object.matrixWorld)
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(buffer)
  })
  return [...grouped].map(([key, buffers]) => {
    const merged = mergeGeometries(buffers)
    buffers.forEach(buffer => buffer.dispose())
    return [key, merged]
  })
}

export function loadModels() {
  modelsPromise ??= Promise.all(['city-bus', 'passenger-a', 'passenger-b'].map(name => loader.loadAsync(root + 'models/' + name + '.glb')))
    .then(([vehicle, ...passengers]) => ({
      bus: collectMeshes(vehicle.scene),
      passengers: passengers.map(item => item.scene),
    }))
    .catch(error => {
      modelsPromise = undefined
      throw error
    })
  return modelsPromise
}

const busInks = {
  Kitdark: '#39364d', Kitglass: '#294360', Kitwhite: '#fff3c4',
  Kitblack: '#393246', Kitred: '#ff6b83', Kitmetal: '#a2a5bf',
}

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

function vehicle(models, color, length, width, direction = 0, hasArrow = true, showSymbols = true) {
  const shell = new T.Group()
  const body = new T.Group()
  const palette = COLORS[color]
  const scaleY = width * .36
  body.rotation.y = Math.PI / 2
  body.scale.set(length / 7.89, scaleY, width / 2.62)
  for (const [key, shape] of models.bus) {
    const clean = key.replace(/[ ._-]/g, '')
    const ink = clean === 'Roof' ? palette.hex : clean === 'Kitterracotta'
      ? palette.hex : busInks[clean] || '#4c4660'
    add(body, shape, ink)
  }
  shadow(shell, .07, .06, width * .60, length * .54)
  shell.add(body)
  const y = 2.96 * scaleY
  if (hasArrow) {
    const sign = add(shell, geometry('roof-arrow', arrowShape), '#fff6e7', 0, y + .002, .06)
    sign.scale.setScalar(Math.min(width * .98, 1.12))
    if (showSymbols) {
      const badge = new T.Mesh(geometry('color-badge', () => {
        const plane = new T.PlaneGeometry(1, 1)
        plane.rotateX(-Math.PI / 2)
        return plane
      }), symbolMaterial(color))
      badge.position.set(0, y + .004, length * .31)
      badge.scale.setScalar(width * .43)
      shell.add(badge)
    }
  } else {
    box(shell, width * .52, .045, length * .29, palette.light, 0, y + .016, length * .16)
    for (let j = 0; j < 3; j++) box(shell, width * .37, .009, .025, palette.dark, 0, y + .043, length * .16 + (j - 1) * .09)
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
    [0, 2.04, 1.06, 2, 3.38, -.58],
    [2, 2.45, 1.14, 1, -.51, -2.74],
    [4, 1.92, .94, 0, -3.26, -.10],
  ]
  for (const [color, length, width, direction, x, z] of buses) {
    const bus = vehicle(models, color, length, width, direction, false)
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
  scene.add(new T.HemisphereLight('#fff9ed', '#7777ac', 2.10))
  const sunshine = new T.DirectionalLight('#fff1df', 2.32)
  sunshine.position.set(-5, 12, 7)
  scene.add(sunshine)
  if (level) {
    const bounce = new T.DirectionalLight('#d8e9ff', .39)
    bounce.position.set(4, 6, -7)
    scene.add(bounce)
  }
  return scene
}

function districtDetails(scene, district) {
  if (district === 0) {
    flowers(scene, 4.61, -7.12, 5, .02)
    return
  }
  if (district === 1) {
    const x = 4.21
    const z = -6.72
    cylinder(scene, .045, 1.15, '#ac6f61', x, .60, z)
    cylinder(scene, .54, .18, '#ff9a79', x, 1.16, z, .26)
    cylinder(scene, .37, .15, '#ffdb9e', x, 1.30, z, .08)
    box(scene, .55, .08, .43, '#f1bcab', x, .07, z)
    return
  }
  if (district === 2) {
    for (const [x, z, height, color] of [[4.34, -6.78, 1.27, '#bba9f6'], [4.65, -6.94, 1.58, '#f9b6cf'], [4.94, -6.68, 1.35, '#82d5dd']]) {
      cylinder(scene, .015, height, '#7470a2', x, height / 2, z)
      ball(scene, .23, color, x, height, z, 1.27)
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
  cylinder(scene, .18, .54, '#7f73b1', 4.42, .33, -6.67)
  add(scene, star, '#ffd47c', 4.42, .97, -6.67)
}

function gameScenery(scene, level, cell, tileZ) {
  const theme = DISTRICTS[level.district]
  box(scene, 11.90, .26, 14.60, '#86baa8', 0, -.27, -.65, .34)
  box(scene, 11.86, .24, 14.55, theme.turf, 0, -.14, -.67, .33)
  box(scene, 10.30, .075, 3.46, '#f4e2c2', 0, -.01, -6.04, .30)
  box(scene, 7.09, .065, 1.83, '#e1cda9', 0, .021, -6.00, .22)
  box(scene, 6.94, .017, 1.67, '#fcf2dd', 0, .061, -6.00, .16)
  for (let i = -5; i <= 5; i++) box(scene, .035, .015, 1.39, '#e7d9c3', i * .54, .074, -6.0, .005)
  box(scene, 9.58, .095, 1.47, '#ecdbce', 0, .018, -3.55, .21)
  box(scene, 9.27, .068, 1.28, '#737597', 0, .063, -3.55, .18)
  const slotStep = level.slots === 4 ? 1.93 : 2.30
  for (let i = 0; i < level.slots; i++) {
    const x = (i - (level.slots - 1) / 2) * slotStep
    box(scene, 1.55, .022, .94, '#b0b0c6', x, .105, -3.55, .11)
    box(scene, 1.46, .021, .85, '#888aa9', x, .113, -3.55, .10)
  }

  box(scene, 10.28, .073, 9.48, '#f3e3d5', 0, .017, 1.92, .31)
  box(scene, 10.02, .070, 9.23, theme.road, 0, .044, 1.92, .26)
  for (let row = 0; row < level.height; row++) {
    for (let column = 0; column < level.width; column++) {
      const x = (column - (level.width - 1) / 2) * cell
      const z = tileZ + (row - (level.height - 1) / 2) * cell
      box(scene, cell * .954, .014, cell * .954, (row + column) % 2 ? '#999ab3' : '#a0a2b9', x, .082, z, .035)
    }
  }

  tree(scene, -5.21, -7.18, .66, '#54b485')
  tree(scene, 5.21, -7.12, .69, '#57b28b')
  tree(scene, -5.48, 5.45, .49, '#62bc8b')
  tree(scene, 5.46, 5.42, .53, '#58ba90')
  tree(scene, 5.55, -.87, .45, '#66bd8e')
  tree(scene, -5.47, .92, .40, '#65bb91')
  shelter(scene, -4.25, -6.09, .71, .05)
  stationMarker(scene, 3.99, -5.42, 1.07, .05)
  if (level.district === 0) bench(scene, 4.35, -6.62, .05)
  districtDetails(scene, level.district)
  lamppost(scene, -5.24, -3.43, .01)
  lamppost(scene, 5.24, -3.43, .01, true)
  flowers(scene, -5.30, 3.33, 4)
  flowers(scene, 5.42, 2.81, 4)
  flowers(scene, -4.88, -5.05, 3, .032)
  flowers(scene, 4.78, -4.96, 4, .032)
  cone(scene, -4.78, 5.96, .079)
  cone(scene, 4.77, 5.96, .079)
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65))
    this.renderer.toneMapping = T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.13
    this.renderer.domElement.setAttribute('aria-hidden', 'true')
    this.renderer.domElement.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      this.host.classList.add('graphics-lost')
    })
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.host.classList.remove('graphics-lost')
      this.render()
    })
    host.append(this.renderer.domElement)
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 90)
    this.camera.position.set(...(level ? [0, 19, 13.4] : [13, 15.7, 17]))
    this.camera.lookAt(0, 0, level ? -.64 : 0)
    this.riders = new T.Group()
    this.buses = new T.Group()
    this.platforms = new T.Group()
    this.scene.add(this.riders, this.buses, this.platforms)
    this.busMeshes = new Map()
    this.cell = level ? Math.min(9.12 / level.width, 8.16 / level.height) : 1
    this.tileZ = 1.89
    if (level) {
      gameScenery(this.scene, level, this.cell, this.tileZ)
      this.updateState(state)
    } else heroScenery(this.scene, models)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    this.resize()
  }

  resize() {
    const width = this.host.clientWidth
    const height = this.host.clientHeight
    if (!width || !height) return
    const aspect = width / height
    const view = this.level ? Math.max(12.18 / aspect, 12.42) : Math.max(14.8 / aspect, 10.95)
    this.camera.left = -view * aspect / 2
    this.camera.right = view * aspect / 2
    this.camera.top = view / 2
    this.camera.bottom = -view / 2
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    this.renderer.setSize(width, height, false)
    this.render()
  }

  render() {
    this.renderer.render(this.scene, this.camera)
    this.onFrame?.(this)
  }

  center(bus, y = .11) {
    const step = DIRECTIONS[bus.direction]
    const back = (bus.length - 1) / 2
    return new T.Vector3(
      (bus.x - step.x * back - (this.level.width - 1) / 2) * this.cell, y,
      this.tileZ + (bus.y - step.y * back - (this.level.height - 1) / 2) * this.cell,
    )
  }

  project(point) {
    const p = point.clone().project(this.camera)
    return { x: (p.x + 1) * 50, y: (1 - p.y) * 50 }
  }

  busBox(bus) {
    const step = DIRECTIONS[bus.direction]
    const p = this.center(bus, .11 + this.cell * .63)
    const front = this.project(new T.Vector3(p.x + step.x * this.cell * bus.length / 2, p.y, p.z + step.y * this.cell * bus.length / 2))
    const extent = this.project(new T.Vector3(p.x + (step.x ? 0 : .48 * this.cell), p.y, p.z + (step.y ? 0 : .48 * this.cell)))
    const center = this.project(p)
    return {
      ...center,
      width: 2 * Math.max(Math.abs(front.x - center.x), Math.abs(extent.x - center.x)),
      height: 2 * Math.max(Math.abs(front.y - center.y), Math.abs(extent.y - center.y)),
    }
  }

  slotPoint(index) {
    return new T.Vector3((index - (this.level.slots - 1) / 2) * (this.level.slots === 4 ? 1.93 : 2.30), .13, -3.55)
  }

  updateState(state) {
    this.state = state
    for (const bus of this.level.buses) {
      const present = state.mask & (1 << bus.id)
      const object = this.busMeshes.get(bus.id)
      if (present && !object) {
        const busMesh = vehicle(this.models, bus.color, this.cell * (bus.length - .16), this.cell * .83, bus.direction, true, this.showSymbols)
        busMesh.position.copy(this.center(bus))
        this.busMeshes.set(bus.id, busMesh)
        this.buses.add(busMesh)
      } else if (!present && object) {
        this.busMeshes.delete(bus.id)
        object.removeFromParent()
      }
    }

    this.riders.clear()
    this.platforms.clear()
    const shown = this.level.queue.slice(state.cursor, state.cursor + 21)
    shown.forEach((color, i) => {
      const item = person(this.models, state.cursor + i, color, i === 0 ? .77 : .64)
      const line = Math.floor(i / 7)
      const column = i % 7
      const x = 2.75 - (line % 2 ? 6 - column : column) * .89
      item.position.set(x, .095, -5.40 - line * .57)
      if (i === 0) cylinder(this.riders, .29, .022, '#ffd477', x, .078, item.position.z)
      this.riders.add(item)
    })
    for (const [index, parking] of state.parked.entries()) {
      if (!parking) continue
      const bus = this.level.buses[parking.id]
      const parked = vehicle(this.models, bus.color, 1.36, .64, 1, false)
      parked.position.copy(this.slotPoint(index))
      this.platforms.add(parked)
    }
    this.render()
  }

  slide(bus, transition) {
    const object = this.busMeshes.get(bus.id)
    if (this.reduceMotion || !object) return Promise.resolve()
    const start = object.position.clone()
    const direction = DIRECTIONS[bus.direction]
    const edge = start.clone()
    if (direction.x) edge.x = direction.x * 5.49
    if (direction.y) edge.z = direction.y > 0 ? 6.15 : -2.48
    const slot = this.slotPoint(transition.slot)
    const lane = Math.sign(edge.x || 1) * 5.38
    const points = [start, edge]
    if (direction.y) points.push(new T.Vector3(lane, .13, edge.z))
    points.push(new T.Vector3(lane, .13, -3.55), slot)
    const path = new T.CurvePath()
    for (let i = 1; i < points.length; i++) path.add(new T.LineCurve3(points[i - 1], points[i]))
    const shown = this.level.queue.slice(this.state.cursor, this.state.cursor + transition.boarded.length)
    const boarding = shown.slice(0, 9).map((color, i) => {
      const rider = person(this.models, i, color, .59)
      const source = this.riders.children.filter(child => child.isGroup)[i]
      rider.position.copy(source?.position || new T.Vector3(2.75, .095, -5.40))
      this.scene.add(rider)
      const target = this.slotPoint(transition.boarded[i].slot)
      return { rider, from: rider.position.clone(), target }
    })
    boarding.forEach(({ rider }, i) => {
      const source = this.riders.children.filter(child => child.isGroup)[i]
      if (source) source.visible = false
      rider.visible = false
    })

    return this.animate(550, progress => {
      const driving = Math.min(1, progress / .61)
      object.position.copy(path.getPoint(driving))
      const tangent = path.getTangent(driving)
      object.rotation.y = Math.atan2(-tangent.x, -tangent.z)
      const compact = 1 - .20 * Math.max(0, (driving - .5) * 2)
      object.scale.setScalar(compact)
      for (const [i, item] of boarding.entries()) {
        const walking = Math.max(0, Math.min(1, (progress - .51 - i * .014) * 2.75))
        item.rider.visible = walking > 0 && walking < 1
        item.rider.position.lerpVectors(item.from, item.target, walking)
        item.rider.position.y += Math.sin(walking * Math.PI * 3) * .11
      }
    }).then(() => {
      boarding.forEach(({ rider }) => rider.removeFromParent())
    })
  }

  bump(bus) {
    const object = this.busMeshes.get(bus.id)
    if (this.reduceMotion || !object) return Promise.resolve()
    const origin = object.position.clone()
    const step = DIRECTIONS[bus.direction]
    return this.animate(240, progress => {
      const offset = Math.sin(progress * 3 * Math.PI) * (1 - progress) * this.cell * .17
      object.position.set(origin.x + step.x * offset, origin.y, origin.z + step.y * offset)
    })
  }

  animate(duration, draw) {
    return new Promise(resolve => {
      const start = performance.now()
      const step = time => {
        if (this.disposed) return resolve()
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
    this.observer.disconnect()
    this.scene.traverse(object => {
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

import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { COLORS, COLOR_GLYPHS, DIRECTIONS, DISTRICTS, MYSTERY_COLOR, MYSTERY_INK, mysteryHidden, onBoard, VEHICLES } from './game.js'
import { COURSE_PALETTES, districtCenter } from './districts.js'
import { finish } from './finishes.js'
export { loadFinishes } from './finishes.js'
import { toyVehicle } from './miniatures.js'
import { Crowd } from './crowd.js'
import { PlazaEffects } from './plaza-effects.js'
import { APRON_EDGE, BAY_ANGLE, BAY_COUNT, BAY_Z, LOT_REAR, LOT_Z, SCENE_FRAME, TERMINAL, bayX, feederWalk, ringBoundary, sceneBounds, walkAt } from './walkway.js'

const root = import.meta.env.BASE_URL
const materials = new Map()
const shapes = new Map()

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

function vehicle(color, length, width, showSymbols, type, height) {
  const shell = new T.Group()
  const palette = COLORS[color] ?? MYSTERY_INK
  shell.add(toyVehicle(type, color, width / VEHICLES[type].width))
  shadow(shell, .11, .16, width * .96, length * .72)
  const y = height + .018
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

function cone(parent, x, z, y = 0) {
  box(parent, .22, .045, .22, '#f38f69', x, y + .018, z, .02)
  cylinder(parent, .084, .25, '#f47a48', x, y + .14, z, .027)
  cylinder(parent, .064, .050, '#fff1d3', x, y + .137, z, .051)
}

function sceneFor(district) {
  const scene = new T.Scene()
  const sky = ['#fff4d9', '#fff1db', '#eef6ff', '#d2d5ff', '#d5edff', '#ffe8bf', '#ffe1bc', '#d9faff']
  scene.add(new T.HemisphereLight(sky[district], '#8b9aac', 1.34))
  const sunshine = new T.DirectionalLight(sky[district], 2.17)
  sunshine.position.set(-6, 10, -3)
  scene.add(sunshine)
  const bounce = new T.DirectionalLight('#d4eaff', .69)
  bounce.position.set(6, 4, 8)
  scene.add(bounce)
  return scene
}

function texturedSurface(kind, color) {
  const key = kind + ':' + color
  if (materials.has(key)) return materials.get(key)
  const map = finish(kind)
  const material = new T.MeshStandardMaterial({
    color, map, bumpMap: kind === 'paving' ? map : null, bumpScale: .034,
    roughness: kind === 'asphalt' ? .94 : .78,
  })
  materials.set(key, material)
  return material
}

function tileGround(shape, scale = .54, xShift = 0, zShift = 0) {
  const position = shape.getAttribute('position')
  const uv = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = (position.getX(i) + xShift) * scale
    uv[i * 2 + 1] = (position.getZ(i) + zShift) * scale
  }
  shape.setAttribute('uv', new T.BufferAttribute(uv, 2))
  return shape
}

function floor(parent, width, depth, z, y, material) {
  const mesh = add(parent, geometry('floor:' + width + '/' + depth, () => {
    const plane = new T.PlaneGeometry(width, depth)
    plane.rotateX(-Math.PI / 2)
    return tileGround(plane, .54, 0, z)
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
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    return tileGround(mesh)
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
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    return tileGround(mesh)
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
    return tileGround(new T.ShapeGeometry(outline).rotateX(-Math.PI / 2))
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
  mesh.rotateX(-Math.PI / 2)
  mesh.translate(0, 0, z)
  return tileGround(mesh)
}

function slab(group, width, depth, radius, z, y, material) {
  const key = ['slab', width, depth, radius, z].join(':')
  return add(group, geometry(key, () => groundShape(width, depth, radius, z)), material, 0, y)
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

function makeRoundabout(group, id, theme) {
  const [ground, track, island, trim] = COURSE_PALETTES[id]
  const pavement = texturedSurface('asphalt', track)
  const stone = texturedSurface('paving', trim)
  const edging = texturedSurface('paving', new T.Color(trim).lerp(new T.Color(ground), .41).getStyle())
  const darkEdge = new T.Color(track).multiplyScalar(.46).getStyle()
  for (const side of [0, 1]) {
    path(group, id, side, 1.43, darkEdge, .022)
    path(group, id, side, 1.39, edging, .035)
    path(group, id, side, 1.29, stone, .044)
    path(group, id, side, 1.07, pavement, .050)
  }
  shadow(group, .12, TERMINAL.z + .26, 2.52, 1.78, .023)
  ring(group, id, -.09, 1.16, darkEdge, .054)
  ring(group, id, -.06, 1.13, edging, .061)
  ring(group, id, -.05, 1.09, stone, .070)
  ring(group, id, .008, 1, pavement, .076)
  islandSurface(group, id, texturedSurface('paving', island))
  shadow(group, .09, TERMINAL.z + .05, 1.34, .77, .104)
  ring(group, id, -.014, .031, stone, .111)
  ring(group, id, -.035, -.012, edging, .098)

  const crossingZ = APRON_EDGE - .62
  slab(group, 2.61, 1.41, .18, crossingZ, .019, darkEdge)
  slab(group, 2.48, 1.39, .16, crossingZ, .029, edging)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) box(group, .085, .014, .16, stone, side * 1.13, .040, crossingZ + (i - 2) * .23, .005)
  }

  const divider = texturedSurface('paving', theme.color)
  for (let i = 0; i < 30; i++) {
    const phase = i / 30
    if (Math.abs(phase - .264) < .065 || Math.abs(phase - .73) < .065) continue
    const { x, z } = ringBoundary(phase, 1.04, id)
    const stud = box(group, .15, .025, .054, divider, x, .081, z, .011)
    stud.rotation.y = phase * 2 * Math.PI + Math.PI / 2
  }
}

function gameScenery(group, district) {
  const road = new T.Color(district.road)
  const shade = amount => road.clone().multiplyScalar(amount).getStyle()
  const apron = texturedSurface('asphalt', shade(.85))
  const dock = texturedSurface('paving', shade(1.02))
  const lot = texturedSurface('asphalt', shade(.80))
  const edging = texturedSurface('paving', '#806c66')
  const trim = texturedSurface('paving', district.rim)
  floor(group, 34, 25, APRON_EDGE + 12.5, .012, apron)

  const apronTrim = texturedSurface('paving', new T.Color(district.rim).lerp(new T.Color(district.road), .42).getStyle())
  slab(group, 13.6, .36, .08, APRON_EDGE + .14, .034, edging)
  slab(group, 13.6, .22, .08, APRON_EDGE + .09, .042, apronTrim)
  slab(group, 11.98, 2.75, .76, -2.19, .047, edging)
  slab(group, 11.81, 2.65, .72, -2.19, .060, trim)
  slab(group, 11.44, 2.36, .64, -2.11, .074, dock)
  const depth = LOT_REAR - LOT_FRONT
  const center = (LOT_REAR + LOT_FRONT) * .5
  slab(group, 12.10, depth, .68, center, .044, edging)
  slab(group, 12.03, depth - .08, .62, center, .056, trim)
  slab(group, 11.78, depth - .33, .49, center, .070, lot)

  const roadPaint = texturedSurface('paving', new T.Color(district.color).lerp(road, .42).getStyle())
  for (let i = -6; i <= 6; i++) {
    const x = i * .85
    box(group, .44, .009, .035, roadPaint, x, .080, LOT_REAR - .44, .004)
    box(group, .44, .009, .041, roadPaint, x, .080, LOT_FRONT + .46, .004)
    if (Math.abs(i) < 5) box(group, .29, .009, .040, roadPaint, x * 1.18, .025, -.75, .004)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      box(group, .035, .009, .50, roadPaint, side * 5.62, .080, .4 + i * 1.36, .004)
    }
    cone(group, side * 5.73, LOT_FRONT + .28, .074)
    cone(group, side * 5.73, LOT_REAR - .26, .074)
    dockLantern(group, side * 5.65, -1.33)
    for (const z of [-2.65, -2.21]) {
      const bollard = cylinder(group, .10, .31, edging, side * 5.55, .23, z, .079)
      cylinder(group, .085, .063, trim, bollard.position.x, .34, z)
    }
  }
}

const bayStyles = new Map()

function bayMaterial(accent, locked) {
  const key = accent + ':' + locked
  if (bayStyles.has(key)) return bayStyles.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  ctx.beginPath()
  ctx.roundRect(9, 10, 110, 236, 18)
  ctx.save()
  ctx.clip()
  const fill = ctx.createLinearGradient(0, 0, 93, 245)
  fill.addColorStop(0, locked ? '#37353b' : '#303a43')
  fill.addColorStop(.40, locked ? '#46505c' : '#465769')
  fill.addColorStop(1, locked ? '#3e404c' : '#374652')
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, 128, 256)
  const grain = finish('paving')?.image
  if (grain) {
    ctx.globalCompositeOperation = 'overlay'
    ctx.globalAlpha = .52
    ctx.drawImage(grain, 0, 0, 128, 128)
    ctx.drawImage(grain, 0, 128, 128, 128)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }
  if (locked) {
    ctx.strokeStyle = '#dbcbad2d'
    ctx.lineWidth = 8
    for (let y = 0; y < 360; y += 23) {
      ctx.beginPath()
      ctx.moveTo(9, y - 105)
      ctx.lineTo(120, y)
      ctx.stroke()
    }
  }
  for (const x of [19, 94]) {
    ctx.fillStyle = '#132228'
    ctx.fillRect(x + 1, 28, 15, 7)
    ctx.fillStyle = locked ? '#a19a91' : accent
    ctx.fillRect(x, 27, 14, 5)
  }
  ctx.restore()
  ctx.beginPath()
  ctx.roundRect(9, 10, 110, 236, 18)
  ctx.lineWidth = 8
  ctx.strokeStyle = '#1b2330'
  ctx.stroke()
  ctx.lineWidth = locked ? 2.4 : 3.5
  ctx.strokeStyle = locked ? '#ddd2bb' : accent
  if (locked) ctx.setLineDash([9, 6])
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

let gameRenderer
function sharedRenderer() {
  if (gameRenderer) return gameRenderer
  gameRenderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
  gameRenderer.toneMapping = T.NeutralToneMapping
  gameRenderer.domElement.setAttribute('aria-hidden', 'true')
  return gameRenderer
}

export class World {
  constructor(host, { level, state, reduceMotion = false, showSymbols = true, onFrame, clockRate = () => 1 }) {
    this.host = host
    this.level = level
    this.reduceMotion = reduceMotion
    this.showSymbols = showSymbols
    this.onFrame = onFrame
    this.clockRate = clockRate
    this.scene = sceneFor(level.district)
    this.renderer = sharedRenderer()
    this.contextLost = this.renderer.getContext().isContextLost()
    host.classList.toggle('graphics-lost', this.contextLost)
    this.graphicsEvents = new AbortController()
    const graphicsEvent = { signal: this.graphicsEvents.signal }
    this.renderer.domElement.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      this.host.classList.add('graphics-lost')
      this.contextLost = true
    }, graphicsEvent)
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.host.classList.remove('graphics-lost')
      this.contextLost = false
      this.render()
    }, graphicsEvent)
    host.append(this.renderer.domElement)
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 90)
    this.camera.position.set(0, SCENE_FRAME.cameraY, SCENE_FRAME.cameraZ)
    this.camera.lookAt(0, 0, SCENE_FRAME.centerZ)
    this.buses = new T.Group()
    this.platforms = new T.Group()
    this.scenery = new T.Group()
    this.bays = new T.Group()
    this.scene.add(this.scenery, this.buses, this.platforms, this.bays)
    this.busMeshes = new Map()
    this.parkedMeshes = new Map()
    this.driving = new Map()
    this.bumping = new Set()
    this.parkingQueue = Promise.resolve()
    const district = DISTRICTS[level.district]
    this.cellX = Math.min(10.8 / level.width, 1.37)
    this.cellZ = Math.min(12.2 / level.height, 1.54)
    makeRoundabout(this.scenery, level.district, district)
    gameScenery(this.scenery, district)
    mergeScenery(this.scenery)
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
    const ratio = Math.min(window.devicePixelRatio || 1, 2.35, Math.sqrt(2_100_000 / (width * height)))
    if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(width, height, false)
    this.render()
    this.onFrame?.(this)
  }

  render() {
    if (this.contextLost || this.disposed || this.drawFrame) return
    this.drawFrame = requestAnimationFrame(() => {
      this.drawFrame = undefined
      if (!this.contextLost) this.renderer.render(this.scene, this.camera)
    })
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
    const parked = vehicle(bus.color, length, width, this.showSymbols, type, height)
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
        const busMesh = vehicle(hidden ? MYSTERY_COLOR : bus.color, length, width, this.showSymbols, type, height)
        busMesh.position.copy(this.center(bus))
        busMesh.rotation.y = this.heading(bus)
        busMesh.userData.hidden = hidden
        this.busMeshes.set(bus.id, busMesh)
        this.buses.add(busMesh)
      } else if (!present && object && !this.driving.has(bus.id)) {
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
    const start = this.center(bus)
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
    const approach = drivingCurve(points)
    const docking = drivingCurve([points.at(-1), entry, slot])
    const from = this.dimensions(bus)
    const to = modelSize(from.type, PARKED_SCALE[from.type])
    const dockScale = to.width / from.width
    const clearance = Promise.withResolvers()
    const needed = [...this.driving.values()].filter(move => move.bus.cells.some(cell => bus.travel.includes(cell)))
    this.driving.set(bus.id, { bus, clear: clearance.promise })
    const drive = (path, duration, onProgress) => this.animate(duration, time => {
      const progress = travelProgress(time)
      object.position.copy(path.getPoint(progress))
      const tangent = path.getTangent(progress)
      object.rotation.y = Math.atan2(-tangent.x, -tangent.z)
      onProgress(progress)
    })
    try {
      if (needed.length) await Promise.all(needed.map(move => move.clear))
      if (this.disposed) return
      const distance = approach.getLength()
      if (distance > .001) await drive(approach, Math.max(290, distance * 83), progress => {
        if (distance * progress >= from.length * 1.1) clearance.resolve()
      })
      clearance.resolve()
      if (this.disposed) return

      // Independent departures can move at once. Only the aisle at the bays is shared.
      await this.useParkingAisle(() => drive(docking, Math.max(375, docking.getLength() * 93), progress => {
        object.scale.setScalar(T.MathUtils.lerp(1, dockScale, progress))
      }))
    } finally {
      clearance.resolve()
      this.driving.delete(bus.id)
    }
  }

  async useParkingAisle(travel) {
    const previous = this.parkingQueue
    const turn = Promise.withResolvers()
    this.parkingQueue = turn.promise
    try {
      await previous
      if (!this.disposed && !this.contextLost) await travel()
    } finally {
      turn.resolve()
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
    this.useParkingAisle(() => this.animate(Math.max(710, path.getLength() * 91), time => {
      const progress = travelProgress(time)
      object.position.copy(path.getPoint(progress))
      const tangent = path.getTangent(progress)
      object.rotation.y = Math.atan2(tangent.x, tangent.z)
    })).finally(() => object.removeFromParent())
  }

  async bump(bus) {
    const object = this.busMeshes.get(bus.id)
    if (this.reduceMotion || !object || this.bumping.has(bus.id)) return
    this.bumping.add(bus.id)
    const origin = object.position.clone()
    const step = DIRECTIONS[bus.direction]
    try {
      await this.animate(240, progress => {
        if (this.driving.has(bus.id)) return
        const offset = Math.sin(progress * 3 * Math.PI) * (1 - progress) * .18
        object.position.set(origin.x + step.x * offset, origin.y, origin.z + step.y * offset)
      })
    } finally {
      this.bumping.delete(bus.id)
    }
  }

  animate(duration, draw) {
    return new Promise(resolve => {
      let previous = performance.now()
      let elapsed = 0
      const step = time => {
        if (this.disposed || this.contextLost) return resolve()
        const delta = Math.max(0, Math.min(1000, time - previous)) * this.clockRate()
        previous = time
        if (!delta) {
          requestAnimationFrame(step)
          return
        }
        elapsed += delta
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
    cancelAnimationFrame(this.drawFrame)
    this.graphicsEvents.abort()
    this.crowd?.destroy()
    this.observer.disconnect()
    this.scene.traverse(object => {
      if (object.userData.baked) object.geometry.dispose()
      if (object.userData.disposeMaterial) {
        object.material.map.dispose()
        object.material.dispose()
      }
    })
    this.renderer.renderLists.dispose()
    this.renderer.domElement.remove()
    this.centerTexture?.dispose()
    this.centerpiece?.material.dispose()
    this.effects?.destroy()
  }
}

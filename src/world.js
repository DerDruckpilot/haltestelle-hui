import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { COLORS, COLOR_GLYPHS, DIRECTIONS, DISTRICTS, MYSTERY_COLOR, MYSTERY_INK, mysteryHidden, onBoard, VEHICLES } from './game.js'
import { COURSE_PALETTES, STATION_PALETTES } from './districts.js'
import { finish } from './finishes.js'
export { loadFinishes } from './finishes.js'
import { toyVehicle } from './miniatures.js'
export { warmVehicleForms } from './miniatures.js'
import { Crowd } from './crowd.js'
import { PlazaEffects } from './plaza-effects.js'
import { Landmark } from './landmarks.js'
import { behindForeground, foregroundMask } from './foreground.js'
import { VehicleBatch } from './vehicle-batch.js'
import { APRON_EDGE, BAY_ANGLE, BAY_COUNT, BAY_DOOR_Z, BAY_Z, DRIVE_LANE_Z, LOT_FRONT, LOT_REAR, LOT_SIDE_X, LOT_Z, SCENE_FRAME, TERMINAL, bayX, feederWalk, lotGrid, ringBoundary, walkAt } from './walkway.js'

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

function vehicle(color, length, width, showSymbols, type, height, district, backColor) {
  const shell = new T.Group()
  const palette = COLORS[color] ?? MYSTERY_INK
  shell.add(toyVehicle(type, color, width / VEHICLES[type].width, district, backColor))
  const y = height + .018
  const roofZ = type === 'van' ? length * .095 : -.03
  const shadowArrow = add(shell, geometry('roof-arrow', arrowShape), paint(palette.dark), 0, y + .015, roofZ + .023)
  shadowArrow.scale.setScalar(width * .99)
  const arrow = add(shell, geometry('roof-arrow', arrowShape), roofWhite, 0, y + .018, roofZ)
  arrow.scale.setScalar(width * .95)
  if (showSymbols || color === MYSTERY_COLOR) {
    const badgeShape = geometry('color-badge', () => {
      const plane = new T.PlaneGeometry(1, 1)
      plane.rotateX(-Math.PI / 2)
      return plane
    })
    for (const [ink, z] of backColor == null ? [[color, roofZ + width * .62]] : [[color, -length * .31], [backColor, length * .30]]) {
      const badge = new T.Mesh(badgeShape, symbolMaterial(ink))
      ball(shell, width * .15, (COLORS[ink] ?? MYSTERY_INK).hex, 0, y - .035, z, .52)
      badge.position.set(0, y + .061, z)
      badge.scale.setScalar(width * .295)
      shell.add(badge)
    }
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

function sceneFor(district) {
  const scene = new T.Scene()
  const sky = ['#fff4d9', '#fff1db', '#eef6ff', '#d2d5ff', '#d5edff', '#ffe8bf', '#ffe1bc', '#d9faff',
    '#f3ffe1', '#ffe9b7', '#ffe4c5', '#d8faff']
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

const pathInks = new Map()
function pathInk(material) {
  if (!pathInks.has(material)) pathInks.set(material, behindForeground(material.clone()))
  return pathInks.get(material)
}

function makeRoundabout(group, id, theme) {
  const [ground, track, island, trim] = COURSE_PALETTES[id]
  const pavement = texturedSurface('asphalt', track)
  const stone = texturedSurface('paving', trim)
  const edging = texturedSurface('paving', new T.Color(trim).lerp(new T.Color(ground), .41).getStyle())
  const darkEdge = new T.Color(track).multiplyScalar(.46).getStyle()
  for (const side of [0, 1]) {
    path(group, id, side, 1.43, pathInk(paint(darkEdge)), .022)
    path(group, id, side, 1.39, pathInk(edging), .035)
    path(group, id, side, 1.29, pathInk(stone), .044)
    path(group, id, side, 1.07, pathInk(pavement), .050)
  }
  shadow(group, .12, TERMINAL.z + .26, 2.52, 1.78, .023)
  ring(group, id, -.09, 1.16, darkEdge, .054)
  ring(group, id, -.06, 1.13, edging, .061)
  ring(group, id, -.05, 1.09, stone, .070)
  ring(group, id, .008, 1, pavement, .076)
  islandSurface(group, id, texturedSurface('paving', island))
  ring(group, id, -.014, .031, stone, .111)
  ring(group, id, -.035, -.012, edging, .098)

  const divider = texturedSurface('paving', theme.color)
  for (let i = 0; i < 30; i++) {
    const phase = i / 30
    if (Math.abs(phase - .264) < .065 || Math.abs(phase - .73) < .065) continue
    const { x, z } = ringBoundary(phase, 1.04, id)
    const stud = box(group, .15, .025, .054, divider, x, .081, z, .011)
    stud.rotation.y = phase * 2 * Math.PI + Math.PI / 2
  }
}

let stopSign
function stationSign(group, x, z, metal) {
  if (!stopSign) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fcdb74'
    ctx.fillRect(0, 0, 128, 128)
    ctx.beginPath()
    ctx.arc(64, 64, 51, 0, Math.PI * 2)
    ctx.lineWidth = 9
    ctx.strokeStyle = '#286340'
    ctx.stroke()
    ctx.fillStyle = '#215c3c'
    ctx.textAlign = 'center'
    ctx.font = 'bold 74px sans-serif'
    ctx.fillText('H', 64, 90)
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    stopSign = new T.MeshBasicMaterial({ map: texture, toneMapped: false })
  }
  cylinder(group, .034, 1.04, metal, x, .56, z)
  const disk = geometry('station-sign', () => new T.CircleGeometry(.195, 24))
  add(group, disk, stopSign, x, 1.09, z + .024)
}

function shelter(group, x, z, stone, metal, canopy) {
  box(group, 2.56, .10, .76, stone, x, .075, z, .075)
  for (const side of [-1, 1]) {
    box(group, .080, .60, .08, metal, x + side * 1.04, .40, z - .245, .016)
    box(group, .10, .23, .31, metal, x + side * .73, .21, z + .11, .016)
  }
  box(group, 1.73, .36, .055, canopy, x, .41, z - .26, .022)
  box(group, 1.79, .068, .31, stone, x, .30, z + .11, .026)
  box(group, 2.54, .115, .84, metal, x, .755, z, .060)
  box(group, 2.49, .115, .82, canopy, x, .808, z - .027, .046)
  box(group, 2.38, .028, .058, stone, x, .837, z + .363, .010)
  for (const offset of [-.80, 0, .80]) box(group, .023, .023, .695, stone, x + offset, .872, z - .038, .009)
}

function pavedWalk(group, station, curb) {
  const width = 1.94
  const start = -4.80
  const end = -3.20
  const stone = new T.Color(station.stone)
  slab(group, width + .16, end - start, .12, (end + start) / 2, .024, curb)
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column < 4; column++) {
      const tint = stone.clone().lerp(new T.Color(station.curb), ((row * 3 + column * 2) % 5) * .10).getStyle()
      box(group, .446, .019, .295, texturedSurface('paving', tint), (column - 1.5) * .464, .037, start + .17 + row * .32, .012)
    }
  }
}

function gameScenery(group, district, station) {
  const road = new T.Color(district.road).lerp(new T.Color('#6e7682'), .68)
  const shade = amount => road.clone().multiplyScalar(amount).getStyle()
  const asphalt = texturedSurface('asphalt', shade(.97))
  const sideStreet = texturedSurface('asphalt', shade(1.29))
  const lot = texturedSurface('asphalt', shade(1.10))
  const stone = texturedSurface('paving', new T.Color(station.stone).lerp(new T.Color(station.curb), .36).getStyle())
  const curb = texturedSurface('paving', station.curb)
  const roadPaint = '#e9e5dc'
  const metal = new T.Color(station.canopy).multiplyScalar(.44).getStyle()
  const canopy = texturedSurface('paving', new T.Color(station.canopy).lerp(new T.Color('#d8ede8'), .22).getStyle())
  const streetBack = -.89
  const platformZ = -3.91

  floor(group, 48, 25, APRON_EDGE + 12.5, .012, asphalt)
  floor(group, 48, LOT_FRONT - streetBack, (LOT_FRONT + streetBack) / 2, .032, sideStreet)
  floor(group, 11.83, LOT_REAR - LOT_FRONT, LOT_Z, .040, lot)

  slab(group, 13.4, .93, .12, APRON_EDGE + .46, .032, stone)
  slab(group, 12.05, .100, .045, -3.43, .049, curb)
  pavedWalk(group, station, curb)
  for (let slot = 0; slot < BAY_COUNT; slot++) {
    for (let stud = -2; stud <= 2; stud++) {
      box(group, .091, .024, .056, curb, bayX(slot) + stud * .14 - .23, .057, -3.36, .012)
    }
  }
  for (const side of [-1, 1]) {
    shelter(group, side * 3.54, platformZ, curb, metal, canopy)
    stationSign(group, side * 1.48, platformZ - .08, metal)
    dockLantern(group, side * 5.42, platformZ)

    for (let i = 0; i < 6; i++) {
      const x = side * (1.57 + i * .97)
      box(group, .57, .010, .045, roadPaint, x, .041, -.11, .006)
    }
    const roadArrow = add(group, geometry('roof-arrow', arrowShape), paint(roadPaint), side * 4.71, .042, side < 0 ? -.52 : .46)
    roadArrow.rotation.y = side * Math.PI / 2
    roadArrow.scale.setScalar(.68)

    box(group, .44, .08, LOT_REAR - LOT_FRONT - .41, stone, side * 6.23, .048, LOT_Z + .11, .035)
    box(group, .078, .095, LOT_REAR - LOT_FRONT - .43, curb, side * 6.03, .051, LOT_Z + .11, .029)
    for (let i = 0; i < 9; i++) {
      box(group, .041, .010, .45, roadPaint, side * 5.74, .049, LOT_FRONT + .48 + i * 1.25, .007)
    }
    for (const z of [LOT_FRONT + .39, LOT_REAR - .30]) {
      const x = side * 5.93
      box(group, .14, .021, .31, metal, x, .053, z, .012)
      for (let i = -2; i <= 2; i++) box(group, .114, .009, .016, curb, x, .068, z + i * .044, .003)
    }
  }
  for (let i = 0; i < 6; i++) box(group, .93, .011, .116, roadPaint, .18, .042, -.63 + i * .256, .008)
  for (let i = -5; i <= 5; i++) {
    box(group, .47, .010, .038, roadPaint, i * 1.03, .049, LOT_REAR - .36, .005)
    if (Math.abs(i) > 1) box(group, .47, .009, .036, roadPaint, i * 1.03, .051, LOT_FRONT + .14, .005)
  }
  box(group, 12.50, .078, .33, stone, 0, .035, LOT_REAR + .22, .048)
  box(group, 12.18, .073, .072, curb, 0, .046, LOT_REAR + .08, .028)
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
  ctx.moveTo(12, 225)
  ctx.lineTo(12, 29)
  ctx.quadraticCurveTo(12, 14, 27, 14)
  ctx.lineTo(101, 14)
  ctx.quadraticCurveTo(116, 14, 116, 29)
  ctx.lineTo(116, 225)
  ctx.lineWidth = 4
  ctx.strokeStyle = locked ? '#e8ded39a' : '#ede9da'
  if (locked) ctx.setLineDash([9, 6])
  ctx.stroke()

  if (locked) {
    ctx.beginPath()
    ctx.roundRect(15, 17, 98, 211, 13)
    ctx.clip()
    ctx.setLineDash([])
    ctx.strokeStyle = '#e3d0ad26'
    ctx.lineWidth = 6
    for (let y = 30; y < 346; y += 23) {
      ctx.beginPath()
      ctx.moveTo(9, y - 105)
      ctx.lineTo(120, y)
      ctx.stroke()
    }
  } else {
    ctx.fillStyle = accent
    ctx.fillRect(31, 19, 66, 6)
    ctx.fillStyle = '#ffffffa8'
    ctx.fillRect(48, 20, 32, 2)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const material = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, alphaTest: .06, toneMapped: false })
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
  gameRenderer = new T.WebGLRenderer({ alpha: true, antialias: true, stencil: true, powerPreference: 'low-power' })
  gameRenderer.toneMapping = T.NeutralToneMapping
  gameRenderer.domElement.setAttribute('aria-hidden', 'true')
  return gameRenderer
}

function stationLayer() {
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType, depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  const material = new T.ShaderMaterial({
    uniforms: { station: { value: target.texture }, depth: { value: target.depthTexture } },
    vertexShader: `varying vec2 screenUv;
      void main() { screenUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D station; uniform sampler2D depth; varying vec2 screenUv;
      void main() {
        gl_FragColor = texture2D(station, screenUv);
        gl_FragDepth = texture2D(depth, screenUv).r;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthFunc: T.AlwaysDepth, blending: T.NoBlending,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  quad.renderOrder = -1000
  quad.frustumCulled = false
  return { target, quad }
}

const gateMetal = paint('#31495c')
const gateAmber = paint('#ffcc68')
const gateArm = new T.MeshBasicMaterial({ color: '#fff2c6', toneMapped: false })
const gateStripe = new T.MeshBasicMaterial({ color: '#ea653b', toneMapped: false })
const doorLamp = new T.MeshBasicMaterial({ color: '#fff6b7', toneMapped: false })

function barrier(width) {
  const part = new T.Group()
  for (const side of [-1, 1]) {
    box(part, .16, .048, .16, gateMetal, side * width * .5, .04, 0, .021)
    box(part, .09, .26, .09, gateMetal, side * width * .5, .17, 0, .02)
    box(part, .108, .064, .109, gateAmber, side * width * .5, .31, 0, .019)
  }
  const arm = new T.Group()
  arm.position.set(-width * .5, .294, 0)
  box(arm, width, .068, .063, gateArm, width * .5, 0, 0, .012)
  for (let i = 1; i <= 4; i++) box(arm, width * .084, .072, .068, gateStripe, width * i / 5, 0, 0, .005)
  part.add(arm)
  return { part, arm }
}

export class World {
  constructor(host, { level, state, frame, centerImage, reduceMotion = false, battery = false, showSymbols = true, onFrame, clockRate = () => 1 }) {
    this.host = host
    this.level = level
    this.reduceMotion = reduceMotion
    this.battery = battery
    this.showSymbols = showSymbols
    this.onFrame = onFrame
    this.clockRate = clockRate
    this.preparing = true
    this.quality = 0
    this.animations = new Set()
    this.scene = sceneFor(level.district)
    this.stationScene = sceneFor(level.district)
    this.renderer = sharedRenderer()
    this.contextLost = this.renderer.getContext().isContextLost()
    host.classList.toggle('graphics-lost', this.contextLost)
    this.graphicsEvents = new AbortController()
    const graphicsEvent = { signal: this.graphicsEvents.signal }
    this.renderer.domElement.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      this.host.classList.add('graphics-lost')
      this.contextLost = true
      this.stopFrames()
      this.finishAnimations()
    }, graphicsEvent)
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.host.classList.remove('graphics-lost')
      this.contextLost = false
      this.stationDirty = Boolean(this.stationLayer)
      this.render()
    }, graphicsEvent)
    host.append(this.renderer.domElement)
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 90)
    this.camera.position.set(0, SCENE_FRAME.cameraY, SCENE_FRAME.cameraZ)
    this.camera.lookAt(0, 0, SCENE_FRAME.centerZ)
    this.buses = new T.Group()
    this.platforms = new T.Group()
    this.scenery = new T.Group()
    this.station = new T.Group()
    this.bays = new T.Group()
    this.scene.add(this.scenery, this.bays)
    this.stationScene.add(this.station)
    if (this.renderer.extensions.has('EXT_color_buffer_float')) {
      this.stationLayer = stationLayer()
      this.scene.add(this.stationLayer.quad)
    } else {
      this.scene.add(this.station)
    }
    this.busMeshes = new Map()
    this.parkedMeshes = new Map()
    this.driving = new Map()
    this.departing = new Set()
    this.bumping = new Set()
    this.parkingQueue = Promise.resolve()
    this.vehicleBatch = new VehicleBatch(this.scene, level.count + BAY_COUNT)
    const district = DISTRICTS[level.district]
    const { cellX, cellZ } = lotGrid(level)
    this.cellX = cellX
    this.cellZ = cellZ
    makeRoundabout(this.scenery, level.district, district)
    gameScenery(this.station, district, STATION_PALETTES[level.district])
    mergeScenery(this.scenery)
    mergeScenery(this.station)
    this.gates = (level.gates ?? []).map(gate => {
      const sign = barrier(Math.min(cellX, cellZ) * 1.12)
      sign.part.position.copy(this.gatePoint(gate))
      sign.part.rotation.y = this.heading(gate)
      this.scene.add(sign.part)
      return sign
    })
    this.foreground = foregroundMask(level.district)
    this.scene.add(this.foreground)
    const sculpture = new T.Sprite(new T.SpriteMaterial({ transparent: true, alphaTest: .025, toneMapped: false }))
    const frontEdge = ringBoundary(0, .025, level.district)
    sculpture.position.set(0, .108, frontEdge.z - .065)
    sculpture.center.set(.5, .009)
    sculpture.visible = Boolean(centerImage)
    this.centerpiece = sculpture
    if (centerImage) {
      const texture = new T.Texture(centerImage)
      texture.colorSpace = T.SRGBColorSpace
      texture.needsUpdate = true
      this.centerTexture = texture
      const ratio = centerImage.naturalWidth / centerImage.naturalHeight
      const islandWidth = ringBoundary(.25, .025, level.district).x - ringBoundary(.75, .025, level.district).x
      const width = islandWidth * 1.13
      sculpture.scale.set(width, width / ratio, 1)
      sculpture.material.map = texture
    }
    this.scene.add(sculpture)
    this.landmark = new Landmark(this.scene, level.district, sculpture.position.z)
    this.effects = new PlazaEffects(this.scene, district, level.district)
    this.crowd = new Crowd(this.scene, level)
    this.doorLights = Array.from({ length: BAY_COUNT }, (_, i) => {
      const light = ball(this.scene, .076, doorLamp, bayX(i) - .43, .23, BAY_DOOR_Z, .70)
      light.visible = false
      return light
    })
    this.updateState(state)
    this.resize(frame)
  }

  resize(frame) {
    const { width, height } = this.host.getBoundingClientRect()
    if (!width || !height) return
    this.camera.left = -frame.width / 2
    this.camera.right = frame.width / 2
    this.camera.top = frame.top
    this.camera.bottom = frame.top - frame.height
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    this.foreground.material.uniforms.sourceHeight.value = width * .75 / height
    this.foreground.material.uniforms.cutoff.value = frame.panorama / height
    this.crowd.maxX = this.camera.right + .25
    this.extent = { width, height }
    if (this.paused) this.bufferDirty = true
    else this.resizeBuffer()
    this.render()
    this.onFrame?.(this)
  }

  resizeBuffer() {
    const { width, height } = this.extent
    const base = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1_500_000 / (width * height)))
    const ratio = Math.min(base, this.quality === 2 ? 1.25 : this.quality === 3 ? 1 : base)
    if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(width, height, false)
    if (this.stationLayer) {
      this.stationLayer.target.setSize(this.renderer.domElement.width, this.renderer.domElement.height)
      this.stationDirty = true
    }
    this.bufferDirty = false
  }

  sampleQuality(time) {
    const delta = time - (this.lastFrameTime ?? time)
    this.lastFrameTime = time
    if (delta <= 0 || delta > 5000 || !this.clockRate() || this.reduceMotion) {
      this.frameCount = 0
      this.frameTime = 0
      return
    }
    this.frameCount = (this.frameCount ?? 0) + 1
    this.frameTime = (this.frameTime ?? 0) + Math.min(delta, 440)
    if (this.frameCount < 38 && this.frameTime < 1100) return
    const average = this.frameTime / this.frameCount
    this.frameCount = 0
    this.frameTime = 0
    if (average > 45 && this.quality < 3) {
      this.quality++
      this.fastWindows = 0
      this.host.dataset.renderQuality = this.quality
      this.crowd.parts.shadow.mesh.visible = false
      if (this.quality >= 2) this.resizeBuffer()
    } else if (average < 35 && this.quality && (this.fastWindows = (this.fastWindows ?? 0) + 1) >= 8) {
      // Gradually restore effects, leaving room for a burst of loading or animation.
      this.quality--
      this.fastWindows = 0
      this.host.dataset.renderQuality = this.quality
      this.crowd.parts.shadow.mesh.visible = this.quality === 0
      if (this.quality >= 1) this.resizeBuffer()
    } else if (average >= 35) this.fastWindows = 0
  }

  drawScene() {
    if (this.bufferDirty) this.resizeBuffer()
    if (this.vehicleLayoutDirty) this.rebuildVehicleBatch()
    else this.vehicleBatch.updateMoving()
    if (this.crowdDirty) {
      const state = this.crowdState
      this.crowd.draw(state, this.reduceMotion, !this.reduceMotion && !this.battery && this.quality === 0)
      this.effects.draw(state.clock, this.reduceMotion || this.battery || this.quality > 0)
      for (const light of this.doorLights) light.visible = !this.reduceMotion && state.clock < (light.userData.until ?? 0)
      this.crowdDirty = false
    }
    if (this.crowdState) this.landmark.update(this.boarded ?? this.crowdState.boarded, this.level.queue.length,
      this.crowdState.clock, !this.reduceMotion && !this.battery && this.quality === 0 && this.crowdState.result === 'playing')
    if (this.stationDirty) {
      this.renderer.setRenderTarget(this.stationLayer.target)
      this.renderer.render(this.stationScene, this.camera)
      this.renderer.setRenderTarget(null)
      this.stationDirty = false
    }
    this.renderer.render(this.scene, this.camera)
  }

  render() {
    this.dirty = true
    this.scheduleFrame()
  }

  scheduleFrame() {
    if (this.paused || this.preparing || this.contextLost || this.disposed || this.drawFrame != null) return
    this.drawFrame = requestAnimationFrame(this.runFrame)
  }

  runFrame = time => {
    this.drawFrame = undefined
    const delta = Math.min(1000, Math.max(0, time - (this.animationTime ?? time))) * this.clockRate()
    this.animationTime = time
    if (delta && this.animations.size) {
      for (const animation of this.animations) {
        animation.elapsed += delta
        const progress = Math.min(1, animation.elapsed / animation.duration)
        animation.draw(progress)
        if (progress === 1) {
          this.animations.delete(animation)
          animation.resolve()
        }
      }
      this.dirty = true
    }
    const due = this.nextDrawTime ?? time
    if (this.dirty && (!this.battery || time >= due - 1)) {
      this.dirty = false
      const interval = 1000 / 30
      this.nextDrawTime = (time - due > interval ? time : due) + interval
      this.sampleQuality(time)
      this.drawScene()
    }
    if (this.animations.size || this.dirty) this.scheduleFrame()
    else this.animationTime = undefined
  }

  stopFrames() {
    if (this.drawFrame != null) cancelAnimationFrame(this.drawFrame)
    this.drawFrame = undefined
    this.animationTime = undefined
    this.nextDrawTime = undefined
    this.lastFrameTime = undefined
    this.frameCount = this.frameTime = 0
  }

  setPaused(paused) {
    if (this.paused === paused) return
    this.paused = paused
    if (paused) this.stopFrames()
    else if (this.dirty || this.animations.size) this.scheduleFrame()
  }

  setBattery(enabled) {
    if (this.battery === enabled) return
    this.battery = enabled
    this.nextDrawTime = undefined
    this.crowdDirty = true
    this.render()
  }

  refreshLandmark(boarded, present = false) {
    this.boarded = boarded
    if (present && !this.paused && !this.preparing && !this.contextLost) this.drawScene()
    else this.render()
  }

  async firstFrame() {
    if (!this.contextLost) {
      this.rebuildVehicleBatch()
      if (this.stationLayer) await this.renderer.compileAsync(this.stationScene, this.camera)
      await this.renderer.compileAsync(this.scene, this.camera)
    }
    if (this.disposed) return
    this.preparing = false
    if (this.contextLost) return
    if (!document.hidden) this.drawScene()
    if (this.centerTexture) this.host.dataset.centerpiece = DISTRICTS[this.level.district].art
  }

  paintCrowd(state) {
    this.crowdState = state
    this.boarded = state.boarded
    this.crowdDirty = true
    this.render()
  }

  center(bus, y = .055) {
    const step = DIRECTIONS[bus.direction]
    const back = (bus.length - 1) / 2
    return new T.Vector3(
      (bus.x - step.x * back - (this.level.width - 1) / 2) * this.cellX, y,
      LOT_Z + (bus.y - step.y * back - (this.level.height - 1) / 2) * this.cellZ,
    )
  }

  gatePoint(gate) {
    return new T.Vector3((gate.cell % this.level.width - (this.level.width - 1) / 2) * this.cellX,
      .025, LOT_Z + (Math.floor(gate.cell / this.level.width) - (this.level.height - 1) / 2) * this.cellZ)
  }

  flashDoor(slot) {
    this.doorLights[slot].userData.until = this.state.clock + .24
  }

  exitPath(bus) {
    const start = this.center(bus)
    const direction = DIRECTIONS[bus.direction]
    const dx = direction.x * this.cellX
    const dz = direction.y * this.cellZ
    const edgeZ = direction.y > 0 ? LOT_REAR - .17 : DRIVE_LANE_Z
    const across = dx ? (direction.x * LOT_SIDE_X - start.x) / dx : Infinity
    const depth = dz ? (edgeZ - start.z) / dz : Infinity
    const distance = Math.min(across, depth)
    const edge = new T.Vector3(start.x + distance * dx, start.y, start.z + distance * dz)
    return { start, edge, turnsAcross: depth < across && direction.y > 0 }
  }

  previewLine(bus) {
    const { start, edge } = this.exitPath(bus)
    return [this.project(start), this.project(edge)]
  }

  celebrationPoint() {
    const center = this.centerpiece.position.clone()
    center.y += .52
    return this.project(center)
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
    const point = this.center(bus, .055 + height * .73)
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
    return new T.Vector3(bayX(index), .055, BAY_Z)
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
      bay.position.y = .024
      bay.position.z += .04
      bay.rotation.y = BAY_ANGLE
    }
  }

  platformVehicle(bus, slot) {
    const { type } = this.dimensions(bus)
    const { length, width, height } = modelSize(type, PARKED_SCALE[type])
    const parked = vehicle(bus.color, length, width, this.showSymbols, type, height, this.level.district, bus.sections?.[1].color)
    parked.position.copy(this.slotPoint(slot))
    parked.rotation.y = BAY_ANGLE
    this.platforms.add(parked)
    return parked
  }

  updateState(state) {
    this.state = state
    for (const [i, gate] of this.gates.entries()) {
      const open = Boolean(state.openedGates & (1 << i))
      if (gate.open === open) continue
      const wasClosed = gate.open === false
      gate.open = open
      if (open && wasClosed && !this.reduceMotion) {
        this.animate(310, progress => {
          if (gate.open) gate.arm.rotation.z = progress * Math.PI * .44
        })
      } else {
        gate.arm.rotation.z = open ? Math.PI * .44 : 0
      }
    }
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
        const busMesh = vehicle(hidden ? MYSTERY_COLOR : bus.color, length, width, this.showSymbols, type, height, this.level.district,
          hidden ? undefined : bus.sections?.[1].color)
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
    this.refreshVehicles()
    this.paintCrowd(state)
  }

  refreshVehicles() {
    if (this.disposed) return
    this.vehicleLayoutDirty = true
    this.render()
  }

  rebuildVehicleBatch() {
    const moving = new Set(this.departing)
    for (const [id, object] of this.busMeshes) {
      if (this.driving.has(id) || this.bumping.has(id)) moving.add(object)
    }
    this.vehicleBatch.refresh([...this.busMeshes.values(), ...this.parkedMeshes.values(), ...this.departing], moving)
    this.vehicleLayoutDirty = false
  }

  async slide(bus, slotIndex) {
    const object = this.busMeshes.get(bus.id)
    if (this.reduceMotion || !object || this.contextLost) return
    const { start, edge, turnsAcross } = this.exitPath(bus)
    const direction = DIRECTIONS[bus.direction]
    const roadZ = DRIVE_LANE_Z
    const slot = this.slotPoint(slotIndex)
    const lane = (direction.x || Math.sign(edge.x) || 1) * LOT_SIDE_X
    const points = [start, edge]
    if (turnsAcross) points.push(new T.Vector3(lane, start.y, edge.z))
    if (edge.z > roadZ + .01) points.push(new T.Vector3(lane, start.y, roadZ))
    const entry = new T.Vector3(slot.x + Math.tan(BAY_ANGLE) * (roadZ - slot.z), start.y, roadZ)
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
    this.departing.add(object)
    this.refreshVehicles()
    const from = object.position.clone()
    const exit = (slot < 3 ? -1 : 1) * (this.camera.right + 1.6)
    const road = new T.Vector3(from.x + Math.tan(BAY_ANGLE) * (DRIVE_LANE_Z - from.z), from.y, DRIVE_LANE_Z)
    const path = drivingCurve([from, road, new T.Vector3(exit, from.y, road.z)])
    this.useParkingAisle(() => this.animate(Math.max(710, path.getLength() * 91), time => {
      const progress = travelProgress(time)
      object.position.copy(path.getPoint(progress))
      const tangent = path.getTangent(progress)
      object.rotation.y = Math.atan2(tangent.x, tangent.z)
    })).finally(() => {
      this.departing.delete(object)
      object.removeFromParent()
      this.refreshVehicles()
    })
  }

  async bump(bus) {
    const object = this.busMeshes.get(bus.id)
    if (this.reduceMotion || !object || this.bumping.has(bus.id)) return
    this.bumping.add(bus.id)
    this.refreshVehicles()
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
      this.refreshVehicles()
    }
  }

  animate(duration, draw) {
    if (this.disposed || this.contextLost) return Promise.resolve()
    return new Promise(resolve => {
      this.animations.add({ elapsed: 0, duration, draw, resolve })
      this.scheduleFrame()
    })
  }

  finishAnimations() {
    for (const animation of this.animations) animation.resolve()
    this.animations.clear()
  }

  destroy() {
    this.disposed = true
    this.stopFrames()
    this.finishAnimations()
    this.graphicsEvents.abort()
    this.crowd?.destroy()
    this.vehicleBatch.destroy()
    this.foreground.geometry.dispose()
    this.foreground.material.dispose()
    if (this.stationLayer) {
      this.stationLayer.target.dispose()
      this.stationLayer.quad.geometry.dispose()
      this.stationLayer.quad.material.dispose()
      this.scene.add(this.station)
    }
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
    this.landmark.destroy()
  }
}

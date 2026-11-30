import {
  BoxGeometry, Color, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, CanvasTexture,
} from 'three'
import { COLORS } from './game.js'
import { finish } from './finishes.js'
import { behindForeground } from './foreground.js'
import { passengerForm, PASSENGER_SHOULDER } from './miniatures.js'
import { travelGroup } from './travel-groups.js'
import { BOARDING_SPEED, CROWD_LIMIT, FEEDER_GAP, FEEDER_SPEED, FEEDER_START, INLET_VISIBLE, inletPosition, ringPosition, walkAt } from './walkway.js'

const ink = COLORS.map(color => new Color(color.hex))
const fabrics = ink.map(color => color.clone().multiplyScalar(.52))
const skin = ['#f1be90', '#bd7b52', '#e1a374', '#805135'].map(color => new Color(color))


class CrowdPart {
  constructor(scene, geometry, material, colored = false) {
    this.mesh = new InstancedMesh(geometry, behindForeground(material), CROWD_LIMIT * 3)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    this.colored = colored
    scene.add(this.mesh)
  }

  add(matrix, color) {
    const index = this.mesh.count++
    this.mesh.setMatrixAt(index, matrix)
    if (this.colored) this.mesh.setColorAt(index, color)
  }

  commit() {
    if (!this.mesh.count) return
    for (const attribute of [this.mesh.instanceMatrix, this.mesh.instanceColor]) {
      if (!attribute) continue
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, this.mesh.count * attribute.itemSize)
      attribute.needsUpdate = true
    }
  }

  destroy() {
    this.mesh.dispose()
    this.mesh.removeFromParent()
    this.mesh.material.dispose()
  }
}

const forms = passengerForm()
const shadowShape = new PlaneGeometry(1.25, .84)
shadowShape.rotateX(-Math.PI / 2)
const suitcaseShape = new BoxGeometry(.48, .61, .31).translate(.46, .61, -.07)
const suitcaseTextures = []
const stamps = ['◆', '✦', '▲', '♥', '●']
let shadowTexture

function suitcaseMaterial(mark) {
  if (!suitcaseTextures[mark]) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const pen = canvas.getContext('2d')
    pen.fillStyle = ['#ffdd8d', '#f3b5ff', '#baffdb', '#ffb4b9', '#b9eaff'][mark]
    pen.fillRect(0, 0, 64, 64)
    pen.strokeStyle = '#583f43'
    pen.lineWidth = 7
    pen.strokeRect(3.5, 3.5, 57, 57)
    pen.fillStyle = '#583f43'
    pen.font = 'bold 40px sans-serif'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.fillText(stamps[mark], 32, 35)
    suitcaseTextures[mark] = new CanvasTexture(canvas)
    suitcaseTextures[mark].colorSpace = 'srgb'
  }
  return new MeshBasicMaterial({ map: suitcaseTextures[mark], toneMapped: false })
}

function personShadow() {
  if (!shadowTexture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 48
    const ctx = canvas.getContext('2d')
    const gradient = ctx.createRadialGradient(24, 24, 3, 24, 24, 24)
    gradient.addColorStop(0, '#10172684')
    gradient.addColorStop(.53, '#10172649')
    gradient.addColorStop(1, '#10172600')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 48, 48)
    shadowTexture = new CanvasTexture(canvas)
  }
  return new MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false })
}

export class Crowd {
  constructor(scene, level) {
    this.level = level
    const fabric = finish('kleidung')
    const cloth = () => new MeshStandardMaterial({ map: fabric, roughness: .84 })
    const solid = color => new MeshStandardMaterial({ color, roughness: .68 })
    this.parts = {
      shirt: new CrowdPart(scene, forms.shirtRest, cloth(), true),
      pants: new CrowdPart(scene, forms.pants, cloth(), true),
      skin: new CrowdPart(scene, forms.skinRest, solid('#ffffff'), true),
      hair: new CrowdPart(scene, forms.hair, solid('#49342b')),
      cap: new CrowdPart(scene, forms.cap, cloth(), true),
      detail: new CrowdPart(scene, forms.detail, solid('#ded9c8')),
      shoe: new CrowdPart(scene, forms.shoe, solid('#232a3b')),
      shadow: new CrowdPart(scene, shadowShape, personShadow()),
      shirtPose: new CrowdPart(scene, forms.shirt, cloth(), true),
      skinPose: new CrowdPart(scene, forms.skin, solid('#ffffff'), true),
      sleeve: new CrowdPart(scene, forms.sleeve, cloth(), true),
      hand: new CrowdPart(scene, forms.hand, solid('#ffffff'), true),
      watch: new CrowdPart(scene, forms.watch, solid('#eaddab')),
    }
    this.all = Object.values(this.parts)
    this.poseParts = [this.parts.shirtPose, this.parts.skinPose, this.parts.sleeve, this.parts.hand, this.parts.watch]
    this.suitcases = new Map()
    for (const mark of new Set([...(level.groups?.values() ?? [])].map(group => group.mark))) {
      const part = new CrowdPart(scene, suitcaseShape, suitcaseMaterial(mark))
      this.suitcases.set(mark, part)
      this.all.push(part)
    }
    this.object = new Object3D()
    this.arm = new Object3D()
    this.arm.position.set(...PASSENGER_SHOULDER)
    this.object.add(this.arm)
    this.waves = new Map()
    this.point = {}
    this.feederDistances = new Map()
    this.nextDistances = new Map()
    this.maxX = Infinity
  }

  draw(state, reduced, gestures) {
    this.state = state
    this.gestures = gestures
    for (const part of this.all) part.mesh.count = 0
    const time = state.clock
    for (let seat = 0; seat < state.ring.length; seat++) {
      const id = state.ring[seat]
      if (id < 0) continue
      ringPosition(seat, time, this.point, state.ring.length, this.level.district)
      this.add(id, time, true)
    }
    const elapsed = Math.max(0, time - (this.lastTime ?? time))
    const distances = this.nextDistances
    distances.clear()
    const reset = reduced || this.lastTime == null || time < this.lastTime
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < INLET_VISIBLE; i++) {
        const id = state.next[side] + i * 2
        if (id >= this.level.queue.length) break
        const target = FEEDER_START + Math.floor(i / 3) * FEEDER_GAP
        const prior = this.feederDistances.get(id) ?? FEEDER_START + Math.floor(INLET_VISIBLE / 3) * FEEDER_GAP
        const distance = reset ? target : Math.max(target, prior - FEEDER_SPEED * elapsed)
        distances.set(id, distance)
        inletPosition(side, id, distance, this.point, this.level.district)
        this.add(id, time, distance > target)
      }
    }
    this.nextDistances = this.feederDistances
    this.feederDistances = distances
    this.lastTime = time
    this.waves.clear()
    if (gestures) {
      for (const walk of state.boarding) {
        if (walk.togetherAt == null) continue
        const group = travelGroup(this.level, state, walk.id)
        this.waves.set(group, Math.min(this.waves.get(group) ?? time, walk.start))
      }
    }
    for (const walk of state.boarding) {
      if (time < walk.start && walk.seat != null) ringPosition(walk.seat, time, this.point, state.ring.length, this.level.district)
      else walkAt(walk.path, (time - walk.start) * BOARDING_SPEED, this.point)
      this.add(walk.id, time, time < walk.start + walk.path.distance / BOARDING_SPEED)
    }
    for (const walk of state.entering) {
      walkAt(walk.path, (time - walk.start) * FEEDER_SPEED, this.point)
      this.add(walk.id, time, true)
    }
    for (const part of this.all) part.commit()
    for (const pose of this.poseParts) pose.mesh.visible = pose.mesh.count > 0
  }

  add(id, time, moving) {
    if (Math.abs(this.point.x) > this.maxX) return
    const color = this.level.queue[id]
    const walk = moving ? Math.sin(time * 10 + id * .91) * .020 : 0
    const size = id % 4 === 0 ? .327 : .307
    const group = travelGroup(this.level, this.state, id)
    const wave = time - (this.waves.get(group) ?? -Infinity)
    const wait = this.gestures && !moving && id % 11 === 0 ? (time + id * .81) % 12 : Infinity
    const watching = wait < 1.5 && id % 2 === 0
    const looking = wait < 1.5 && !watching
    const waving = wave >= 0 && wave < 1.15
    const posed = waving || watching || looking
    const ease = wait < 1.5 ? Math.sin(wait / 1.5 * Math.PI) : 0
    if (this.parts.shadow.mesh.visible) {
      this.object.position.set(this.point.x + .036, .107, this.point.z + .091)
      this.object.rotation.set(0, 0, 0)
      this.object.scale.set(size * 1.27, size, size * 1.34)
      this.object.updateMatrix()
      this.parts.shadow.add(this.object.matrix)
    }
    this.object.position.set(this.point.x, .11 + walk, this.point.z)
    this.object.rotation.x = 0
    this.object.rotation.y = this.point.yaw + (looking ? .48 * ease : watching ? -.25 * ease : 0)
    this.object.rotation.z = moving ? .038 * Math.sin(time * 10 + id) : 0
    this.object.scale.setScalar(size)
    this.object.updateMatrix()
    this.parts[posed ? 'skinPose' : 'skin'].add(this.object.matrix, skin[id % skin.length])
    this.parts[posed ? 'shirtPose' : 'shirt'].add(this.object.matrix, ink[color])
    this.parts.pants.add(this.object.matrix, fabrics[color])
    this.parts.hair.add(this.object.matrix)
    this.parts.cap.add(this.object.matrix, ink[color])
    this.parts.detail.add(this.object.matrix)
    this.parts.shoe.add(this.object.matrix)
    if (group) this.suitcases.get(group.mark).add(this.object.matrix)
    if (posed) {
      const lift = waving ? Math.min(1, wave * 8, (1.15 - wave) * 6) : ease
      this.arm.rotation.set((waving ? .32 : watching ? 1.62 : 1.8) * lift, 0,
        (waving ? 2.45 + Math.sin(wave * 18) * .29 : watching ? .56 : 1.10) * lift)
      this.arm.updateWorldMatrix(true, false)
      this.parts.sleeve.add(this.arm.matrixWorld, ink[color])
      this.parts.hand.add(this.arm.matrixWorld, skin[id % skin.length])
      if (watching) this.parts.watch.add(this.arm.matrixWorld)
    }
  }

  destroy() {
    for (const part of this.all) part.destroy()
  }
}

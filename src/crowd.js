import {
  CatmullRomCurve3, Color, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, SphereGeometry, Vector3,
} from 'three'
import { COLORS } from './game.js'
import { CROWD_LIMIT, FEEDER_GAP, FEEDER_START, INLET_VISIBLE, WALK_SPEED, inletPoints, inletPosition, ringPosition, walkAt } from './walkway.js'

const ink = COLORS.map(color => new Color(color.hex))
const curves = [-1, 1].map(side => new CatmullRomCurve3(inletPoints(side).map(({ x, z }) => new Vector3(x, 0, z))))
export const inletCurve = side => curves[side < 0 ? 0 : 1]


class CrowdPart {
  constructor(scene, geometry, material, colored = false) {
    this.mesh = new InstancedMesh(geometry, material, CROWD_LIMIT * 2)
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    this.colored = colored
    scene.add(this.mesh)
  }

  add(matrix, color) {
    const index = this.mesh.count++
    this.mesh.setMatrixAt(index, matrix)
    if (this.colored) this.mesh.setColorAt(index, ink[color])
  }

  commit() {
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }

  destroy() {
    this.mesh.dispose()
    this.mesh.removeFromParent()
    this.mesh.material.dispose()
  }
}

const capGeometry = new SphereGeometry(1, 10, 7)
capGeometry.scale(.415, .25, .41)
capGeometry.translate(0, 1.92, -.015)

export class Crowd {
  constructor(scene, level, templates) {
    this.level = level
    this.parts = templates.map(template => ({
      outfit: new CrowdPart(scene, template.outfit, new MeshStandardMaterial({ color: '#ffffff', roughness: .64 }), true),
      person: new CrowdPart(scene, template.person, new MeshBasicMaterial({ map: template.map })),
    }))
    this.caps = new CrowdPart(scene, capGeometry, new MeshStandardMaterial({ color: '#ffffff', roughness: .60 }), true)
    this.all = [...this.parts.flatMap(item => [item.outfit, item.person]), this.caps]
    this.object = new Object3D()
    this.point = {}
    this.feederDistances = new Map()
  }

  draw(state, reduced) {
    for (const part of this.all) part.mesh.count = 0
    const time = state.clock
    for (let seat = 0; seat < state.ring.length; seat++) {
      const id = state.ring[seat]
      if (id < 0) continue
      ringPosition(seat, time, this.point)
      this.add(id, time, true)
    }
    const elapsed = Math.max(0, time - (this.lastTime ?? time))
    const distances = new Map()
    const reset = reduced || this.lastTime == null || time < this.lastTime
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i < INLET_VISIBLE; i++) {
        const id = state.next[side] + i * 2
        if (id >= this.level.queue.length) break
        const target = FEEDER_START + Math.floor(i / 3) * FEEDER_GAP
        const prior = this.feederDistances.get(id) ?? FEEDER_START + Math.floor(INLET_VISIBLE / 3) * FEEDER_GAP
        const distance = reset ? target : Math.max(target, prior - WALK_SPEED * elapsed)
        distances.set(id, distance)
        inletPosition(side, id, distance, this.point)
        // The path continues beyond the top of the screen.
        if (this.point.z > -12.40) this.add(id, time, distance > target)
      }
    }
    this.feederDistances = distances
    this.lastTime = time
    for (const walk of [...state.boarding, ...state.entering]) {
      walkAt(walk.path, (time - walk.start) * WALK_SPEED, this.point)
      this.add(walk.id, time, true)
    }
    for (const part of this.all) part.commit()
  }

  add(id, time, moving) {
    this.object.position.set(this.point.x, .11 + (moving ? Math.sin(time * 11 + id * .91) * .021 : 0), this.point.z)
    this.object.rotation.y = this.point.yaw
    this.object.scale.setScalar(.218)
    this.object.updateMatrix()
    const color = this.level.queue[id]
    const member = this.parts[id % this.parts.length]
    member.person.add(this.object.matrix, color)
    member.outfit.add(this.object.matrix, color)
    this.caps.add(this.object.matrix, color)
  }

  destroy() {
    for (const part of this.all) part.destroy()
  }
}

import {
  CatmullRomCurve3, Color, DynamicDrawUsage, InstancedMesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, SphereGeometry, Vector3,
} from 'three'
import { COLORS } from './game.js'

const GATE_SIZE = 8
const RING_LANES = 4
const RING_ROWS = 28
const RING_SIZE = RING_ROWS * RING_LANES
const INLET_SIZE = 90
export const CROWD_LIMIT = GATE_SIZE + RING_SIZE + INLET_SIZE
export const TERMINAL = { xRadius: 3.16, zRadius: 2.33, z: -7.10, gate: -3.92 }
const TAU = 2 * Math.PI
const ink = COLORS.map(color => new Color(color.hex))
const ground = .10
const pendingSize = GATE_SIZE + RING_SIZE
const curves = [-1, 1].map(side => new CatmullRomCurve3([
  new Vector3(side * 3.22, 0, -7.93),
  new Vector3(side * 4.93, 0, -8.55),
  new Vector3(side * 5.39, 0, -10.11),
  new Vector3(side * 5.51, 0, -12.49),
]))

export const inletCurve = side => curves[side < 0 ? 0 : 1]

export function queueZone(rank) {
  if (rank < GATE_SIZE) return 'gate'
  if (rank < pendingSize) return 'ring'
  return (rank - pendingSize) % 2 ? 'east' : 'west'
}

function ringAngle(rank, time) {
  return (time * .19 - Math.floor((rank - GATE_SIZE) / RING_LANES) * TAU / RING_ROWS + .23) % TAU
}

function onRing(angle, lane, out) {
  const offset = (lane - 1.5) * .235
  out.set(Math.sin(angle) * (TERMINAL.xRadius + offset), ground,
    TERMINAL.z + Math.cos(angle) * (TERMINAL.zRadius + offset))
  return Math.atan2(-Math.cos(angle) * TERMINAL.xRadius, Math.sin(angle) * TERMINAL.zRadius)
}

function lineAngle(start, end) {
  return Math.atan2(start.x - end.x, start.z - end.z)
}

const tangent = new Vector3()

function queuePose(rank, time, out) {
  if (rank < GATE_SIZE) {
    out.set((rank % 4 - 1.5) * .30, ground, TERMINAL.gate - Math.floor(rank / 4) * .38)
    return Math.PI
  }
  if (rank < pendingSize) return onRing(ringAngle(rank, time), (rank - GATE_SIZE) % RING_LANES, out)
  const index = rank - pendingSize
  const side = index % 2 ? 1 : -1
  const local = Math.floor(index / 2)
  const distance = Math.min(1, Math.floor(local / 3) * .071 + .05 + .012 * Math.sin(time * 3.4 + local))
  const curve = inletCurve(side)
  curve.getPointAt(distance, out)
  curve.getTangentAt(distance, tangent)
  const column = (local % 3 - 1) * .33
  out.x += tangent.z * column
  out.z -= tangent.x * column
  out.y = ground
  return Math.atan2(tangent.x, tangent.z)
}

function forwardAngle(from, to, amount) {
  const advance = ((to - from) % TAU + TAU) % TAU
  return from + advance * amount
}

const clamp = value => Math.max(0, Math.min(1, value))
const ease = value => value * value * (3 - 2 * value)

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
    this.old = new Vector3()
    this.point = new Vector3()
    this.target = new Vector3()
    this.gate = new Vector3(0, ground, TERMINAL.gate + .18)
  }

  advance(queue, now, transition) {
    for (const part of this.all) part.mesh.count = 0
    const next = transition?.cursor ?? queue
    const gone = next - queue
    const last = Math.min(this.level.queue.length, next + CROWD_LIMIT)
    for (let id = queue; id < last; id++) {
      const rank = id - queue
      const future = id - next
      const active = !!transition && transition.progress > 0
      if (!active && rank >= CROWD_LIMIT) break
      let angle = queuePose(rank, now, this.point)
      let scale = rank < GATE_SIZE ? .253 : .218
      let walking = 1
      if (active && future < 0) {
        const order = rank / Math.max(1, gone - 1)
        const begin = .04 + order * .38
        const progress = clamp((transition.progress - begin) / .55)
        if (progress >= 1) continue
        if (progress > 0) {
          const dock = transition.docks[transition.boarded[rank].slot]
          angle = this.ride(rank, now, progress, dock)
          scale *= 1 - .42 * clamp((progress - .83) / .17)
          walking = 2
        }
      } else if (active) {
        const progress = ease(clamp((transition.progress - .09) / .91))
        angle = this.advanceInLine(rank, future, now, progress)
        if (rank >= CROWD_LIMIT) scale *= Math.min(1, progress * 4)
      }
      this.point.y += Math.sin(now * 12 * walking + id * .91) * .027 * Math.min(1, now * 4)
      this.add(id, scale, angle)
    }
    for (const part of this.all) part.commit()
  }

  ride(rank, now, progress, dock) {
    const inRing = rank >= GATE_SIZE && rank < pendingSize
    const first = inRing ? .61 : .25
    if (progress < first && inRing) {
      const angle = forwardAngle(ringAngle(rank, now), 0, progress / first)
      return onRing(angle, (rank - GATE_SIZE) % RING_LANES, this.point)
    }
    if (progress < first) {
      this.old.copy(this.point)
      this.point.lerp(this.gate, progress / first)
      return lineAngle(this.old, this.gate)
    }
    this.old.copy(this.gate)
    if (inRing) this.old.z = TERMINAL.z + TERMINAL.zRadius + ((rank - GATE_SIZE) % RING_LANES - 1.5) * .235
    this.point.copy(this.old).lerp(dock, ease((progress - first) / (1 - first)))
    return lineAngle(this.old, dock)
  }

  advanceInLine(rank, future, now, progress) {
    if (progress >= 1) return queuePose(future, now, this.point)
    const before = queueZone(rank)
    const after = queueZone(future)
    const yaw = queuePose(future, now, this.target)
    this.old.copy(this.point)
    if (before === 'ring' && after === 'ring') {
      const phase = forwardAngle(ringAngle(rank, now), ringAngle(future, now), progress)
      const lane = (rank - GATE_SIZE) % RING_LANES
      const nextLane = (future - GATE_SIZE) % RING_LANES
      return onRing(phase, lane + (nextLane - lane) * progress, this.point)
    }
    if ((before === 'west' || before === 'east') && after === 'ring') {
      const side = before === 'west' ? -1 : 1
      if (progress < .48) {
        inletCurve(side).getPointAt(0, this.point)
        this.point.y = ground
        this.point.lerp(this.old, 1 - progress / .48)
        return lineAngle(this.old, this.point)
      }
      const entry = side * 1.91
      const phase = forwardAngle(entry, ringAngle(future, now), (progress - .48) / .52)
      return onRing(phase, (future - GATE_SIZE) % RING_LANES, this.point)
    }
    this.point.lerp(this.target, progress)
    return before === after ? yaw : lineAngle(this.old, this.target)
  }

  add(id, scale, angle) {
    this.object.position.copy(this.point)
    this.object.rotation.y = angle
    this.object.scale.setScalar(scale)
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

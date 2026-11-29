import { BufferGeometry, CanvasTexture, DynamicDrawUsage, Float32BufferAttribute, Points, PointsMaterial } from 'three'
import { TERMINAL } from './walkway.js'

export class PlazaEffects {
  constructor(scene, district, index) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 32
    const ctx = canvas.getContext('2d')
    const glow = ctx.createRadialGradient(16, 16, 1, 16, 16, 16)
    glow.addColorStop(0, '#fff')
    glow.addColorStop(.26, '#fffe')
    glow.addColorStop(1, '#fff0')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 32, 32)
    this.texture = new CanvasTexture(canvas)
    this.shape = new BufferGeometry()
    this.vertices = new Float32BufferAttribute(21 * 3, 3).setUsage(DynamicDrawUsage)
    this.shape.setAttribute('position', this.vertices)
    this.points = new Points(this.shape, new PointsMaterial({
      color: district.particle, map: this.texture, size: index === 3 || index === 7 ? 8 : 6,
      transparent: true, opacity: .75, depthWrite: false, sizeAttenuation: false, toneMapped: false,
    }))
    this.points.frustumCulled = false
    this.kind = index
    scene.add(this.points)
  }

  draw(time, reduced = false) {
    this.points.visible = !reduced
    if (reduced) return
    for (let i = 0; i < this.vertices.count; i++) {
      const elapsed = time * (this.kind === 6 ? .43 : .24)
      const phase = (elapsed + i * .38197) % 1
      const angle = i * 2.39996 + elapsed * .24
      const radius = i % 3 ? 2.65 + (i % 5) * .59 : .42 + phase * .70
      const y = this.kind === 7 ? .25 + (1 - phase) * 1.85 : .29 + phase * (i % 3 ? 1.45 : .76)
      this.vertices.setXYZ(i, Math.sin(angle) * radius, y, TERMINAL.z + Math.cos(angle) * radius * .76)
    }
    this.vertices.needsUpdate = true
  }

  destroy() {
    this.points.removeFromParent()
    this.points.material.dispose()
    this.texture.dispose()
    this.shape.dispose()
  }
}

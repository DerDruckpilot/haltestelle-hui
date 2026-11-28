const fountain = { x: .500, y: .448, radiusX: .071, radiusY: .056 }
const lanterns = [[.195, .071], [.787, .066], [.113, .625], [.888, .625]]
const jets = [
  [[.495, .415], [.470, .315], [.461, .437]],
  [[.498, .413], [.499, .300], [.500, .451]],
  [[.503, .415], [.533, .315], [.537, .433]],
  [[.502, .415], [.522, .351], [.515, .466]],
]
const float = (value, width) => ((value % width) + width) % width
const quadratic = (a, b, c, t) => a * (1 - t) ** 2 + 2 * b * (1 - t) * t + c * t ** 2

export class PlazaEffects {
  constructor(host, district) {
    this.particle = district.particle
    this.glint = ['sterneninsel', 'vulkanhafen', 'kristallgrotte', 'polarlichtstation'].includes(district.art)
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'plaza-effects'
    this.canvas.setAttribute('aria-hidden', 'true')
    this.context = this.canvas.getContext('2d')
    host.append(this.canvas)
  }

  resize() {
    const { clientWidth, clientHeight } = this.canvas
    const density = Math.min(1.6, window.devicePixelRatio || 1)
    this.width = Math.round(clientWidth * density)
    this.height = Math.round(clientHeight * density)
    this.canvas.width = this.width
    this.canvas.height = this.height
    if (this.time != null) this.draw(this.time)
  }

  draw(time, reduced = false) {
    if (!this.context || !this.width || !this.height) return
    this.time = reduced ? null : time
    const ctx = this.context
    ctx.clearRect(0, 0, this.width, this.height)
    if (reduced) return
    this.water(ctx, time)
    this.air(ctx, time)
  }

  water(ctx, time) {
    const w = this.width
    const h = this.height
    const { x, y, radiusX, radiusY } = fountain
    ctx.save()
    ctx.beginPath()
    ctx.ellipse(x * w, y * h, radiusX * w, radiusY * h, 0, 0, Math.PI * 2)
    ctx.clip()
    for (let i = 0; i < 5; i++) {
      const phase = float(time * .68 + i / 5, 1)
      ctx.beginPath()
      ctx.ellipse(x * w, (y + .011) * h, (.12 + .94 * phase) * radiusX * w,
        (.12 + .94 * phase) * radiusY * h, 0, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(210,250,255,' + ((1 - phase) * .50) + ')'
      ctx.lineWidth = Math.max(.75, w * .0015)
      ctx.stroke()
    }
    ctx.restore()

    for (let j = 0; j < jets.length; j++) {
      const [from, arc, to] = jets[j]
      const wind = Math.sin(time * 2.6 + j) * .004
      ctx.beginPath()
      ctx.moveTo(from[0] * w, from[1] * h)
      ctx.quadraticCurveTo((arc[0] + wind) * w, (arc[1] + wind) * h, to[0] * w, to[1] * h)
      ctx.strokeStyle = 'rgba(221,251,255,.61)'
      ctx.lineWidth = Math.max(1, w * .0025)
      ctx.lineCap = 'round'
      ctx.stroke()
      for (let n = 0; n < 7; n++) {
        const t = float(time * (.82 + j * .11) + n / 7, 1)
        const x = quadratic(from[0], arc[0] + wind, to[0], t) * w
        const y = quadratic(from[1], arc[1] + wind, to[1], t) * h
        ctx.beginPath()
        ctx.arc(x, y, (.0011 + .0015 * t) * w, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(239,255,255,' + (.28 + .68 * t) + ')'
        ctx.fill()
      }
    }
  }

  air(ctx, time) {
    const w = this.width
    const h = this.height
    for (let i = 0; i < lanterns.length; i++) {
      const [x, y] = lanterns[i]
      const halo = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, .032 * w)
      halo.addColorStop(0, 'rgba(255,225,138,' + (.25 + .085 * Math.sin(time * 3.2 + i)) + ')')
      halo.addColorStop(1, 'rgba(255,216,113,0)')
      ctx.fillStyle = halo
      ctx.fillRect((x - .033) * w, y * h - .033 * w, .066 * w, .066 * w)
    }

    for (let i = 0; i < 24; i++) {
      const right = i % 2 === 1
      const t = float(time * (.11 + i % 4 * .012) + i * .379, 1)
      const startY = i % 6 < 2 ? .087 : i % 6 < 4 ? .48 : .70
      const drift = .040 + .048 * t + Math.sin(t * 7 + i) * .023
      const x = (right ? 1 - drift : drift) * w
      const y = (startY + t * .21) * h
      const opacity = Math.sin(Math.PI * t) * .78
      ctx.beginPath()
      if (this.glint) {
        const r = .0035 * w
        ctx.moveTo(x, y - r)
        ctx.lineTo(x + r * .54, y)
        ctx.lineTo(x, y + r)
        ctx.lineTo(x - r * .54, y)
        ctx.closePath()
      } else ctx.ellipse(x, y, .0034 * w, .00175 * w, time * .89 + i, 0, Math.PI * 2)
      ctx.fillStyle = this.particle + Math.round(opacity * 255).toString(16).padStart(2, '0')
      ctx.fill()
    }
  }

  destroy() { this.canvas.remove() }
}

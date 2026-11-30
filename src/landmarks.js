import {
  BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  OctahedronGeometry, SphereGeometry, TorusGeometry,
} from 'three'
import { LANDMARKS, landmarkStage } from './landmark-designs.js'

const sphere = new SphereGeometry(1, 10, 7)
const cap = new SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)
const box = new BoxGeometry(1, 1, 1)
const ring = new TorusGeometry(1, .115, 6, 18)
const arc = new TorusGeometry(1, .065, 5, 18, Math.PI * 1.16)
const crystal = new OctahedronGeometry(1)
const cone = new ConeGeometry(1, 1, 14)
const disc = new CircleGeometry(1, 42)
const pool = new CylinderGeometry(1, 1, 1, 36)

function piece(group, shape, ink, size, position = [0, 0, 0]) {
  const mesh = new Mesh(shape, ink)
  mesh.scale.set(...size)
  mesh.position.set(...position)
  group.add(mesh)
  return mesh
}

const builders = {
  flowers(group, [accent, light, base]) {
    piece(group, box, base, [.04, .27, .04], [0, .13, 0])
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * .4
      piece(group, sphere, accent, [.067, .065, .050], [Math.cos(a) * .082, .29 + Math.sin(a) * .082, 0])
    }
    piece(group, sphere, light, [.05, .05, .05], [0, .29, .036])
  },
  beacons(group, [accent, light, base]) {
    piece(group, box, base, [.12, .31, .11], [0, .15, 0])
    piece(group, sphere, light, [.083, .077, .079], [0, .35, 0])
    piece(group, cone, accent, [.105, .09, .105], [0, .432, 0])
  },
  clouds(group, [accent, light]) {
    for (const [x, y, size] of [[-.12, .24, .12], [0, .30, .17], [.13, .25, .125]]) {
      piece(group, sphere, y > .25 ? light : accent, [size, size * .69, size * .72], [x, y, 0])
    }
  },
  stars(group, [accent, light]) {
    piece(group, crystal, light, [.10, .21, .07], [0, .29, 0])
    piece(group, crystal, accent, [.19, .075, .054], [0, .29, .012])
  },
  crystals(group, [accent, light]) {
    piece(group, crystal, accent, [.14, .29, .13], [0, .29, 0]).rotation.z = .28
    piece(group, crystal, light, [.085, .17, .1], [.14, .17, 0]).rotation.z = -.41
  },
  leaves(group, [accent, light, base]) {
    piece(group, box, base, [.035, .28, .035], [0, .14, 0]).rotation.z = -.28
    for (const [x, y, tilt] of [[-.08, .20, .85], [.10, .29, -.8], [.01, .39, .46]]) {
      piece(group, sphere, x > 0 ? light : accent, [.058, .12, .024], [x, y, 0]).rotation.z = tilt
    }
  },
  embers(group, [accent, light, base]) {
    piece(group, crystal, base, [.17, .09, .13], [0, .06, 0])
    piece(group, crystal, accent, [.11, .20, .10], [0, .23, 0])
    piece(group, crystal, light, [.035, .067, .034], [.08, .39, .04])
  },
  aurora(group, [accent, light]) {
    piece(group, arc, accent, [.31, .20, .15], [0, .27, 0]).rotation.z = .12
    piece(group, arc, light, [.28, .24, .14], [0, .33, 0]).rotation.z = .12
  },
  lanterns(group, [accent, light, base]) {
    piece(group, box, base, [.046, .34, .041], [0, .17, 0])
    piece(group, box, light, [.132, .126, .13], [0, .36, 0])
    piece(group, cone, accent, [.14, .09, .14], [0, .46, 0])
  },
  water(group, [accent, light, base], index) {
    if (index === 0) piece(group, pool, base, [.65, .14, .36], [0, .067, 0])
    const surface = piece(group, disc, accent, [.64, .35, 1], [0, .09 + index * .044, 0])
    surface.rotation.x = -Math.PI / 2
    const ripple = piece(group, ring, light, [.15 + index * .11, .09 + index * .055, .065], [0, .099 + index * .045, 0])
    ripple.rotation.x = -Math.PI / 2
  },
  gears(group, [accent, light, base]) {
    piece(group, sphere, base, [.05, .05, .077])
    piece(group, ring, accent, [.16, .16, .12])
    for (let tooth = 0; tooth < 9; tooth++) {
      const a = tooth * Math.PI * 2 / 9
      piece(group, box, light, [.055, .10, .046], [Math.sin(a) * .16, Math.cos(a) * .16, 0]).rotation.z = -a
    }
  },
  shells(group, [accent, light, base]) {
    piece(group, cap, base, [.17, .095, .13], [0, .105, 0]).rotation.x = Math.PI
    piece(group, cap, accent, [.172, .105, .145], [0, .17, -.03]).rotation.x = .62
    piece(group, sphere, light, [.068, .068, .068], [0, .151, .061])
  },
}

const palettes = [
  ['#ff89b1', '#ffed9f', '#367350'], ['#da6e5a', '#fff1b1', '#856259'], ['#bcdffb', '#effbff', '#7899b8'],
  ['#bd9bff', '#fff3ae', '#384269'], ['#8b92f5', '#a2f0fa', '#2f607e'], ['#ed893f', '#ffce6d', '#6e503a'],
  ['#ff8143', '#ffcf74', '#473c44'], ['#79efbc', '#bbacff', '#366f8b'], ['#588f60', '#fff0a8', '#695646'],
  ['#33bdc1', '#abece5', '#c29964'], ['#c88e4f', '#f6ce8c', '#665642'], ['#f6a3b0', '#fff3df', '#bc7fa4'],
]

export class Landmark {
  constructor(scene, district, z) {
    this.effect = LANDMARKS[district].effect
    this.inks = palettes[district].map(color => new MeshBasicMaterial({ color }))
    this.parts = Array.from({ length: 4 }, (_, index) => {
      const group = new Group()
      builders[this.effect](group, this.inks, index)
      const water = this.effect === 'water'
      const x = water ? 0 : [-.80, .80, -.40, .41][index]
      const y = this.effect === 'gears' ? .21 + (index >> 1) * .17 : .125
      const depth = z + (water ? .17 : .14 - (index >> 1) * .20)
      group.position.set(x, y, depth)
      group.visible = false
      scene.add(group)
      return group
    })
    this.stage = 0
    this.since = 0
  }

  update(boarded, total, time, animate) {
    const stage = landmarkStage(boarded, total)
    if (stage !== this.stage) {
      this.stage = stage
      this.since = time
    }
    for (const [index, part] of this.parts.entries()) {
      part.visible = index < stage
      if (!part.visible) continue
      const grow = animate && index === stage - 1 ? Math.min(1, (time - this.since) * 2.6 + .32) : 1
      part.scale.setScalar(grow)
      if (this.effect === 'gears') part.rotation.z = animate ? time * (index % 2 ? .85 : -.85) : 0
      if (this.effect === 'lanterns' || this.effect === 'clouds') part.rotation.y = animate ? Math.sin(time + index) * .24 : 0
      if (this.effect === 'shells') part.children[1].rotation.x = .55 + (stage + (animate ? Math.sin(time * 2 + index) * .55 : 0)) * .105
    }
  }

  destroy() {
    for (const part of this.parts) part.removeFromParent()
    for (const ink of this.inks) ink.dispose()
  }
}

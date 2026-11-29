import { CanvasTexture, EquirectangularReflectionMapping, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'

const textures = {}
let ready

export function loadFinishes() {
  const loader = new TextureLoader()
  ready ??= Promise.all(['asphalt', 'paving', 'kleidung', 'karosserie'].map(async name => {
    try {
      const texture = await loader.loadAsync(import.meta.env.BASE_URL + 'art/materialien/' + name + '.webp')
      texture.colorSpace = SRGBColorSpace
      texture.wrapS = texture.wrapT = RepeatWrapping
      texture.anisotropy = 4
      textures[name] = texture
    } catch {
      // A failed texture request still leaves a playable, solid-color surface.
    }
  }))
  return ready
}

export const finish = name => textures[name] ?? null

let environment
export function reflection() {
  if (environment) return environment
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const sky = ctx.createLinearGradient(0, 0, 0, 128)
  sky.addColorStop(0, '#d0e8fb')
  sky.addColorStop(.31, '#88a8bf')
  sky.addColorStop(.51, '#545e6c')
  sky.addColorStop(.58, '#384451')
  sky.addColorStop(1, '#1a2234')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 256, 128)
  for (const [x, y, radius, center] of [[69, 26, 57, '#fff4db'], [186, 39, 41, '#bdeaff']]) {
    const glow = ctx.createRadialGradient(x, y, 5, x, y, radius)
    glow.addColorStop(0, center)
    glow.addColorStop(1, '#fff0')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 256, 128)
  }
  environment = new CanvasTexture(canvas)
  environment.colorSpace = SRGBColorSpace
  environment.mapping = EquirectangularReflectionMapping
  return environment
}

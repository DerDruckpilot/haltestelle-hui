import { RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'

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

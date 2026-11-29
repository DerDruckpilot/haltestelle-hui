import {
  AlwaysStencilFunc, DoubleSide, Mesh, NotEqualStencilFunc, ReplaceStencilOp, ShaderMaterial, Shape, ShapeGeometry,
} from 'three'
import { FOREGROUND_OUTLINES } from './districts.js'

export function behindForeground(material) {
  material.stencilWrite = true
  material.stencilWriteMask = 0
  material.stencilRef = 1
  material.stencilFunc = NotEqualStencilFunc
  return material
}

export function foregroundMask(district) {
  const shapes = FOREGROUND_OUTLINES[district].map((edge, side) => {
    const shape = new Shape()
    const x = value => side ? 1 - value / 600 : value / 600
    shape.moveTo(x(0), edge[0][1] / 450)
    for (const [distance, height] of edge.slice(1)) shape.lineTo(x(distance), height / 450)
    shape.lineTo(x(edge.at(-1)[0]), 1)
    shape.lineTo(x(0), 1)
    shape.closePath()
    return shape
  })
  const geometry = new ShapeGeometry(shapes)
  const material = new ShaderMaterial({
    uniforms: { sourceHeight: { value: 0 }, cutoff: { value: 0 } },
    vertexShader: `
      uniform float sourceHeight;
      varying float sourceY;
      void main() {
        sourceY = position.y * sourceHeight;
        gl_Position = vec4(position.x * 2.0 - 1.0, 1.0 - sourceY * 2.0, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform float cutoff;
      varying float sourceY;
      void main() {
        if (sourceY > cutoff) discard;
        gl_FragColor = vec4(0.0);
      }
    `,
    side: DoubleSide,
    colorWrite: false,
    depthWrite: false,
    depthTest: false,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: AlwaysStencilFunc,
    stencilZPass: ReplaceStencilOp,
  })
  const mesh = new Mesh(geometry, material)
  mesh.renderOrder = -100
  mesh.frustumCulled = false
  return mesh
}

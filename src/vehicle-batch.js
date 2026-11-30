import { DynamicDrawUsage, Group, InstancedMesh } from 'three'

export class VehicleBatch {
  constructor(scene, capacity) {
    this.group = new Group()
    this.capacity = capacity
    this.batches = new Map()
    this.transforms = new Map()
    scene.add(this.group)
  }

  refresh(vehicles, moving) {
    this.transforms.clear()
    for (const { mesh } of this.batches.values()) mesh.count = 0
    for (const object of vehicles) {
      object.updateWorldMatrix(true, true)
      const instances = moving.has(object) ? [] : undefined
      if (instances) this.transforms.set(object, instances)
      object.traverse(part => {
        if (!part.isMesh) return
        const material = part.material
        const style = material.userData.instanceStyle
        const key = part.geometry.id + ':' + (style || material.id)
        let batch = this.batches.get(key)
        if (!batch) {
          const ink = style ? material.clone() : material
          if (style) ink.color.setHex(0xffffff)
          const mesh = new InstancedMesh(part.geometry, ink, this.capacity)
          mesh.frustumCulled = false
          mesh.count = 0
          mesh.instanceMatrix.setUsage(DynamicDrawUsage)
          this.group.add(mesh)
          batch = { mesh, ownsMaterial: Boolean(style) }
          this.batches.set(key, batch)
        }
        const { mesh } = batch
        const index = mesh.count++
        mesh.setMatrixAt(index, part.matrixWorld)
        if (style) mesh.setColorAt(index, material.color)
        if (instances) instances.push({ mesh, index, part })
      })
    }
    for (const { mesh } of this.batches.values()) {
      mesh.visible = mesh.count > 0
      if (!mesh.count) continue
      this.upload(mesh.instanceMatrix, mesh.count)
      if (mesh.instanceColor) this.upload(mesh.instanceColor, mesh.count)
    }
  }

  updateMoving() {
    for (const [object, instances] of this.transforms) {
      object.updateWorldMatrix(true, true)
      for (const { mesh, index, part } of instances) {
        mesh.setMatrixAt(index, part.matrixWorld)
        mesh.instanceMatrix.addUpdateRange(index * mesh.instanceMatrix.itemSize, mesh.instanceMatrix.itemSize)
        mesh.instanceMatrix.needsUpdate = true
      }
    }
  }

  upload(attribute, count) {
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, count * attribute.itemSize)
    attribute.needsUpdate = true
  }

  destroy() {
    for (const { mesh, ownsMaterial } of this.batches.values()) {
      mesh.dispose()
      if (ownsMaterial) mesh.material.dispose()
    }
    this.group.removeFromParent()
  }
}

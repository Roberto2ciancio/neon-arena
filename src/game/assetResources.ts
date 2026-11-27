import * as THREE from 'three'

export const SHARED_ASSET_RESOURCE = 'sharedAssetResource'

export function markSharedAssetResources(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.geometry.userData[SHARED_ASSET_RESOURCE] = true
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.userData[SHARED_ASSET_RESOURCE] = true
      }
    }
  })
}

export function disposeGeometry(geometry: THREE.BufferGeometry): void {
  if (!geometry.userData[SHARED_ASSET_RESOURCE]) geometry.dispose()
}

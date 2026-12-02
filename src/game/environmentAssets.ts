import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { markSharedAssetResources } from './assetResources'
import { assetUrl } from './assetUrl'

export type EnvironmentModelKind = 'wooden_military_crate' | 'barrel_03' | 'covered_car'

const assets = new Map<EnvironmentModelKind, GLTF>()

export async function loadEnvironmentAssets(): Promise<void> {
  const loader = new GLTFLoader()
  await Promise.all((['wooden_military_crate', 'barrel_03', 'covered_car'] as const).map(async (kind) => {
    const asset = await loader.loadAsync(assetUrl(`assets/models/${kind}/scene.gltf`))
    markSharedAssetResources(asset.scene)
    assets.set(kind, asset)
  }))
}

export function fitModelToBox(bounds: THREE.Box3, dimensions: THREE.Vector3): { scale: THREE.Vector3; position: THREE.Vector3 } {
  const size = bounds.getSize(new THREE.Vector3())
  const center = bounds.getCenter(new THREE.Vector3())
  const scale = new THREE.Vector3(
    dimensions.x / Math.max(size.x, 0.0001),
    dimensions.y / Math.max(size.y, 0.0001),
    dimensions.z / Math.max(size.z, 0.0001),
  )
  return {
    scale,
    position: new THREE.Vector3(-center.x * scale.x, -bounds.min.y * scale.y, -center.z * scale.z),
  }
}

function geometryForMerge(source: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source.clone()
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') geometry.deleteAttribute(name)
  }
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals()
  if (!geometry.getAttribute('uv')) geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position')!.count * 2), 2))
  geometry.applyMatrix4(matrix)
  return geometry
}

/** Unisce un modello statico per materiale conservando UV e trasformazioni dei nodi. */
export function collapseStaticModel(source: THREE.Object3D): THREE.Group {
  source.updateMatrixWorld(true)
  const result = new THREE.Group()
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>()
  source.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return
    const geometries = batches.get(object.material) ?? []
    geometries.push(geometryForMerge(object.geometry, object.matrixWorld))
    batches.set(object.material, geometries)
  })
  for (const [material, geometries] of batches) {
    const geometry = geometries.length === 1 ? geometries[0]! : mergeGeometries(geometries, false)
    if (geometries.length > 1) for (const part of geometries) part.dispose()
    if (!geometry) continue
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    result.add(mesh)
  }
  return result
}

export function createEnvironmentModel(kind: EnvironmentModelKind, dimensions: THREE.Vector3): THREE.Group | null {
  const asset = assets.get(kind)
  if (!asset) return null
  const group = new THREE.Group()
  group.name = `Environment_${kind}`
  const model = collapseStaticModel(asset.scene)
  const fit = fitModelToBox(new THREE.Box3().setFromObject(model), dimensions)
  model.scale.copy(fit.scale)
  model.position.copy(fit.position)
  group.add(model)
  return group
}

import * as THREE from 'three'
import { assetUrl } from './assetUrl'

export type SurfaceAssetKind = 'asphalt' | 'concrete' | 'metal' | 'brick' | 'pavers'

interface SurfaceMaps {
  map: THREE.Texture
  normalMap: THREE.Texture
  roughnessMap: THREE.Texture
}

const sources = new Map<SurfaceAssetKind, SurfaceMaps>()
let loaded = false

export async function loadPhotographicMaterials(): Promise<void> {
  if (loaded) return
  const loader = new THREE.TextureLoader()
  await Promise.all((['asphalt', 'concrete', 'metal', 'brick', 'pavers'] as const).map(async (kind) => {
    const root = assetUrl(`assets/textures/${kind}`)
    const [map, normalMap, roughnessMap] = await Promise.all([
      loader.loadAsync(`${root}/diff.jpg`),
      loader.loadAsync(`${root}/normal.jpg`),
      loader.loadAsync(`${root}/rough.jpg`),
    ])
    map.colorSpace = THREE.SRGBColorSpace
    for (const texture of [map, normalMap, roughnessMap]) {
      texture.wrapS = THREE.RepeatWrapping
      texture.wrapT = THREE.RepeatWrapping
      texture.anisotropy = 8
    }
    sources.set(kind, { map, normalMap, roughnessMap })
  }))
  loaded = true
}

export function getPhotographicMaterialMaps(kind: SurfaceAssetKind, repeat: number): SurfaceMaps | null {
  const source = sources.get(kind)
  if (!source) return null
  const maps = Object.fromEntries(Object.entries(source).map(([key, texture]) => {
    const clone = texture.clone()
    clone.repeat.set(repeat, repeat)
    clone.needsUpdate = true
    return [key, clone]
  })) as unknown as SurfaceMaps
  return maps
}

export function surfaceKindForPalette(base: string): SurfaceAssetKind {
  if (base === '#68737b') return 'metal'
  if (base === '#48535f') return 'concrete'
  return 'asphalt'
}

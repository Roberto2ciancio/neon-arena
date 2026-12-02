import * as THREE from 'three'
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'
import type { MapTheme } from './maps'
import { assetUrl } from './assetUrl'

const skies = new Map<'sunset' | 'night', THREE.Texture>()

export async function loadSkyAssets(): Promise<void> {
  const loader = new RGBELoader()
  const [sunset, night] = await Promise.all([
    loader.loadAsync(assetUrl('assets/sky/sunset.hdr')),
    loader.loadAsync(assetUrl('assets/sky/night.hdr')),
  ])
  for (const [name, texture] of [['sunset', sunset], ['night', night]] as const) {
    texture.mapping = THREE.EquirectangularReflectionMapping
    skies.set(name, texture)
  }
}

export function getSkyTexture(mapId: string): THREE.Texture | null {
  return skies.get(mapId === 'depot-06' ? 'sunset' : 'night') ?? null
}

export function getEnvironmentTexture(theme: MapTheme): THREE.Texture | null {
  const source = skies.get(theme.weather === 'dust' ? 'sunset' : 'night')
  if (!source) return null
  const texture = source.clone()
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.needsUpdate = true
  return texture
}

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createIndustrialMaterialMaps } from './textures'
import type { EnemyKind } from './types'
import type { EnemyModel } from './models'

type AccessoryDesign = 'runner' | 'armor' | 'hammer' | 'crown' | 'crawler' | 'throat' | 'jaw' | 'spikes' | 'pustules' | 'hood' | 'shield' | 'none'

interface ZombieVariant {
  tint: number
  width: number
  depth: number
  posture: number
  accessory: AccessoryDesign
}

export const ZOMBIE_VARIANTS: Record<EnemyKind, ZombieVariant> = {
  walker: { tint: 0x92988d, width: 1, depth: 1, posture: -0.08, accessory: 'none' },
  runner: { tint: 0xa86d66, width: 0.82, depth: 0.88, posture: -0.3, accessory: 'runner' },
  armored: { tint: 0x7b8791, width: 1.08, depth: 1.08, posture: 0, accessory: 'armor' },
  brute: { tint: 0x856c5b, width: 1.38, depth: 1.2, posture: -0.08, accessory: 'hammer' },
  tyrant: { tint: 0x7c8b62, width: 1.48, depth: 1.28, posture: -0.12, accessory: 'crown' },
  crawler: { tint: 0x827b6d, width: 1.05, depth: 1.15, posture: -1.12, accessory: 'crawler' },
  spitter: { tint: 0x7ca36b, width: 1.04, depth: 1.08, posture: -0.2, accessory: 'throat' },
  screamer: { tint: 0xb6aaa2, width: 0.9, depth: 0.94, posture: -0.12, accessory: 'jaw' },
  leaper: { tint: 0x829067, width: 0.82, depth: 0.9, posture: -0.48, accessory: 'spikes' },
  bloater: { tint: 0x969064, width: 1.52, depth: 1.42, posture: -0.06, accessory: 'pustules' },
  stalker: { tint: 0x3e4650, width: 0.8, depth: 0.86, posture: -0.16, accessory: 'hood' },
  shielder: { tint: 0x71808b, width: 1.12, depth: 1.1, posture: 0, accessory: 'shield' },
}

function addMesh(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number], scale: [number, number, number] = [1, 1, 1]): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(...position)
  mesh.scale.set(...scale)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function addVariantAccessories(model: EnemyModel, kind: EnemyKind): void {
  const design = ZOMBIE_VARIANTS[kind].accessory
  if (design === 'none') return
  const group = new THREE.Group()
  group.name = `ZombieDesign_${design}`
  group.scale.setScalar(model.height / 1.85)
  const metalMaps = createIndustrialMaterialMaps('#68737b', '#87949c', 2)
  const metal = new THREE.MeshStandardMaterial({ color: 0x7c878d, map: metalMaps.map, normalMap: metalMaps.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: metalMaps.roughnessMap, roughness: 0.5, metalness: 0.82 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x171c20, roughness: 0.62, metalness: 0.48 })
  const bone = new THREE.MeshStandardMaterial({ color: 0xc0b69c, roughness: 0.78 })
  const skin = model.head.material.clone()
  skin.visible = true
  skin.color.set(ZOMBIE_VARIANTS[kind].tint)
  const glowColor = kind === 'spitter' || kind === 'tyrant' ? 0x82ff5d : kind === 'bloater' ? 0xffc14f : 0xff635f
  const glow = new THREE.MeshStandardMaterial({ color: glowColor, emissive: glowColor, emissiveIntensity: design === 'pustules' ? 0.28 : 0.65, roughness: 0.58 })

  if (design === 'runner') {
    const cloth = new THREE.MeshStandardMaterial({ color: 0x5e2026, roughness: 0.96, side: THREE.DoubleSide })
    for (const side of [-1, 1]) {
      const band = addMesh(group, new THREE.TorusGeometry(0.13, 0.025, 6, 16), cloth, [side * 0.48, 1.03, -0.03])
      band.rotation.x = Math.PI / 2
    }
    addMesh(group, new THREE.PlaneGeometry(0.22, 0.72), cloth, [0.15, 1.05, 0.23]).rotation.z = -0.2
  } else if (design === 'armor') {
    addMesh(group, new RoundedBoxGeometry(0.38, 0.12, 0.055, 2, 0.018), dark, [0, 1.72, -0.285])
    addMesh(group, new RoundedBoxGeometry(0.09, 0.42, 0.08, 2, 0.02), metal, [-0.29, 1.18, -0.34])
  } else if (design === 'hammer') {
    for (const side of [-1, 1]) addMesh(group, new RoundedBoxGeometry(0.38, 0.16, 0.42, 3, 0.045), metal, [side * 0.48, 1.42, 0])
    addMesh(group, new RoundedBoxGeometry(0.72, 0.42, 0.12, 3, 0.04), dark, [0, 1.2, 0.24])
  } else if (design === 'crown') {
    for (let index = 0; index < 6; index += 1) {
      const angle = index / 6 * Math.PI * 2
      const horn = addMesh(group, new THREE.ConeGeometry(0.075, 0.48, 9), bone, [Math.sin(angle) * 0.25, 1.87, Math.cos(angle) * 0.25])
      horn.rotation.z = Math.sin(angle) * 0.65
      horn.rotation.x = Math.cos(angle) * 0.65
    }
    for (let index = 0; index < 4; index += 1) addMesh(group, new RoundedBoxGeometry(0.42, 0.11, 0.25, 2, 0.03), metal, [0.15, 1.05 + index * 0.16, 0.28])
  } else if (design === 'crawler' || design === 'spikes') {
    const count = design === 'crawler' ? 5 : 4
    for (let index = 0; index < count; index += 1) {
      const spike = addMesh(group, new THREE.ConeGeometry(0.055, 0.28 + index * 0.025, 8), bone, [0, 0.82 + index * 0.15, 0.24])
      spike.rotation.x = 0.65
    }
  } else if (design === 'throat') {
    addMesh(group, new THREE.SphereGeometry(0.25, 18, 14), skin, [0, 1.43, -0.24], [1, 1.35, 0.75])
    addMesh(group, new THREE.SphereGeometry(0.13, 14, 10), glow, [0, 1.4, -0.42], [1, 1.25, 0.55])
  } else if (design === 'jaw') {
    addMesh(group, new THREE.SphereGeometry(0.2, 18, 12), dark, [0, 1.57, -0.29], [0.85, 1.25, 0.4])
    addMesh(group, new RoundedBoxGeometry(0.28, 0.18, 0.2, 3, 0.04), skin, [0, 1.43, -0.23])
    for (const x of [-0.08, 0, 0.08]) addMesh(group, new THREE.ConeGeometry(0.018, 0.09, 6), bone, [x, 1.6, -0.36]).rotation.x = Math.PI
  } else if (design === 'pustules') {
    addMesh(group, new THREE.SphereGeometry(0.56, 24, 18), skin, [0, 0.92, -0.12], [1.18, 1.02, 1.08])
    const spots: [number, number, number][] = [[-0.3, 1.2, -0.52], [0.28, 1.08, -0.58], [-0.12, 0.75, -0.6], [0.22, 1.4, -0.4], [-0.4, 0.93, -0.42]]
    for (const [x, y, z] of spots) addMesh(group, new THREE.SphereGeometry(0.055, 12, 9), glow, [x, y, z])
  } else if (design === 'hood') {
    const cloth = new THREE.MeshStandardMaterial({ color: 0x11161d, roughness: 0.96, transparent: true, opacity: 0.9 })
    addMesh(group, new THREE.SphereGeometry(0.34, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.72), cloth, [0, 1.66, 0.04], [0.9, 1.15, 1])
    addMesh(group, new THREE.PlaneGeometry(0.55, 0.8), cloth, [0, 1.28, 0.24])
  } else if (design === 'shield') {
    addMesh(group, new RoundedBoxGeometry(0.46, 0.07, 0.035, 2, 0.015), dark, [0, 1.48, -0.68])
    const stripe = new THREE.MeshStandardMaterial({ color: 0xc69b3f, roughness: 0.58, metalness: 0.45 })
    addMesh(group, new RoundedBoxGeometry(1.08, 0.075, 0.035, 2, 0.015), stripe, [0, 0.62, -0.68])
  }
  model.group.add(group)
}

export function applyZombieVariant(visual: THREE.Group, model: EnemyModel, kind: EnemyKind): void {
  const variant = ZOMBIE_VARIANTS[kind]
  visual.scale.x *= variant.width
  visual.scale.z *= variant.depth
  visual.rotation.x = variant.posture
  addVariantAccessories(model, kind)
}

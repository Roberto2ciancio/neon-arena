import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import type { AttachmentSelection } from './attachments'
import type { WeaponModel } from './models'
import type { WeaponCategory, WeaponDefinition } from './weapons'
import { markSharedAssetResources } from './assetResources'
import { createFirstPersonHands, fitSupportHand } from './firstPersonRig'
import { collapseStaticModel } from './environmentAssets'
import { assetUrl } from './assetUrl'

export type WeaponAssetKind = 'rifle' | 'pistol' | 'sniper' | 'shotgun' | 'lmg'

export interface WeaponFinishOptions {
  camoMap?: THREE.Texture | null
  gold?: boolean
  gloveColor?: number
  hands?: boolean
}

export interface WeaponFit {
  scale: number
  position: THREE.Vector3
}

const assets = new Map<WeaponAssetKind, GLTF>()
const LENGTHS: Record<WeaponCategory, number> = {
  assault: 1.22,
  smg: 0.86,
  shotgun: 1.3,
  sniper: 1.42,
  lmg: 1.36,
  pistol: 0.44,
  'machine-pistol': 0.52,
  launcher: 1.2,
}

export function weaponAssetKindFor(category: WeaponCategory): WeaponAssetKind | null {
  if (category === 'assault' || category === 'smg') return 'rifle'
  if (category === 'pistol' || category === 'machine-pistol') return 'pistol'
  if (category === 'launcher') return null
  return category
}

export async function loadWeaponAssets(): Promise<void> {
  const loader = new GLTFLoader()
  await Promise.all((['rifle', 'pistol', 'sniper', 'shotgun', 'lmg'] as const).map(async (kind) => {
    const asset = await loader.loadAsync(assetUrl(`assets/weapons/${kind}.glb`))
    markSharedAssetResources(asset.scene)
    assets.set(kind, asset)
  }))
}

/** Orientamento +Z → -Z e asse della canna all'altezza usata dagli accessori. */
export function fitWeaponModel(bounds: THREE.Box3, bore: THREE.Vector3, length: number, centerZ: number): WeaponFit {
  const size = bounds.getSize(new THREE.Vector3())
  const center = bounds.getCenter(new THREE.Vector3())
  const scale = length / Math.max(size.z, 0.0001)
  return {
    scale,
    position: new THREE.Vector3(bore.x * scale, 0.035 - bore.y * scale, centerZ + center.z * scale),
  }
}

function addPart(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, position: THREE.Vector3, rotationX = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.copy(position)
  mesh.rotation.x = rotationX
  parent.add(mesh)
  return mesh
}

function addOptic(group: THREE.Group, weapon: WeaponDefinition, attachments: AttachmentSelection, pistol: boolean, metal: THREE.Material, dark: THREE.Material): void {
  const selection = attachments.optic
  if (!selection && weapon.id !== 'sr-50') return
  const y = pistol ? 0.145 : 0.155
  const z = pistol ? -0.13 : -0.3
  const lens = new THREE.MeshPhysicalMaterial({ color: 0x182c36, metalness: 0.25, roughness: 0.06, clearcoat: 1 })
  if (selection === 'scope-4x' || weapon.id === 'sr-50') {
    addPart(group, new THREE.CylinderGeometry(0.032, 0.032, 0.31, 24), metal, new THREE.Vector3(0, y + 0.045, z), Math.PI / 2)
    addPart(group, new THREE.CylinderGeometry(0.048, 0.034, 0.085, 24), metal, new THREE.Vector3(0, y + 0.045, z - 0.18), Math.PI / 2)
    addPart(group, new THREE.CircleGeometry(0.043, 24), lens, new THREE.Vector3(0, y + 0.045, z - 0.224), Math.PI)
    for (const offset of [-0.09, 0.09]) addPart(group, new THREE.BoxGeometry(0.026, 0.06, 0.028), dark, new THREE.Vector3(0, y + 0.008, z + offset))
  } else if (selection === 'holo') {
    addPart(group, new THREE.BoxGeometry(0.075, 0.025, 0.12), dark, new THREE.Vector3(0, y - 0.02, z))
    const hood = addPart(group, new THREE.TorusGeometry(0.045, 0.008, 8, 24, Math.PI), metal, new THREE.Vector3(0, y + 0.015, z - 0.045))
    hood.rotation.z = Math.PI / 2
    addPart(group, new THREE.PlaneGeometry(0.07, 0.055), lens, new THREE.Vector3(0, y + 0.02, z - 0.04))
  } else if (selection === 'red-dot') {
    addPart(group, new THREE.BoxGeometry(0.052, 0.02, 0.075), dark, new THREE.Vector3(0, y - 0.025, z))
    addPart(group, new THREE.TorusGeometry(0.027, 0.006, 8, 24), metal, new THREE.Vector3(0, y + 0.015, z))
  } else if (selection === 'canted-sight') {
    const sight = addPart(group, new THREE.TorusGeometry(0.025, 0.005, 8, 20), metal, new THREE.Vector3(0.07, y, z))
    sight.rotation.z = -Math.PI / 4
  }
}

function addAccessories(group: THREE.Group, weapon: WeaponDefinition, attachments: AttachmentSelection, muzzle: THREE.Object3D, magazine: THREE.Object3D | undefined, pistol: boolean): void {
  const metal = new THREE.MeshStandardMaterial({ color: 0x303337, metalness: 0.92, roughness: 0.3 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x17191a, metalness: 0.18, roughness: 0.65 })
  addOptic(group, weapon, attachments, pistol, metal, dark)

  const barrelExtra = attachments.barrel === 'long-barrel' ? 0.14 : attachments.barrel === 'short-barrel' ? -0.05 : 0
  if (barrelExtra > 0) {
    addPart(group, new THREE.CylinderGeometry(pistol ? 0.012 : 0.016, pistol ? 0.012 : 0.016, barrelExtra + 0.015, 16), metal, new THREE.Vector3(0, 0.035, muzzle.position.z - barrelExtra / 2), Math.PI / 2)
  }
  muzzle.position.z -= barrelExtra
  const muzzleLength = attachments.muzzle === 'suppressor' ? 0.24 : attachments.muzzle === 'compensator' ? 0.09 : attachments.muzzle === 'flash-hider' ? 0.08 : 0
  if (muzzleLength > 0) {
    const radius = attachments.muzzle === 'suppressor' ? (pistol ? 0.027 : 0.033) : 0.025
    addPart(group, new THREE.CylinderGeometry(radius, radius, muzzleLength, attachments.muzzle === 'compensator' ? 12 : 24), attachments.muzzle === 'suppressor' ? dark : metal, new THREE.Vector3(0, 0.035, muzzle.position.z - muzzleLength / 2), Math.PI / 2)
    muzzle.position.z -= muzzleLength
  }

  if (attachments.underbarrel === 'vertical-grip') {
    const grip = addPart(group, new THREE.CapsuleGeometry(0.024, 0.1, 4, 10), dark, new THREE.Vector3(0, -0.115, muzzle.position.z * 0.55))
    grip.rotation.x = -0.12
  } else if (attachments.underbarrel === 'laser') {
    addPart(group, new THREE.CylinderGeometry(0.018, 0.018, 0.1, 16), dark, new THREE.Vector3(0.055, -0.04, muzzle.position.z * 0.55), Math.PI / 2)
  }
  if (attachments.magazine === 'extended-mag' && magazine) {
    magazine.scale.y *= 1.22
    magazine.position.y -= 0.025
  } else if (attachments.magazine === 'fast-mag' && magazine) {
    addPart(magazine, new THREE.TorusGeometry(0.025, 0.005, 6, 16), dark, new THREE.Vector3(0, -0.12, 0), Math.PI / 2)
  }
  if (attachments.stock === 'tactical-stock' && !pistol) {
    const bounds = new THREE.Box3().setFromObject(group)
    addPart(group, new THREE.CylinderGeometry(0.018, 0.018, 0.16, 12), metal, new THREE.Vector3(0, 0, bounds.max.z + 0.05), Math.PI / 2)
    const pad = addPart(group, new THREE.CapsuleGeometry(0.055, 0.11, 4, 12), dark, new THREE.Vector3(0, -0.025, bounds.max.z + 0.13))
    pad.scale.x = 0.7
  }
}

export function createWeaponAsset(weapon: WeaponDefinition, attachments: AttachmentSelection = {}, options: WeaponFinishOptions = {}): WeaponModel | null {
  const kind = weaponAssetKindFor(weapon.category)
  const asset = kind ? assets.get(kind) : undefined
  if (!kind || !asset) return null
  const pistol = weapon.category === 'pistol' || weapon.category === 'machine-pistol'
  const group = new THREE.Group()
  group.name = `Weapon_${weapon.id}`
  const model = asset.scene.clone(true)
  model.rotation.y = Math.PI
  const sourceBore = asset.scene.getObjectByName('muzzle')?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3(0, 0.1, 0)
  const fit = fitWeaponModel(new THREE.Box3().setFromObject(model), sourceBore, LENGTHS[weapon.category], pistol ? -0.13 : -0.23)
  model.scale.setScalar(fit.scale)
  model.position.copy(fit.position)
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    const remapped = materials.map((source) => {
      const material = source.clone()
      if (material instanceof THREE.MeshStandardMaterial) {
        material.envMapIntensity = 0.7
        if (options.gold) {
          material.map = null
          material.color.set(0xc5a25a)
          material.metalness = 0.95
          material.roughness = 0.25
        } else if (options.camoMap && /paint|alloy/i.test(material.name)) {
          material.map = options.camoMap
          material.color.set(0xffffff)
          material.metalness = Math.min(material.metalness, 0.6)
          material.roughness = Math.max(material.roughness, 0.48)
        } else if (!options.camoMap) {
          const finishes: Record<string, [number, number, number]> = {
            paintOlive: [0x343936, 0.28, 0.5],
            steelBright: [0x858b8e, 0.92, 0.28],
            alloyDark: [0x383d40, 0.82, 0.4],
            polymerBlack: [0x17191a, 0.04, 0.72],
            gunmetal: [0x272c30, 0.9, 0.4],
            emberGreen: [0x303734, 0.12, 0.58],
            rubber: [0x141515, 0, 0.96],
          }
          const finish = finishes[material.name]
          if (finish) {
            material.color.setHex(finish[0])
            material.metalness = finish[1]
            material.roughness = finish[2]
          }
          material.emissive.setHex(0x000000)
        }
      }
      return material
    })
    object.material = Array.isArray(object.material) ? remapped : remapped[0]!
    object.frustumCulled = false
  })
  model.updateMatrixWorld(true)
  const staticSource = model.clone(true)
  staticSource.getObjectByName('magazine')?.removeFromParent()
  staticSource.getObjectByName('muzzle')?.removeFromParent()
  group.add(collapseStaticModel(staticSource))
  group.updateMatrixWorld(true)

  let magazine = model.getObjectByName('magazine')
  if (magazine) group.attach(magazine)
  const sourceMuzzle = model.getObjectByName('muzzle')
  const muzzle = new THREE.Object3D()
  if (sourceMuzzle) muzzle.position.copy(sourceMuzzle.getWorldPosition(new THREE.Vector3()))
  else muzzle.position.set(0, 0.035, new THREE.Box3().setFromObject(model).min.z)
  group.add(muzzle)
  if (!magazine && !pistol) {
    magazine = new THREE.Group()
    magazine.position.set(0, -0.14, -0.2)
    group.add(magazine)
  }

  addAccessories(group, weapon, attachments, muzzle, magazine, pistol)
  let supportHand: THREE.Object3D | undefined
  if (options.hands !== false) {
    const hands = createFirstPersonHands(options.gloveColor ?? 0x242724, pistol, muzzle.position.z * 0.58)
    group.add(hands.triggerHand)
    supportHand = hands.supportHand
    group.add(supportHand)
    if (!pistol) fitSupportHand(group, supportHand)
    supportHand.userData.base = supportHand.position.clone()
    supportHand.userData.magazineZ = magazine?.position.z ?? 0
  }
  const flash = new THREE.Mesh(
    new THREE.OctahedronGeometry(pistol ? 0.075 : 0.11),
    new THREE.MeshBasicMaterial({ color: 0xffd2a1, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  flash.scale.set(0.65, 0.65, 2.2)
  if (attachments.muzzle === 'suppressor') flash.scale.multiplyScalar(0.3)
  flash.visible = false
  muzzle.add(flash)
  group.visible = false
  return {
    group,
    muzzle,
    flash,
    magazine,
    supportHand,
    reloadStyle: pistol ? 'pistol' : weapon.category === 'shotgun' && weapon.id !== 'as-12' ? 'shells' : 'magazine',
  }
}

import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import type { EnemyKind } from './types'
import type { EnemyModel } from './models'
import { applyZombieVariant, ZOMBIE_VARIANTS } from './zombieVariants'
import { assetUrl } from './assetUrl'

const RUNTIME_KEY = 'realisticZombie'
const ONE_SHOT_CLIPS = new Set(['SPAWN', 'ATK', 'ATK_HEAD', 'HIT', 'DEAD'])

type ZombieClip = 'SPAWN' | 'IDLE' | 'WALK' | 'RUN' | 'ATK' | 'ATK_HEAD' | 'HIT' | 'DEAD'

interface ZombieRuntime {
  mixer: THREE.AnimationMixer
  actions: Partial<Record<ZombieClip, THREE.AnimationAction>>
  current: ZombieClip | null
  materials: THREE.MeshStandardMaterial[]
  sourceMaterial: THREE.MeshStandardMaterial
  /** Tempo accumulato dai frame in cui l'animazione non è stata aggiornata. */
  pending: number
  tick: number
}

/** Oltre queste distanze (m) l'animazione si aggiorna a metà e a un quarto della frequenza. */
const FULL_RATE_DISTANCE = 12
const HALF_RATE_DISTANCE = 30

/**
 * Ogni quanti frame aggiornare lo scheletro: lo zombie vicino e in vista si muove fluido,
 * quello lontano o fuori schermo costa un quarto (il tempo saltato non si perde).
 */
export function getAnimationStep(distance: number, onScreen: boolean): number {
  if (!onScreen || distance >= HALF_RATE_DISTANCE) return 4
  return distance < FULL_RATE_DISTANCE ? 1 : 2
}

let asset: GLTF | null = null

export async function loadRealisticEnemyAsset(): Promise<void> {
  if (asset) return
  asset = await new GLTFLoader().loadAsync(assetUrl('assets/zombie/scene.gltf'))
}

/**
 * Occhi, ferite, denti e artigli del modello a primitive restano figli delle parti nascoste:
 * non seguono lo scheletro animato e costano una chiamata di disegno ciascuno, quindi si spengono.
 */
export function hideProceduralDetails(model: EnemyModel): void {
  for (const part of [model.body, model.head, model.leftArm, model.rightArm, model.leftLeg, model.rightLeg]) {
    part.traverse((object) => {
      if (object !== part) object.visible = false
    })
  }
}

export function enhanceEnemyModel(model: EnemyModel, kind: EnemyKind, color: number): EnemyModel {
  if (!asset) return model
  const group = model.group
  for (const part of [model.body, model.head, model.leftArm, model.rightArm, model.leftLeg, model.rightLeg]) {
    const materials = Array.isArray(part.material) ? part.material : [part.material]
    for (const material of materials) material.visible = false
  }
  hideProceduralDetails(model)
  model.details.length = 0
  if (model.weakPoint.visible) {
    const weakScale = kind === 'brute' || kind === 'tyrant' || kind === 'bloater' || kind === 'spitter' || kind === 'screamer' ? 0.46 : 0.64
    model.weakPoint.scale.multiplyScalar(weakScale)
    model.weakPoint.material.emissiveIntensity = 0.35
  }

  const bounds = new THREE.Box3().setFromObject(asset.scene)
  const visual = cloneSkeleton(asset.scene) as THREE.Group
  const size = bounds.getSize(new THREE.Vector3())
  const center = bounds.getCenter(new THREE.Vector3())
  const scale = model.height / Math.max(size.y, 0.001)
  visual.scale.setScalar(scale)
  visual.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale)
  visual.rotation.y = Math.PI
  const tint = new THREE.Color(ZOMBIE_VARIANTS[kind].tint).lerp(new THREE.Color(color), 0.12).lerp(new THREE.Color(0xffffff), 0.18)
  const materials: THREE.MeshStandardMaterial[] = []
  visual.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.castShadow = true
    object.receiveShadow = true
    const cloneMaterial = (source: THREE.Material) => {
      const material = (source instanceof THREE.MeshStandardMaterial ? source : new THREE.MeshStandardMaterial({ color: 0x887766 })).clone()
      material.color.multiply(tint)
      material.roughness = Math.max(material.roughness, 0.72)
      material.envMapIntensity = 0.65
      materials.push(material)
      return material
    }
    object.material = Array.isArray(object.material) ? object.material.map(cloneMaterial) : cloneMaterial(object.material)
  })
  applyZombieVariant(visual, model, kind)
  group.add(visual)
  if (kind === 'stalker' && Array.isArray(group.userData.fadeMaterials)) {
    ;(group.userData.fadeMaterials as THREE.Material[]).push(...materials)
  }
  const mixer = new THREE.AnimationMixer(visual)
  const actions: ZombieRuntime['actions'] = {}
  for (const clip of asset.animations) actions[clip.name as ZombieClip] = mixer.clipAction(clip)
  // Fase casuale: gli zombie lontani non si aggiornano tutti nello stesso frame.
  const runtime: ZombieRuntime = { mixer, actions, current: null, materials, sourceMaterial: model.body.material, pending: 0, tick: Math.floor(Math.random() * 4) }
  group.userData[RUNTIME_KEY] = runtime
  setRealisticClip(model, 'IDLE')
  return model
}

export function setRealisticClip(model: EnemyModel, name: ZombieClip): void {
  const runtime = model.group.userData[RUNTIME_KEY] as ZombieRuntime | undefined
  if (!runtime || runtime.current === name) return
  const next = runtime.actions[name] ?? runtime.actions.WALK ?? runtime.actions.IDLE
  if (!next) return
  const previous = runtime.current ? runtime.actions[runtime.current] : null
  next.reset()
  next.setLoop(ONE_SHOT_CLIPS.has(name) ? THREE.LoopOnce : THREE.LoopRepeat, Infinity)
  next.clampWhenFinished = ONE_SHOT_CLIPS.has(name)
  next.timeScale = name === 'ATK' || name === 'ATK_HEAD' || name === 'HIT' ? 1.35 : name === 'SPAWN' ? Math.max(1, next.getClip().duration / 0.85) : 1
  next.fadeIn(0.12).play()
  if (previous && previous !== next) previous.fadeOut(0.12)
  runtime.current = name
}

export function updateRealisticEnemyMixer(model: EnemyModel, delta: number, step = 1): void {
  const runtime = model.group.userData[RUNTIME_KEY] as ZombieRuntime | undefined
  if (!runtime) return
  for (const material of runtime.materials) {
    material.emissive.copy(runtime.sourceMaterial.emissive)
    material.emissiveIntensity = runtime.sourceMaterial.emissiveIntensity * 0.45
  }
  runtime.pending += delta
  runtime.tick += 1
  if (runtime.tick % Math.max(1, step) !== 0) return
  runtime.mixer.update(runtime.pending)
  runtime.pending = 0
}

export function isRealisticEnemy(model: EnemyModel): boolean {
  return Boolean(model.group.userData[RUNTIME_KEY])
}

export function selectRealisticClip(state: { spawnTimer: number; attackAnim: number; hitFlash: number; moving: boolean; running: boolean }): ZombieClip {
  if (state.spawnTimer > 0) return 'SPAWN'
  if (state.attackAnim > 0) return 'ATK'
  if (state.hitFlash > 0) return 'HIT'
  if (!state.moving) return 'IDLE'
  return state.running ? 'RUN' : 'WALK'
}

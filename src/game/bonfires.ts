/**
 * Falò delle mappe all'aperto: pietre, ceppi e fiamme istanziati. La luce vera è una delle
 * sorgenti che seguono il giocatore, quindi non aumenta il numero di luci in scena.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createLightPoolTexture } from './lampPosts'
import type { LightSource } from './lampPosts'

export const BONFIRE = { color: 0xff8a3c, intensity: 34, distance: 16, decay: 1.5, poolRadius: 4.6 } as const

export interface BonfirePoint {
  x: number
  z: number
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((part) => (part.index ? part.toNonIndexed() : part))
  const merged = mergeGeometries(flat)!
  for (const part of [...parts, ...flat]) part.dispose()
  return merged
}

/** Cerchio di pietre e ceppi incrociati (nessuna collisione: basso, si scavalca). */
export function createBonfireBaseGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  for (let index = 0; index < 9; index += 1) {
    const angle = (index / 9) * Math.PI * 2
    const stone = new THREE.DodecahedronGeometry(0.17, 0)
    stone.scale(1, 0.75, 1)
    stone.rotateY(index * 1.7)
    stone.translate(Math.cos(angle) * 0.62, 0.13, Math.sin(angle) * 0.62)
    parts.push(stone)
  }
  for (let index = 0; index < 4; index += 1) {
    const log = new THREE.CylinderGeometry(0.06, 0.07, 0.75, 6)
    log.rotateZ(1.1)
    log.translate(0.16, 0.25, 0)
    log.rotateY((index / 4) * Math.PI * 2 + 0.3)
    parts.push(log)
  }
  return mergeParts(parts)
}

/** Lingue di fuoco, base a terra: colore pieno alla base e scuro in punta (blending additivo). */
export function createFlameGeometry(): THREE.BufferGeometry {
  const tongues = [[0, 0, 0.3, 1.25], [0.2, 0.08, 0.17, 0.8], [-0.17, 0.12, 0.16, 0.7], [0.02, -0.2, 0.17, 0.9]] as const
  return mergeParts(tongues.map(([x, z, radius, height]) => {
    const cone = new THREE.ConeGeometry(radius, height, 7, 4, true)
    cone.translate(0, height / 2, 0)
    const position = cone.getAttribute('position')
    const colors = new Float32Array(position.count * 3)
    for (let index = 0; index < position.count; index += 1) {
      const t = THREE.MathUtils.clamp(position.getY(index) / height, 0, 1)
      // La lingua si piega verso la punta e si scurisce fino a sparire.
      position.setX(index, position.getX(index) + Math.sin(t * 4 + x * 9) * 0.07 * t)
      colors.set([1.5 * (1 - t), 0.62 * (1 - t) ** 1.5, 0.16 * (1 - t) ** 2.5], index * 3)
    }
    cone.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    cone.translate(x, 0, z)
    return cone
  }))
}

export function bonfireLightSources(fires: readonly BonfirePoint[]): LightSource[] {
  return fires.map((fire) => ({ position: { x: fire.x, y: 1.3, z: fire.z }, color: BONFIRE.color, intensity: BONFIRE.intensity, distance: BONFIRE.distance, decay: BONFIRE.decay }))
}

export interface BuiltBonfires {
  flames: THREE.Object3D | null
  lightSources: LightSource[]
}

export function addBonfires(group: THREE.Group, fires: readonly BonfirePoint[]): BuiltBonfires {
  if (fires.length === 0) return { flames: null, lightSources: [] }
  const base = new THREE.InstancedMesh(createBonfireBaseGeometry(), new THREE.MeshStandardMaterial({ color: 0x4a3f36, roughness: 1 }), fires.length)
  const flames = new THREE.InstancedMesh(createFlameGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), fires.length)
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: createLightPoolTexture(), color: BONFIRE.color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }), fires.length)
  const transform = new THREE.Object3D()
  fires.forEach((fire, index) => {
    transform.position.set(fire.x, 0, fire.z)
    transform.rotation.set(0, index * 1.9, 0)
    transform.scale.setScalar(1)
    transform.updateMatrix()
    base.setMatrixAt(index, transform.matrix)
    flames.setMatrixAt(index, transform.matrix)
    transform.position.y = 0.03
    transform.scale.set(BONFIRE.poolRadius * 2, 1, BONFIRE.poolRadius * 2)
    transform.updateMatrix()
    pools.setMatrixAt(index, transform.matrix)
  })
  base.receiveShadow = true
  pools.renderOrder = 1
  flames.name = 'bonfire-flames'
  group.add(base, flames, pools)
  return { flames, lightSources: bonfireLightSources(fires) }
}

/** Tremolio: cambia solo l'altezza della mesh (le basi stanno a quota 0). */
export function animateFlames(flames: THREE.Object3D | null, time: number): void {
  if (!flames) return
  flames.scale.y = 1 + Math.sin(time * 11) * 0.09 + Math.sin(time * 17.3 + 1) * 0.07
  // Le matrici della mappa sono congelate: questa va aggiornata a mano.
  flames.updateMatrix()
  flames.matrixWorldNeedsUpdate = true
}

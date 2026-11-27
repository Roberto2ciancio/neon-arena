/**
 * Kit del mondo (tappa 4): pezzi modulari da città in rovina, tutti in un cubo unitario
 * (x, z ∈ [-0,5; 0,5], y ∈ [0; 1]) così da sostituire il cubo negli InstancedMesh delle mappe
 * con le stesse matrici. Le collisioni restano le scatole delle definizioni.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const prepared = parts.map((part) => (part.index ? part.toNonIndexed() : part))
  const merged = mergeGeometries(prepared, false)!
  for (const part of [...parts, ...prepared]) part.dispose()
  merged.computeVertexNormals()
  return merged
}

/** Barriera stradale in cemento: profilo new jersey estruso lungo x. */
export function createJerseyBarrierGeometry(): THREE.BufferGeometry {
  const profile = new THREE.Shape([
    new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0.5, 0.08), new THREE.Vector2(0.3, 0.24),
    new THREE.Vector2(0.17, 1), new THREE.Vector2(-0.17, 1), new THREE.Vector2(-0.3, 0.24), new THREE.Vector2(-0.5, 0.08),
  ])
  // Il profilo è disegnato in (z, y): estruso lungo +z e poi ruotato perché la lunghezza vada su x.
  const geometry = new THREE.ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false })
  geometry.translate(0, 0, -0.5)
  geometry.rotateY(Math.PI / 2)
  geometry.computeVertexNormals()
  return geometry
}

/** Muro di cemento con la cima scheggiata (mai più di 0,1 sotto l'altezza della collisione). */
export function createDamagedWallGeometry(seed: number): THREE.BufferGeometry {
  const random = seeded(seed * 7919 + 13)
  const segments = 10
  const geometry = new THREE.BoxGeometry(1, 1, 1, segments, 1, 1)
  geometry.translate(0, 0.5, 0)
  const drops = Array.from({ length: segments + 1 }, () => (random() < 0.45 ? 0.02 + random() * 0.08 : random() * 0.02))
  const position = geometry.getAttribute('position') as THREE.BufferAttribute
  for (let index = 0; index < position.count; index += 1) {
    if (position.getY(index) < 0.99) continue
    const slot = Math.round((position.getX(index) + 0.5) * segments)
    position.setY(index, 1 - drops[slot]!)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Container marittimo: scocca con nervature verticali sui lati lunghi (±z) e telaio agli spigoli. */
export function createCorrugatedContainerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const body = new THREE.BoxGeometry(1, 0.96, 0.94)
  body.translate(0, 0.48, 0)
  parts.push(body)
  const ribs = 12
  for (let rib = 0; rib < ribs; rib += 1) {
    for (const side of [-1, 1]) {
      const geometry = new THREE.BoxGeometry(1 / (ribs * 2.4), 0.9, 0.03)
      geometry.translate(-0.5 + (rib + 0.5) / ribs, 0.48, side * 0.485)
      parts.push(geometry)
    }
  }
  // Telaio: travi sopra e sotto e montanti agli angoli.
  for (const y of [0.02, 0.98]) {
    for (const side of [-1, 1]) {
      const beam = new THREE.BoxGeometry(1, 0.04, 0.06)
      beam.translate(0, y, side * 0.47)
      parts.push(beam)
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.BoxGeometry(0.03, 1, 0.06)
      post.translate(sx * 0.485, 0.5, sz * 0.47)
      parts.push(post)
    }
  }
  return merge(parts)
}

/**
 * Posa un pezzo del kit sopra la scatola di una definizione: i pezzi sono lunghi lungo x,
 * quindi una scatola più profonda che larga ruota di 90° invece di stirare il profilo.
 */
export function kitTransform(target: THREE.Object3D, box: { x: number; z: number; width: number; height: number; depth: number }): void {
  const alongZ = box.depth > box.width
  target.position.set(box.x, 0, box.z)
  target.rotation.set(0, alongZ ? Math.PI / 2 : 0, 0)
  target.scale.set(alongZ ? box.depth : box.width, box.height, alongZ ? box.width : box.depth)
}

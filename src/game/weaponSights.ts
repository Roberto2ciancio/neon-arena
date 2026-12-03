/**
 * Mirini delle armi in prima persona, uguali per i modelli GLB e per quelli procedurali: si misura il
 * profilo superiore dell'arma e i mirini si montano sopra tutto, così la linea di mira resta libera.
 * Ogni arma dichiara il suo punto di mira (`sight`) e la distanza dell'occhio (`eyeRelief`): in mira
 * l'arma si sposta finché quel punto cade al centro dello schermo.
 *
 * - mire metalliche: diottra ad anello (fucili) o tacca (pistole) e mirino anteriore con punto verde;
 * - punto rosso: tubo corto, vetro appena azzurrato, punto rosso;
 * - olografico: finestra rettangolare con anello e punto;
 * - ottica 4×: tubo aperto (in mira compare la sovrimpressione dell'ottica).
 *
 * Vetri e reticoli hanno `userData.sightClear` (non coprono la mira); gli elementi su cui si allinea
 * l'occhio hanno `userData.sightMark`.
 */
import * as THREE from 'three'
import type { AttachmentSelection } from './attachments'
import type { WeaponDefinition } from './weapons'

export type SightKind = 'iron' | 'red-dot' | 'holo' | 'scope'

export interface SightMount {
  /** Punto del modello che in mira va al centro dello schermo. */
  sight: THREE.Vector3
  /** Distanza dell'occhio dal punto di mira (m). */
  eyeRelief: number
}

export function sightKindFor(weapon: WeaponDefinition, attachments: AttachmentSelection): SightKind {
  if (attachments.optic === 'scope-4x' || weapon.id === 'sr-50') return 'scope'
  if (attachments.optic === 'holo') return 'holo'
  if (attachments.optic === 'red-dot') return 'red-dot'
  return 'iron'
}

/** Posizione dell'arma (spazio della camera) che porta `sight` a (0, 0, −eyeRelief). */
export function adsOffset(sight: THREE.Vector3, eyeRelief: number): THREE.Vector3 {
  return new THREE.Vector3(-sight.x, -sight.y, -eyeRelief - sight.z)
}

const BAND = 0.02
/** Mezza larghezza della fascia centrale misurata: quello che può stare davanti all'occhio. */
const HALF_WIDTH = 0.035
/** Sopra questo numero di vertici la mesh è densa (modello GLB): si misurano i vertici. */
const DENSE_VERTICES = 400

/** Altezza massima del modello per fasce lungo Z (solo vicino all'asse). */
class TopProfile {
  private readonly bands = new Map<number, number>()

  constructor(root: THREE.Object3D) {
    root.updateMatrixWorld(true)
    const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert()
    const matrix = new THREE.Matrix4()
    const vertex = new THREE.Vector3()
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || object.userData.sightClear || !object.visible) return
      const position = object.geometry.getAttribute('position')
      if (!position) return
      matrix.multiplyMatrices(toRoot, object.matrixWorld)
      if (position.count < DENSE_VERTICES) {
        // Pezzo semplice (scatola, cilindro): conta tutto il suo ingombro, anche se i vertici stanno
        // solo agli spigoli, lontani dall'asse.
        object.geometry.computeBoundingBox()
        const box = object.geometry.boundingBox!.clone().applyMatrix4(matrix)
        if (box.max.x < -HALF_WIDTH || box.min.x > HALF_WIDTH) return
        for (let band = Math.round(box.min.z / BAND); band <= Math.round(box.max.z / BAND); band += 1) {
          this.bands.set(band, Math.max(this.bands.get(band) ?? -Infinity, box.max.y))
        }
        return
      }
      for (let index = 0; index < position.count; index += 1) {
        vertex.fromBufferAttribute(position, index).applyMatrix4(matrix)
        if (Math.abs(vertex.x) > HALF_WIDTH) continue
        const band = Math.round(vertex.z / BAND)
        this.bands.set(band, Math.max(this.bands.get(band) ?? -Infinity, vertex.y))
      }
    })
  }

  /** Il punto più alto fra due valori di Z (estremi inclusi, con una fascia di margine). */
  max(fromZ: number, toZ: number): number {
    let top = -Infinity
    const low = Math.floor(Math.min(fromZ, toZ) / BAND) - 1
    const high = Math.ceil(Math.max(fromZ, toZ) / BAND) + 1
    for (const [band, y] of this.bands) if (band >= low && band <= high) top = Math.max(top, y)
    return Number.isFinite(top) ? top : 0
  }

  get front(): number {
    return Math.min(...this.bands.keys()) * BAND
  }
}

interface Materials {
  metal: THREE.Material
  dark: THREE.Material
  glass: THREE.Material
  red: THREE.Material
  tritium: THREE.Material
  tube: THREE.Material
}

let shared: Materials | null = null
function materials(): Materials {
  shared ??= {
    metal: new THREE.MeshStandardMaterial({ color: 0x2b2e31, metalness: 0.85, roughness: 0.38 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x141617, metalness: 0.2, roughness: 0.7 }),
    // Vetro quasi invisibile e opaco ai riflessi: niente macchie bianche sotto la torcia.
    glass: new THREE.MeshBasicMaterial({ color: 0x6f9bb0, transparent: true, opacity: 0.1, depthWrite: false }),
    // Reticoli luminosi: non dipendono dalle luci e non passano dal tone mapping.
    red: new THREE.MeshBasicMaterial({ color: 0xff2a1f, toneMapped: false }),
    tritium: new THREE.MeshBasicMaterial({ color: 0x8dff5a, toneMapped: false }),
    tube: new THREE.MeshStandardMaterial({ color: 0x24272a, metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide }),
  }
  return shared
}

function part(root: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, flags: { clear?: boolean; mark?: boolean } = {}): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.name = 'sight'
  if (flags.clear) mesh.userData.sightClear = true
  if (flags.mark) mesh.userData.sightMark = true
  mesh.frustumCulled = false
  root.add(mesh)
  return mesh
}

/** Colonna dal dorso dell'arma fino a `top` (attacco del mirino). */
function riser(root: THREE.Object3D, profile: TopProfile, z: number, top: number, width: number, depth: number, material: THREE.Material, x = 0): void {
  const base = profile.max(z - depth / 2, z + depth / 2) - 0.004
  const height = top - base
  if (height > 0.002) part(root, new THREE.BoxGeometry(width, height, depth), material, x, base + height / 2, z)
}

export interface SightOptions {
  pistol: boolean
  /** Z della bocca dell'arma (negativa, davanti). */
  muzzleZ: number
}

/**
 * Monta il mirino scelto su `root` (il gruppo dell'arma, senza mani) e restituisce punto di mira e
 * distanza dell'occhio. Va chiamata quando canna, ottica di serie e accessori sono già al loro posto.
 */
export function mountSights(root: THREE.Object3D, kind: SightKind, options: SightOptions): SightMount {
  const profile = new TopProfile(root)
  const m = materials()
  const { pistol, muzzleZ } = options
  if (kind === 'iron') {
    const rearZ = pistol ? 0.03 : 0
    const frontZ = Math.min(muzzleZ + (pistol ? 0.025 : 0.1), rearZ - 0.2)
    // Linea di mira appena sopra tutto quello che sta fra i due mirini.
    const relief = pistol ? 0.34 : 0.17
    const line = profile.max(frontZ, rearZ + relief) + (pistol ? 0.014 : 0.022)
    if (pistol) {
      // Tacca: due denti con un varco di 7 mm.
      for (const side of [-1, 1]) {
        part(root, new THREE.BoxGeometry(0.009, 0.012, 0.012), m.dark, side * 0.008, line - 0.002, rearZ)
        part(root, new THREE.SphereGeometry(0.0016, 8, 6), m.tritium, side * 0.008, line - 0.004, rearZ + 0.0065, { clear: true })
      }
      riser(root, profile, rearZ, line - 0.008, 0.026, 0.012, m.dark)
    } else {
      // Diottra: anello con il foro sulla linea di mira.
      const ring = part(root, new THREE.TorusGeometry(0.0105, 0.0022, 10, 32), m.dark, 0, line, rearZ)
      ring.name = 'sight-rear'
      riser(root, profile, rearZ, line - 0.0125, 0.02, 0.012, m.dark)
    }
    // Mirino anteriore: lamina sottile con il punto al trizio proprio sulla linea.
    const tip = line - 0.0035
    riser(root, profile, frontZ, tip, 0.0035, 0.008, m.dark)
    // Orecchie di protezione ai lati del mirino.
    if (!pistol) for (const side of [-1, 1]) riser(root, profile, frontZ, tip + 0.004, 0.003, 0.012, m.dark, side * 0.014)
    part(root, new THREE.SphereGeometry(0.0022, 10, 8), m.tritium, 0, tip, frontZ + 0.003, { clear: true, mark: true })
    return { sight: new THREE.Vector3(0, line, rearZ), eyeRelief: relief }
  }

  const opticZ = pistol ? -0.1 : -0.26
  if (kind === 'scope') {
    const length = 0.3
    const radius = 0.021
    // Sopra tutto quello che sta davanti all'occhio, anelli compresi.
    const line = profile.max(profile.front, opticZ + length / 2 + 0.15) + radius + 0.02
    // Tubi aperti (si guarda attraverso), visibili anche dall'interno.
    const tubeMaterial = m.tube
    for (const [top, bottom, height, z] of [[radius, radius, length, opticZ], [radius * 1.55, radius, 0.07, opticZ - length / 2 - 0.03], [radius * 1.2, radius * 1.2, 0.05, opticZ + length / 2 + 0.02]] as const) {
      part(root, new THREE.CylinderGeometry(top, bottom, height, 24, 1, true), tubeMaterial, 0, line, z).rotation.x = -Math.PI / 2
    }
    part(root, new THREE.CircleGeometry(radius * 1.5, 24), m.glass, 0, line, opticZ - length / 2 - 0.064, { clear: true })
    // Croce sottile sulla lente posteriore: è il segno su cui si allinea l'occhio.
    part(root, new THREE.BoxGeometry(0.0006, radius * 1.8, 0.0006), m.dark, 0, line, opticZ + length / 2 + 0.04, { clear: true, mark: true })
    part(root, new THREE.BoxGeometry(radius * 1.8, 0.0006, 0.0006), m.dark, 0, line, opticZ + length / 2 + 0.04, { clear: true })
    for (const offset of [-0.08, 0.08]) riser(root, profile, opticZ + offset, line - radius, 0.024, 0.022, m.dark)
    return { sight: new THREE.Vector3(0, line, opticZ + length / 2 + 0.045), eyeRelief: 0.09 }
  }

  // Punto rosso e olografico: finestra sopra tutto quello che sta davanti.
  const holo = kind === 'holo'
  const half = holo ? 0.03 : 0.022
  // Ottica a 30 cm dall'occhio, come su un fucile vero: la finestra non riempie lo schermo.
  const relief = pistol ? 0.34 : 0.3
  const line = profile.max(profile.front, opticZ + 0.04 + relief) + (holo ? 0.034 : 0.03)
  const lensZ = opticZ - 0.02
  riser(root, profile, opticZ, line - (holo ? 0.026 : half + 0.004), holo ? 0.05 : 0.04, holo ? 0.11 : 0.07, m.dark)
  if (holo) {
    // Cappuccio: due montanti e la traversa, aperto in mezzo.
    for (const side of [-1, 1]) part(root, new THREE.BoxGeometry(0.008, 0.05, 0.09), m.dark, side * (half + 0.006), line - 0.002, opticZ)
    part(root, new THREE.BoxGeometry(2 * half + 0.02, 0.008, 0.09), m.dark, 0, line + 0.026, opticZ)
    part(root, new THREE.PlaneGeometry(2 * half, 0.044), m.glass, 0, line, lensZ, { clear: true })
    // Reticolo: cerchio da 65 MOA e punto centrale.
    part(root, new THREE.RingGeometry(0.0095, 0.0108, 48), m.red, 0, line, lensZ + 0.001, { clear: true })
    part(root, new THREE.CircleGeometry(0.0013, 16), m.red, 0, line, lensZ + 0.0012, { clear: true, mark: true })
  } else {
    const tube = part(root, new THREE.TorusGeometry(half, 0.003, 10, 32), m.dark, 0, line, lensZ)
    tube.scale.z = 3
    part(root, new THREE.CircleGeometry(half - 0.002, 32), m.glass, 0, line, lensZ, { clear: true })
    part(root, new THREE.CircleGeometry(0.0017, 16), m.red, 0, line, lensZ + 0.001, { clear: true, mark: true })
  }
  return { sight: new THREE.Vector3(0, line, opticZ + 0.04), eyeRelief: relief }
}

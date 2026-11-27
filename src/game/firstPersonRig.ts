import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { collapseStaticModel } from './environmentAssets'

export interface FirstPersonHands {
  triggerHand: THREE.Group
  supportHand: THREE.Group
}

const UP = new THREE.Vector3(0, 1, 0)
/** Tutto resta scuro: sotto la torcia, a pochi centimetri, un albedo chiaro diventa bianco. */
const MAX_LIGHTNESS = 0.14

/** Dita diverse fra loro: indice e medio più grossi, mignolo corto e sottile. */
const FINGERS = [
  { radius: 0.0078, length: 1 },
  { radius: 0.0082, length: 1.06 },
  { radius: 0.0076, length: 0.98 },
  { radius: 0.0066, length: 0.82 },
] as const

function segment(parent: THREE.Object3D, start: THREE.Vector3, end: THREE.Vector3, radius: number, material: THREE.Material): void {
  const direction = end.clone().sub(start)
  const length = direction.length()
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(0.001, length - radius * 2), 3, 8), material)
  mesh.position.copy(start).add(end).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize())
  parent.add(mesh)
}

function box(parent: THREE.Object3D, material: THREE.Material, position: THREE.Vector3, size: THREE.Vector3, rotation = new THREE.Euler()): void {
  const radius = Math.min(size.x, size.y, size.z) * 0.45
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(size.x, size.y, size.z, 2, radius), material)
  mesh.position.copy(position)
  mesh.rotation.copy(rotation)
  parent.add(mesh)
}

function taperedSegment(parent: THREE.Object3D, start: THREE.Vector3, end: THREE.Vector3, startRadius: number, endRadius: number, material: THREE.Material): void {
  const direction = end.clone().sub(start)
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(endRadius, startRadius, direction.length(), 16, 1), material)
  mesh.position.copy(start).add(end).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize())
  parent.add(mesh)
}

/** Dito in tre falangi che si chiude seguendo i tre punti dati. */
function finger(parent: THREE.Object3D, points: readonly THREE.Vector3[], radius: number, material: THREE.Material): void {
  for (let index = 0; index < points.length - 1; index += 1) segment(parent, points[index]!, points[index + 1]!, radius * (1 - index * 0.08), material)
}

/** Manica della giacca tattica con polsino; sul braccio di sostegno anche l'orologio. */
function addSleeve(hand: THREE.Group, materials: HandMaterials, support: boolean): void {
  const side = support ? -1 : 1
  const wrist = new THREE.Vector3(side * 0.045, -0.065, 0.035)
  const cuff = new THREE.Vector3(side * 0.075, -0.105, 0.075)
  const elbow = new THREE.Vector3(side * 0.22, -0.2, 0.08)
  const shoulder = new THREE.Vector3(side * 0.55, -0.55, 0.12)
  // Polso del guanto che entra nella manica.
  taperedSegment(hand, wrist, wrist.clone().lerp(cuff, 0.55), 0.031, 0.034, materials.glove)
  taperedSegment(hand, wrist.clone().lerp(cuff, 0.45), cuff.clone().lerp(wrist, -0.15), 0.046, 0.049, materials.cuff)
  taperedSegment(hand, cuff, elbow, 0.045, 0.06, materials.sleeve)
  taperedSegment(hand, elbow, shoulder, 0.06, 0.075, materials.sleeve)
  if (support) {
    const watch = wrist.clone().lerp(cuff, 0.3)
    taperedSegment(hand, watch.clone().addScaledVector(cuff.clone().sub(wrist).normalize(), -0.008), watch.clone().addScaledVector(cuff.clone().sub(wrist).normalize(), 0.008), 0.036, 0.036, materials.watch)
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.009, 16), materials.watch)
    face.position.copy(watch).add(new THREE.Vector3(0, 0.034, 0))
    hand.add(face)
  }
}

function createTriggerHand(materials: HandMaterials): THREE.Group {
  const hand = new THREE.Group()
  hand.name = 'TriggerHand'
  box(hand, materials.glove, new THREE.Vector3(0.025, 0.002, 0.012), new THREE.Vector3(0.05, 0.098, 0.046), new THREE.Euler(0, 0.2, 0))
  FINGERS.forEach(({ radius, length }, index) => {
    const y = 0.034 - index * 0.019
    const knuckle = new THREE.Vector3(0.008, y, -0.018)
    const middle = new THREE.Vector3(0.008 - 0.024 * length, y - 0.002, -0.026)
    const bend = new THREE.Vector3(-0.031 * length, y - 0.005, -0.012)
    const tip = new THREE.Vector3(-0.034 * length, y - 0.008, 0.004)
    finger(hand, [knuckle, middle, bend, tip], radius, materials.glove)
  })
  segment(hand, new THREE.Vector3(0.042, 0.032, 0.02), new THREE.Vector3(0.012, 0.018, 0.03), 0.0098, materials.glove)
  segment(hand, new THREE.Vector3(0.012, 0.018, 0.03), new THREE.Vector3(-0.004, 0.01, 0.034), 0.0088, materials.glove)
  // Protezione rigida sulle nocche.
  box(hand, materials.knuckles, new THREE.Vector3(0.012, 0.006, -0.03), new THREE.Vector3(0.018, 0.074, 0.011))
  addSleeve(hand, materials, false)
  return hand
}

function createSupportHand(materials: HandMaterials): THREE.Group {
  const hand = new THREE.Group()
  hand.name = 'SupportHand'
  box(hand, materials.glove, new THREE.Vector3(-0.026, -0.038, 0), new THREE.Vector3(0.062, 0.044, 0.11))
  FINGERS.forEach(({ radius, length }, index) => {
    const z = (index - 1.5) * 0.025
    const knuckle = new THREE.Vector3(-0.022, -0.026, z)
    const middle = new THREE.Vector3(-0.022 + 0.03 * length, -0.012, z)
    const bend = new THREE.Vector3(0.026 * length, 0.008, z)
    const tip = new THREE.Vector3(0.036 * length, 0.03 * length, z)
    finger(hand, [knuckle, middle, bend, tip], radius, materials.glove)
  })
  segment(hand, new THREE.Vector3(-0.052, -0.025, 0.05), new THREE.Vector3(-0.03, 0.002, 0.034), 0.0098, materials.glove)
  segment(hand, new THREE.Vector3(-0.03, 0.002, 0.034), new THREE.Vector3(-0.016, 0.016, 0.026), 0.0088, materials.glove)
  box(hand, materials.knuckles, new THREE.Vector3(-0.03, -0.052, 0), new THREE.Vector3(0.024, 0.012, 0.096))
  addSleeve(hand, materials, true)
  return hand
}

function compactHand(source: THREE.Group, name: string): THREE.Group {
  const hand = collapseStaticModel(source)
  hand.name = name
  source.traverse((object) => {
    if (object instanceof THREE.Mesh) object.geometry.dispose()
  })
  hand.traverse((object) => {
    if (object instanceof THREE.Mesh) object.frustumCulled = false
  })
  return hand
}

interface HandMaterials {
  glove: THREE.MeshStandardMaterial
  knuckles: THREE.MeshStandardMaterial
  sleeve: THREE.MeshStandardMaterial
  cuff: THREE.MeshStandardMaterial
  watch: THREE.MeshStandardMaterial
}

/** Colore scelto dal giocatore, scurito quanto basta per non bruciarsi sotto la torcia. */
function darkened(hex: number, saturation = 0.8): THREE.Color {
  const color = new THREE.Color(hex)
  const hsl = color.getHSL({ h: 0, s: 0, l: 0 })
  return color.setHSL(hsl.h, hsl.s * saturation, Math.min(hsl.l, MAX_LIGHTNESS))
}

let ripstop: THREE.CanvasTexture | null | undefined

/** Tessuto ripstop della giacca (trama a quadretti con rumore), anche come rilievo. */
function getRipstopTexture(): THREE.CanvasTexture | null {
  if (ripstop !== undefined) return ripstop
  if (typeof document === 'undefined') return (ripstop = null)
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const context = canvas.getContext('2d')
  if (!context) return (ripstop = null)
  context.fillStyle = '#9a9a9a'
  context.fillRect(0, 0, 128, 128)
  for (let index = 0; index < 1800; index += 1) {
    const shade = 120 + Math.floor(Math.random() * 70)
    context.fillStyle = `rgb(${shade},${shade},${shade})`
    context.fillRect(Math.random() * 128, Math.random() * 128, 1, 2)
  }
  context.strokeStyle = 'rgba(60,60,60,0.55)'
  context.lineWidth = 1
  for (let offset = 0; offset <= 128; offset += 16) {
    context.beginPath()
    context.moveTo(offset + 0.5, 0)
    context.lineTo(offset + 0.5, 128)
    context.moveTo(0, offset + 0.5)
    context.lineTo(128, offset + 0.5)
    context.stroke()
  }
  ripstop = new THREE.CanvasTexture(canvas)
  ripstop.wrapS = THREE.RepeatWrapping
  ripstop.wrapT = THREE.RepeatWrapping
  ripstop.repeat.set(3, 6)
  ripstop.colorSpace = THREE.SRGBColorSpace
  return ripstop
}

function createMaterials(gloveColor: number): HandMaterials {
  const fabric = getRipstopTexture()
  const glove = new THREE.MeshStandardMaterial({ name: 'glove', color: darkened(gloveColor), roughness: 0.62, metalness: 0.04 })
  const knuckles = new THREE.MeshStandardMaterial({ name: 'knuckles', color: 0x101113, roughness: 0.82, metalness: 0.08 })
  const sleeve = new THREE.MeshStandardMaterial({ name: 'sleeve', color: 0x323a2f, map: fabric, bumpMap: fabric, bumpScale: 0.6, roughness: 0.97, metalness: 0 })
  const cuff = new THREE.MeshStandardMaterial({ name: 'cuff', color: 0x1b1f1a, roughness: 0.95, metalness: 0 })
  const watch = new THREE.MeshStandardMaterial({ name: 'watch', color: 0x15191a, emissive: 0x1d3a27, emissiveIntensity: 0.35, roughness: 0.45, metalness: 0.35 })
  return { glove, knuckles, sleeve, cuff, watch }
}

/** Distanza fra l'origine della mano di sostegno e la sommità del palmo (che tocca l'arma). */
export const SUPPORT_PALM_TOP = 0.016
/** Mezza profondità della fetta d'arma letta attorno alla presa (m). */
const GRIP_SLICE = 0.03

/**
 * Appoggia la mano di sostegno sotto il paramano dell'arma: legge i vertici dell'arma alla
 * profondità della presa e allinea il palmo al loro fondo, centrato in larghezza. Le posizioni
 * fisse non andavano bene per i modelli glTF (mano 15 cm sotto l'arma). Mani escluse.
 */
export function fitSupportHand(weapon: THREE.Object3D, hand: THREE.Object3D): void {
  weapon.updateMatrixWorld(true)
  const inverse = weapon.matrixWorld.clone().invert()
  const local = new THREE.Matrix4()
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const z = hand.position.z
  let minY = Number.POSITIVE_INFINITY
  let minX = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  const include = (x: number, y: number) => {
    minY = Math.min(minY, y)
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
  }
  const visit = (object: THREE.Object3D): void => {
    if (object.name === 'SupportHand' || object.name === 'TriggerHand') return
    const positions = object instanceof THREE.Mesh ? object.geometry.attributes.position as THREE.BufferAttribute | undefined : undefined
    if (object instanceof THREE.Mesh && positions) {
      local.multiplyMatrices(inverse, object.matrixWorld)
      const index = object.geometry.index
      const count = index ? index.count : positions.count
      for (let face = 0; face + 2 < count; face += 3) {
        for (let corner = 0; corner < 3; corner += 1) corners[corner]!.fromBufferAttribute(positions, index ? index.getX(face + corner) : face + corner).applyMatrix4(local)
        // Punti del triangolo nella fetta e lati che attraversano il piano della presa.
        for (let corner = 0; corner < 3; corner += 1) {
          const a = corners[corner]!
          const b = corners[(corner + 1) % 3]!
          if (Math.abs(a.z - z) <= GRIP_SLICE) include(a.x, a.y)
          if ((a.z - z) * (b.z - z) < 0) {
            const t = (z - a.z) / (b.z - a.z)
            include(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)
          }
        }
      }
    }
    for (const child of object.children) visit(child)
  }
  visit(weapon)
  if (!Number.isFinite(minY)) return
  hand.position.x = (minX + maxX) / 2 - 0.02
  hand.position.y = minY + SUPPORT_PALM_TOP
}

export function createFirstPersonHands(gloveColor: number, pistol: boolean, supportZ: number): FirstPersonHands {
  const materials = createMaterials(gloveColor)
  const triggerHand = compactHand(createTriggerHand(materials), 'TriggerHand')
  triggerHand.position.set(0.025, pistol ? -0.105 : -0.11, pistol ? 0.025 : -0.045)
  const supportHand = compactHand(createSupportHand(materials), 'SupportHand')
  supportHand.position.set(pistol ? -0.04 : -0.025, pistol ? -0.13 : -0.065, pistol ? 0.015 : supportZ)
  if (pistol) {
    supportHand.rotation.set(-0.12, -0.3, -0.18)
    supportHand.scale.setScalar(0.9)
  }
  return { triggerHand, supportHand }
}

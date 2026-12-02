/**
 * Treno del Metromare (sul tipo del CAF MA300 della Roma–Lido): 6 casse intercomunicanti, 108 m,
 * cassa larga 2,83 m e alta 3,55 m, 4 porte doppie per fiancata per cassa, due pantografi monobraccio
 * sulle casse di testa, livrea blu con fascia chiara, senza marchi. Il modello è procedurale e unito
 * per materiale; le porte sono un'unica mesh per lato che scorre. Fari e luci interne emissivi:
 * nessuna luce vera in più (il numero di luci non cambia in partita).
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { TrainLine, TrainState } from './trainSchedule'

const CARS = 6
const RAIL_TOP = 0.28
/** Pavimento sopra il piano del ferro: allineato alle banchine del modello (0,75). */
const FLOOR = 0.5
const BODY_BOTTOM = 0.35
const ROOF = 3.55
const DOORS_PER_SIDE = 4
const DOOR_WIDTH = 1.3

type Part = 'body' | 'stripe' | 'dark' | 'glass' | 'metal' | 'lit' | 'head' | 'tail'

export interface TrainModel {
  group: THREE.Group
  /** Ante delle porte: si allargano lungo X quando si aprono. */
  doorLeaves: THREE.Mesh
}

function add(parts: Map<Part, THREE.BufferGeometry[]>, part: Part, geometry: THREE.BufferGeometry): void {
  const list = parts.get(part) ?? []
  list.push(geometry.index ? geometry.toNonIndexed() : geometry)
  parts.set(part, list)
}

function box(width: number, height: number, depth: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(width, height, depth).translate(x, y, z)
}

/** Treno lungo X, centrato nell'origine, ruote sul piano del ferro (y = 0 del gruppo = piano del ferro). */
export function createTrainModel(line: TrainLine): TrainModel {
  const parts = new Map<Part, THREE.BufferGeometry[]>()
  const leaves: THREE.BufferGeometry[] = []
  const width = line.width
  const carLength = line.length / CARS
  const gap = 0.5
  const half = width / 2
  for (let car = 0; car < CARS; car += 1) {
    const center = -line.length / 2 + carLength * (car + 0.5)
    const length = carLength - gap
    const bodyHeight = ROOF - BODY_BOTTOM
    const head = car === 0 ? -1 : car === CARS - 1 ? 1 : 0
    // Cassa: blu Metromare, fascia chiara bassa, banda scura dei finestrini.
    const bodyLength = head ? length - 1.6 : length
    const bodyCenter = center - head * 0.8
    add(parts, 'body', box(bodyLength, bodyHeight, width, bodyCenter, BODY_BOTTOM + bodyHeight / 2, 0))
    add(parts, 'stripe', box(bodyLength + 0.02, 0.32, width + 0.02, bodyCenter, BODY_BOTTOM + 0.5, 0))
    add(parts, 'dark', box(bodyLength + 0.02, 0.95, width + 0.025, bodyCenter, FLOOR + 1.55, 0))
    // Finestrini illuminati dall'interno, fra una porta e l'altra.
    const doorSpacing = length / DOORS_PER_SIDE
    for (let door = 0; door < DOORS_PER_SIDE; door += 1) {
      const doorX = center - length / 2 + doorSpacing * (door + 0.5)
      for (const side of [-1, 1]) {
        // Vano porta scuro e ante (mesh a parte: scorrono).
        add(parts, 'dark', box(DOOR_WIDTH + 0.12, 2.05, 0.04, doorX, FLOOR + 1.05, side * (half + 0.012)))
        leaves.push(box(DOOR_WIDTH, 1.95, 0.05, doorX, FLOOR + 1.0, side * (half + 0.03)).toNonIndexed())
        if (door < DOORS_PER_SIDE - 1) add(parts, 'lit', box(doorSpacing - DOOR_WIDTH - 0.6, 0.75, 0.03, doorX + doorSpacing / 2, FLOOR + 1.55, side * (half + 0.03)))
      }
    }
    // Tetto con apparecchiature, carrelli, ruote e intercomunicante.
    add(parts, 'metal', box(bodyLength - 1, 0.12, width - 0.4, bodyCenter, ROOF + 0.06, 0))
    add(parts, 'metal', box(3.2, 0.42, 1.5, bodyCenter + (car % 2 ? 3 : -3), ROOF + 0.3, 0))
    for (const end of [-1, 1]) {
      const bogie = center + end * (length / 2 - 2.6)
      add(parts, 'dark', box(2.6, 0.5, width - 0.5, bogie, 0.45, 0))
      for (const axle of [-0.9, 0.9]) for (const side of [-1, 1]) {
        add(parts, 'metal', new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12).rotateX(Math.PI / 2).translate(bogie + axle, 0.42, side * 0.72))
      }
    }
    if (car < CARS - 1) add(parts, 'dark', box(gap + 0.1, 2.6, width - 0.5, center + carLength / 2, FLOOR + 1.3, 0))
    if (head) {
      // Muso: frontale inclinato con il parabrezza scuro, fari bianchi e fanali rossi.
      const tip = center + head * (length / 2)
      const nose = new THREE.BoxGeometry(1.6, bodyHeight, width)
      const position = nose.getAttribute('position')
      for (let index = 0; index < position.count; index += 1) {
        const x = position.getX(index)
        const y = position.getY(index)
        // Le facce esterne in alto rientrano: profilo a cuneo.
        if (x > 0 && y > 0) position.setX(index, x - 0.9 * (y / (bodyHeight / 2)))
      }
      nose.computeVertexNormals()
      if (head < 0) nose.rotateY(Math.PI)
      add(parts, 'body', nose.translate(tip - head * 0.8, BODY_BOTTOM + bodyHeight / 2, 0))
      add(parts, 'glass', box(0.06, 1.15, width - 0.5, tip - head * 0.62, FLOOR + 1.85, 0))
      add(parts, 'stripe', box(0.08, 0.32, width + 0.02, tip - head * 0.02, BODY_BOTTOM + 0.5, 0))
      for (const side of [-1, 1]) {
        add(parts, head > 0 ? 'head' : 'tail', box(0.06, 0.2, 0.36, tip + head * 0.01, FLOOR + 0.55, side * 0.95))
        add(parts, head > 0 ? 'tail' : 'head', box(0.06, 0.12, 0.2, tip + head * 0.01, FLOOR + 0.3, side * 1.15))
      }
      // Pantografo monobraccio sulla cassa di testa.
      const pantoX = center - head * 4
      add(parts, 'metal', box(1.6, 0.18, 1.6, pantoX, ROOF + 0.15, 0))
      const lower = new THREE.BoxGeometry(0.07, 1.6, 0.07).rotateZ(head * 0.9).translate(pantoX + head * 0.6, ROOF + 0.85, 0)
      const upper = new THREE.BoxGeometry(0.06, 1.5, 0.06).rotateZ(-head * 0.9).translate(pantoX + head * 0.6, ROOF + 1.9, 0)
      add(parts, 'metal', lower)
      add(parts, 'metal', upper)
      add(parts, 'metal', box(0.12, 0.06, 1.8, pantoX + head * 0.05, ROOF + 2.45, 0))
    }
  }
  const materials: Record<Part, THREE.Material> = {
    body: new THREE.MeshStandardMaterial({ color: 0x1c4a96, metalness: 0.35, roughness: 0.42 }),
    stripe: new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.3, roughness: 0.45 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x15181c, metalness: 0.4, roughness: 0.55 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0b1116, metalness: 0.8, roughness: 0.08 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x6b7178, metalness: 0.7, roughness: 0.4 }),
    // Interno illuminato visto attraverso i vetri azzurrati.
    lit: new THREE.MeshBasicMaterial({ color: 0x6f8790 }),
    head: new THREE.MeshBasicMaterial({ color: 0xfff6dc }),
    tail: new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
  }
  const group = new THREE.Group()
  group.name = 'train'
  for (const [part, list] of parts) {
    const geometry = mergeGeometries(list, false)
    if (!geometry) continue
    const mesh = new THREE.Mesh(geometry, materials[part])
    mesh.castShadow = part === 'body' || part === 'dark'
    mesh.receiveShadow = part !== 'lit' && part !== 'head' && part !== 'tail'
    group.add(mesh)
  }
  const doorLeaves = new THREE.Mesh(mergeGeometries(leaves, false)!, new THREE.MeshStandardMaterial({ color: 0x2a5aa8, metalness: 0.4, roughness: 0.4 }))
  doorLeaves.name = 'train-doors'
  group.add(doorLeaves)
  group.visible = false
  return { group, doorLeaves }
}

/** Mette il modello nello stato dell'orario: posizione, verso (fari davanti), porte. */
export function poseTrain(model: TrainModel, state: TrainState | null): void {
  if (!state) {
    model.group.visible = false
    return
  }
  model.group.visible = true
  model.group.position.set(state.center, RAIL_TOP, state.track.z)
  // Il modello ha i fari sul lato +X: per i treni verso −X si gira.
  model.group.rotation.y = state.track.direction > 0 ? 0 : Math.PI
  // Porte aperte: spariscono le ante e resta il vano scuro.
  model.doorLeaves.visible = state.doors < 0.5
}

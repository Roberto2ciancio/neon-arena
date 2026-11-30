import { isOutsideFootprint } from './orientation'
import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createCorrugatedContainerGeometry, createDamagedWallGeometry, createJerseyBarrierGeometry, createPropGeometry, createSandbagGeometry, createStoneBlockGeometry, createTentGeometry, DEBRIS_KINDS, kitTransform, placeDebris, PROP_KINDS } from './worldKit'
import { MAPS } from './maps'
import { getMapUnderground } from './mapGeometry'

const triangles = (geometry: THREE.BufferGeometry) => (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3

function expectUnitBox(geometry: THREE.BufferGeometry): THREE.Box3 {
  geometry.computeBoundingBox()
  const box = geometry.boundingBox!
  expect(box.min.x).toBeGreaterThanOrEqual(-0.5 - 1e-6)
  expect(box.max.x).toBeLessThanOrEqual(0.5 + 1e-6)
  expect(box.min.z).toBeGreaterThanOrEqual(-0.5 - 1e-6)
  expect(box.max.z).toBeLessThanOrEqual(0.5 + 1e-6)
  expect(box.min.y).toBeCloseTo(0, 5)
  expect(box.max.y).toBeLessThanOrEqual(1 + 1e-6)
  return box
}

describe('kit del mondo: pezzi unitari', () => {
  it('barriera new jersey: base larga, cima stretta, leggera', () => {
    const geometry = createJerseyBarrierGeometry()
    const box = expectUnitBox(geometry)
    expect(box.max.y).toBeCloseTo(1, 5)
    expect(triangles(geometry)).toBeLessThan(600)
    const position = geometry.getAttribute('position')
    let topWidth = 0
    for (let index = 0; index < position.count; index += 1) if (position.getY(index) > 0.99) topWidth = Math.max(topWidth, Math.abs(position.getZ(index)))
    expect(topWidth).toBeLessThan(0.25)
  })

  it('muro danneggiato: cima frastagliata ma mai più di 0,1 sotto la collisione', () => {
    for (const seed of [1, 7, 42]) {
      const geometry = createDamagedWallGeometry(seed)
      expectUnitBox(geometry)
      expect(triangles(geometry)).toBeLessThan(600)
      const position = geometry.getAttribute('position')
      const tops: number[] = []
      for (let index = 0; index < position.count; index += 1) if (position.getY(index) > 0.5) tops.push(position.getY(index))
      expect(Math.min(...tops)).toBeGreaterThanOrEqual(0.9)
      expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(0.03)
    }
  })

  it('container a lamiera ondulata dentro il cubo unitario', () => {
    const geometry = createCorrugatedContainerGeometry()
    const box = expectUnitBox(geometry)
    expect(box.max.y).toBeCloseTo(1, 5)
    expect(triangles(geometry)).toBeLessThan(600)
  })

  it('i pezzi lunghi lungo z vengono ruotati invece di essere stirati', () => {
    const transform = new THREE.Object3D()
    kitTransform(transform, { x: 3, z: -2, width: 0.4, height: 1.2, depth: 4 })
    expect(transform.rotation.y).toBeCloseTo(Math.PI / 2, 5)
    expect(transform.scale.x).toBeCloseTo(4, 5)
    expect(transform.scale.z).toBeCloseTo(0.4, 5)
    expect(transform.position.toArray()).toEqual([3, 0, -2])
    transform.updateMatrix()
    const corner = new THREE.Vector3(0.5, 1, 0.5).applyMatrix4(transform.matrix)
    expect(Math.abs(corner.x - 3)).toBeCloseTo(0.2, 5)
    expect(Math.abs(corner.z + 2)).toBeCloseTo(2, 5)
    expect(corner.y).toBeCloseTo(1.2, 5)
    kitTransform(transform, { x: 0, z: 0, width: 5, height: 1, depth: 0.5 })
    expect(transform.rotation.y).toBe(0)
    expect(transform.scale.toArray()).toEqual([5, 1, 0.5])
  })
})

describe('kit del mondo: detriti', () => {
  const near = (a: { x: number; z: number }, b: { x: number; z: number }, distance: number) => Math.hypot(a.x - b.x, a.z - b.z) < distance

  it('mai sopra postazioni, porte, spawn, estrazione e generatore', () => {
    for (const map of MAPS) {
      const debris = placeDebris(map, 1)
      expect(debris.length).toBeGreaterThan(map.arenaLimit)
      expect(debris.length).toBeLessThanOrEqual(map.arenaLimit * 3)
      const keepClear = [...map.stations, ...map.doors, map.playerSpawn, map.extraction, ...(map.generator ? [map.generator] : [])]
      for (const piece of debris) for (const spot of keepClear) expect(near(piece, spot, 1.5)).toBe(false)
    }
  })

  it('mai dentro ostacoli, edifici o aperture del sottosuolo, e sempre dentro l’arena', () => {
    for (const map of MAPS) {
      const openings = getMapUnderground(map).openings
      for (const piece of placeDebris(map, 1)) {
        expect(Math.abs(piece.x)).toBeLessThan(map.arenaLimit - 0.5)
        expect(Math.abs(piece.z)).toBeLessThan(map.arenaLimit - 0.5)
        for (const box of [...map.obstacles, ...map.buildings]) {
          const inside = !isOutsideFootprint(box, piece.x, piece.z, 0.3)
          expect(inside, `${map.id}: ${piece.kind} dentro ${box.id}`).toBe(false)
        }
        for (const opening of openings) {
          const inside = piece.x > opening.minX - 0.8 && piece.x < opening.maxX + 0.8 && piece.z > opening.minZ - 0.8 && piece.z < opening.maxZ + 0.8
          expect(inside).toBe(false)
        }
      }
    }
  })

  it('è deterministico e usa tutti i tipi di detrito', () => {
    const a = placeDebris(MAPS[0], 3)
    expect(placeDebris(MAPS[0], 3)).toEqual(a)
    expect(new Set(a.map((piece) => piece.kind))).toEqual(new Set(DEBRIS_KINDS))
  })
})

describe('kit del mondo: ospedale e quarantena', () => {
  it('tenda, sacchi di sabbia e blocchi di marmo nel cubo unitario e leggeri', () => {
    for (const geometry of [createTentGeometry(), createSandbagGeometry(), createStoneBlockGeometry()]) {
      const box = expectUnitBox(geometry)
      expect(box.max.y).toBeGreaterThan(0.95)
      expect(triangles(geometry)).toBeLessThan(800)
    }
  })

  it('oggetti di scena a misura reale, bassi e leggeri', () => {
    for (const kind of PROP_KINDS.filter((candidate) => candidate !== 'cable-cabin')) {
      const geometry = createPropGeometry(kind)
      geometry.computeBoundingBox()
      const box = geometry.boundingBox!
      expect(box.min.y).toBeGreaterThanOrEqual(-1e-6)
      expect(box.max.y).toBeLessThanOrEqual(1.9)
      expect(box.max.y).toBeGreaterThan(0.4)
      expect(Math.max(box.max.x - box.min.x, box.max.z - box.min.z)).toBeLessThan(2.3)
      expect(triangles(geometry)).toBeLessThan(1500)
    }
  })

  it('la cabina della funivia è grande abbastanza per due persone, appesa al suo cavo', () => {
    const geometry = createPropGeometry('cable-cabin')
    geometry.computeBoundingBox()
    const box = geometry.boundingBox!
    expect(box.min.y).toBeGreaterThanOrEqual(-1e-6)
    expect(box.max.y).toBeGreaterThan(2.4)
    expect(box.max.y).toBeLessThan(4)
    expect(triangles(geometry)).toBeLessThan(1500)
  })

  it('il borgo ha carro, croce, panca e legnaia', () => {
    expect(PROP_KINDS).toEqual(expect.arrayContaining(['cart', 'cross', 'bench', 'woodpile', 'cable-cabin']))
  })
})

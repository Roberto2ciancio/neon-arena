import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import type { CollisionObstacle } from './collision'
import { raycastObstacles, resolveCircleCollisions } from './collision'
import { markSolidsChanged, querySolids, setSolidGridEnabled } from './solidGrid'
import { getCeilingHeight, getGroundHeight, resolveBodyCollisions } from './world'

/** Generatore deterministico: i casi casuali sono sempre gli stessi. */
function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

function randomSolids(random: () => number, count: number): CollisionObstacle[] {
  const solids: CollisionObstacle[] = []
  for (let index = 0; index < count; index += 1) {
    const huge = random() < 0.05
    const width = huge ? 20 + random() * 40 : 0.3 + random() * 6
    const depth = huge ? 20 + random() * 40 : 0.3 + random() * 6
    const x = (random() - 0.5) * 90
    const z = (random() - 0.5) * 90
    const y = random() < 0.2 ? -4 + random() * 10 : 0
    solids.push({ id: `s${index}`, box: new THREE.Box3(new THREE.Vector3(x - width / 2, y, z - depth / 2), new THREE.Vector3(x + width / 2, y + 0.3 + random() * 4, z + depth / 2)) })
  }
  return solids
}

function bruteForce(solids: readonly CollisionObstacle[], minX: number, minZ: number, maxX: number, maxZ: number): CollisionObstacle[] {
  return solids.filter(({ box }) => box.max.x >= minX && box.min.x <= maxX && box.max.z >= minZ && box.min.z <= maxZ)
}

describe('griglia spaziale dei solidi', () => {
  it('trova tutti i solidi che toccano il rettangolo, in ordine e senza doppioni', () => {
    const random = seeded(7)
    const solids = randomSolids(random, 300)
    for (let query = 0; query < 500; query += 1) {
      const x = (random() - 0.5) * 110
      const z = (random() - 0.5) * 110
      const size = random() * 12
      const found = querySolids(solids, x, z, x + size, z + size)
      for (const expected of bruteForce(solids, x, z, x + size, z + size)) expect(found).toContain(expected)
      expect(new Set(found).size).toBe(found.length)
      const indexes = found.map((solid) => solids.indexOf(solid))
      expect([...indexes].sort((a, b) => a - b)).toEqual(indexes)
    }
  })

  it('non crea array nuovi a ogni richiesta (niente lavoro per il garbage collector)', () => {
    const solids = randomSolids(seeded(5), 100)
    const first = querySolids(solids, 0, 0, 3, 3)
    const second = querySolids(solids, -20, -20, -17, -17)
    expect(second).toBe(first)
    expect([...second]).toEqual(bruteForce(solids, -20, -20, -17, -17).filter((solid) => second.includes(solid)))
  })

  it('si aggiorna quando la lista cambia (porta aggiunta, porta tolta)', () => {
    const solids = randomSolids(seeded(3), 50)
    const door: CollisionObstacle = { id: 'door', box: new THREE.Box3(new THREE.Vector3(100, 0, 100), new THREE.Vector3(101, 3, 101)) }
    expect(querySolids(solids, 99, 99, 102, 102)).not.toContain(door)
    solids.push(door)
    expect(querySolids(solids, 99, 99, 102, 102)).toContain(door)
    const other: CollisionObstacle = { id: 'other', box: new THREE.Box3(new THREE.Vector3(-100, 0, -100), new THREE.Vector3(-99, 3, -99)) }
    solids.splice(solids.indexOf(door), 1)
    solids.push(other)
    markSolidsChanged(solids)
    expect(querySolids(solids, 99, 99, 102, 102)).not.toContain(door)
    expect(querySolids(solids, -101, -101, -98, -98)).toContain(other)
  })

  it('le funzioni di collisione danno gli stessi risultati della scansione completa', () => {
    const random = seeded(11)
    const solids = randomSolids(random, 250)
    const brute = <T>(compute: () => T): T => {
      setSolidGridEnabled(false)
      try {
        return compute()
      } finally {
        setSolidGridEnabled(true)
      }
    }
    for (let index = 0; index < 1000; index += 1) {
      const x = (random() - 0.5) * 95
      const z = (random() - 0.5) * 95
      const y = random() < 0.7 ? 0 : random() * 6 - 3
      const radius = 0.3 + random() * 0.6
      expect(resolveBodyCollisions(new THREE.Vector3(x, y, z), radius, 1.8, solids)).toEqual(brute(() => resolveBodyCollisions(new THREE.Vector3(x, y, z), radius, 1.8, solids)))
      expect(resolveCircleCollisions(new THREE.Vector3(x, 0, z), radius, solids)).toEqual(brute(() => resolveCircleCollisions(new THREE.Vector3(x, 0, z), radius, solids)))
      expect(getGroundHeight(x, z, y, radius, solids)).toBe(brute(() => getGroundHeight(x, z, y, radius, solids)))
      expect(getCeilingHeight(x, z, y, radius, solids)).toBe(brute(() => getCeilingHeight(x, z, y, radius, solids)))
      const direction = new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.2, random() - 0.5).normalize()
      const origin = new THREE.Vector3(x, y + 1.5, z)
      const distance = 2 + random() * 60
      expect(raycastObstacles(origin, direction, distance, solids)).toBe(brute(() => raycastObstacles(origin, direction, distance, solids)))
    }
  })
})

import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createCorrugatedContainerGeometry, createDamagedWallGeometry, createJerseyBarrierGeometry, kitTransform } from './worldKit'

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

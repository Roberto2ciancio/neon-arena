import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { collapseStaticModel, fitModelToBox } from './environmentAssets'

describe('normalizzazione dei modelli ambientali', () => {
  it('adatta il modello alle collisioni e appoggia la base a terra', () => {
    const bounds = new THREE.Box3(new THREE.Vector3(-1, -0.5, -2), new THREE.Vector3(1, 1.5, 2))
    const fit = fitModelToBox(bounds, new THREE.Vector3(4, 1, 8))
    expect(fit.scale.toArray()).toEqual([2, 0.5, 2])
    fit.position.toArray().forEach((value, index) => expect(value).toBeCloseTo([0, 0.25, 0][index]!))
  })

  it('unisce le parti statiche con lo stesso materiale senza perdere le trasformazioni', () => {
    const source = new THREE.Group()
    const material = new THREE.MeshStandardMaterial()
    const first = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material)
    const second = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material)
    first.position.x = -1
    second.position.x = 1
    source.add(first, second)
    const collapsed = collapseStaticModel(source)
    expect(collapsed.children).toHaveLength(1)
    const bounds = new THREE.Box3().setFromObject(collapsed)
    expect(bounds.min.x).toBe(-1.5)
    expect(bounds.max.x).toBe(1.5)
  })
})

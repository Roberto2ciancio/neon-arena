import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { disposeGeometry, markSharedAssetResources } from './assetResources'
import { disposeObject } from './equipmentModels'

describe('risorse condivise degli asset locali', () => {
  it('non smaltisce geometrie e texture ancora usate dagli altri cloni', () => {
    const texture = new THREE.Texture()
    const material = new THREE.MeshStandardMaterial({ map: texture })
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material)
    markSharedAssetResources(mesh)
    const geometryDispose = vi.spyOn(mesh.geometry, 'dispose')
    const textureDispose = vi.spyOn(texture, 'dispose')
    const materialDispose = vi.spyOn(material, 'dispose')

    disposeObject(mesh)
    disposeGeometry(mesh.geometry)

    expect(geometryDispose).not.toHaveBeenCalled()
    expect(textureDispose).not.toHaveBeenCalled()
    expect(materialDispose).toHaveBeenCalledOnce()
  })

  it('mantiene lo smaltimento delle geometrie procedurali temporanee', () => {
    const geometry = new THREE.BoxGeometry()
    const dispose = vi.spyOn(geometry, 'dispose')
    disposeGeometry(geometry)
    expect(dispose).toHaveBeenCalledOnce()
  })
})

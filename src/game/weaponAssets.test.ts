import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { fitWeaponModel, weaponAssetKindFor } from './weaponAssets'

describe('modelli realistici delle armi', () => {
  it('assegna geometrie diverse alle categorie senza sostituire le armi speciali', () => {
    expect(weaponAssetKindFor('assault')).toBe('rifle')
    expect(weaponAssetKindFor('smg')).toBe('rifle')
    expect(weaponAssetKindFor('pistol')).toBe('pistol')
    expect(weaponAssetKindFor('machine-pistol')).toBe('pistol')
    expect(weaponAssetKindFor('shotgun')).toBe('shotgun')
    expect(weaponAssetKindFor('sniper')).toBe('sniper')
    expect(weaponAssetKindFor('lmg')).toBe('lmg')
    expect(weaponAssetKindFor('launcher')).toBeNull()
  })

  it('normalizza lunghezza e asse della canna dopo la rotazione verso -Z', () => {
    const bounds = new THREE.Box3(new THREE.Vector3(-0.04, 0, -0.45), new THREE.Vector3(0.04, 0.25, 0.45))
    const fit = fitWeaponModel(bounds, new THREE.Vector3(0.01, 0.16, 0.45), 1.35, -0.23)
    expect(fit.scale).toBe(1.5)
    expect(fit.position.toArray()).toEqual([0.015, 0.035 - 0.24, -0.23])

    const transformedBore = new THREE.Vector3(0.01, 0.16, 0.45)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
      .multiplyScalar(fit.scale)
      .add(fit.position)
    expect(transformedBore.x).toBeCloseTo(0)
    expect(transformedBore.y).toBeCloseTo(0.035)
    expect(transformedBore.z).toBeCloseTo(-0.905)
  })
})

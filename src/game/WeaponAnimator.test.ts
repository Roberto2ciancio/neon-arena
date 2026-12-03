import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { WeaponAnimator } from './WeaponAnimator'
import type { WeaponPoseInput } from './WeaponAnimator'
import { adsOffset } from './weaponSights'

const POSE: WeaponPoseInput = { aiming: true, sprinting: false, sliding: false, crouchAmount: 0, bob: 0, strafe: 0, reloadProgress: -1, recoil: 0, landingKick: 0, airborne: false, reducedMotion: true }

describe('posa di mira', () => {
  it('in mira porta il punto di mira dell’arma al centro, alla distanza dell’occhio', () => {
    const animator = new WeaponAnimator()
    const group = new THREE.Group()
    const sight = new THREE.Vector3(0, 0.23, -0.02)
    for (let frame = 0; frame < 120; frame += 1) animator.apply(group, 1 / 60, { ...POSE, sight, eyeRelief: 0.17 })
    const expected = adsOffset(sight, 0.17)
    expect(group.position.x).toBeCloseTo(expected.x, 2)
    expect(group.position.y).toBeCloseTo(expected.y, 2)
    expect(group.position.z).toBeCloseTo(expected.z, 2)
  })

  it('armi diverse finiscono in posizioni diverse: ognuna allinea il suo mirino', () => {
    const low = new THREE.Group()
    const high = new THREE.Group()
    const a = new WeaponAnimator()
    const b = new WeaponAnimator()
    for (let frame = 0; frame < 120; frame += 1) {
      a.apply(low, 1 / 60, { ...POSE, sight: new THREE.Vector3(0, 0.12, 0), eyeRelief: 0.3 })
      b.apply(high, 1 / 60, { ...POSE, sight: new THREE.Vector3(0, 0.25, -0.2), eyeRelief: 0.2 })
    }
    expect(low.position.y - high.position.y).toBeCloseTo(0.13, 2)
  })
})

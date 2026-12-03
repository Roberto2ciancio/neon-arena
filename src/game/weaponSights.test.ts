import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { AttachmentSelection } from './attachments'
import { createViewWeapon } from './weaponModels'
import { WEAPONS } from './weapons'
import type { WeaponId } from './weapons'
import { adsOffset } from './weaponSights'

// Armi di ogni categoria (modelli procedurali: i GLB non si caricano nei test) con ogni ottica.
const CASES: [WeaponId, AttachmentSelection][] = [
  ['ar-07', {}], ['ar-07', { optic: 'red-dot' }], ['ar-07', { optic: 'holo' }], ['ar-07', { optic: 'scope-4x' }],
  ['smg-9', {}], ['smg-9', { optic: 'red-dot' }], ['sg-6', {}], ['sg-6', { optic: 'holo' }],
  ['lmg-75', { optic: 'red-dot' }], ['sr-50', {}], ['p-12', {}], ['r-44', {}],
]

/** Occhio in mira: il punto di mira davanti, alla distanza dell'occhio, nello spazio del modello. */
function eyeOf(sight: THREE.Vector3, relief: number): THREE.Vector3 {
  return sight.clone().add(new THREE.Vector3(0, 0, relief))
}

describe('mirini in mira', () => {
  for (const [id, attachments] of CASES) {
    const label = `${id} ${attachments.optic ?? 'mire metalliche'}`
    it(`${label}: la linea di mira è libera e il reticolo ci sta sopra`, () => {
      const model = createViewWeapon(WEAPONS[id], attachments, { hands: false })
      expect(model.sight, 'punto di mira').toBeDefined()
      expect(model.eyeRelief).toBeGreaterThan(0.05)
      model.group.updateMatrixWorld(true)
      const eye = eyeOf(model.sight!, model.eyeRelief!)
      const ray = new THREE.Raycaster(eye, new THREE.Vector3(0, 0, -1), 0, 4)
      const blockers = ray.intersectObject(model.group, true).filter((hit) => hit.object !== model.flash && !hit.object.userData.sightClear)
      expect(blockers.map((hit) => hit.object.name || hit.object.type), 'pezzi che coprono la linea di mira').toEqual([])
      // Un elemento di mira (reticolo, punto o mirino anteriore) cade sulla linea, entro 4 mm.
      let aligned = false
      model.group.traverse((object) => {
        if (!object.userData.sightMark) return
        const point = object.getWorldPosition(new THREE.Vector3())
        if (Math.hypot(point.x - eye.x, point.y - eye.y) < 0.004 && point.z < eye.z) aligned = true
      })
      expect(aligned, 'elemento di mira sulla linea').toBe(true)
    })
  }

  it('la posa di mira porta il punto di mira al centro dello schermo, davanti all’occhio', () => {
    const sight = new THREE.Vector3(0.01, 0.21, -0.02)
    const offset = adsOffset(sight, 0.18)
    const onScreen = sight.clone().add(offset)
    expect(onScreen.x).toBeCloseTo(0, 6)
    expect(onScreen.y).toBeCloseTo(0, 6)
    expect(onScreen.z).toBeCloseTo(-0.18, 6)
  })
})

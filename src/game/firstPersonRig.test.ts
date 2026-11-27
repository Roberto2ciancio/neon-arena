import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createFirstPersonHands, fitSupportHand, SUPPORT_PALM_TOP } from './firstPersonRig'

function parts(hand: THREE.Group): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] {
  return hand.children.filter((child): child is THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> => child instanceof THREE.Mesh)
}

function triangles(hand: THREE.Group): number {
  return parts(hand).reduce((total, mesh) => total + (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position!.count) / 3, 0)
}

describe('rig delle mani in prima persona', () => {
  it('ancora le mani alle due prese senza proporzioni gigantesche', () => {
    const hands = createFirstPersonHands(0x242724, false, -0.48)
    expect(hands.triggerHand.position.toArray()).toEqual([0.025, -0.11, -0.045])
    expect(hands.supportHand.position.toArray()).toEqual([-0.025, -0.065, -0.48])
    expect(hands.triggerHand.children.every((child) => child instanceof THREE.Mesh)).toBe(true)
  })

  it('usa una presa ravvicinata per la pistola', () => {
    const hands = createFirstPersonHands(0x242724, true, -0.6)
    expect(hands.supportHand.position.z).toBe(0.015)
    expect(hands.supportHand.scale.x).toBe(0.9)
  })

  it('giacca e guanti scuri e realistici, non grigio manichino: polsino, nocche rinforzate, orologio', () => {
    const hands = createFirstPersonHands(0x242724, false, -0.48)
    const names = (hand: THREE.Group) => parts(hand).map((mesh) => mesh.material.name).sort()
    expect(names(hands.triggerHand)).toEqual(['cuff', 'glove', 'knuckles', 'sleeve'])
    expect(names(hands.supportHand)).toEqual(['cuff', 'glove', 'knuckles', 'sleeve', 'watch'])
    for (const mesh of [...parts(hands.triggerHand), ...parts(hands.supportHand)]) {
      const hsl = mesh.material.color.getHSL({ h: 0, s: 0, l: 0 })
      // Sotto la torcia a pochi centimetri un albedo chiaro diventa bianco: tutto resta scuro.
      expect(hsl.l).toBeLessThan(0.18)
    }
    // Pochi pezzi e pochi triangoli: le mani sono sempre a schermo.
    for (const hand of [hands.triggerHand, hands.supportHand]) {
      expect(hand.children.length).toBeLessThanOrEqual(5)
      expect(triangles(hand)).toBeLessThan(8000)
    }
  })
})

describe('presa della mano di sostegno adattata all’arma', () => {
  it('appoggia la mano sotto il paramano alla profondità della presa, centrata sull’arma', () => {
    const weapon = new THREE.Group()
    // Paramano: da y 0,08 a 0,16, largo 8 cm, fra z -0,7 e -0,3; calcio più in basso dietro.
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.4), new THREE.MeshStandardMaterial())
    handguard.position.set(0.01, 0.12, -0.5)
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.2), new THREE.MeshStandardMaterial())
    stock.position.set(0, -0.1, 0.1)
    weapon.add(handguard, stock)
    const hands = createFirstPersonHands(0x242724, false, -0.5)
    weapon.add(hands.supportHand)
    fitSupportHand(weapon, hands.supportHand)
    // La sommità del palmo (0,016 sopra l'origine... sotto di 1,6 cm) tocca il fondo del paramano.
    expect(hands.supportHand.position.y).toBeCloseTo(0.08 + SUPPORT_PALM_TOP, 3)
    expect(hands.supportHand.position.x).toBeCloseTo(0.01 - 0.02, 3)
    expect(hands.supportHand.position.z).toBe(-0.5)
  })

  it('senza geometria alla profondità della presa lascia la mano dov’è', () => {
    const weapon = new THREE.Group()
    const hands = createFirstPersonHands(0x242724, false, -0.5)
    weapon.add(hands.supportHand)
    fitSupportHand(weapon, hands.supportHand)
    expect(hands.supportHand.position.toArray()).toEqual([-0.025, -0.065, -0.5])
  })
})

import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { getAnimationStep, hideProceduralDetails, selectRealisticClip, updateRealisticEnemyMixer } from './realisticEnemies'
import type { EnemyModel } from './models'

describe('animazioni dello zombie realistico', () => {
  it('prioritizza comparsa, attacco e colpo sul movimento', () => {
    expect(selectRealisticClip({ spawnTimer: 0.2, attackAnim: 1, hitFlash: 1, moving: true, running: true })).toBe('SPAWN')
    expect(selectRealisticClip({ spawnTimer: 0, attackAnim: 1, hitFlash: 1, moving: true, running: true })).toBe('ATK')
    expect(selectRealisticClip({ spawnTimer: 0, attackAnim: 0, hitFlash: 1, moving: true, running: true })).toBe('HIT')
  })

  it('distingue idle, camminata e corsa', () => {
    expect(selectRealisticClip({ spawnTimer: 0, attackAnim: 0, hitFlash: 0, moving: false, running: false })).toBe('IDLE')
    expect(selectRealisticClip({ spawnTimer: 0, attackAnim: 0, hitFlash: 0, moving: true, running: false })).toBe('WALK')
    expect(selectRealisticClip({ spawnTimer: 0, attackAnim: 0, hitFlash: 0, moving: true, running: true })).toBe('RUN')
  })
})

describe('animazioni a frequenza ridotta con la distanza', () => {
  it('piena frequenza da vicino e in vista, metà a media distanza, un quarto lontano o fuori schermo', () => {
    expect(getAnimationStep(5, true)).toBe(1)
    expect(getAnimationStep(11.9, true)).toBe(1)
    expect(getAnimationStep(20, true)).toBe(2)
    expect(getAnimationStep(35, true)).toBe(4)
    expect(getAnimationStep(5, false)).toBe(4)
  })

  it('accumula il tempo dei frame saltati: nessuna animazione rallenta', () => {
    const updates: number[] = []
    const source = new THREE.MeshStandardMaterial()
    const model = { group: new THREE.Group(), body: { material: source } } as unknown as EnemyModel
    model.group.userData.realisticZombie = { mixer: { update: (delta: number) => updates.push(delta) }, actions: {}, current: null, materials: [], sourceMaterial: source, pending: 0, tick: 0 }
    for (let frame = 0; frame < 8; frame += 1) updateRealisticEnemyMixer(model, 0.016, 4)
    expect(updates).toHaveLength(2)
    expect(updates[0]! + updates[1]!).toBeCloseTo(0.128, 6)
    updates.length = 0
    for (let frame = 0; frame < 3; frame += 1) updateRealisticEnemyMixer(model, 0.016, 1)
    expect(updates).toHaveLength(3)
  })
})

describe('modello realistico senza resti del modello a primitive', () => {
  it('nasconde i dettagli attaccati alle parti nascoste (occhi, ferite, denti) ma non il punto debole', () => {
    const part = () => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshStandardMaterial()))
      return mesh
    }
    const model = { group: new THREE.Group(), body: part(), head: part(), leftArm: part(), rightArm: part(), leftLeg: part(), rightLeg: part(), weakPoint: new THREE.Mesh(), details: [], height: 1.8 } as unknown as EnemyModel
    hideProceduralDetails(model)
    for (const key of ['body', 'head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'] as const) {
      expect(model[key].visible).toBe(true)
      expect(model[key].children.every((child) => !child.visible)).toBe(true)
    }
    expect(model.weakPoint.visible).toBe(true)
  })
})

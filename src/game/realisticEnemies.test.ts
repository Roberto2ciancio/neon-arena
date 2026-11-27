import { describe, expect, it } from 'vitest'
import { selectRealisticClip } from './realisticEnemies'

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

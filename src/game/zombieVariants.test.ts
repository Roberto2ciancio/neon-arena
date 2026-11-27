import { describe, expect, it } from 'vitest'
import type { EnemyKind } from './types'
import { ZOMBIE_VARIANTS } from './zombieVariants'

const kinds: EnemyKind[] = ['walker', 'runner', 'armored', 'brute', 'tyrant', 'crawler', 'spitter', 'screamer', 'leaper', 'bloater', 'stalker', 'shielder']

describe('design dei tipi di zombie', () => {
  it('ha una variante completa per ogni tipo', () => {
    for (const kind of kinds) {
      const variant = ZOMBIE_VARIANTS[kind]
      expect(variant).toBeDefined()
      expect(variant.width).toBeGreaterThan(0)
      expect(variant.depth).toBeGreaterThan(0)
    }
  })

  it('non si limita a ricolorare lo stesso modello', () => {
    const silhouettes = kinds.map((kind) => `${ZOMBIE_VARIANTS[kind].width}:${ZOMBIE_VARIANTS[kind].depth}:${ZOMBIE_VARIANTS[kind].posture}`)
    expect(new Set(silhouettes).size).toBeGreaterThanOrEqual(10)
    expect(new Set(kinds.map((kind) => ZOMBIE_VARIANTS[kind].accessory)).size).toBeGreaterThanOrEqual(10)
  })
})

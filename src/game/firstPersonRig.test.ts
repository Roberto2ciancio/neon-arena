import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { createFirstPersonHands } from './firstPersonRig'

describe('rig delle mani in prima persona', () => {
  it('ancora le mani alle due prese senza proporzioni gigantesche', () => {
    const hands = createFirstPersonHands(0x242724, false, -0.48)
    expect(hands.triggerHand.position.toArray()).toEqual([0.025, -0.11, -0.045])
    expect(hands.supportHand.position.toArray()).toEqual([-0.025, -0.065, -0.48])
    expect(hands.triggerHand.children).toHaveLength(2)
    expect(hands.supportHand.children).toHaveLength(2)
    expect(hands.triggerHand.children.every((child) => child instanceof THREE.Mesh)).toBe(true)
  })

  it('usa una presa ravvicinata per la pistola', () => {
    const hands = createFirstPersonHands(0x242724, true, -0.6)
    expect(hands.supportHand.position.z).toBe(0.015)
    expect(hands.supportHand.scale.x).toBe(0.9)
  })
})

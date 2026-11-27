import { describe, expect, it } from 'vitest'
import { FollowLights } from './followLights'

const source = (x: number, color: number) => ({ position: { x, y: 4, z: 0 }, color, intensity: 30, distance: 17, decay: 1.5 })

describe('luci che seguono il giocatore', () => {
  it('si accendono con dissolvenza sulle sorgenti più vicine e cambiano quando ci si sposta', () => {
    const follow = new FollowLights(4)
    follow.setSources([source(0, 0xff0000), source(5, 0x00ff00), source(100, 0x0000ff)])
    follow.setCount(2)
    expect(follow.lights.map((light) => light.visible)).toEqual([true, true, false, false])
    for (let step = 0; step < 20; step += 1) follow.update({ x: 1, y: 1.7, z: 0 }, 0.05)
    expect(follow.lights.slice(0, 2).map((light) => light.position.x).sort((a, b) => a - b)).toEqual([0, 5])
    expect(follow.lights[0]!.intensity).toBeCloseTo(30)
    // Ci si sposta lontano: una luce si spegne e si riaccende sulla sorgente lontana.
    for (let step = 0; step < 40; step += 1) follow.update({ x: 98, y: 1.7, z: 0 }, 0.05)
    const lit = follow.lights.slice(0, 2).filter((light) => light.intensity > 0)
    expect(lit.map((light) => light.position.x)).toContain(100)
    expect(follow.lights.every((light) => light.intensity <= 30 + 1e-6)).toBe(true)
  })

  it('la mappa nuova spegne tutto e il numero di luci non cambia mai', () => {
    const follow = new FollowLights(4)
    follow.setSources([source(0, 0xffffff)])
    follow.setCount(2)
    follow.update({ x: 0, y: 1.7, z: 0 }, 0.5)
    follow.setSources([])
    follow.update({ x: 0, y: 1.7, z: 0 }, 0.5)
    expect(follow.lights).toHaveLength(4)
    expect(follow.lights.every((light) => light.intensity === 0)).toBe(true)
  })
})

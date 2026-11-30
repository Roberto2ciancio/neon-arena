import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MAPS } from './maps'
import { createOvercastSky, createRuinedSkyline, SKYLINE_LIT_ATTRIBUTE } from './ruinedSkyline'
import { HORROR_LIGHTING } from './horrorLighting'

describe('skyline in rovina', () => {
  it('è una sola mesh, leggera, tutta fuori dall’arena', () => {
    for (const map of MAPS) {
      const skyline = createRuinedSkyline(map)
      expect(skyline).toBeInstanceOf(THREE.Mesh)
      const geometry = skyline.geometry
      const triangles = (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3
      expect(triangles).toBeLessThan(20000)
      const position = geometry.getAttribute('position')
      let nearest = Infinity
      for (let index = 0; index < position.count; index += 1) nearest = Math.min(nearest, Math.hypot(position.getX(index), position.getZ(index)))
      expect(nearest).toBeGreaterThan(map.arenaLimit + 40)
    }
  })

  it('quasi tutte le finestre sono spente', () => {
    const geometry = createRuinedSkyline(MAPS[0]).geometry
    const lit = geometry.getAttribute(SKYLINE_LIT_ATTRIBUTE)
    let on = 0
    let windows = 0
    for (let index = 0; index < lit.count; index += 1) {
      const value = lit.getX(index)
      if (value < 0) continue
      windows += 1
      if (value > 0) on += 1
    }
    expect(windows).toBeGreaterThan(0)
    expect(on / windows).toBeLessThanOrEqual(0.08)
  })

  it('i tetti sono spezzati: gli edifici non finiscono tutti piatti', () => {
    const geometry = createRuinedSkyline(MAPS[0]).geometry
    const position = geometry.getAttribute('position')
    const tops = new Set<number>()
    for (let index = 0; index < position.count; index += 1) tops.add(Math.round(position.getY(index) * 10))
    expect(tops.size).toBeGreaterThan(60)
  })

  it('è deterministico per mappa', () => {
    const a = createRuinedSkyline(MAPS[1]).geometry.getAttribute('position')
    const b = createRuinedSkyline(MAPS[1]).geometry.getAttribute('position')
    expect(Array.from(a.array as Float32Array).slice(0, 300)).toEqual(Array.from(b.array as Float32Array).slice(0, 300))
  })
})

describe('orizzonte di montagna', () => {
  it('Borgo Cava ha creste chiuse tutto attorno e nessuna finestra', () => {
    const map = MAPS.find((candidate) => candidate.id === 'borgo-cava')!
    const geometry = createRuinedSkyline(map).geometry
    const lit = geometry.getAttribute(SKYLINE_LIT_ATTRIBUTE)
    expect(Array.from(lit.array as Float32Array).every((value) => value === -1)).toBe(true)
    const position = geometry.getAttribute('position')
    const peaks = new Array<number>(16).fill(0)
    for (let index = 0; index < position.count; index += 1) {
      const slot = Math.min(15, Math.floor(((Math.atan2(position.getZ(index), position.getX(index)) + Math.PI) / (Math.PI * 2)) * 16))
      peaks[slot] = Math.max(peaks[slot]!, position.getY(index))
    }
    for (const peak of peaks) expect(peak).toBeGreaterThan(14)
  })
})

describe('cielo coperto', () => {
  it('l’illuminazione horror lo richiede', () => {
    expect(HORROR_LIGHTING.overcastSky).toBe(true)
  })

  it('è uno shader statico senza stelle, dietro a tutto', () => {
    const sky = createOvercastSky({ top: 0x05060d, horizon: 0x1d2240, glow: 0x4a2c5e })
    const material = sky.material as THREE.ShaderMaterial
    expect(material).toBeInstanceOf(THREE.ShaderMaterial)
    expect(material.fragmentShader).not.toMatch(/star/i)
    expect(material.uniforms.time).toBeUndefined()
    expect(material.depthWrite).toBe(false)
    expect(sky.renderOrder).toBe(-1)
  })
})

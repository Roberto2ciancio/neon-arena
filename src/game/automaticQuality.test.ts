import { describe, expect, it } from 'vitest'
import { AUTO_QUALITY_DELAY_MS, AUTO_QUALITY_MIN_FPS, AutomaticQuality } from './automaticQuality'

describe('preset grafico automatico', () => {
  it('aspetta 10 s sotto 50 FPS con la risoluzione dinamica già al minimo', () => {
    expect(AUTO_QUALITY_DELAY_MS).toBe(10000)
    expect(AUTO_QUALITY_MIN_FPS).toBe(50)
  })

  it('finché la risoluzione dinamica ha margine non cambia mai preset', () => {
    const automatic = new AutomaticQuality()
    for (let now = 0; now <= 60000; now += 500) expect(automatic.sample('high', 20, now, false)).toBeNull()
  })

  it('con la risoluzione al minimo scende di un livello dopo 10 s sotto 50 FPS', () => {
    const automatic = new AutomaticQuality()
    expect(automatic.sample('high', 40, 0, true)).toBeNull()
    expect(automatic.sample('high', 40, AUTO_QUALITY_DELAY_MS - 1, true)).toBeNull()
    expect(automatic.sample('high', 40, AUTO_QUALITY_DELAY_MS, true)).toBe('medium')
    expect(automatic.sample('low', 15, AUTO_QUALITY_DELAY_MS * 5, true)).toBeNull()
  })

  it('a 55 FPS non propone cambi', () => {
    const automatic = new AutomaticQuality()
    for (let now = 0; now <= 30000; now += 500) expect(automatic.sample('medium', 55, now, true)).toBeNull()
  })

  it('riparte il conteggio se gli FPS recuperano, la risoluzione risale o il valore non è valido', () => {
    const automatic = new AutomaticQuality()
    automatic.sample('medium', 30, 0, true)
    expect(automatic.sample('medium', 55, 1000, true)).toBeNull()
    expect(automatic.sample('medium', 30, 2000, true)).toBeNull()
    expect(automatic.sample('medium', 30, 3000, false)).toBeNull()
    expect(automatic.sample('medium', 30, 4000, true)).toBeNull()
    expect(automatic.sample('medium', 30, 4000 + AUTO_QUALITY_DELAY_MS, true)).toBe('low')
    automatic.sample('high', Number.NaN, 90000, true)
    expect(automatic.sample('high', 20, 90001, true)).toBeNull()
  })
})

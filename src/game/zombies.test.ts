import { describe, expect, it } from 'vitest'
import { ENEMY_INTEL, getPoolTarget, pickPoolRefill, getMaxActiveZombies, MAX_ACTIVE_ZOMBIES, ENEMY_FIRST_WAVE, FINAL_WAVE, getEliteChance, getMeleeDamage, getSpawnPool, getWaveSpawnCount, getZombieStats, SPEED_SCALE_CAP, WAVE_BREAK_SECONDS } from './zombies'

describe('progressione zombie', () => {
  it('prevede 15 ondate e un intervallo reale fra esse', () => {
    expect(FINAL_WAVE).toBe(15)
    expect(WAVE_BREAK_SECONDS).toBe(8)
    expect(getWaveSpawnCount(1)).toBe(12)
    expect(getWaveSpawnCount(15)).toBe(71)
  })

  it('distingue gli archetipi per HP, velocità e danno', () => {
    const walker = getZombieStats('walker', 1)
    const runner = getZombieStats('runner', 1)
    const armored = getZombieStats('armored', 1)

    expect(runner.speed).toBeGreaterThan(walker.speed * 2)
    expect(runner.health).toBeLessThan(walker.health)
    expect(armored.health).toBeGreaterThan(walker.health * 2)
    expect(armored.damage).toBeGreaterThan(walker.damage)
  })

  it('aumenta HP e danno con le ondate', () => {
    const early = getZombieStats('walker', 1)
    const late = getZombieStats('walker', 15)

    expect(late.health).toBeGreaterThan(early.health * 2.5)
    expect(late.damage).toBeGreaterThan(early.damage)
  })

  it('limita la velocità massima per mantenere i nemici colpibili', () => {
    const capped = getZombieStats('runner', 30)
    const beyond = getZombieStats('runner', 100)

    expect(beyond.speed).toBe(capped.speed)
    expect(getZombieStats('runner', FINAL_WAVE).speed).toBeLessThanOrEqual(getZombieStats('runner', 1).speed * SPEED_SCALE_CAP)
    expect(beyond.speed).toBe(getZombieStats('runner', 1).speed * SPEED_SCALE_CAP)
  })

  it('include i tre specialisti con ruoli statistici distinti', () => {
    const crawler = getZombieStats('crawler', 6)
    const spitter = getZombieStats('spitter', 6)
    const screamer = getZombieStats('screamer', 8)

    expect(crawler.speed).toBeGreaterThan(getZombieStats('walker', 6).speed)
    expect(spitter.health).toBeGreaterThan(crawler.health)
    expect(screamer.score).toBeGreaterThan(spitter.score)
    expect(screamer.xp).toBeGreaterThan(spitter.xp)
  })

  it('rinforza il Bruto nelle apparizioni successive', () => {
    expect(getZombieStats('brute', 10).health).toBeGreaterThan(getZombieStats('brute', 5).health)
  })
})

describe('difficoltà crescente', () => {
  it('la vita cresce in modo esponenziale: a metà run serve un arsenale migliore', () => {
    const first = getZombieStats('walker', 1).health
    expect(getZombieStats('walker', 8).health).toBeGreaterThan(first * 2.5)
    expect(getZombieStats('walker', 15).health).toBeGreaterThan(first * 7)
  })

  it('introduce élite più resistenti e redditizie dalla quinta ondata', () => {
    expect(getEliteChance(4)).toBe(0)
    expect(getEliteChance(5)).toBeGreaterThan(0)
    expect(getEliteChance(30)).toBe(0.45)
    const normal = getZombieStats('runner', 9)
    const elite = getZombieStats('runner', 9, true)
    expect(elite.health).toBeCloseTo(normal.health * 1.6)
    expect(elite.score).toBe(normal.score * 2)
  })
})

describe('varietà dei nemici', () => {
  it('introduce i nuovi tipi nelle ondate previste e alla fine li schiera tutti', () => {
    expect(getSpawnPool(1)).toEqual(['walker', 'walker', 'walker', 'walker'])
    expect(getSpawnPool(4)).toContain('leaper')
    expect(getSpawnPool(4)).not.toContain('bloater')
    expect(new Set(getSpawnPool(15))).toEqual(new Set(Object.keys(ENEMY_FIRST_WAVE)))
    expect(getSpawnPool(15)).not.toContain('brute')
    // Più avanti l'Errante pesa meno degli altri.
    expect(getSpawnPool(12).filter((kind) => kind === 'walker').length).toBe(1)
  })

  it('ogni nuovo tipo ha un ruolo statistico distinto', () => {
    const wave = 9
    expect(getZombieStats('stalker', wave).speed).toBeGreaterThan(getZombieStats('walker', wave).speed * 1.5)
    expect(getZombieStats('bloater', wave).health).toBeGreaterThan(getZombieStats('walker', wave).health * 2)
    expect(getZombieStats('shielder', wave).health).toBeGreaterThan(getZombieStats('spitter', wave).health)
    expect(getZombieStats('leaper', wave).damage).toBeGreaterThan(getZombieStats('runner', wave).damage)
  })
})

describe('corpo a corpo', () => {
  it('uccide in un colpo fino all’ondata 4 e poi ne richiede almeno due', () => {
    const knife = 90
    const walker4 = getZombieStats('walker', 4).health
    expect(getMeleeDamage(knife * 2, 4, walker4)).toBe(knife * 2)
    for (const wave of [5, 8, 15]) {
      const health = getZombieStats('walker', wave).health
      expect(getMeleeDamage(knife * 3, wave, health)).toBeLessThan(health)
      expect(getMeleeDamage(knife * 3, wave, health) * 2).toBeGreaterThanOrEqual(health)
    }
  })
})

describe('stabilità', () => {
  it('limita gli zombie vivi in base al preset senza ridurre il totale dell’ondata', () => {
    expect(getMaxActiveZombies('low')).toBeLessThan(getMaxActiveZombies('medium'))
    expect(getMaxActiveZombies('medium')).toBeLessThan(getMaxActiveZombies('high'))
    expect(getWaveSpawnCount(15)).toBeGreaterThan(MAX_ACTIVE_ZOMBIES.high)
  })

  it('prepara almeno un modello per ogni tipo', () => {
    for (const kind of [...Object.keys(ENEMY_FIRST_WAVE), 'brute'] as const) {
      expect(getPoolTarget(kind as Parameters<typeof getPoolTarget>[0], MAX_ACTIVE_ZOMBIES.low)).toBeGreaterThanOrEqual(1)
    }
  })
})

describe('schede dei nemici', () => {
  it('ogni tipo ha un consiglio non vuoto', () => {
    for (const kind of [...Object.keys(ENEMY_FIRST_WAVE), 'brute']) {
      expect(ENEMY_INTEL[kind as keyof typeof ENEMY_INTEL].length).toBeGreaterThan(10)
    }
  })
})

describe('riserva di zombie riempita gradualmente', () => {
  it('copre metà orda di camminatori, un quarto di corridori, 4 per gli altri tipi e 2 per i boss', () => {
    expect(getPoolTarget('walker', 24)).toBe(12)
    expect(getPoolTarget('runner', 24)).toBe(6)
    expect(getPoolTarget('spitter', 24)).toBe(4)
    expect(getPoolTarget('brute', 24)).toBe(2)
  })

  it('sceglie il tipo più scoperto contando anche quelli già in campo; null quando è tutto pronto', () => {
    const kinds = ['walker', 'runner', 'brute'] as const
    expect(pickPoolRefill(kinds, { walker: 12, runner: 6, brute: 2 }, {}, 24)).toBeNull()
    expect(pickPoolRefill(kinds, { walker: 2, runner: 6, brute: 2 }, {}, 24)).toBe('walker')
    expect(pickPoolRefill(kinds, { walker: 2, runner: 6, brute: 2 }, { walker: 10 }, 24)).toBeNull()
    // Anche con l'obiettivo coperto da zombie in campo resta una scorta libera: 2 per tipo, 1 per i boss.
    expect(pickPoolRefill(kinds, { walker: 0, runner: 6, brute: 2 }, { walker: 20 }, 24)).toBe('walker')
    expect(pickPoolRefill(kinds, { walker: 2, runner: 6, brute: 0 }, { walker: 20, brute: 3 }, 24)).toBe('brute')
    expect(pickPoolRefill(kinds, { walker: 11, runner: 1, brute: 2 }, {}, 24)).toBe('runner')
  })
})

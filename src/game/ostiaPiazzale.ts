/**
 * Piazzale della Stazione del Lido ricostruito dai dati OpenStreetMap (© OpenStreetMap contributors,
 * ODbL) e dalle foto di riferimento, in coordinate di gioco: x lungo i binari, z verso il piazzale,
 * facciata della stazione a z ≈ 3,7.
 *
 * Dalla facciata verso sud: marciapiede e portico, strada di servizio (z 18,5–23,5) con gli autobus in
 * sosta, isola delle fermate, corsia degli autobus (z 28–33), piazza pavimentata a ventaglio con la
 * ringhiera nera a croci, strada del capolinea (z 45–49,5), marciapiede e giardino con i pini.
 * Ai lati l'anello di Piazzale della Stazione del Lido (x ≈ 45 e x ≈ −53).
 */
import type { StreetDressing, StreetItem, StreetMarking, StreetSurface } from './streetDressingData'

const ISLAND = 0.12
const ROADS = { a: [18.5, 23.5], c: [28, 33], b: [45, 49.5] } as const
const EAST = [42.5, 47.5] as const
const WEST = [-55.5, -50.5] as const
const WEST_EDGE = -62.7
const EAST_EDGE = 56.4

const surfaces: StreetSurface[] = [
  // Marciapiede davanti alla stazione (sotto il portico e fino alla strada).
  { kind: 'paving', minX: -46, maxX: 47.5, minZ: 4, maxZ: ROADS.a[0], top: ISLAND },
  // Strade: servizio davanti alla facciata, corsia autobus, strada del capolinea, anello est e ovest.
  { kind: 'asphalt', minX: WEST[0], maxX: EAST[1], minZ: ROADS.a[0], maxZ: ROADS.a[1], top: 0.02 },
  { kind: 'asphalt', minX: WEST[0], maxX: EAST[1], minZ: ROADS.c[0], maxZ: ROADS.c[1], top: 0.02 },
  { kind: 'asphalt', minX: WEST[0], maxX: EAST[1], minZ: ROADS.b[0], maxZ: ROADS.b[1], top: 0.02 },
  { kind: 'asphalt', minX: EAST[0], maxX: EAST[1], minZ: ROADS.a[1], maxZ: ROADS.c[0], top: 0.02 },
  { kind: 'asphalt', minX: EAST[0], maxX: EAST[1], minZ: ROADS.c[1], maxZ: ROADS.b[0], top: 0.02 },
  { kind: 'asphalt', minX: WEST[0], maxX: WEST[1], minZ: ROADS.a[1], maxZ: ROADS.c[0], top: 0.02 },
  { kind: 'asphalt', minX: WEST[0], maxX: WEST[1], minZ: ROADS.c[1], maxZ: ROADS.b[0], top: 0.02 },
  { kind: 'asphalt', minX: EAST[0], maxX: EAST[1], minZ: ROADS.b[1], maxZ: 70, top: 0.02 },
  { kind: 'asphalt', minX: WEST[0], maxX: WEST[1], minZ: 12, maxZ: ROADS.a[0], top: 0.02 },
  { kind: 'asphalt', minX: WEST[0], maxX: WEST[1], minZ: ROADS.b[1], maxZ: 70, top: 0.02 },
  // Isola delle fermate fra le due strade e piazza a ventaglio.
  { kind: 'paving', minX: WEST[1], maxX: EAST[0], minZ: ROADS.a[1], maxZ: ROADS.c[0], top: ISLAND },
  { kind: 'cobble', minX: WEST[1], maxX: EAST[0], minZ: ROADS.c[1], maxZ: ROADS.b[0], top: ISLAND },
  // Marciapiede sud e giardino con i pini (oltre, fino al confine).
  { kind: 'paving', minX: WEST[1], maxX: EAST[0], minZ: ROADS.b[1], maxZ: 54.5, top: ISLAND },
  { kind: 'grass', minX: -45.5, maxX: 9.5, minZ: 54.5, maxZ: 70, top: 0.08 },
  { kind: 'grass', minX: 12.5, maxX: EAST[0], minZ: 54.5, maxZ: 70, top: 0.08 },
  { kind: 'paving', minX: 9.5, maxX: 12.5, minZ: 54.5, maxZ: 70, top: ISLAND },
  { kind: 'paving', minX: WEST[1], maxX: -45.5, minZ: 54.5, maxZ: 70, top: ISLAND },
  // Marciapiedi lungo i palazzi dei negozi.
  { kind: 'paving', minX: EAST[1], maxX: EAST_EDGE, minZ: 9, maxZ: 70, top: ISLAND },
  { kind: 'paving', minX: WEST_EDGE, maxX: WEST[0], minZ: 12, maxZ: 70, top: ISLAND },
]

const markings: StreetMarking[] = []
/** Strisce pedonali attraverso una strada che corre lungo X. */
function zebra(x: number, road: readonly [number, number]): void {
  for (let offset = -2.4; offset <= 2.4; offset += 1.2) markings.push({ x: x + offset, z: (road[0] + road[1]) / 2, width: 0.6, depth: road[1] - road[0] - 0.6, y: 0.02 })
}
zebra(0, ROADS.a)
zebra(-20, ROADS.a)
zebra(0, ROADS.c)
zebra(-20, ROADS.c)
zebra(11, ROADS.b)
zebra(-30, ROADS.b)
// Linea tratteggiata di mezzeria e linee gialle delle fermate (qui in bianco consumato).
for (const road of [ROADS.a, ROADS.c, ROADS.b]) {
  for (let x = WEST[1] + 2; x < EAST[0] - 2; x += 6) {
    if (Math.abs(x) < 4 || Math.abs(x + 20) < 4 || Math.abs(x - 11) < 3 || Math.abs(x + 30) < 3) continue
    markings.push({ x, z: (road[0] + road[1]) / 2, width: 3, depth: 0.12, y: 0.02 })
  }
}

const items: StreetItem[] = []
/** Pensilina rivolta verso la strada (`facing` +1 = fronte verso +Z). */
function shelter(id: string, x: number, z: number, facing: 1 | -1, y = ISLAND): void {
  items.push({ id, kind: 'shelter', x, z, length: 4, rotation: facing === 1 ? 0 : Math.PI, y })
}
// Fermate OSM "P.le Stazione del Lido": davanti alla stazione, sull'isola e sulla piazza.
shelter('fermata-stazione', -29, 16.8, 1)
shelter('fermata-isola-ovest', -28, 25.3, -1)
shelter('fermata-isola-est', -16, 25.3, -1)
shelter('fermata-capolinea-ovest', -24, 43.5, 1)
shelter('fermata-capolinea', -14, 43.5, 1)
shelter('fermata-capolinea-est', -4, 43.5, 1)
items.push({ id: 'fermata-anello-1', kind: 'shelter', x: -58.4, z: 40, length: 4, rotation: Math.PI / 2, y: ISLAND })
items.push({ id: 'fermata-anello-2', kind: 'shelter', x: -58.4, z: 49, length: 4, rotation: Math.PI / 2, y: ISLAND })

/** Ringhiera nera a croci lungo X, interrotta ai passaggi pedonali. */
function railing(id: string, from: number, to: number, z: number, gaps: readonly (readonly [number, number])[]): void {
  let start = from
  const cuts = [...gaps].sort((a, b) => a[0] - b[0])
  let index = 0
  for (const [gapFrom, gapTo] of [...cuts, [to, to] as const]) {
    const end = Math.min(gapFrom, to)
    for (let x = start; x < end - 0.5; x += 8) {
      const length = Math.min(8, end - x)
      items.push({ id: `${id}-${index}`, kind: 'railing', x: x + length / 2, z, length, y: ISLAND })
      index += 1
    }
    start = gapTo
  }
}
// Ringhiera della foto: lungo il bordo nord della piazza, fra corsia autobus e pavimentazione.
railing('ringhiera-piazza', WEST[1] + 0.5, EAST[0] - 0.5, ROADS.c[1] + 0.3, [[-23, -17], [-3, 3], [8.5, 13.5]])
// Ringhiera dell'isola verso la strada di servizio (protegge chi aspetta).
railing('ringhiera-isola', -40, 40, ROADS.a[1] + 0.3, [[-23, -17], [-3, 3], [-31, -26], [-18.5, -13.5], [8.5, 13.5]])

// Pini della piazza (due file) e del giardino.
let tree = 0
for (const x of [-42, -30, -6, 6, 20, 32]) items.push({ id: `pino-piazza-${tree++}`, kind: 'tree', x, z: 37, height: 9 + (tree % 3), y: ISLAND })
for (const x of [-36, -12, 26, 38]) items.push({ id: `pino-piazza-${tree++}`, kind: 'tree', x, z: 41.2, height: 8 + (tree % 2) * 2, y: ISLAND })
for (let x = -40; x <= 36; x += 11) for (const z of [60, 67]) {
  if (Math.abs(x - 11) < 3) continue
  items.push({ id: `pino-giardino-${tree++}`, kind: 'tree', x: x + ((tree * 7) % 5) - 2, z: z + ((tree * 3) % 3) - 1, height: 10 + (tree % 4), y: 0.08 })
}

items.push({ id: 'fontanella', kind: 'fountain', x: -4, z: 57.5, y: ISLAND })
// Posteggio taxi: palina gialla sul bordo della piazza.
items.push({ id: 'palina-taxi', kind: 'pole', x: 32.4, z: 33.7, height: 2.6, y: ISLAND })
// Bagni pubblici a ovest della stazione e muro col cancello davanti all'annesso ovest.
items.push({ id: 'bagni-pubblici', kind: 'block', x: -51, z: -0.4, length: 8, depth: 12.6, height: 3.2 })
items.push({ id: 'muro-annesso-ovest', kind: 'block', x: -34.95, z: 8.8, length: 12.7, depth: 0.35, height: 2.2 })
items.push({ id: 'cancello-annesso-ovest', kind: 'railing', x: -42.95, z: 8.4, length: 3.3, height: 2, y: 0 })

export const OSTIA_PIAZZALE: StreetDressing = { surfaces, markings, items }

/** Auto del posteggio taxi e in sosta lungo l'anello (ostacoli `car`). */
export const OSTIA_PARKED_CARS = [
  // Il bus rosso sosta sulla corsia fra x 19 e 31: i taxi si mettono dietro.
  { id: 'taxi-1', x: 34, z: 31.6 },
  { id: 'taxi-2', x: 39.4, z: 31.6 },
  { id: 'auto-anello-est', x: 45, z: 40, alongZ: true },
  { id: 'auto-anello-ovest', x: -53, z: 36, alongZ: true },
  { id: 'auto-capolinea', x: 30, z: 47.3 },
] as const

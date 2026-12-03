import { UNDERGROUND_STAIR_WIDTH } from './underground'
import type { UndergroundDefinition } from './underground'
import { OSTIA_MODEL_URL, OSTIA_SOLIDS } from './ostiaLidoData'
import { assetUrl } from './assetUrl'
import type { ModelSolid } from './ostiaLidoData'
import { OSTIA_PARKED_CARS, OSTIA_PIAZZALE } from './ostiaPiazzale'
import { streetDressingSolids } from './streetDressingData'
import type { StreetDressing } from './streetDressingData'
import { OSTIA_FACADE_ROWS, OSTIA_SHOPS } from './ostiaShops'
import { shopDoorPlacement, shopSolids } from './shopsData'
import type { FacadeRow, ShopDefinition } from './shopsData'
import type { TrainLine } from './trainSchedule'
import { MYSTERY_BOX_COST } from './mysteryBox'
import { fromFootprint } from './orientation'
import { getDoorPoints, DOOR_OPENING, GROUND_AREA } from './structures'
import type { BuildingDefinition, Side } from './structures'
import type { WeaponId } from './weapons'
import type { AttachmentSelection } from './attachments'
import type { PropKind } from './worldKit'

export interface MapObstacleDefinition {
  id: string
  x: number
  z: number
  width: number
  height: number
  depth: number
  /** Rotazione sul centro (radianti, verso di `rotation.y`). */
  rotation?: number
  style: 'cover' | 'wall' | 'pillar' | 'container' | 'car' | 'crate' | 'barrel' | 'tent' | 'sandbags' | 'stone' | 'belfry' | 'model' | 'step'
}

/** Oggetto di scena decorativo, senza collisione (barelle, letti...). */
export interface MapPropDefinition {
  kind: PropKind
  x: number
  /** Quota del pavimento (0 = terreno). */
  y?: number
  z: number
  rotation: number
}

/** Punto della missione principale (la logica arriva con le modalità, tappa 6). */
export interface QuestPoint {
  id: string
  x: number
  y: number
  z: number
}

export interface MapDoorDefinition {
  id: string
  x: number
  z: number
  width: number
  height: number
  depth: number
  cost: number
  rotation?: number
  /** Porta montata nell'ingresso di un edificio: blocca il relativo collegamento di navigazione. */
  building?: { id: string; side: Side }
  /** Cancello in cima a una scala del sottosuolo (indice dell'ingresso). */
  underground?: { id: string; entrance: number }
}

export type StationKind = 'weapon' | 'ammo' | 'medkit' | 'box'

/** Postazione acquistabile con i frammenti nella modalità zombie. */
export interface StationDefinition {
  id: string
  kind: StationKind
  weapon?: WeaponId
  x: number
  /** Quota del pavimento su cui poggia la postazione. */
  y: number
  z: number
  cost: number
  /** Accessori già montati sulle armi delle postazioni (variante MK II). */
  attachments?: AttachmentSelection
  /** Postazione dentro un edificio chiuso da una porta: vende solo armi rare, epiche o leggendarie. */
  premium?: boolean
}

/** Atmosfera della mappa: cielo, nebbia, luci, terreno e meteo, per renderle diverse fra loro. */
export interface MapTheme {
  background: number
  fog: number
  fogDensity: number
  skyTop: number
  skyHorizon: number
  skyGlow: number
  hemisphereSky: number
  hemisphereGround: number
  keyLight: number
  keyIntensity: number
  rimLight: number
  rimIntensity: number
  /** Colori del terreno (base e chiaro) per la texture procedurale. */
  ground: [string, string]
  /** `village`: acciottolato e muri di pietra al posto di asfalto e cemento. */
  surface?: 'village'
  weather: 'none' | 'rain' | 'drizzle' | 'dust' | 'spores'
  /** Colore delle particelle sospese nell'aria. */
  particles: number
}

export const DEFAULT_THEME: MapTheme = {
  background: 0x070810, fog: 0x0b0d1a, fogDensity: 0.0115, skyTop: 0x05060d, skyHorizon: 0x1d2240, skyGlow: 0x4a2c5e,
  hemisphereSky: 0x9fb3d9, hemisphereGround: 0x161410, keyLight: 0xffe2c0, keyIntensity: 3.2, rimLight: 0x6c7dff, rimIntensity: 0.9,
  ground: ['#252e3b', '#374554'], weather: 'none', particles: 0x8fb5bd,
}

export interface MapDefinition {
  id: string
  name: string
  theme?: MapTheme
  arenaLimit: number
  playerSpawn: { x: number; z: number }
  enemySpawnRadius: number
  obstacles: readonly MapObstacleDefinition[]
  doors: readonly MapDoorDefinition[]
  buildings: readonly BuildingDefinition[]
  stations: readonly StationDefinition[]
  /** Zona di estrazione dell'evacuazione finale (spazio aperto, verificato da un test). */
  extraction: { x: number; z: number }
  /** Generatore da riattivare (solo alcune mappe). */
  generator?: { x: number; z: number }
  /** Livelli sotterranei raggiungibili dalle scale (es. metropolitana). */
  underground?: readonly UndergroundDefinition[]
  /** Oggetti di scena decorativi. */
  props?: readonly MapPropDefinition[]
  /** Orizzonte: palazzi in rovina (predefinito) o creste di montagna. */
  horizon?: 'city' | 'mountains'
  /** Falò accesi: luce e punto di riferimento, senza collisione. */
  bonfires?: readonly { x: number; z: number }[]
  /** Passi della missione principale, in ordine. */
  quest?: readonly QuestPoint[]
  /** Grafica da un modello 3D: si scarica quando la mappa viene scelta; le collisioni sono già qui. */
  model?: MapModel
  /** Piani rialzati calpestabili fuori dagli edifici (banchine, atri), con i collegamenti a gradini. */
  levels?: readonly MapLevel[]
  levelLinks?: readonly MapLevelLink[]
  /** Arredo stradale ricostruito (superfici, segnaletica, pensiline...): grafica; le collisioni sono negli ostacoli. */
  dressing?: StreetDressing
  /** Negozi: botteghe percorribili e vetrine di facciata (grafica in `shops.ts`, collisioni negli ostacoli). */
  shops?: readonly ShopDefinition[]
  /** Fronti dei palazzi sul piazzale (piano terra a botteghe, finestre e balconi). */
  facadeRows?: readonly FacadeRow[]
  /** Treni che attraversano la mappa e sostano in stazione. */
  trains?: TrainLine
}

export interface MapModel {
  url: string
  solids: readonly ModelSolid[]
}

export interface MapLevel {
  id: string
  /** Quota del piano. */
  y: number
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

/** Passaggio fra due piani (o fra un piano e il terreno, `ground`): `a` sta su `from`, `b` su `to`. */
export interface MapLevelLink {
  id: string
  from: string
  to: string
  a: { x: number; z: number }
  b: { x: number; z: number }
}

export type PurchasableWeapon = Exclude<WeaponId, 'ar-07' | 'p-12'>

export const STATION_COSTS: Record<PurchasableWeapon | 'ammo' | 'medkit' | 'box', number> = {
  'smg-9': 8,
  'vx-45': 12,
  'sg-6': 10,
  'as-12': 18,
  'dmr-3': 12,
  'sr-50': 20,
  'lmg-75': 18,
  'ak-74r': 15,
  'br-3': 15,
  'r-44': 8,
  'ap-18': 9,
  'vk-12': 18,
  'kr-90': 16,
  'ks-8': 20,
  'xr-1': 28,
  'mg-3x': 24,
  'hc-50': 14,
  'xb-9': 24,
  'gl-40': 30,
  box: MYSTERY_BOX_COST,
  ammo: 3,
  medkit: 4,
}

export function buildingDoor(id: string, building: BuildingDefinition, side: Side, cost: number): MapDoorDefinition {
  const { center } = getDoorPoints(building, side)
  const alongX = side === 'north' || side === 'south'
  return {
    id,
    x: center.x,
    z: center.z,
    width: alongX ? DOOR_OPENING.width : 0.36,
    depth: alongX ? 0.36 : DOOR_OPENING.width,
    height: DOOR_OPENING.height,
    cost,
    ...(building.rotation ? { rotation: building.rotation } : {}),
    building: { id: building.id, side },
  }
}

/** Configurazioni da campo: ogni arma delle postazioni arriva con accessori adatti al suo ruolo. */
export const FIELD_ATTACHMENTS: Record<PurchasableWeapon, AttachmentSelection> = {
  'smg-9': { optic: 'red-dot', underbarrel: 'laser', magazine: 'extended-mag' },
  'vx-45': { optic: 'holo', underbarrel: 'vertical-grip', magazine: 'extended-mag' },
  'sg-6': { barrel: 'long-barrel', underbarrel: 'laser', magazine: 'extended-mag' },
  'as-12': { optic: 'red-dot', underbarrel: 'vertical-grip', magazine: 'fast-mag' },
  'dmr-3': { optic: 'scope-4x', muzzle: 'compensator', underbarrel: 'vertical-grip' },
  'sr-50': { muzzle: 'compensator', barrel: 'long-barrel', magazine: 'fast-mag' },
  'lmg-75': { optic: 'holo', underbarrel: 'vertical-grip', magazine: 'fast-mag' },
  'ak-74r': { optic: 'holo', muzzle: 'compensator', underbarrel: 'vertical-grip' },
  'br-3': { optic: 'red-dot', muzzle: 'flash-hider', magazine: 'extended-mag' },
  'r-44': { optic: 'red-dot', barrel: 'long-barrel' },
  'ap-18': { optic: 'red-dot', magazine: 'extended-mag' },
  'vk-12': { optic: 'scope-4x', muzzle: 'compensator', underbarrel: 'vertical-grip' },
  'kr-90': { optic: 'red-dot', muzzle: 'flash-hider', underbarrel: 'laser' },
  'ks-8': { optic: 'red-dot', barrel: 'long-barrel', magazine: 'fast-mag' },
  'xr-1': { optic: 'scope-4x', muzzle: 'compensator', magazine: 'fast-mag' },
  'mg-3x': { optic: 'holo', underbarrel: 'vertical-grip', magazine: 'fast-mag' },
  'hc-50': { optic: 'red-dot', magazine: 'extended-mag' },
  'xb-9': { optic: 'canted-sight', stock: 'tactical-stock' },
  'gl-40': { optic: 'red-dot', stock: 'tactical-stock' },
}

const weapon = (id: string, weaponId: PurchasableWeapon, x: number, y: number, z: number): StationDefinition => ({
  id, kind: 'weapon', weapon: weaponId, x, y, z, cost: STATION_COSTS[weaponId], attachments: FIELD_ATTACHMENTS[weaponId],
})

/** Pila di casse a gradino: dalla bassa (1,1 m) si salta sull'alta (2,2 m) per guadagnare quota. */
function crateStack(id: string, x: number, z: number, alongX = true): MapObstacleDefinition[] {
  return [
    { id: `${id}-low`, x, z, width: 1.2, height: 1.1, depth: 1.2, style: 'crate' },
    { id: `${id}-high`, x: alongX ? x + 1.2 : x, z: alongX ? z : z + 1.2, width: 1.2, height: 2.2, depth: 1.2, style: 'crate' },
  ]
}

/** Gruppo di tre barili industriali. */
function barrels(id: string, x: number, z: number): MapObstacleDefinition[] {
  return [
    { id: `${id}-a`, x, z, width: 0.7, height: 1, depth: 0.7, style: 'barrel' },
    { id: `${id}-b`, x: x + 0.75, z: z + 0.15, width: 0.7, height: 1, depth: 0.7, style: 'barrel' },
    { id: `${id}-c`, x: x + 0.35, z: z - 0.65, width: 0.7, height: 1, depth: 0.7, style: 'barrel' },
  ]
}

/** Muro curvo: tratti dritti in fila lungo un arco (angoli da x verso z, in radianti). */
function wallArc(id: string, x: number, z: number, radius: number, from: number, to: number, height: number, style: MapObstacleDefinition['style'] = 'wall'): MapObstacleDefinition[] {
  const pieces = Math.max(2, Math.round((radius * (to - from)) / 1.8))
  const step = (to - from) / pieces
  // Corda del tratto, allungata quanto basta a chiudere lo spigolo esterno fra due tratti.
  const width = 2 * radius * Math.sin(step / 2) + 0.4 * Math.tan(step / 2)
  return Array.from({ length: pieces }, (_, index) => {
    const angle = from + step * (index + 0.5)
    return { id: `${id}-${index}`, x: x + radius * Math.cos(angle), z: z + radius * Math.sin(angle), width, height, depth: 0.4, style, rotation: Math.atan2(-Math.cos(angle), -Math.sin(angle)) }
  })
}

/** Posizione pensata per l'edificio dritto, portata con lui quando è ruotato. */
function inBuilding(building: BuildingDefinition, x: number, z: number): { x: number; z: number } {
  return fromFootprint(building, x - building.x, z - building.z)
}

function cornerPillars(distance: number, height: number): MapObstacleDefinition[] {
  return [
    { id: 'pillar-nw', x: -distance, z: -distance, width: 1, height, depth: 1, style: 'pillar' },
    { id: 'pillar-ne', x: distance, z: -distance, width: 1, height, depth: 1, style: 'pillar' },
    { id: 'pillar-sw', x: -distance, z: distance, width: 1, height, depth: 1, style: 'pillar' },
    { id: 'pillar-se', x: distance, z: distance, width: 1, height, depth: 1, style: 'pillar' },
  ]
}

// ---------------------------------------------------------------------------
// Stazione 13: binari, biglietteria a due piani, torre di controllo e passerella.
// ---------------------------------------------------------------------------

const STATION_BUILDINGS: BuildingDefinition[] = [
  { id: 'ticket-hall', name: 'BIGLIETTERIA', kind: 'building', x: -15, z: -8, width: 10, depth: 9, floors: 2, doors: ['south', 'east'], style: 'brick' },
  { id: 'control-tower', name: 'CONTROLLO', kind: 'building', x: 16, z: -13, width: 7, depth: 8, floors: 3, doors: ['south'], style: 'concrete' },
  { id: 'luggage-depot', name: 'DEPOSITO BAGAGLI', kind: 'building', x: 15, z: 13, width: 10, depth: 8, floors: 1, doors: ['north'], style: 'industrial' },
  { id: 'footbridge', kind: 'tower', x: 0, z: -12, width: 10, depth: 7, floors: 1, doors: [], style: 'industrial' },
  { id: 'waiting-room', name: 'SALA D’ATTESA', kind: 'building', x: -24, z: 22, width: 12, depth: 9, floors: 1, doors: ['north', 'east'], style: 'glass' },
  { id: 'water-tower', kind: 'tower', x: -29, z: -3, width: 7, depth: 8, floors: 2, doors: [], style: 'industrial' },
  { id: 'maintenance-shed', name: 'MANUTENZIONE', kind: 'building', x: 29, z: -15, width: 8, depth: 9, floors: 1, doors: ['south'], style: 'industrial' },
  { id: 'signal-box', name: 'CABINA SEGNALI', kind: 'building', x: 26, z: 26, width: 8, depth: 8, floors: 2, doors: ['north'], style: 'brick' },
]

export const STATION_13: MapDefinition = {
  id: 'station-13',
  name: 'Stazione 13',
  arenaLimit: 34,
  playerSpawn: { x: 0, z: 6 },
  enemySpawnRadius: 33,
  extraction: { x: -28, z: -20 },
  generator: { x: -18, z: -18 },
  buildings: STATION_BUILDINGS,
  obstacles: [
    { id: 'gate-west-wing', x: -4.5, z: 2, width: 6, height: 2.6, depth: 0.5, style: 'wall' },
    { id: 'gate-east-wing', x: 4.5, z: 2, width: 6, height: 2.6, depth: 0.5, style: 'wall' },
    { id: 'ticket-booth', x: 0, z: -3.5, width: 4, height: 1.45, depth: 2, style: 'cover' },
    { id: 'west-cover', x: -8, z: 6, width: 3.4, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'east-cover', x: 8, z: 8, width: 3.4, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'south-cover', x: -6, z: 15, width: 3, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'south-east-cover', x: 5, z: 20, width: 3, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'platform-cover-west', x: -8, z: -20, width: 3.4, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'platform-cover-east', x: 8, z: -21, width: 3.4, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'freight-car-west', x: -21, z: 10, width: 3, height: 2.7, depth: 9, style: 'container' },
    { id: 'freight-car-east', x: 23, z: -1, width: 3, height: 2.7, depth: 8, style: 'container' },
    { id: 'barrier-west', x: -10, z: 2, width: 0.6, height: 1.2, depth: 5, style: 'wall' },
    { id: 'barrier-east', x: 10, z: -4, width: 0.6, height: 1.2, depth: 5, style: 'wall' },
    { id: 'wagon-north', x: 3.3, z: -21.5, width: 3, height: 2.9, depth: 9, style: 'container' },
    { id: 'wagon-south', x: -3.3, z: 22, width: 3, height: 2.9, depth: 9, style: 'container' },
    { id: 'barricade-north', x: -9, z: -28, width: 4, height: 1.2, depth: 0.4, style: 'cover' },
    { id: 'barricade-south', x: 10, z: 28, width: 4, height: 1.2, depth: 0.4, style: 'cover' },
    { id: 'platform-bench-west', x: -13, z: 2, width: 2.6, height: 0.9, depth: 0.7, style: 'cover' },
    { id: 'kiosk-east', x: 13, z: 2, width: 2.2, height: 2.4, depth: 2.2, style: 'container' },
    ...crateStack('crates-west', -12.5, 14),
    ...crateStack('crates-east', 12, -21),
    ...crateStack('crates-south', 18, 21, false),
    ...barrels('barrels-shed', 19, -19),
    ...barrels('barrels-tower', -22, -15),
    ...barrels('barrels-yard', 28, 8),
    ...cornerPillars(32, 7),
  ],
  doors: [
    { id: 'supply-gate', x: 0, z: 2, width: 3, height: 2.4, depth: 0.4, cost: 5 },
    buildingDoor('luggage-door', STATION_BUILDINGS[2]!, 'north', 8),
  ],
  stations: [
    weapon('station-smg', 'smg-9', -14, 0, -11.2),
    weapon('station-sg', 'sg-6', -6, 0, 2.9),
    weapon('station-dmr', 'dmr-3', 18.4, 9.6, -13.2),
    weapon('station-lmg', 'lmg-75', 17.5, 0, 15.5),
    weapon('station-ak', 'ak-74r', -6, 0, 18),
    weapon('station-sr', 'sr-50', -1, 3.2, -10),
    weapon('station-yard', 'vx-45', 20, 0, 6),
    weapon('station-platform', 'ap-18', -18, 0, 2),
    { ...weapon('station-vault', 'ak-74r', 18, 0, 13), premium: true },
    { id: 'station-box', kind: 'box', x: 8, y: 0, z: 6, cost: STATION_COSTS.box },
    { id: 'station-ammo', kind: 'ammo', x: 2, y: 3.2, z: -12, cost: STATION_COSTS.ammo },
    { id: 'station-medkit', kind: 'medkit', x: -13, y: 3.2, z: -6, cost: STATION_COSTS.medkit },
  ],
}

// ---------------------------------------------------------------------------
// Deposito 06: container su tre corsie, magazzino, uffici e gru.
// ---------------------------------------------------------------------------

const DEPOT_BUILDINGS: BuildingDefinition[] = [
  { id: 'warehouse', name: 'MAGAZZINO', kind: 'building', x: 0, z: -17, width: 16, depth: 10, floors: 1, doors: ['south'], style: 'industrial' },
  { id: 'office-block', name: 'UFFICI', kind: 'building', x: -21, z: 8, width: 9, depth: 9, floors: 2, doors: ['east', 'south'], style: 'concrete' },
  { id: 'crane-tower', kind: 'tower', x: 21, z: -4, width: 6, depth: 8, floors: 2, doors: [], style: 'industrial' },
  { id: 'gatehouse', name: 'GUARDIOLA', kind: 'building', x: 20, z: 18, width: 8, depth: 8, floors: 1, doors: ['north'], style: 'brick' },
  { id: 'workshop', name: 'OFFICINA MEZZI', kind: 'building', x: -28, z: -24, width: 10, depth: 9, floors: 1, doors: ['east'], style: 'industrial' },
  { id: 'silo', kind: 'tower', x: 30, z: 28, width: 7, depth: 8, floors: 3, doors: [], style: 'industrial' },
  { id: 'loading-office', name: 'CARICO MERCI', kind: 'building', x: 29, z: -27, width: 9, depth: 8, floors: 2, doors: ['south'], style: 'concrete' },
]

export const DEPOT_06: MapDefinition = {
  id: 'depot-06',
  extraction: { x: -28, z: -12 },
  name: 'Deposito 06',
  // Tramonto industriale: luce arancio radente e polvere sospesa.
  theme: {
    background: 0x140a07, fog: 0x3a2214, fogDensity: 0.0125, skyTop: 0x120707, skyHorizon: 0x6a2e14, skyGlow: 0xc4622a,
    hemisphereSky: 0xe0a476, hemisphereGround: 0x2a1a10, keyLight: 0xffa860, keyIntensity: 3.5, rimLight: 0xff7a3a, rimIntensity: 0.7,
    ground: ['#3b2f26', '#56463a'], weather: 'dust', particles: 0xe0b080,
  },
  arenaLimit: 38,
  playerSpawn: { x: 0, z: 22 },
  enemySpawnRadius: 37,
  buildings: DEPOT_BUILDINGS,
  obstacles: [
    { id: 'west-container-south', x: -12, z: 14, width: 4.5, height: 2.6, depth: 2.2, style: 'container' },
    { id: 'west-container-center', x: -12, z: 2, width: 4.5, height: 2.6, depth: 2.2, style: 'container' },
    { id: 'west-container-north', x: -12, z: -6, width: 4.5, height: 2.6, depth: 2.2, style: 'container' },
    { id: 'east-container-south', x: 12, z: 10, width: 4.5, height: 2.6, depth: 2.2, style: 'container' },
    { id: 'east-container-center', x: 12, z: 0, width: 4.5, height: 2.6, depth: 2.2, style: 'container' },
    { id: 'east-container-north', x: 12, z: -10, width: 4.5, height: 2.6, depth: 2.2, style: 'container' },
    { id: 'west-corridor-wall', x: -6, z: 4, width: 0.6, height: 2.8, depth: 8, style: 'wall' },
    { id: 'east-corridor-wall', x: 6, z: -2, width: 0.6, height: 2.8, depth: 8, style: 'wall' },
    { id: 'center-cover-south', x: 0, z: 12, width: 3.4, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'center-cover-center', x: 0, z: 2, width: 3.4, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'center-cover-north', x: 0, z: -6, width: 3.4, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'stack-north-west', x: -14, z: -28, width: 6, height: 5.2, depth: 2.4, style: 'container' },
    { id: 'stack-south-east', x: 24, z: 6, width: 2.4, height: 5.2, depth: 6, style: 'container' },
    { id: 'forklift-west', x: -18, z: -6, width: 1.6, height: 1.4, depth: 2.8, style: 'car' },
    { id: 'forklift-east', x: 16, z: -16, width: 1.6, height: 1.4, depth: 2.8, style: 'car' },
    { id: 'container-row-west-a', x: -24, z: 24, width: 6, height: 2.6, depth: 2.4, style: 'container' },
    { id: 'container-row-west-b', x: -24, z: 30, width: 6, height: 2.6, depth: 2.4, style: 'container' },
    { id: 'container-row-east', x: 12, z: 30, width: 6, height: 2.6, depth: 2.4, style: 'container' },
    { id: 'truck-west', x: -31, z: 0, width: 2.6, height: 2.4, depth: 6, style: 'car' },
    { id: 'truck-north', x: 22, z: -16, width: 6, height: 2.4, depth: 2.6, style: 'car' },
    { id: 'fence-north', x: -2, z: -30, width: 8, height: 1.4, depth: 0.3, style: 'wall' },
    { id: 'fence-east', x: 32, z: 6, width: 0.3, height: 1.4, depth: 8, style: 'wall' },
    ...crateStack('crates-yard', -18, 18),
    ...crateStack('crates-dock', 18, 4, false),
    ...crateStack('crates-north', -4, -26),
    ...barrels('barrels-workshop', -21, -18),
    ...barrels('barrels-silo', 24, 33),
    ...barrels('barrels-west', -32, 12),
    ...cornerPillars(36, 7),
  ],
  doors: [buildingDoor('gatehouse-door', DEPOT_BUILDINGS[3]!, 'north', 8)],
  stations: [
    weapon('station-smg', 'smg-9', -18, 0, 5),
    weapon('station-sg', 'sg-6', 5, 0, -20),
    weapon('station-dmr', 'dmr-3', 19.5, 6.4, -1),
    weapon('station-lmg', 'lmg-75', 21, 0, 19.5),
    weapon('station-ak', 'br-3', -3, 0, 8),
    weapon('station-sr', 'sr-50', 20.5, 3.2, -7.2),
    weapon('station-gate', 'vx-45', -8, 0, 26),
    weapon('station-crane', 'as-12', 6, 0, 16),
    { ...weapon('station-vault', 'ak-74r', 21.5, 0, 18), premium: true },
    { id: 'station-box', kind: 'box', x: -6, y: 0, z: 14, cost: STATION_COSTS.box },
    { id: 'station-ammo', kind: 'ammo', x: 3, y: 0, z: -3, cost: STATION_COSTS.ammo },
    { id: 'station-medkit', kind: 'medkit', x: 4, y: 3.2, z: -17, cost: STATION_COSTS.medkit },
  ],
}

// ---------------------------------------------------------------------------
// Distretto Zero: incrocio urbano con palazzi a più piani e un parcheggio multipiano.
// ---------------------------------------------------------------------------

const DISTRICT_BUILDINGS: BuildingDefinition[] = [
  { id: 'apartments', name: 'RESIDENZE', kind: 'building', x: -20, z: -20, width: 12, depth: 10, floors: 3, doors: ['south', 'east'], style: 'brick' },
  { id: 'offices', name: 'UFFICI ZERO', kind: 'building', x: 20, z: -20, width: 11, depth: 10, floors: 2, doors: ['south'], style: 'glass' },
  { id: 'market', name: 'MERCATO', kind: 'building', x: -20, z: 20, width: 12, depth: 9, floors: 1, doors: ['north', 'east'], style: 'concrete' },
  { id: 'garage', kind: 'tower', x: 20, z: 20, width: 12, depth: 10, floors: 2, doors: [], style: 'concrete' },
  { id: 'hotel', name: 'HOTEL NEON', kind: 'building', x: -34, z: -20, width: 10, depth: 14, floors: 3, doors: ['east'], style: 'glass' },
  { id: 'cinema', name: 'CINEMA', kind: 'building', x: 34, z: 20, width: 10, depth: 12, floors: 2, doors: ['north'], style: 'brick' },
  { id: 'radio-tower', kind: 'tower', x: 34, z: -34, width: 7, depth: 8, floors: 3, doors: [], style: 'industrial' },
  { id: 'school', name: 'SCUOLA', kind: 'building', x: -34, z: 30, width: 12, depth: 9, floors: 2, doors: ['north', 'east'], style: 'concrete' },
]

export const DISTRICT_ZERO: MapDefinition = {
  id: 'district-zero',
  extraction: { x: -38, z: 4 },
  name: 'Distretto Zero',
  // Notte al neon magenta con pioggia.
  theme: {
    background: 0x08050f, fog: 0x1d0a24, fogDensity: 0.013, skyTop: 0x06030b, skyHorizon: 0x2a0d3a, skyGlow: 0xff3fa8,
    hemisphereSky: 0xb8a0e0, hemisphereGround: 0x140a16, keyLight: 0xffc0e6, keyIntensity: 2.6, rimLight: 0xff3fa8, rimIntensity: 1.4,
    ground: ['#221a2c', '#3a2c48'], weather: 'rain', particles: 0xc8b4ff,
  },
  arenaLimit: 44,
  playerSpawn: { x: 0, z: 30 },
  enemySpawnRadius: 43,
  buildings: DISTRICT_BUILDINGS,
  obstacles: [
    { id: 'west-alley-wall', x: -9, z: -8, width: 0.5, height: 2.8, depth: 7, style: 'wall' },
    { id: 'east-alley-wall', x: 9, z: 8, width: 0.5, height: 2.8, depth: 7, style: 'wall' },
    { id: 'square-cover-north', x: 0, z: -7, width: 4, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'square-cover-south', x: 0, z: 7, width: 4, height: 1.1, depth: 0.8, style: 'cover' },
    { id: 'square-cover-west', x: -7, z: 0, width: 0.8, height: 1.1, depth: 4, style: 'cover' },
    { id: 'square-cover-east', x: 7, z: 0, width: 0.8, height: 1.1, depth: 4, style: 'cover' },
    { id: 'car-north-west', x: -2.4, z: -16, width: 2, height: 1.3, depth: 4, style: 'car' },
    { id: 'car-north-east', x: 2.6, z: -26, width: 2, height: 1.3, depth: 4, style: 'car' },
    { id: 'car-west', x: -16, z: 2.4, width: 4, height: 1.3, depth: 2, style: 'car' },
    { id: 'car-east', x: 15, z: -2.4, width: 4, height: 1.3, depth: 2, style: 'car' },
    { id: 'car-south', x: 2.4, z: 16, width: 2, height: 1.3, depth: 4, style: 'car' },
    { id: 'bus-stop', x: -27, z: -5.6, width: 5, height: 2.4, depth: 0.4, style: 'wall' },
    { id: 'kiosk', x: 6.5, z: 6.5, width: 2.2, height: 2.6, depth: 2.2, style: 'container' },
    { id: 'bus-north', x: -8, z: -34, width: 2.6, height: 2.8, depth: 9, style: 'car' },
    { id: 'bus-south', x: 8, z: 36, width: 2.6, height: 2.8, depth: 9, style: 'car' },
    { id: 'car-far-west', x: -30, z: 2.4, width: 4, height: 1.3, depth: 2, style: 'car' },
    { id: 'car-far-east', x: 30, z: -2.4, width: 4, height: 1.3, depth: 2, style: 'car' },
    { id: 'barricade-west', x: -20, z: 0, width: 0.4, height: 1.2, depth: 4, style: 'cover' },
    { id: 'barricade-east', x: 20, z: 0, width: 0.4, height: 1.2, depth: 4, style: 'cover' },
    { id: 'planter-north-west', x: -10, z: -24, width: 2.4, height: 0.9, depth: 2.4, style: 'cover' },
    { id: 'planter-south-east', x: 10, z: 26, width: 2.4, height: 0.9, depth: 2.4, style: 'cover' },
    { id: 'newsstand', x: -6.5, z: 14, width: 2, height: 2.4, depth: 1.6, style: 'container' },
    ...crateStack('crates-market', -12, 28),
    ...crateStack('crates-garage', 28, 10, false),
    ...crateStack('crates-alley', -24, -6),
    ...barrels('barrels-radio', 27, -30),
    ...barrels('barrels-hotel', -27, -32),
    ...barrels('barrels-school', -25, 38),
    ...cornerPillars(42, 8),
  ],
  doors: [buildingDoor('offices-door', DISTRICT_BUILDINGS[1]!, 'south', 10)],
  stations: [
    weapon('station-smg', 'smg-9', -16, 0, -23),
    weapon('station-sg', 'sg-6', -16, 0, 17),
    weapon('station-dmr', 'dmr-3', -15.5, 9.6, -21),
    weapon('station-lmg', 'lmg-75', 16, 6.4, 24),
    weapon('station-ak', 'ak-74r', 5.5, 0, -12),
    weapon('station-revolver', 'r-44', -5.5, 0, -9),
    weapon('station-square', 'vx-45', 12, 0, 4),
    weapon('station-avenue', 'ap-18', -12, 0, -3),
    { ...weapon('station-vault', 'ak-74r', 23, 0, -20), premium: true },
    { id: 'station-box', kind: 'box', x: 4, y: 0, z: 20, cost: STATION_COSTS.box },
    { id: 'station-ammo', kind: 'ammo', x: 22, y: 3.2, z: -17, cost: STATION_COSTS.ammo },
    { id: 'station-medkit', kind: 'medkit', x: -5.5, y: 0, z: 9, cost: STATION_COSTS.medkit },
  ],
}

// ---------------------------------------------------------------------------
// Porto 09: banchine con file di container, magazzini, gru e un faro.
// ---------------------------------------------------------------------------

const PORT_BUILDINGS: BuildingDefinition[] = [
  { id: 'warehouse-west', name: 'MAGAZZINO A', kind: 'building', x: -20, z: -18, width: 14, depth: 10, floors: 1, doors: ['south', 'east'], style: 'industrial' },
  { id: 'warehouse-east', name: 'MAGAZZINO B', kind: 'building', x: 19, z: -19, width: 12, depth: 10, floors: 2, doors: ['south'], style: 'industrial' },
  { id: 'crane', kind: 'tower', x: -26, z: 12, width: 7, depth: 8, floors: 3, doors: [], style: 'industrial' },
  { id: 'harbor-office', name: 'CAPITANERIA', kind: 'building', x: 22, z: 15, width: 10, depth: 9, floors: 2, doors: ['north'], style: 'brick' },
  { id: 'lighthouse', kind: 'tower', x: 13, z: -31, width: 7, depth: 8, floors: 3, doors: [], style: 'concrete' },
]

export const PORT_09: MapDefinition = {
  id: 'port-09',
  extraction: { x: -32, z: -20 },
  name: 'Porto 09',
  // Nebbia marina fitta e pioviggine: si vede poco lontano.
  theme: {
    background: 0x08141a, fog: 0x1a3640, fogDensity: 0.022, skyTop: 0x061015, skyHorizon: 0x1c3a44, skyGlow: 0x35d0c8,
    hemisphereSky: 0xa8d8e0, hemisphereGround: 0x0e1a1c, keyLight: 0xbfe8ff, keyIntensity: 2.3, rimLight: 0x35d0c8, rimIntensity: 1.1,
    ground: ['#1c2a2e', '#2c4044'], weather: 'drizzle', particles: 0xb8e8f0,
  },
  arenaLimit: 40,
  playerSpawn: { x: 0, z: 26 },
  enemySpawnRadius: 39,
  buildings: PORT_BUILDINGS,
  obstacles: [
    { id: 'containers-west-a', x: -10, z: -3, width: 2.4, height: 2.6, depth: 6, style: 'container' },
    { id: 'containers-west-b', x: -10, z: 6, width: 2.4, height: 5.2, depth: 6, style: 'container' },
    { id: 'containers-east-a', x: 10, z: -4, width: 2.4, height: 5.2, depth: 6, style: 'container' },
    { id: 'containers-east-b', x: 10, z: 5, width: 2.4, height: 2.6, depth: 6, style: 'container' },
    { id: 'quay-container-north', x: -4, z: -28, width: 6, height: 2.6, depth: 2.4, style: 'container' },
    { id: 'quay-container-south', x: -22, z: 30, width: 6, height: 2.6, depth: 2.4, style: 'container' },
    { id: 'forklift-west', x: -16, z: -6, width: 2, height: 1.6, depth: 3, style: 'car' },
    { id: 'forklift-east', x: 26, z: -6, width: 2, height: 1.6, depth: 3, style: 'car' },
    { id: 'truck-quay', x: 30, z: 30, width: 6, height: 2.4, depth: 2.6, style: 'car' },
    { id: 'bollards-north', x: 0, z: -14, width: 5, height: 0.9, depth: 0.6, style: 'cover' },
    { id: 'bollards-west', x: -30, z: -2, width: 0.6, height: 0.9, depth: 5, style: 'cover' },
    { id: 'bollards-east', x: 32, z: 4, width: 0.6, height: 0.9, depth: 5, style: 'cover' },
    { id: 'fence-quay', x: 0, z: 14, width: 7, height: 1.3, depth: 0.3, style: 'wall' },
    { id: 'net-store', x: 4, z: -22, width: 2.4, height: 2.4, depth: 2.4, style: 'container' },
    ...crateStack('crates-quay-west', -18, 20),
    ...crateStack('crates-quay-east', 16, 28),
    ...crateStack('crates-north', -2, -20, false),
    ...barrels('barrels-crane', -20, 4),
    ...barrels('barrels-office', 28, 22),
    ...barrels('barrels-north', 24, -30),
    ...cornerPillars(38, 7),
  ],
  doors: [buildingDoor('warehouse-east-door', PORT_BUILDINGS[1]!, 'south', 10)],
  stations: [
    weapon('station-quay', 'smg-9', -6, 0, 20),
    weapon('station-containers', 'sg-6', -6, 0, 1),
    weapon('station-forklift', 'ap-18', 14, 0, 1),
    weapon('station-crane-base', 'r-44', -20, 0, 18),
    weapon('station-warehouse', 'dmr-3', -20, 0, -10),
    weapon('station-office', 'vx-45', 16, 0, 8),
    weapon('station-lighthouse', 'ak-74r', 6, 0, -30),
    weapon('station-north', 'br-3', -14, 0, -28),
    { ...weapon('station-vault', 'ak-74r', 22, 0, -19), premium: true },
    { id: 'station-box', kind: 'box', x: 4, y: 0, z: 18, cost: STATION_COSTS.box },
    { id: 'station-ammo', kind: 'ammo', x: 4, y: 0, z: 8, cost: STATION_COSTS.ammo },
    { id: 'station-medkit', kind: 'medkit', x: -26, y: 0, z: -4, cost: STATION_COSTS.medkit },
  ],
}

// ---------------------------------------------------------------------------
// Laboratorio 21: complesso di ricerca con edificio principale a tre piani, dormitorio e reattore.
// ---------------------------------------------------------------------------

const LAB_BUILDINGS: BuildingDefinition[] = [
  { id: 'lab-main', name: 'LABORATORIO 21', kind: 'building', x: 0, z: -20, width: 16, depth: 12, floors: 3, doors: ['south', 'east'], style: 'glass' },
  { id: 'dorm', name: 'DORMITORIO', kind: 'building', x: -25, z: 2, width: 10, depth: 12, floors: 2, doors: ['east'], style: 'concrete' },
  { id: 'reactor', kind: 'tower', x: 25, z: -6, width: 8, depth: 8, floors: 2, doors: [], style: 'industrial' },
  { id: 'greenhouse', name: 'SERRA', kind: 'building', x: -24, z: -26, width: 10, depth: 8, floors: 1, doors: ['east'], style: 'glass' },
  { id: 'clinic', name: 'INFERMERIA', kind: 'building', x: 23, z: 22, width: 10, depth: 9, floors: 1, doors: ['north'], style: 'brick' },
]

export const LAB_21: MapDefinition = {
  id: 'lab-21',
  extraction: { x: -32, z: 22 },
  name: 'Laboratorio 21',
  // Bagliore tossico verde e spore nell'aria.
  theme: {
    background: 0x050d07, fog: 0x12261a, fogDensity: 0.014, skyTop: 0x040a05, skyHorizon: 0x153a1e, skyGlow: 0x7dff6a,
    hemisphereSky: 0xc4f0cc, hemisphereGround: 0x0c160e, keyLight: 0xd6ffe0, keyIntensity: 3, rimLight: 0x7dff6a, rimIntensity: 1.1,
    ground: ['#1e2a22', '#33463a'], weather: 'spores', particles: 0x9dff7a,
  },
  arenaLimit: 40,
  playerSpawn: { x: 0, z: 28 },
  enemySpawnRadius: 39,
  buildings: LAB_BUILDINGS,
  obstacles: [
    { id: 'courtyard-planter-west', x: -6, z: 4, width: 3, height: 0.9, depth: 3, style: 'cover' },
    { id: 'courtyard-planter-east', x: 6, z: 4, width: 3, height: 0.9, depth: 3, style: 'cover' },
    { id: 'courtyard-fountain', x: 0, z: 10, width: 3.4, height: 1, depth: 3.4, style: 'cover' },
    { id: 'generator-west', x: -12, z: -8, width: 3, height: 2.4, depth: 2, style: 'container' },
    { id: 'generator-east', x: 14, z: -12, width: 3, height: 2.4, depth: 2, style: 'container' },
    { id: 'checkpoint-wall-west', x: -9, z: 18, width: 6, height: 2.6, depth: 0.5, style: 'wall' },
    { id: 'checkpoint-wall-east', x: 9, z: 18, width: 6, height: 2.6, depth: 0.5, style: 'wall' },
    { id: 'ambulance', x: 14, z: 30, width: 2.6, height: 2.4, depth: 5, style: 'car' },
    { id: 'service-van', x: -16, z: 14, width: 4.6, height: 2.2, depth: 2.2, style: 'car' },
    { id: 'barricade-north', x: -14, z: -32, width: 4, height: 1.2, depth: 0.4, style: 'cover' },
    { id: 'barricade-reactor', x: 30, z: 6, width: 0.4, height: 1.2, depth: 4, style: 'cover' },
    { id: 'supply-cage', x: 30, z: -24, width: 2.4, height: 2.4, depth: 2.4, style: 'container' },
    ...crateStack('crates-dorm', -16, -2),
    ...crateStack('crates-reactor', 16, 4, false),
    ...crateStack('crates-gate', -26, 26),
    ...barrels('barrels-lab', 10, -30),
    ...barrels('barrels-clinic', 30, 30),
    ...barrels('barrels-serra', -32, -14),
    ...cornerPillars(38, 7),
  ],
  doors: [buildingDoor('clinic-door', LAB_BUILDINGS[4]!, 'north', 10)],
  stations: [
    weapon('station-gate', 'smg-9', -4, 0, 22),
    weapon('station-courtyard', 'sg-6', 4, 0, 0),
    weapon('station-fountain', 'ap-18', -4, 0, 12),
    weapon('station-dorm', 'r-44', -16, 0, 6),
    weapon('station-reactor', 'dmr-3', 18, 0, -2),
    weapon('station-lab', 'vx-45', 12, 0, -20),
    weapon('station-serra', 'ak-74r', -14, 0, -22),
    weapon('station-clinic', 'br-3', 16, 0, 14),
    { ...weapon('station-vault', 'ak-74r', 25.5, 0, 22), premium: true },
    { id: 'station-box', kind: 'box', x: -8, y: 0, z: 8, cost: STATION_COSTS.box },
    { id: 'station-ammo', kind: 'ammo', x: 8, y: 0, z: 12, cost: STATION_COSTS.ammo },
    { id: 'station-medkit', kind: 'medkit', x: -10, y: 0, z: -2, cost: STATION_COSTS.medkit },
  ],
}

// ---------------------------------------------------------------------------
// Metro 7: piazza notturna con un mezzanino della metropolitana sotto la strada.
// ---------------------------------------------------------------------------

const METRO_BUILDINGS: BuildingDefinition[] = [
  { id: 'metro-office', name: 'BIGLIETTERIA', kind: 'building', x: -24, z: -21, width: 12, depth: 9, floors: 2, doors: ['south', 'east'], style: 'concrete' },
  { id: 'hotel', name: 'HOTEL CENTRALE', kind: 'building', x: 22, z: -21, width: 12, depth: 10, floors: 3, doors: ['south'], style: 'glass' },
  { id: 'car-park', kind: 'tower', x: -25, z: 21, width: 8, depth: 8, floors: 2, doors: [], style: 'industrial' },
  { id: 'pharmacy', name: 'FARMACIA', kind: 'building', x: 22, z: 22, width: 10, depth: 8, floors: 1, doors: ['north'], style: 'brick' },
]

/** Mezzanino della metropolitana: tre scale dalla piazza, quella est chiusa da un cancello. */
const METRO_CONCOURSE: UndergroundDefinition = {
  id: 'metro',
  name: 'MEZZANINO',
  minX: -16,
  maxX: 16,
  minZ: -7,
  maxZ: 7,
  depth: 4.2,
  entrances: [
    { x: -10, z: -6.4, direction: 'south' },
    { x: 10, z: 6.4, direction: 'north' },
    { x: 15.4, z: 0, direction: 'west' },
  ],
  props: [
    { x: -3, z: -1, width: 5, depth: 0.5, height: 1.1 },
    { x: 12, z: -5, width: 2, depth: 2, height: 1.3 },
    { x: -6, z: 4.6, width: 3, depth: 0.7, height: 0.6 },
    { x: 4, z: -4.8, width: 3, depth: 0.7, height: 0.6 },
  ],
}

export const METRO_07: MapDefinition = {
  id: 'metro-07',
  extraction: { x: 30, z: -6 },
  name: 'Metro 7',
  // Lampioni al sodio: notte arancione, aria ferma con braci.
  theme: {
    background: 0x0d0806, fog: 0x2a1a10, fogDensity: 0.012, skyTop: 0x0a0604, skyHorizon: 0x3a2010, skyGlow: 0xff8a2a,
    hemisphereSky: 0xffd8b0, hemisphereGround: 0x140c08, keyLight: 0xffc890, keyIntensity: 2.8, rimLight: 0xff7a3a, rimIntensity: 1,
    ground: ['#2a2826', '#3c3935'], weather: 'none', particles: 0xffb070,
  },
  arenaLimit: 40,
  playerSpawn: { x: 0, z: 26 },
  enemySpawnRadius: 39,
  buildings: METRO_BUILDINGS,
  underground: [METRO_CONCOURSE],
  obstacles: [
    { id: 'bus', x: 0, z: -14, width: 10, height: 3, depth: 2.6, style: 'car' },
    { id: 'taxi-west', x: -7, z: 13, width: 2.2, height: 1.5, depth: 4.4, style: 'car' },
    { id: 'taxi-east', x: 29, z: 4, width: 4.4, height: 1.5, depth: 2.2, style: 'car' },
    { id: 'planter-west', x: -4, z: 0, width: 3, height: 0.9, depth: 3, style: 'cover' },
    { id: 'planter-east', x: 4, z: 1, width: 3, height: 0.9, depth: 3, style: 'cover' },
    { id: 'newsstand', x: -29, z: -6, width: 2.4, height: 2.4, depth: 2, style: 'container' },
    { id: 'barrier-north', x: 12, z: -12, width: 5, height: 1, depth: 0.5, style: 'cover' },
    { id: 'barrier-south', x: -14, z: 12, width: 5, height: 1, depth: 0.5, style: 'cover' },
    { id: 'tram-shelter', x: 8, z: 15, width: 6, height: 2.6, depth: 0.4, style: 'wall' },
    { id: 'roadworks', x: -32, z: 8, width: 0.4, height: 1.2, depth: 5, style: 'cover' },
    ...crateStack('crates-hotel', 30, -12),
    ...crateStack('crates-plaza', -20, 4, false),
    ...barrels('barrels-office', -14, -16),
    ...barrels('barrels-pharmacy', 12, 26),
    ...cornerPillars(38, 7),
  ],
  doors: [
    { id: 'metro-gate', x: 15.85, z: 0, width: 0.36, depth: 2.6, height: 2.5, cost: 12, underground: { id: 'metro', entrance: 2 } },
    buildingDoor('pharmacy-door', METRO_BUILDINGS[3]!, 'north', 10),
  ],
  stations: [
    weapon('station-taxi', 'smg-9', -4, 0, 18),
    weapon('station-bus', 'sg-6', 6, 0, -18),
    weapon('station-shelter', 'ap-18', 8, 0, 12),
    weapon('station-office', 'r-44', -18, 0, -12),
    weapon('station-hotel', 'dmr-3', 22, 0, -12),
    weapon('station-car-park', 'vx-45', -25, 0, 12),
    weapon('station-platform', 'lmg-75', 0, -4.2, 5.6),
    weapon('station-turnstiles', 'ak-74r', -12, -4.2, 1),
    { ...weapon('station-vault', 'br-3', 22, 0, 22), premium: true },
    { id: 'station-box', kind: 'box', x: 6, y: -4.2, z: -2.4, cost: STATION_COSTS.box },
    { id: 'station-ammo', kind: 'ammo', x: -2, y: -4.2, z: 4.4, cost: STATION_COSTS.ammo },
    { id: 'station-medkit', kind: 'medkit', x: 16, y: 0, z: 10, cost: STATION_COSTS.medkit },
  ],
}

// ---------------------------------------------------------------------------
// Ospedale San Ruggero (tappa 4): campus di padiglioni attorno al cortile della quarantena,
// obitorio sotto il cortile. Recinzione con cancello davanti alle corsie: i due passaggi laterali
// fra i padiglioni fanno da strettoie e chiudono l'anello attorno al cortile.
// ---------------------------------------------------------------------------

const HOSPITAL_BUILDINGS: BuildingDefinition[] = [
  { id: 'corsie', name: 'PADIGLIONE CORSIE', kind: 'building', x: 0, z: -25, width: 24, depth: 12, floors: 3, doors: ['south', 'west'], style: 'concrete' },
  { id: 'pronto-soccorso', name: 'PRONTO SOCCORSO', kind: 'building', x: -25, z: -8, width: 12, depth: 14, floors: 1, doors: ['east', 'north'], style: 'glass' },
  { id: 'radiologia', name: 'RADIOLOGIA', kind: 'building', x: 25, z: -9, width: 12, depth: 10, floors: 2, doors: ['west', 'south'], style: 'concrete' },
  { id: 'cappella', name: 'CAPPELLA', kind: 'building', x: -26, z: 22, width: 9, depth: 10, floors: 1, doors: ['north'], style: 'brick' },
  { id: 'farmacia', name: 'FARMACIA', kind: 'building', x: 25, z: 23, width: 10, depth: 9, floors: 1, doors: ['north'], style: 'brick' },
  { id: 'tettoia', kind: 'tower', x: -8, z: 24, width: 10, depth: 8, floors: 1, doors: [], style: 'industrial' },
]

/** Obitorio sotto il cortile: scale da nord-ovest e da sud, scala est chiusa da un cancello. */
const HOSPITAL_MORGUE: UndergroundDefinition = {
  id: 'obitorio',
  name: 'OBITORIO',
  minX: -13,
  maxX: 13,
  minZ: 0,
  maxZ: 12,
  depth: 4.2,
  entrances: [
    { x: -9, z: 0.6, direction: 'south' },
    { x: 8, z: 11.4, direction: 'north' },
    { x: 12.4, z: 6, direction: 'west' },
  ],
  props: [
    { x: -2, z: 3, width: 2.2, depth: 0.9, height: 0.95 },
    { x: 2, z: 3, width: 2.2, depth: 0.9, height: 0.95 },
    { x: -3, z: 9.5, width: 4, depth: 0.9, height: 1.8 },
  ],
}

const prop = (kind: MapPropDefinition['kind'], x: number, z: number, rotation = 0, y = 0): MapPropDefinition => ({ kind, x, y, z, rotation })

export const OSPEDALE_SR: MapDefinition = {
  id: 'ospedale-sr',
  name: 'Ospedale San Ruggero',
  // Neon dei corridoi spenti, luce fredda d'emergenza, pioggerella.
  theme: {
    background: 0x070a0b, fog: 0x18201f, fogDensity: 0.013, skyTop: 0x050707, skyHorizon: 0x1c2a2a, skyGlow: 0x6fa39a,
    hemisphereSky: 0xb8d0cc, hemisphereGround: 0x101413, keyLight: 0xd8e8ff, keyIntensity: 2.8, rimLight: 0x8fd0c4, rimIntensity: 0.9,
    ground: ['#26292a', '#3a3e3f'], weather: 'drizzle', particles: 0xa8c4c0,
  },
  arenaLimit: 38,
  playerSpawn: { x: 0, z: 31 },
  enemySpawnRadius: 37,
  extraction: { x: 29, z: -28 },
  generator: { x: -28, z: -26 },
  buildings: HOSPITAL_BUILDINGS,
  underground: [HOSPITAL_MORGUE],
  obstacles: [
    // Recinzione della quarantena davanti alle corsie, con cancello al centro.
    { id: 'fence-west', x: -7.75, z: -15, width: 12.5, height: 2.6, depth: 0.4, style: 'wall' },
    { id: 'fence-east', x: 7.75, z: -15, width: 12.5, height: 2.6, depth: 0.4, style: 'wall' },
    // Posto di quarantena militare nel cortile.
    { id: 'tent-west', x: -7, z: -9, width: 6, height: 2.6, depth: 4, style: 'tent' },
    { id: 'tent-east', x: 7, z: -9, width: 6, height: 2.6, depth: 4, style: 'tent' },
    { id: 'sandbags-front', x: 0, z: -3, width: 5, height: 1, depth: 0.7, style: 'sandbags' },
    { id: 'sandbags-west', x: -12, z: -6, width: 0.7, height: 1, depth: 4, style: 'sandbags' },
    { id: 'sandbags-east', x: 12, z: -6, width: 0.7, height: 1, depth: 4, style: 'sandbags' },
    // Viale d'ingresso: barriere stradali e ambulanze abbandonate.
    { id: 'barrier-gate-west', x: -8, z: 34, width: 4, height: 1, depth: 0.6, style: 'cover' },
    { id: 'barrier-gate-east', x: 8, z: 34, width: 4, height: 1, depth: 0.6, style: 'cover' },
    { id: 'ambulance-west', x: -16, z: 12, width: 2.4, height: 2.6, depth: 5.5, style: 'car' },
    { id: 'ambulance-east', x: 16, z: 15, width: 5.5, height: 2.6, depth: 2.4, style: 'car' },
    { id: 'barrier-courtyard-west', x: -16, z: 2, width: 0.6, height: 1, depth: 4, style: 'cover' },
    { id: 'barrier-courtyard-east', x: 17, z: 3, width: 0.6, height: 1, depth: 4, style: 'cover' },
    // Muri del giardino: vicoli fra farmacia, cappella e viale.
    { id: 'garden-wall', x: 14, z: 27, width: 0.4, height: 2.4, depth: 9, style: 'wall' },
    { id: 'chapel-wall', x: -18, z: 31, width: 6, height: 2.4, depth: 0.4, style: 'wall' },
    // Container dei rifornimenti medici dietro la radiologia, furgone mortuario.
    { id: 'supply-container', x: 34, z: 3, width: 2.6, height: 2.6, depth: 6, style: 'container' },
    { id: 'morgue-truck', x: -33, z: 8, width: 2.6, height: 2.8, depth: 6.5, style: 'container' },
    ...crateStack('crates-tents', 2.5, -12.5),
    ...crateStack('crates-radiology', 18, 2, false),
    ...barrels('barrels-generator', -22, -22),
    ...barrels('barrels-pharmacy', 32, 14),
    ...cornerPillars(36, 7),
  ],
  doors: [
    { id: 'quarantena-gate', x: 0, z: -15, width: 3, height: 2.4, depth: 0.4, cost: 8 },
    { id: 'obitorio-gate', x: 12.85, z: 6, width: 0.36, depth: 2.6, height: 2.5, cost: 12, underground: { id: 'obitorio', entrance: 2 } },
    buildingDoor('farmacia-door', HOSPITAL_BUILDINGS[4]!, 'north', 10),
  ],
  stations: [
    weapon('station-entrance', 'smg-9', -4, 0, 27),
    weapon('station-courtyard', 'sg-6', 3, 0, -6),
    weapon('station-ps', 'ap-18', -25, 0, -8),
    weapon('station-chapel', 'r-44', -26, 0, 21),
    weapon('station-corsie', 'dmr-3', 8, 0, -22),
    weapon('station-canopy', 'lmg-75', -8, 0, 21),
    weapon('station-morgue', 'ak-74r', -5, -4.2, 6),
    weapon('station-heliport', 'vx-45', 22, 0, -20),
    { ...weapon('station-vault', 'br-3', 25, 0, 24), premium: true },
    { id: 'station-box', kind: 'box', x: 6, y: -4.2, z: 4, cost: STATION_COSTS.box },
    { id: 'station-ammo', kind: 'ammo', x: 14, y: 0, z: -2, cost: STATION_COSTS.ammo },
    { id: 'station-medkit', kind: 'medkit', x: -22, y: 0, z: -4, cost: STATION_COSTS.medkit },
  ],
  props: [
    // Cortile e viale: barelle e sedie a rotelle lasciate durante l'evacuazione.
    prop('gurney', -3, -7, 0.3), prop('gurney', 5, -4.6, -0.6), prop('wheelchair', -10, 14, 1.2), prop('gurney', 9, 18, 2.4),
    prop('wheelchair', 4, 22, -0.5), prop('iv-stand', -5, -6), prop('iv-stand', 9.5, -6.5),
    // Dietro le tende della quarantena (piene): brande.
    prop('bed', -8, -12.4, 0), prop('bed', 7, -12.4, 0),
    // Pronto soccorso.
    prop('gurney', -28, -10, 1.57), prop('gurney', -21, -11, 0.2), prop('iv-stand', -29, -4), prop('wheelchair', -20.5, -1.8, 3),
    // Corsie: letti in fila al piano terra e al primo piano.
    prop('bed', -9, -29, 1.57), prop('bed', -6, -29, 1.57), prop('bed', -3, -29, 1.57), prop('bed', 1, -29, 1.57),
    prop('iv-stand', -7.5, -28.2), prop('iv-stand', -1.5, -28.2),
    prop('bed', -9, -29, 1.57, 3.2), prop('bed', -5, -29, 1.57, 3.2), prop('gurney', 2, -22, 0, 3.2),
    // Obitorio.
    prop('gurney', -8, 9, 0, -4.2), prop('gurney', 3, 9.5, 0.1, -4.2),
    // Radiologia.
    prop('bed', 28, -11, 0), prop('wheelchair', 21.5, -6, 1),
  ],
  quest: [
    { id: 'cartella-paziente-zero', x: -28, y: 0, z: -12.5 },
    { id: 'registro-corsie', x: -6, y: 6.4, z: -27 },
    { id: 'cella-frigorifera', x: 10, y: -4.2, z: 9 },
    { id: 'campana-cappella', x: -26, y: 0, z: 25 },
  ],
}

// ---------------------------------------------------------------------------
// Borgo Cava (tappa 4): borgo di montagna attorno alla piazza della chiesa. Due anelli: la piazza
// e il giro dietro chiesa e cimitero, uniti dalla galleria di scavo sotto il piazzale di cava.
// ---------------------------------------------------------------------------

const BORGO_BUILDINGS: BuildingDefinition[] = [
  { id: 'chiesa', name: 'CHIESA', kind: 'building', x: 0, z: -14, width: 12, depth: 14, floors: 2, doors: ['south', 'north'], style: 'masonry', roof: 'gable', rotation: 0.14 },
  { id: 'municipio', name: 'MUNICIPIO', kind: 'building', x: -18, z: -2, width: 10, depth: 12, floors: 2, doors: ['east', 'north'], style: 'plaster', tint: 0xd9b27a, roof: 'gable', rotation: -0.3 },
  { id: 'osteria', name: 'OSTERIA', kind: 'building', x: 18, z: 2, width: 10, depth: 10, floors: 2, doors: ['north', 'south'], style: 'plaster', tint: 0xc98a72, roof: 'gable', rotation: 0.42 },
  { id: 'casa-sud', name: 'CASA TAMBURI', kind: 'building', x: -20, z: 20, width: 9, depth: 9, floors: 1, doors: ['north', 'east'], style: 'plaster', tint: 0xb9bba4, roof: 'gable', rotation: 0.55 },
  { id: 'casa-capocava', name: 'CASA DEL CAPOCAVA', kind: 'building', x: 20, z: 22, width: 9, depth: 8, floors: 1, doors: ['north'], style: 'plaster', tint: 0xd8c489, roof: 'gable', rotation: -0.38 },
  { id: 'funivia', kind: 'tower', x: 26, z: -22, width: 10, depth: 8, floors: 1, doors: [], style: 'industrial', rotation: 0.25 },
  { id: 'magazzino', name: 'MAGAZZINO', kind: 'building', x: -26, z: -22, width: 12, depth: 10, floors: 1, doors: ['south', 'east'], style: 'industrial', rotation: -0.22 },
]

/** Galleria sotto il piazzale: rampe a ovest e a sud, quella est è chiusa da un cancello. */
const BORGO_TUNNEL: UndergroundDefinition = {
  id: 'galleria',
  name: 'GALLERIA DI SCAVO',
  minX: -12,
  maxX: 12,
  minZ: -38,
  maxZ: -27,
  depth: 4.2,
  entrances: [
    { x: -11.4, z: -32.5, direction: 'east' },
    { x: 0, z: -27.6, direction: 'north' },
    { x: 11.4, z: -32.5, direction: 'west' },
  ],
  props: [
    { x: -4, z: -36.6, width: 2.4, depth: 1.4, height: 1.2 },
    { x: 8, z: -36.4, width: 2.2, depth: 1.6, height: 1.5 },
  ],
}

export const BORGO_CAVA: MapDefinition = {
  id: 'borgo-cava',
  name: 'Borgo Cava',
  // Nebbia fredda di montagna; la scaldano lampioni e falò.
  theme: {
    background: 0x090b10, fog: 0x1c222c, fogDensity: 0.012, skyTop: 0x06080d, skyHorizon: 0x232c3a, skyGlow: 0x5d6f8c,
    hemisphereSky: 0xb9c6da, hemisphereGround: 0x17140f, keyLight: 0xd6e2ff, keyIntensity: 2.9, rimLight: 0xffa15c, rimIntensity: 0.6,
    ground: ['#2b2a28', '#434039'], surface: 'village', weather: 'none', particles: 0xb8c2cf,
  },
  arenaLimit: 40,
  playerSpawn: { x: 0, z: 33 },
  enemySpawnRadius: 39,
  extraction: { x: -24, z: -34 },
  generator: { x: 30, z: 8 },
  horizon: 'mountains',
  buildings: BORGO_BUILDINGS,
  underground: [BORGO_TUNNEL],
  bonfires: [
    { x: -3, z: 24 }, { x: 5, z: 4 }, { x: -18, z: 10 }, { x: 14, z: -14 }, { x: -7.7, z: -14.2 }, { x: -18, z: -33 }, { x: 28, z: 16 },
  ],
  obstacles: [
    // Piazza: fontana di marmo asciutta, barricata dei paesani verso la chiesa.
    { id: 'fountain', x: 0, z: 8, width: 3.2, height: 1, depth: 3.2, style: 'stone', rotation: 0.7854 },
    { id: 'barricade-west', x: -9, z: 2, width: 3.4, height: 1, depth: 0.7, style: 'sandbags', rotation: 0.5 },
    { id: 'barricade-east', x: 8, z: -2, width: 0.7, height: 1, depth: 3.4, style: 'sandbags', rotation: 0.35 },
    // Cimitero a ovest della chiesa: il muro curvo lascia un corridoio aperto alle due estremità.
    ...wallArc('cemetery-west', -4, -15, 9.2, 2.65, 3.6, 1.9),
    // Campanile accanto alla chiesa: si vede da tutto il borgo.
    { id: 'campanile', ...inBuilding(BORGO_BUILDINGS[0]!, 7.6, -17), width: 3, height: 17, depth: 3, rotation: 0.14, style: 'belfry' },
    // Vicoli: muri degli orti in curva attorno alle case.
    ...wallArc('garden-west', -20, 20, 8.5, -1.15, -0.4, 2.2),
    ...wallArc('garden-east', 20, 22, 8.5, 2.4, 3.6, 2.2),
    ...wallArc('lane-east', 18, 2, 11, -0.75, -0.25, 2.2),
    ...wallArc('lane-west', -18, -2, 11.5, 1.9, 2.5, 2.2),
    // Muretto di pietra attorno alla piazza tonda.
    ...wallArc('square-east', 0, 8, 9.5, 0.25, 1, 0.9, 'stone'),
    ...wallArc('square-west', 0, 8, 9.5, 2.2, 2.9, 0.9, 'stone'),
    // Piazzale di cava: blocchi di marmo pronti per la discesa a valle.
    { id: 'marble-a', x: -16, z: -27, width: 2.6, height: 1.6, depth: 1.8, style: 'stone', rotation: 0.4 },
    { id: 'marble-b', x: 16, z: -31, width: 2.4, height: 1.5, depth: 2.4, style: 'stone', rotation: -0.6 },
    { id: 'marble-c', x: 18.2, z: -33.4, width: 1.8, height: 1, depth: 2.2, style: 'stone', rotation: 0.9 },
    { id: 'marble-d', x: 10, z: -23, width: 3, height: 1.9, depth: 1.8, style: 'stone', rotation: -0.3 },
    { id: 'marble-e', x: 30, z: -34, width: 3.2, height: 2.2, depth: 2, style: 'stone', rotation: 0.25 },
    { id: 'marble-f', x: 31, z: -10, width: 2, height: 1.2, depth: 2.6, style: 'stone', rotation: -0.45 },
    // Strada d'accesso: pullman dei malati e auto abbandonate.
    { id: 'bus', x: 10, z: 32, width: 8, height: 2.8, depth: 2.6, style: 'container', rotation: -0.25 },
    { id: 'car-square', x: -12.5, z: 11, width: 2.2, height: 1.5, depth: 4.6, style: 'car', rotation: 0.5 },
    { id: 'car-road', x: -9, z: 32, width: 4.6, height: 1.5, depth: 2.2, style: 'car', rotation: 0.35 },
    { id: 'barrier-west', x: -27, z: 28, width: 4, height: 1, depth: 0.6, style: 'cover', rotation: -0.4 },
    { id: 'barrier-east', x: 31, z: 22, width: 0.6, height: 1, depth: 4, style: 'cover', rotation: 0.3 },
    ...crateStack('crates-osteria', 13, 9.5),
    ...crateStack('crates-magazzino', -15.5, -18, false),
    ...barrels('barrels-generator', 33, 12),
    ...barrels('barrels-funivia', 19, -20),
    ...cornerPillars(38, 7),
  ],
  doors: [
    { id: 'galleria-gate', x: 11.85, z: -32.5, width: 0.36, depth: 2.6, height: 2.5, cost: 12, underground: { id: 'galleria', entrance: 2 } },
    buildingDoor('capocava-door', BORGO_BUILDINGS[4]!, 'north', 10),
    buildingDoor('magazzino-door', BORGO_BUILDINGS[6]!, 'south', 8),
  ],
  stations: [
    weapon('station-road', 'smg-9', 4, 0, 28),
    weapon('station-square', 'r-44', -4, 0, 5),
    { ...weapon('station-chiesa', 'dmr-3', 3, 0, -18), ...inBuilding(BORGO_BUILDINGS[0]!, 3, -18) },
    { ...weapon('station-municipio', 'ap-18', -16, 0, -5), ...inBuilding(BORGO_BUILDINGS[1]!, -16, -5) },
    { ...weapon('station-osteria', 'sg-6', 20, 0, 5), ...inBuilding(BORGO_BUILDINGS[2]!, 20, 5) },
    { ...weapon('station-casa-sud', 'vx-45', -18, 0, 22), ...inBuilding(BORGO_BUILDINGS[3]!, -18, 22) },
    weapon('station-funivia', 'lmg-75', 22, 0, -15),
    weapon('station-galleria', 'ak-74r', -4, -4.2, -30),
    { ...weapon('station-vault', 'br-3', 22, 0, 24), ...inBuilding(BORGO_BUILDINGS[4]!, 22, 24), premium: true },
    { id: 'station-box', kind: 'box', x: 4, y: -4.2, z: -36, cost: STATION_COSTS.box },
    { id: 'station-ammo', kind: 'ammo', x: -9, y: 0, z: -4, cost: STATION_COSTS.ammo },
    { id: 'station-medkit', kind: 'medkit', x: 10, y: 0, z: 14, cost: STATION_COSTS.medkit },
  ],
  props: [
    // Cimitero: file di croci.
    prop('cross', -11.5, -18, 0.1), prop('cross', -9.6, -17.8, -0.1), prop('cross', -11.4, -15.6, 0.2), prop('cross', -9.4, -15.4, 0), prop('cross', -11.6, -13.2, -0.2),
    prop('cross', -9.7, -13, 0.1),
    // Piazza e falò: panche e legna.
    prop('bench', -4, 8, 1.57), prop('bench', 4.2, 9, -1.57), prop('bench', 5, 5.9, 3.14), prop('bench', -5.2, 24.4, 1.4), prop('woodpile', -5, 27, 0.2),
    prop('woodpile', 11.3, 2.4, 1.9), prop('woodpile', -18, 13.4, 0), prop('woodpile', 25.5, 17, 1.2),
    // Chiesa: panche spostate.
    { ...prop('bench', -1, -16, 3.14), ...inBuilding(BORGO_BUILDINGS[0]!, -1, -16), rotation: 3.28 }, { ...prop('bench', -1, -17.6, 3.14), ...inBuilding(BORGO_BUILDINGS[0]!, -1, -17.6), rotation: 3.28 }, { ...prop('bench', 2.6, -12, 0.5), ...inBuilding(BORGO_BUILDINGS[0]!, 2.6, -12), rotation: 0.64 },
    // Cava: carrelli fuori e in galleria.
    prop('cart', -18.5, -30, 0.4), prop('cart', 16, -26.6, 1.2), prop('cart', 12.5, -19.5, -0.3),
    prop('cart', -8, -36, 0, -4.2), prop('cart', 5.5, -29.4, 0.1, -4.2),
    // Funivia: la cabina ferma accanto alla piattaforma.
    { ...prop('cable-cabin', 26, -28, 1.5708, 3.3), ...inBuilding(BORGO_BUILDINGS[5]!, 26, -28), rotation: 1.5708 + 0.25 },
  ],
  quest: [
    { id: 'registro-parrocchiale', y: 3.2, ...inBuilding(BORGO_BUILDINGS[0]!, 3, -17) },
    { id: 'tomba-fondatore', x: -10.5, y: 0, z: -16.8 },
    { id: 'carrello-galleria', x: -8, y: -4.2, z: -34.8 },
    { id: 'cabina-funivia', y: 3.2, ...inBuilding(BORGO_BUILDINGS[5]!, 26, -24) },
  ],
}

// Ostia Lido (prima mappa da modello 3D): stazione Lido Centro e piazzale dei bus, di notte. Grafica e
// collisioni dal GLB importato (scripts/import-ostia.py); banchine e atrio sono piani rialzati con
// gradini, il sottopassaggio collega il piazzale al lato nord dei binari.
const PLATFORM_TOP = 0.75
const ATRIUM_FLOOR = 0.87
/** Banchine: bordo verso i binari a nord (z minore) e a sud. */
const OSTIA_PLATFORMS = [
  { id: 'banchina-1', north: -13, south: -7 },
  { id: 'banchina-2', north: -25, south: -19 },
  { id: 'banchina-3', north: -36.75, south: -31.25 },
] as const
const OSTIA_CROSSINGS = [-46, -12, 46]
const OSTIA_LIMIT = 70

/** Due gradini da 0,25 m contro il bordo della banchina; `outward` è il verso dal bordo al binario. */
function platformSteps(id: string, x: number, edge: number, outward: 1 | -1): { obstacles: MapObstacleDefinition[]; link: MapLevelLink } {
  const step = (suffix: string, from: number, height: number): MapObstacleDefinition =>
    ({ id: `${id}-${suffix}`, x, z: edge + outward * (from + 0.5), width: 2.4, height, depth: 1, style: 'step' })
  return {
    obstacles: [step('alto', 0, 0.5), step('basso', 1, 0.25)],
    link: { id, from: GROUND_AREA, to: id.split('/')[0]!, a: { x, z: edge + outward * 3.2 }, b: { x, z: edge - outward * 1.5 } },
  }
}

const OSTIA_STEPS = [
  ...OSTIA_PLATFORMS.flatMap((platform, index) => OSTIA_CROSSINGS.flatMap((x) => [
    platformSteps(`${platform.id}/nord${x}`, x, platform.north, -1),
    ...(index > 0 ? [platformSteps(`${platform.id}/sud${x}`, x, platform.south, 1)] : []),
  ])),
  // Prima banchina: dal piazzale, oltre i due annessi.
  platformSteps('banchina-1/ovest', -60, -7, 1),
  platformSteps('banchina-1/est', 50, -7, 1),
]

const OSTIA_UNDERPASS: UndergroundDefinition = {
  id: 'sottopasso',
  name: 'SOTTOPASSAGGIO',
  minX: 8,
  maxX: 16,
  minZ: -48.6,
  maxZ: 16.6,
  depth: 4.2,
  entrances: [
    { x: 12, z: 16, direction: 'north' },
    { x: 12, z: -48, direction: 'south' },
  ],
  props: [
    { x: 9.4, z: -12, width: 1.4, depth: 2.4, height: 1.1 },
    { x: 14.6, z: -27, width: 1.4, depth: 2.6, height: 1.2 },
  ],
}

export const OSTIA_LIDO: MapDefinition = {
  id: 'ostia-lido',
  name: 'Ostia Lido',
  // Notte umida di mare: foschia salmastra, lampioni al sodio.
  theme: {
    background: 0x070a0e, fog: 0x141b22, fogDensity: 0.0125, skyTop: 0x05070b, skyHorizon: 0x1b2532, skyGlow: 0x6a4a36,
    hemisphereSky: 0xa9b8c8, hemisphereGround: 0x15130f, keyLight: 0xffd2a0, keyIntensity: 2.8, rimLight: 0x6f8fb0, rimIntensity: 0.7,
    ground: ['#2a2b2c', '#3c3e40'], weather: 'drizzle', particles: 0x9fb2c0,
  },
  arenaLimit: OSTIA_LIMIT,
  playerSpawn: { x: 0, z: 26 },
  enemySpawnRadius: OSTIA_LIMIT - 1,
  extraction: { x: -20, z: 38 },
  generator: { x: 13, z: 39 },
  model: { url: assetUrl(OSTIA_MODEL_URL), solids: OSTIA_SOLIDS },
  levels: [
    { id: 'atrio', y: ATRIUM_FLOOR, minX: -29.5, maxX: 29.5, minZ: -6.6, maxZ: 4 },
    ...OSTIA_PLATFORMS.map((platform) => ({ id: platform.id, y: PLATFORM_TOP, minX: -OSTIA_LIMIT, maxX: OSTIA_LIMIT, minZ: platform.north, maxZ: platform.south })),
    // Le banchine attraversano tutta l'area: binari e lato nord sono terreno separato dal piazzale.
    { id: 'binario-a', y: 0, minX: -OSTIA_LIMIT, maxX: OSTIA_LIMIT, minZ: -19, maxZ: -13 },
    { id: 'binario-b', y: 0, minX: -OSTIA_LIMIT, maxX: OSTIA_LIMIT, minZ: -31.25, maxZ: -25 },
    { id: 'lato-nord', y: 0, minX: -OSTIA_LIMIT, maxX: OSTIA_LIMIT, minZ: -OSTIA_LIMIT, maxZ: -36.75 },
  ],
  levelLinks: [
    // Gradini dell'ingresso ai lati del pilastro centrale.
    { id: 'atrio-ingresso-ovest', from: GROUND_AREA, to: 'atrio', a: { x: -2.2, z: 10.5 }, b: { x: -2.2, z: 2.5 } },
    { id: 'atrio-ingresso-est', from: GROUND_AREA, to: 'atrio', a: { x: 2.2, z: 10.5 }, b: { x: 2.2, z: 2.5 } },
    // I tre passaggi dell'atrio verso la prima banchina.
    ...[-20, 0, 20].map((x) => ({ id: `atrio-banchina${x}`, from: 'atrio', to: 'banchina-1', a: { x, z: -5 }, b: { x, z: -10 } })),
    ...OSTIA_STEPS.map((steps) => steps.link),
  ],
  buildings: [],
  underground: [OSTIA_UNDERPASS],
  dressing: OSTIA_PIAZZALE,
  shops: OSTIA_SHOPS,
  facadeRows: OSTIA_FACADE_ROWS,
  // Metromare (Roma–Lido): convogli da 6 casse, 108 m, che fermano a Lido Centro. Nella realtà ne
  // passa uno ogni 15 minuti; in partita uno ogni due minuti e mezzo, alternando i due binari.
  trains: {
    tracks: [
      { id: 'binario-a', z: -16, direction: -1 },
      { id: 'binario-b', z: -28.125, direction: 1 },
    ],
    length: 108, width: 2.83, period: 150, firstAt: 50, dwell: 20, entrySpeed: 15, departAcceleration: 0.9,
    reach: OSTIA_LIMIT + 54 + 30,
  },
  obstacles: [
    // Gradini al posto della rampa d'ingresso (il modello la disegna inclinata).
    { id: 'ingresso-basso', x: 0, z: 7.75, width: 8, height: 0.29, depth: 2.5, style: 'step' },
    { id: 'ingresso-alto', x: 0, z: 5.25, width: 8, height: 0.58, depth: 2.5, style: 'step' },
    ...OSTIA_STEPS.flatMap((steps) => steps.obstacles),
    // Arredi dell'atrio disegnati dal modello: qui solo la collisione.
    { id: 'edicola-atrio', x: 16, z: -4, width: 7, height: 3.7, depth: 2.4, style: 'model' },
    // Piazzale ricostruito da OpenStreetMap: arredi (collisioni) e auto in sosta.
    ...streetDressingSolids(OSTIA_PIAZZALE),
    ...shopSolids(OSTIA_SHOPS),
    // Tornelli del modello davanti ai passaggi verso i binari: il mobile ferma, si passa fra l'uno e l'altro.
    ...[-4.5, -1.5, 1.5, 4.5].map((x, index): MapObstacleDefinition => ({ id: `tornello-${index + 1}`, x, z: -5.6, width: 0.35, height: ATRIUM_FLOOR + 1.05, depth: 1.4, style: 'model' })),
    ...OSTIA_PARKED_CARS.map((car): MapObstacleDefinition => ({ id: car.id, x: car.x, z: car.z, width: 'alongZ' in car ? 2.2 : 4.6, height: 1.5, depth: 'alongZ' in car ? 4.6 : 2.2, style: 'car' })),
    // Lato nord, oltre i binari: deposito del cantiere della linea.
    { id: 'container-nord', x: -30, z: -46, width: 6, height: 2.6, depth: 2.4, style: 'container', rotation: 0.1 },
    ...crateStack('casse-nord', 24, -44, false),
    ...barrels('fusti-banchina', -38, -46),
    { id: 'sacchi-nord', x: -10, z: -45, width: 3.4, height: 1, depth: 0.7, style: 'sandbags' },
  ],
  doors: [
    { id: 'sottopasso-nord', x: 12, z: -48.45, width: UNDERGROUND_STAIR_WIDTH + 0.2, depth: 0.36, height: 2.5, cost: 12, underground: { id: 'sottopasso', entrance: 1 } },
    // Saracinesche delle botteghe dell'atrio (dentro, l'arma premium e le munizioni).
    // Alte fino all'architrave (piano dell'atrio + 2,3 m), sotto l'insegna.
    { id: 'tabacchi-saracinesca', ...shopDoorPlacement(OSTIA_SHOPS[0]!), height: ATRIUM_FLOOR + 2.3, cost: 10 },
    { id: 'biglietteria-saracinesca', ...shopDoorPlacement(OSTIA_SHOPS[1]!), height: ATRIUM_FLOOR + 2.3, cost: 8 },
  ],
  stations: [
    weapon('station-piazzale', 'smg-9', 4, 0, 25.6),
    weapon('station-atrio', 'r-44', -21, ATRIUM_FLOOR, 1),
    weapon('station-banchina-1', 'sg-6', -30, PLATFORM_TOP, -10),
    weapon('station-banchina-2', 'dmr-3', 20, PLATFORM_TOP, -22),
    weapon('station-banchina-3', 'lmg-75', -20, PLATFORM_TOP, -34),
    weapon('station-sottopasso', 'ak-74r', 12, -4.2, -20),
    weapon('station-nord', 'vx-45', 34, 0, -46),
    { ...weapon('station-tabacchi', 'br-3', -14, ATRIUM_FLOOR, -4.3), premium: true },
    { id: 'station-box', kind: 'box', x: 12, y: -4.2, z: -32, cost: STATION_COSTS.box },
    { id: 'station-ammo', kind: 'ammo', x: -6, y: 0, z: 13, cost: STATION_COSTS.ammo },
    { id: 'station-medkit', kind: 'medkit', x: 8, y: ATRIUM_FLOOR, z: 0, cost: STATION_COSTS.medkit },
  ],
  props: [
    // Banchine: le panche ci sono già nel modello (x ±20 e ±55); qui solo due carrelli lungo i binari.
    prop('cart', -30, -21.5, 0, PLATFORM_TOP), prop('cart', 34, -33.5, Math.PI, PLATFORM_TOP),
    // Panchine della piazza sotto i pini.
    prop('bench', -36, 38.6, 0, 0.12), prop('bench', 0, 38.6, 0, 0.12), prop('bench', 26, 38.6, 0, 0.12),
    // Marciapiedi dei palazzi: panchine fra una bottega e l'altra, schienale verso il muro.
    prop('bench', 54, 26, -Math.PI / 2, 0.12), prop('bench', 54, 37, -Math.PI / 2, 0.12), prop('bench', 54, 50, -Math.PI / 2, 0.12),
    prop('bench', -60.4, 31, Math.PI / 2, 0.12), prop('bench', -60.4, 53, Math.PI / 2, 0.12),
    // Atrio: due panche contro la facciata, rivolte verso i tornelli, lontane da postazioni e passaggi.
    prop('bench', 22, 3, Math.PI, ATRIUM_FLOOR), prop('bench', 25.5, 3, Math.PI, ATRIUM_FLOOR), prop('cart', 10.5, -40, 0.2, -4.2), prop('gurney', 14, 0, 1.5, -4.2),
  ],
  quest: [
    { id: 'tabellone-partenze', x: 0, y: ATRIUM_FLOOR, z: -3 },
    { id: 'tornelli-sottopasso', x: 12, y: -4.2, z: -8 },
    { id: 'cabina-capostazione', x: 40, y: PLATFORM_TOP, z: -34 },
    { id: 'navetta-bus', x: -12, y: 0, z: 17.6 },
  ],
}

export const MAPS = [STATION_13, DEPOT_06, DISTRICT_ZERO, PORT_09, LAB_21, METRO_07, OSPEDALE_SR, BORGO_CAVA, OSTIA_LIDO] as const

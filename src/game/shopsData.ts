/**
 * Negozi delle mappe (senza Three.js): botteghe percorribili con vetrine e porta, e vetrine sulle
 * facciate dei palazzi. La grafica è in `shops.ts`; qui stanno dati, collisioni e porte.
 */
import type { MapObstacleDefinition } from './maps'

export type ShopKind = 'tabacchi' | 'bar' | 'edicola' | 'biglietteria' | 'barbiere' | 'foto' | 'coltelleria' | 'fototessera'
/** Verso in cui guarda la vetrina. */
export type ShopFacing = 'north' | 'south' | 'east' | 'west'

export interface ShopDefinition {
  id: string
  /** Testo dell'insegna (nome reale dell'attività, dati OpenStreetMap). */
  name: string
  kind: ShopKind
  /** Centro della vetrina (per le botteghe: centro della stanza). */
  x: number
  z: number
  y?: number
  facing: ShopFacing
  width: number
  /** Botteghe percorribili: profondità della stanza; assente = solo vetrina sulla facciata. */
  depth?: number
  height?: number
  /** Saracinesca abbassata (di notte alcuni negozi sono chiusi). */
  closed?: boolean
}

export const SHOP_DOOR_WIDTH = 2.2
const WALL = 0.2

/** Assi locali della vetrina: `along` corre lungo il fronte, `out` esce verso la strada. */
/**
 * Fronte di un palazzo sul piazzale: piano terra continuo a botteghe (quelle vere di `shops` più
 * saracinesche abbassate e portoni), cornicione, piani alti con finestre, persiane e balconi.
 * `x` è la superficie del muro; il fronte corre lungo Z da `zMin` a `zMax`.
 */
export interface FacadeRow {
  id: string
  x: number
  zMin: number
  zMax: number
  facing: 'east' | 'west'
  height: number
  /** Colore dell'intonaco dei piani alti. */
  plaster: number
}

export function shopAxes(facing: ShopFacing): { along: { x: number; z: number }; out: { x: number; z: number } } {
  if (facing === 'south') return { along: { x: 1, z: 0 }, out: { x: 0, z: 1 } }
  if (facing === 'north') return { along: { x: -1, z: 0 }, out: { x: 0, z: -1 } }
  if (facing === 'east') return { along: { x: 0, z: -1 }, out: { x: 1, z: 0 } }
  return { along: { x: 0, z: 1 }, out: { x: -1, z: 0 } }
}

function box(shop: ShopDefinition, id: string, along: number, out: number, width: number, depth: number, height: number): MapObstacleDefinition {
  const axes = shopAxes(shop.facing)
  const x = shop.x + axes.along.x * along + axes.out.x * out
  const z = shop.z + axes.along.z * along + axes.out.z * out
  const alongX = axes.along.x !== 0
  return { id: `${shop.id}-${id}`, x, z, width: alongX ? width : depth, depth: alongX ? depth : width, height, style: 'model' }
}

/** Collisioni delle botteghe: pareti, vetrine ai lati della porta, bancone. Le vetrine di facciata non ne hanno. */
export function shopSolids(shops: readonly ShopDefinition[]): MapObstacleDefinition[] {
  const solids: MapObstacleDefinition[] = []
  for (const shop of shops) {
    if (!shop.depth) continue
    const height = (shop.height ?? 3) + (shop.y ?? 0)
    const half = shop.depth / 2
    solids.push(box(shop, 'fondo', 0, -half + WALL / 2, shop.width, WALL, height))
    for (const side of [-1, 1]) {
      solids.push(box(shop, side < 0 ? 'lato-sx' : 'lato-dx', side * (shop.width / 2 - WALL / 2), 0, WALL, shop.depth, height))
      const window = (shop.width - SHOP_DOOR_WIDTH) / 2
      solids.push(box(shop, side < 0 ? 'vetrina-sx' : 'vetrina-dx', side * (SHOP_DOOR_WIDTH / 2 + window / 2), half - WALL / 2, window, WALL, height))
    }
    // Bancone lungo il fondo, con il passaggio per il gestore a un lato.
    solids.push(box(shop, 'bancone', -0.6, -half + 1.35, shop.width - 2.2, 0.6, 1.05 + (shop.y ?? 0)))
  }
  return solids
}

/** Porta della bottega (saracinesca da aprire con i punti): centro e misure sul fronte. */
export function shopDoorPlacement(shop: ShopDefinition): { x: number; z: number; width: number; depth: number } {
  const axes = shopAxes(shop.facing)
  const half = (shop.depth ?? 0) / 2
  const alongX = axes.along.x !== 0
  return {
    x: shop.x + axes.out.x * (half - WALL / 2),
    z: shop.z + axes.out.z * (half - WALL / 2),
    width: alongX ? SHOP_DOOR_WIDTH : 0.3,
    depth: alongX ? 0.3 : SHOP_DOOR_WIDTH,
  }
}

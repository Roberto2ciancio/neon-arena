import { createSolid } from './collision'
import type { CollisionObstacle } from './collision'
import { createTurn } from './orientation'
import { setTerrainPits } from './world'
import type { MapDefinition } from './maps'
import { NavigationGraph } from './navigation'
import { expandStructures } from './structures'
import type { ExpandedStructures } from './structures'
import { expandUnderground } from './underground'
import type { ExpandedUnderground } from './underground'

const structureCache = new Map<string, ExpandedStructures>()
const undergroundCache = new Map<string, ExpandedUnderground>()

/** Sottosuolo espanso della mappa (vuoto se non ne ha). */
export function getMapUnderground(map: MapDefinition): ExpandedUnderground {
  const cached = undergroundCache.get(map.id)
  if (cached) return cached
  const underground = expandUnderground(map.underground ?? [])
  undergroundCache.set(map.id, underground)
  return underground
}

/**
 * Strutture espanse della mappa (edifici e sottosuolo), con i collegamenti delle porte
 * acquistabili marcati.
 */
export function getMapStructures(map: MapDefinition): ExpandedStructures {
  const cached = structureCache.get(map.id)
  if (cached) return cached
  const structures = expandStructures(map.buildings)
  const underground = getMapUnderground(map)
  structures.boxes.push(...underground.boxes)
  structures.areas.push(...underground.areas)
  structures.links.push(...underground.links)
  structures.lights.push(...underground.lights)
  for (const door of map.doors) {
    const linkId = door.building
      ? `${door.building.id}-door-${door.building.side}`
      : door.underground ? `${door.underground.id}-entrance-${door.underground.entrance}` : null
    const link = linkId ? structures.links.find((candidate) => candidate.id === linkId) : undefined
    if (link) link.doorId = door.id
  }
  structureCache.set(map.id, structures)
  return structures
}

/** Solido di una pianta della mappa, eventualmente ruotata sul proprio centro. */
function footprintSolid(definition: { id: string; x: number; z: number; width: number; height: number; depth: number; rotation?: number }): CollisionObstacle {
  return createSolid(
    definition.id,
    definition.x - definition.width / 2, 0, definition.z - definition.depth / 2,
    definition.x + definition.width / 2, definition.height, definition.z + definition.depth / 2,
    createTurn(definition.x, definition.z, definition.rotation),
  )
}

/** Solidi statici: ostacoli della mappa e parti degli edifici (porte escluse). */
export function createStaticSolids(map: MapDefinition): CollisionObstacle[] {
  const solids: CollisionObstacle[] = map.obstacles.map(footprintSolid)
  for (const part of getMapStructures(map).boxes) {
    const solid = createSolid(part.id, ...part.min, ...part.max, part.turn)
    if (part.slope) {
      const { x, z } = part.slope
      solid.slope = part.turn ? { x: x * part.turn.cos + z * part.turn.sin, z: z * part.turn.cos - x * part.turn.sin } : part.slope
    }
    solids.push(solid)
  }
  // Il pavimento implicito scende nelle fosse del sottosuolo (solo per questa lista di solidi).
  setTerrainPits(solids, getMapUnderground(map).pits)
  return solids
}

export function createDoorSolid(door: MapDefinition['doors'][number]): CollisionObstacle {
  return footprintSolid(door)
}

export function createNavigation(map: MapDefinition): NavigationGraph {
  const structures = getMapStructures(map)
  return new NavigationGraph(structures.areas, structures.links)
}

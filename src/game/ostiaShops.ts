/**
 * Negozi veri di Lido Centro (OpenStreetMap, © OpenStreetMap contributors, ODbL), con i nomi delle
 * insegne. Dentro la stazione: tabaccheria Lamda, biglietteria, edicola, cabina delle fototessere.
 * Accanto: Caffè Lido. Sui palazzi del piazzale: bar, barbieri, fotografo e coltelleria.
 */
import type { ShopDefinition } from './shopsData'

const ATRIUM = 0.87

export const OSTIA_SHOPS: ShopDefinition[] = [
  // Atrio: botteghe contro la parete verso i binari, fra i passaggi alle banchine.
  { id: 'tabacchi-lamda', name: 'TABACCHI LAMDA', kind: 'tabacchi', x: -14, z: -5, y: ATRIUM, facing: 'south', width: 6, depth: 3.2, height: 3 },
  // Biglietteria fra il tabaccaio e il primo tornello (x −4,5): non deve coprire i varchi.
  { id: 'biglietteria', name: 'BIGLIETTERIA', kind: 'biglietteria', x: -8.1, z: -5, y: ATRIUM, facing: 'south', width: 5, depth: 3.2, height: 3 },
  // Edicola: il chiosco c'è già nel modello, qui l'insegna.
  { id: 'edicola', name: 'EDICOLA LIDO CENTRO', kind: 'edicola', x: 16, z: -2.75, y: ATRIUM + 1.2, facing: 'south', width: 6 },
  { id: 'fototessera', name: 'FOTOTESSERA', kind: 'fototessera', x: -27.4, z: 1.2, y: ATRIUM, facing: 'east', width: 1.4 },
  // Annesso est: bar con il portico.
  { id: 'caffe-lido', name: 'CAFFÈ LIDO', kind: 'bar', x: 37.5, z: 3.85, facing: 'south', width: 9 },
  // Palazzo a est del piazzale (vetrine verso ovest).
  { id: 'pepe-lab', name: 'PEPE LAB', kind: 'bar', x: 56.3, z: 20, facing: 'west', width: 6 },
  { id: 'barber-il-nilo', name: 'BARBER SHOP IL NILO', kind: 'barbiere', x: 56.3, z: 32, facing: 'west', width: 5 },
  { id: 'patrizi-fotografia', name: 'PATRIZI FOTOGRAFIA', kind: 'foto', x: 56.3, z: 42, facing: 'west', width: 6, closed: true },
  // Palazzo a ovest (vetrine verso est).
  { id: 'central-bar', name: 'CENTRAL BAR', kind: 'bar', x: -62.6, z: 23, facing: 'east', width: 6 },
  { id: 'iannone-coltelleria', name: 'IANNONE COLTELLERIA', kind: 'coltelleria', x: -62.6, z: 38.5, facing: 'east', width: 5, closed: true },
  { id: 'greed-lounge', name: 'GREED LOUNGE BAR', kind: 'bar', x: -62.6, z: 44.5, facing: 'east', width: 5 },
  { id: 'franks-cut', name: "FRANK'S CUT", kind: 'barbiere', x: -62.6, z: 62, facing: 'east', width: 5, closed: true },
]

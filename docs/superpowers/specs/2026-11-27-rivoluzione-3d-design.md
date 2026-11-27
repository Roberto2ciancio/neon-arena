# Neon Arena 3D — rivoluzione grafica e di gioco (design)

Data: 2026-11-27 · Repo: clone locale `neon-arena-3d` (mai push verso `neon-arena`, che è la versione online)

## Intento

Trasformare Neon Arena in un FPS dall'aspetto realistico, funzionante e soprattutto fluido, giocabile da chiunque abbia un PC uguale o superiore a quello di sviluppo (Intel Iris Xe, grafica integrata). Spunto da Call of Duty per meccaniche e modalità, senza copiarne nomi, mappe, modelli o grafica.

## Obiettivi

- **Fluidità prima di tutto:** 60 FPS stabili in partita a 1080p su Iris Xe con il preset automatico; frame time al 95° percentile sotto 20 ms; nessuno scatto da compilazione shader o caricamento a metà partita.
- **Realismo:** materiali PBR, luci e ombre credibili, modelli dettagliati, risoluzione nitida (niente rendering al 60% della risoluzione come oggi sul preset basso).
- **Scalabilità:** le schede dedicate ottengono più qualità (ombre, riflessi, distanza) senza peggiorare l'esperienza sulle integrate.
- **Funzionale:** modalità e sistemi esistenti che funzionano male vanno sistemati, non solo abbelliti.

## Non obiettivi

- Riscrivere il gioco in un motore nativo (Godot/Unreal).
- Ottimizzare per telefono (i controlli touch restano, ma il riferimento è il PC).
- Pubblicare online: tutto resta nel clone locale finché l'utente non decide altrimenti.

## Anti-obiettivi (fallimento anche se "funziona")

- Grafica più bella ma con scatti o FPS sotto 60 su Iris Xe.
- Immagine sfocata per tenere gli FPS.
- Regressioni nelle modalità esistenti (Zombie, co-op, TCT, armeria, account) o test disattivati/allentati.
- Contenuti riconoscibili di Call of Duty.

## Vincoli

- Three.js 0.187 + TypeScript + Vite, come oggi. Regole di `CLAUDE.md` (niente cambio del numero di luci in partita, prewarm dei nemici, test verdi senza allentare soglie).
- I test headless usano rendering software: la fluidità si misura con il benchmark su Chrome/Edge reale su questo PC.
- Asset solo nostri (generati) o CC0; nessuna risorsa remota a runtime.

## Approcci considerati

| | Strada | Esito |
|---|---|---|
| **A** | Partire dal restyling di Kimi (già nel clone, non committato) e migliorare in WebGL: fluidità, luci, post-processing, modelli Blender, mappe | **Scelto dall'utente.** Rischio basso, risultati visibili subito, adatto a Iris Xe |
| B | Come A ma migrando al renderer WebGPU | Scartato per ora: migrazione rischiosa, molti effetti da riscrivere; rivalutabile dopo |
| C | Riscrittura in motore nativo | Scartato: mesi di lavoro, si perdono sito, online e account |

L'exe per PC (Electron) non migliora la grafica: si fa per ultimo, come comodità.

## Sottoprogetti, in ordine

Ognuno avrà il suo piano; quelli dal 3 in poi passano prima da una breve discussione con l'utente.

1. **Base e fluidità** (dettagliato sotto).
2. **Luce e immagine:** antialiasing temporale o SMAA, occlusione ambientale più economica (o precalcolata sulle mappe), ombre a cascata limitate, sonde di luce, nebbia e riflessi dosati per preset.
3. **Modelli con Blender da script:** installazione di Blender (con conferma dell'utente), script Python in `tools/blender/` che generano glb con LOD e texture cotte; armi, oggetti di scena, kit modulari per edifici. Personaggi (zombie, mani) restano da asset CC0, migliorati.
4. **Mappe rifatte:** kit modulari, impostazione a tre corsie con linee di vista controllate, illuminazione curata per mappa.
5. **Modalità e gameplay ispirati a COD:** ricerca su come funzionano (deathmatch a squadre contro bot, conquista punti, cerca e distruggi, serie di uccisioni, vantaggi, scivolata e mira), scelta con l'utente, più correzione di ciò che oggi funziona male.
6. **Exe per PC** con Electron.

## Sottoprogetto 1 — Base e fluidità

- **Punto di partenza:** il lavoro di Kimi viene verificato (build, unit, E2E) e committato nel clone come base.
- **Benchmark integrato:** percorso di camera scriptato su ogni mappa più un'ondata con molti zombie; registra FPS medi, 1% low, frame time p95, draw call, triangoli, tempo di compilazione shader. Avviabile da URL (`?bench=1`) per ripeterlo su Chrome reale.
- **Profilazione e correzioni:** dai numeri del benchmark si decide dove intervenire. Candidati noti: SSAO classico a 16 campioni (costoso), cieli HDR e riflessi, numero di draw call degli asset glTF, ombre, materiali che compilano a metà partita.
- **Risoluzione dinamica:** al posto del `pixelRatioCap` fisso (0,6 sul basso), scala di rendering che si adatta per tenere 60 FPS, con nitidezza in uscita; la qualità automatica punta a 60 FPS (oggi 30) e può anche risalire.
- **Preset rivisti:** basso/medio/alto definiti dai risultati su Iris Xe (medio = riferimento fluido su integrata), alto per schede dedicate.
- **Verifica:** build, unit ed E2E verdi; benchmark su Chrome reale prima e dopo, con numeri riportati nel diario.

## Lasciato a chi costruisce

- La scelta delle tecniche precise dopo la profilazione (quale AO, quali passaggi tagliare per preset).
- Struttura interna del benchmark e formato dei risultati.

## Mie scelte da controllare

- Riferimento 60 FPS a 1080p su Iris Xe con preset automatico.
- Il lavoro di Kimi diventa la base senza rifarlo.
- Benchmark su Chrome/Edge reale come misura ufficiale della fluidità.

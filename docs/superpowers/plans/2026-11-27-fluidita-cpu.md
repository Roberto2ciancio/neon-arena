# Fluidità CPU — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Portare il benchmark a ≥ 60 FPS medi, p95 ≤ 20 ms, nessuno scatto > 100 ms su Iris Xe (preset medio) togliendo il lavoro CPU inutile misurato nell'analisi.

**Architecture:** Griglia spaziale degli ostacoli associata alla lista dei solidi (WeakMap, come le fosse del terreno) usata da tutte le funzioni di collisione; poi riduzione del costo per zombie (IA e animazione a frequenza ridotta con la distanza), poi lato rendering (matrici congelate, materiali condivisi, instancing), poi scatti (riserva zombie, preriscaldamento). Ogni passo misurato col benchmark.

**Tech Stack:** Three.js 0.187, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-27-rivoluzione-3d-v2-design.md` (tappa 1) · analisi `docs/analisi/2026-11-27-analisi-completa.md`.

## Global Constraints

- Clone locale, mai push. `git add` per nome. Niente soglie/timeout allentati.
- Comportamento di gioco identico: le collisioni con la griglia devono dare gli stessi risultati della scansione completa.
- Misura ufficiale: `?bench=all&quality=medium` su Chrome reale (Iris Xe), build di produzione.

## Review Focus

- Porta aperta/chiusa, torretta piazzata, barricata rotta (la lista dei solidi cambia a metà partita) → la griglia si aggiorna subito (test in Task 1).
- Solidi enormi (pavimenti, solette del sottosuolo) che coprono molte celle → trovati da ogni cella, senza doppioni (Task 1).
- Corpi fuori dall'arena o con coordinate negative → interrogazione corretta (Task 1).
- Raggi lunghi (linea di vista, proiettili) → stessi risultati della scansione completa (Task 1).
- Zombie lontani aggiornati meno spesso → nessuno zombie che attraversa muri o resta fermo (Task 2).

---

### Task 1: Griglia spaziale dei solidi

**Files:** Create `src/game/solidGrid.ts`, `src/game/solidGrid.test.ts`; Modify `src/game/world.ts` (getGroundHeight, getCeilingHeight, resolveBodyCollisions, findMantleLedge), `src/game/collision.ts` (resolveCircleCollisions, raycastObstacles), `src/game/Game.ts`/`TctGame.ts` (dopo ogni push/splice di `obstacles`: `markSolidsChanged`).

**Interfaces — Produces:**
- `querySolids(solids: readonly CollisionObstacle[], minX: number, minZ: number, maxX: number, maxZ: number): readonly CollisionObstacle[]` — candidati (superinsieme dei solidi la cui impronta XZ interseca il rettangolo), senza doppioni.
- `markSolidsChanged(solids: readonly CollisionObstacle[]): void` — invalida la griglia di quella lista.
- La griglia si ricostruisce da sola anche se cambia `solids.length`.

- [ ] Test: per 500 rettangoli casuali su 300 box casuali (anche enormi e negativi), `querySolids` contiene tutti i box che la scansione completa trova; nessun doppione; dopo `push` e dopo `splice` + `markSolidsChanged` i risultati riflettono la lista nuova; `resolveBodyCollisions`/`getGroundHeight`/`raycastObstacles` danno risultati identici a prima su 1000 casi casuali (confronto con copia delle versioni a scansione completa nel test).
- [ ] Verifica RED, implementazione (celle da 4 m, chiave numerica, timbro per evitare doppioni), GREEN, `npm test`.
- [ ] Misura: profilazione `updateEnemies` con 28 zombie (prima 9,5 ms) e benchmark medio su Station 13 e District Zero; numeri nel diario.
- [ ] Commit `Spatial grid for collision solids`.

### Task 2: Costo per zombie

Profilare di nuovo `updateEnemies` per sotto-voce; ridurre le tre più costose (candidati: ricerca percorso, linea di vista, mixer delle animazioni oltre 25 m a metà frequenza, aggiramento a 7 direzioni solo quando bloccati). Test: uno zombie lontano raggiunge comunque il giocatore seguendo la navigazione; nessuno zombie dentro i solidi dopo 30 s simulati.

### Task 3: CPU del rendering

`matrixAutoUpdate = false` + `updateMatrix()` una volta per tutti gli oggetti statici della mappa; kit di materiali condivisi (dedup dei materiali identici); instancing/unione degli oggetti ripetuti (skill `threejs-perf`); ombre solo su oggetti grandi vicini. Test: conteggi della scena (oggetti con matrixAutoUpdate, materiali unici) sotto soglie fissate dopo la misura; screenshot prima/dopo identici a occhio.

### Task 4: Scatti

Riserva zombie preriscaldata sulla dimensione dell'orda massima, creata qualche modello per frame durante il caricamento; preriscaldamento di tutte le varianti di materiale (colpito, élite, ombra) prima della partita. Test E2E: comparsa di 24 zombie senza frame > 100 ms nel benchmark (misura reale).

### Task 5: Chiusura

Benchmark completo medio/basso, aggiornamento preset, suite completa, diario, commit.

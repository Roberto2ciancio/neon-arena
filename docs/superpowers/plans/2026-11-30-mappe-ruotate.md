# Mappe non ortogonali — Implementation Plan

**Goal:** edifici, ostacoli e porte a qualsiasi angolo, con Borgo Cava ridisegnato come prova.

**Architettura:** `orientation.ts` descrive una rotazione attorno a un perno. Ogni solido, piano o scatola di edificio può avere un `turn`: i dati locali restano una scatola dritta, i controlli portano il punto nel suo sistema e riportano indietro il risultato. `CollisionObstacle.box` resta l'involucro allineato agli assi, usato da griglia e scarto rapido. Senza `turn` il codice fa esattamente ciò che faceva.

**Vincoli:** mappe esistenti identiche (solidi, piani, collegamenti, detriti, lampioni); nessuna luce in più; nessuna chiamata di disegno in più per edificio ruotato; 60 FPS sul medio; niente allocazioni per controllo. Sottosuolo e confini dell'arena restano allineati agli assi.

1. `orientation.ts` + test; corpi, pavimenti, soffitti, raggi, rimbalzi (`collision.ts`, `world.ts`). Prova: simulazioni casuali nel mondo ruotato uguali a quelle nel mondo dritto.
2. Edifici, porte, ostacoli: `structures.ts`, `mapGeometry.ts`, `navigation.ts`, `groundPaths.ts`. Prova: edificio ruotato percorribile da fuori al tetto.
3. Chi legge le misure delle mappe: porte sfondate, coperture, corsa sui muri, passi, benchmark, lampioni, detriti, minimappa.
4. Grafica: `structureRendering.ts`, `mapBuilder.ts`, `mapDetails.ts`, `worldKit.ts`.
5. Borgo Cava: piazza irregolare, vicoli in curva, case storte; schermate.
6. Unit, E2E, benchmark, diario, commit.

**Da controllare:** proiettili radenti, scale e ringhiere ruotate, porta acquistabile ruotata, bersaglio in una stanza ruotata, TCT (minimappa e bot).

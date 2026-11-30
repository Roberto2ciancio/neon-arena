# Percorsi degli zombie — Implementation Plan

**Goal:** gli zombie aggirano muri ed edifici invece di restarci contro (oggi 6–30% dei percorsi simulati fallisce, secondo la mappa).

**Spec:** richiesta dell'utente del 2026-11-30; tappa 4, prima di Interporto Nord.

**Architettura:** il grafo fra piani (`NavigationGraph`) resta. Dentro ogni piano una griglia da 0,5 m e un campo di distanze dal bersaglio, calcolato una volta e condiviso da tutti gli zombie che vanno lì. Se la linea è libera lo zombie va dritto come prima.

**Vincoli:** nessun calcolo per zombie oltre alla lettura del campo; al massimo un campo nuovo per frame; 60 FPS sul preset medio; comportamenti speciali (carica, salto, schivata) invariati a vista libera.

**Da controllare:** porte aperte e torrette (la griglia si rifà); boss larghi; scale; zombie e bersaglio su piani diversi; bersaglio dentro un ostacolo (casse); esca e compagni in co-op.

1. `groundPaths.ts` + test (aggira un muro, linea libera, ostacolo nuovo, boss, bersaglio irraggiungibile).
2. Aggancio in `Game.ts`.
3. Test su tutte le mappe: 16 partenze × postazioni, almeno il 97% arriva.
4. Benchmark, E2E, diario.

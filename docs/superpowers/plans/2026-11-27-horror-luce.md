# Direzione horror e luce — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Tappa 2 della spec v2: buio vero, torcia come luce principale (unica ombra), nebbia, palette desaturata, luci motivate, mani credibili — senza perdere i 60 FPS su Iris Xe.

**Architecture:** Un modulo puro `horrorLighting.ts` trasforma il tema di ogni mappa (scurisce e desatura cielo, nebbia, luci) e definisce la torcia per preset. `buildMap` riceve l'illuminazione (emisferica bassa, luna senza ombra). `Game` aggiunge la torcia alla camera all'avvio (il numero di luci non cambia in partita) e aggiorna solo la sua ombra. La correzione colore diventa horror in `colorGrading.ts`. Solo modalità Zombie: il TCT resta com'è.

**Spec:** `docs/superpowers/specs/2026-11-27-rivoluzione-3d-v2-design.md` (tappa 2).

## Global Constraints

- Clone locale, mai push. `git add` per nome. Niente soglie/timeout allentati.
- ≤ 2 luci con ombra, ≤ 2 passaggi di post, numero di luci costante in partita.
- Benchmark medio: nessuna mappa peggiora oltre 2 FPS rispetto a `2026-11-27-fluidita-cpu` (S13 59,4 · D06 59,2 · DZ 60,0 · P09 59,9 · L21 59,6 · M07 56,2).

## Review Focus

- Leggibilità: zombie visibili a 15–20 m nel buio (torcia + rim) — verifica a schermo.
- Preset basso: torcia senza ombra, nessuna ricompilazione a ogni frame.
- Cambio di preset automatico in partita: una sola ricompilazione.
- Menu: lo sfondo della mappa nel menu non deve diventare nero illeggibile.
- TCT: illuminazione invariata.

### Task 1: Luce horror e torcia
`horrorLighting.ts` + test (tema più scuro e meno saturo, nebbia più densa, torcia per preset: ombra 1024 medio/alto, nessuna sul basso), `mapBuilder.ts` (opzioni di illuminazione), `Game.ts` (tema horror, torcia sulla camera, ombre aggiornate ogni frame solo per la torcia), `colorGrading.ts` (saturazione ≤ 0,8, vignetta più forte, grana leggera sul medio). Schermate prima/dopo, benchmark.

### Task 2: Mani credibili
Braccia e mani della prima persona: maniche e guanti con materiali e forme realistiche, niente grigio manichino. Schermata prima/dopo.

### Task 3: Chiusura
Scorecard aggiornata, suite completa, diario.

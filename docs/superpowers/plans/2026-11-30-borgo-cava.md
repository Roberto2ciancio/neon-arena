# Borgo Cava — Implementation Plan

**Goal:** seconda mappa nuova della tappa 4: borgo di montagna con cava di marmo, lampioni e falò.

**Spec:** `docs/superpowers/specs/2026-11-27-rivoluzione-3d-v2-design.md` (tappa 4).

**Vincoli:** clone locale, mai push; numero di luci costante (i falò sono sorgenti per `FollowLights`); nomi originali; nessuna soglia allentata; benchmark medio ≥ 60 FPS (tolleranza di misura 1), p95 ≤ 20 ms.

**Da controllare:** zombie incastrati fra muri e piazza; cancello della galleria; falò mai su postazioni, porte, scale o dentro muri; oggetti di scena fuori dai muri; nessuna nuova luce in scena.

1. Kit: stile `stone`, oggetti `cart`, `cross`, `bench`, `woodpile`, `cable-cabin` (`worldKit.ts` + test).
2. Falò: `bonfires.ts` (pietre, ceppi, fiamme, sorgenti di luce) + test; `MapDefinition.bonfires`.
3. Mappa `borgo-cava` e registrazioni (colore, lore, sfide, menu, archivio 24).
4. Schermate, benchmark, E2E (galleria e cancello), diario.

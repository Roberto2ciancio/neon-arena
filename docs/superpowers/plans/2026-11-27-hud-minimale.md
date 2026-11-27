# HUD minimale — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Tappa 3 della spec v2: vita dal bordo dello schermo, munizioni vicino all'arma e solo quando servono, punteggio e crediti a scomparsa, prompt piccoli e contestuali senza sovrapposizioni; menu e pausa nello stesso stile.

**Architecture:** Un modulo puro `hudPresence.ts` decide, a ogni aggiornamento dell'HUD (20 Hz), quali gruppi sono presenti (vita, punteggio, munizioni, equipaggiamento, legenda dei tasti, nome mappa) in base ai cambiamenti recenti e allo stato; `resolveCenterOverlap` sceglie un solo banner e un solo prompt al centro. `main.ts` applica le classi (`faded`, `suppressed`); le dissolvenze sono di sola opacità, così testi e id restano per test e lettori di schermo. Il CSS passa a uno stile horror sobrio (testo con ombra, niente riquadri, toni osso e rosso) usato anche da menu e pausa tramite i token di `:root`.

**Spec:** `docs/superpowers/specs/2026-11-27-rivoluzione-3d-v2-design.md` (tappa 3; anti-obiettivo "HUD che copre la scena").

## Global Constraints

- Clone locale, mai push. `git add` per nome. Niente soglie/timeout allentati.
- Gli id usati dagli E2E restano (testi invariati: `ONDATA 01`, `PRONTA`, munizioni…).
- Nessun costo per frame: l'HUD resta a 20 Hz, classi cambiate solo quando lo stato cambia.
- Opzione accessibilità "HUD sempre visibile" (spegne le dissolvenze).

## Review Focus

- Co-op e TCT: squadra, rianimazione, punteggio TCT e minimappa restano leggibili.
- Touch: i controlli a schermo non dipendono dalle dissolvenze.
- Pausa e menu: nessun elemento dell'HUD resta sopra (come la barra del boss).
- Vita critica: il bordo resta l'avviso; il testo d'avviso resta per i lettori di schermo.
- Cambio arma a munizioni piene: il contatore compare comunque per qualche secondo.

### Task 1: Presenza e sovrapposizioni
`hudPresence.ts` + test: tutto visibile per 3 s a inizio partita; munizioni dopo uno sparo (2,5 s), in ricarica, sotto il 30 % del caricatore, dopo un cambio d'arma; punteggio/crediti dopo un cambio (3 s), nell'intervallo fra ondate, davanti a un acquisto; vita dopo un cambio; equipaggiamento dopo un cambio o in ricarica; legenda tasti 10 s; nome mappa 6 s; `alwaysOn` mostra tutto. `resolveCenterOverlap`: un banner (a terra > rientro > ondata > bonus) e un prompt (esecuzione > porta).

### Task 2: Disposizione e stile
`index.html`, `main.ts`, `style.css`: barra in alto nascosta in partita; boss, obiettivo, evento e bonus impilati in alto al centro; punteggio/crediti/uccisioni in alto a destra; ondata grande in basso a sinistra; munizioni compatte vicino all'arma; vita dal bordo (vignetta e pulsazione crescenti); FPS solo con `?fps`; opzione "HUD sempre visibile"; token di colore horror per HUD, menu e pausa. Schermate prima/dopo (Zombie, co-op se possibile, TCT, menu, pausa), E2E interessati.

### Task 3: Chiusura
Suite completa, benchmark di controllo, diario, scorecard della voce HUD.

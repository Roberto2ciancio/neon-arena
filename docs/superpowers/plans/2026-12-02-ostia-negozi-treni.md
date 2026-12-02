# Ostia Lido: negozi reali, piazzale fedele, treni Metromare

Richiesta (2026-12-02): "metti i negozi che stanno a Lido Centro tutti, il piazzale deve essere uguale, ogni tanto passano i treni Metromare rifatti come nella realtà, dentro la stazione c'è un tabaccaio".

## Scelte dell'utente (AskUserQuestion)
- Insegne: **nomi reali** dei piccoli negozi (dati OSM in `ostia-lido-centro-3d/references/station.osm`); le catene famose restano generiche (SUPERMERCATO, FAST FOOD).
- Area: **allargata a ~70 m** (arenaLimit 70, quadrata: unico numero usato in 78 punti).
- Treni: **entrano, sostano ~20 s e ripartono** ogni 2–3 minuti su un binario; chi è sui binari all'arrivo viene travolto (zombie uccisi, giocatore gravemente ferito); da fermo il treno blocca l'attraversamento.

## Dati raccolti (coordinate di gioco, script `scratchpad/poi.py`)
- Atrio (z 0..4): Tabacchi **Lamda** x −16, **Biglietteria** x −7, **Edicola Lido Centro** x 0, **Fototessera Lido Centro** (−24, 4), distributore foto (−25, 8), cassetta postale (−26, 12.5), defibrillatore (−4, 0).
- **Caffè Lido** (24, 6) sull'annesso est (foto: portico con insegna).
- Lato est, palazzo x 56..94 z 15..58: **Pepe Lab** (bar, z 20), **Barber shop Il Nilo** (z 32), **Patrizi Fotografia** (z 42).
- Lato ovest, palazzo x −75..−63 z 21..83: **Central bar** (z 23), **Iannone coltelleria** (z 39), **GreeD Lounge Bar** (z 44), **Frank's Cut** (z 62).
- Piazzale reale: strada di servizio davanti alla facciata z ≈ 20.5–22 (x −31..45), capolinea bus x −44..9 z 18..53 con fermate a (−29,18) (−28,26) (−16,27) (−24,42) (−14,43) (−4,42), corsie bus z ≈ 31, strada z ≈ 47 (x −19..45), anello x ≈ 45 (est) e x ≈ −53 (ovest), posteggio taxi (32, 34), fontanella (−4, 57.5), giardino con pini z 55..83 x −46..38, bagni pubblici x −55..−47 z −7..6 con muro e cancello. Recinzioni nere a croce lungo la strada (foto `station-2024.jpg`), pali gialli fermata.
- Treno (ricerca): CAF MA300, 6 casse (Rcp+M1+M2)+(M2+M1+Rcp), 108 m, larghezza 2.83 m, altezza 3.55 m, pavimento 1.1 m, 4 porte doppie per fiancata per cassa, due pantografi monobraccio sulle casse di testa, 1500 V cc da catenaria. Livrea attuale Metromare: blu (gestione Cotral) — marchi tolti. Lido Centro passante, 3 binari di linea.

## Fasi
1. Area 70: `LIMIT=70` in `scripts/import-ostia.py`, rigenerare dati; estendere levels/steps/attraversamenti; test raggiungibilità.
2. Piazzale: togliere prefabbricati e ingombri inventati, aggiungere pensiline alle fermate, recinzioni, taxi, auto parcheggiate, pini del giardino; spostare postazioni/quest.
3. Negozi: modulo `shops.ts` (vetrina, saracinesca, insegna con atlante unico di testo, interno con bancone e scaffali); negozi dell'atrio percorribili; Caffè Lido e vetrine dei palazzi est/ovest.
4. Treni: `trains.ts` (modello procedurale MA300, orario, cinematica entrata/sosta/uscita, solidi dinamici, travolgimento, suono); niente luci nuove (fari emissivi).
5. Verifiche: unit, E2E, benchmark basso/medio, schermate; diario; commit per nome.

## Avanzamento
- Fase 1 fatta: LIMIT 70 nell'importatore (edifici ruotati a cavallo del confine tenuti per la parte interna), levels ±70, gradini banchina-1 ovest spostati a x −60 (bagni pubblici).
- Fase 2 fatta: piazzale del modello tolto (`Piazzale_e_arredi`), autobus spostati di +4 m in z; `streetDressing.ts` + `streetDressingData.ts` + `ostiaPiazzale.ts`; prefabbricati e ingombri inventati tolti.
- Fase 3 fatta: `shops.ts` + `shopsData.ts` + `ostiaShops.ts` (12 negozi, tabacchi e biglietteria percorribili con saracinesca a pagamento, premium br-3 dal tabaccaio).
- Fase 4 fatta: `trainSchedule.ts` (+ test), `trains.ts`, `Game.updateTrain`, suoni `trainHorn/trainRumble/trainChime`, varchi nel muro di confine, prewarm.
- Fase 5: unit 559 verdi, E2E nuovo test del treno; benchmark Ostia pari a Stazione 13.

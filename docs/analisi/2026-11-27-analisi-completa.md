# Analisi completa — Neon Arena 3D (2026-11-27)

Obiettivo dichiarato dall'utente: **horror realistico, funzionale, fluido a 60 FPS su Intel Iris Xe** (e PC superiori), modalità ispirate a COD.
Metodo: skill `threejs-game-director` → `threejs-debug-profiler` (profilazione), `threejs-aaa-graphics-builder` (scorecard visiva a 10 voci con ancore), revisione di gameplay e UI. Misure su Chrome 158 reale, Iris Xe (ANGLE D3D11), finestra 1232×878, DPR 1,25, build di produzione (`vite preview`) per il benchmark, server di sviluppo per la profilazione interna.

## 1. Prestazioni (misurate)

### Benchmark `?bench=all` (giro a piedi + 24 zombie a metà)

| Mappa | Medio: FPS | 1% low | p95 ms | scatto max | draw call | triangoli | Basso: FPS | p95 ms | draw call |
|---|---|---|---|---|---|---|---|---|---|
| Station 13 | 23,5 | 1,0 | 33,6 | 1017 | 599 | 573k | 14,1 | 66,6 | 454 |
| Depot 06 | 43,4 | 15,0 | 33,5 | 133 | 541 | 621k | 51,4 | 33,4 | 216 |
| District Zero | 40,9 | 18,9 | 49,7 | 67 | 855 | 948k | 47,9 | 33,4 | 332 |
| Port 09 | 41,8 | 20,0 | 33,6 | 50 | 584 | 593k | 49,6 | 33,4 | 318 |
| Lab 21 | 38,9 | 3,1 | 33,5 | 533 | 540 | 555k | 50,3 | 33,4 | 180 |
| Metro 07 | 38,8 | 2,3 | 33,4 | 1017 | 793 | 563k | 41,7 | 33,3 | 570 |

Primo frame dopo l'avvio (compilazione shader inclusa): 0,5–4,8 s (Station 13 la più lenta).

**Nessuna mappa arriva a 60 FPS, nemmeno sul preset basso.** Il p95 resta a 33 ms anche con meno di 300 draw call: i frame mancano la scadenza dei 16,7 ms.

### Classificazione del collo di bottiglia: **CPU** (non la scheda video)

Profilazione interna (Station 13, medio, 24–28 zombie, server di sviluppo):

| Voce | Media | p95 |
|---|---|---|
| Logica di gioco (`Game.update`) | 7,5 ms | 9,6 ms |
| di cui `updateEnemies` | **9,5 ms** con 28 zombie (≈0,34 ms ciascuno) | |
| Invio comandi di rendering (`pipeline.render`, lato CPU) | 10,2 ms | 16,5 ms |
| Frame totale | 19 ms | 33,4 ms |

- **Causa principale:** ogni zombie a ogni frame confronta il proprio corpo con **tutti i 579 ostacoli** della mappa, più volte (movimento, quota del suolo, soffitto, aggiramento, linea di vista). Nessuna griglia spaziale. → Griglia di ostacoli (broadphase): guadagno atteso di diversi ms.
- **Rendering lato CPU alto:** scena con 2.567 oggetti tutti con `matrixAutoUpdate` (1,3 ms solo per le matrici, anche per edifici fermi), **456 materiali unici**, 186 oggetti che proiettano ombre, 48 mesh animate con scheletro (2 per zombie), 11 luci accese.
- **Memoria:** 673 geometrie (budget skill ≤ 300), 141 texture (budget ≤ 60), 69 programmi shader, heap JS 327 MB.
- **Scatti da 1 s:** comparsa di molti zombie oltre la riserva preriscaldata (`prewarmEnemies` crea pochi modelli per tipo: oltre si clona un modello con scheletro a metà partita) e prima mappa caricata (Station 13: 4,8 s di primo frame).
- La **risoluzione dinamica** (tappa 1) è utile per le GPU deboli ma qui non può bastare: il limite è la CPU.

Budget di riferimento (skill, desktop): draw call ≤ 300, triangoli ≤ 750k, geometrie ≤ 300, texture ≤ 60, ≤ 2 luci con ombra, ≤ 2 passaggi di post.

## 2. Grafica — scorecard a 10 voci (0–3) per l'obiettivo horror realistico

Ancore: `scene-1` = 1 (primitive, arena piatta), `scene-2` = 2, `scene-3` = 2,5–3. Schermate di gioco reale: Station 13 (benchmark), Distretto Zero (strada e zombie a 4 m).

| Voce | Punti | Evidenza |
|---|---|---|
| Direzione artistica | 1 | Mix di neon magenta/ciano e zombie da cartone: nessuna identità horror; il tema è affidato a colore e nebbia |
| Eroe (arma e mani) | 1 | Arma glTF discreta; mani e braccia grigie da manichino, braccio staccato visibile in basso |
| Nemici | 1,5 | 12 varianti distinguibili, ma stile cartoon (occhi sporgenti, zanne, teste-mostro con occhi enormi): l'opposto dell'horror realistico |
| Interattivi | 1,5 | Postazioni con cartelli fluttuanti e testo grande al centro dello schermo |
| Mondo | 1 | Skyline di scatole con finestre a puntini, strade vuote e piatte, pochi oggetti di scena a terra |
| Materiali | 1,5 | Texture fotografiche su asfalto, mattoni e metallo, ma tantissimi materiali piatti e 456 materiali non condivisi |
| Luce e render | 1 | Illuminazione piatta e magenta; nessuna sorgente motivata, niente buio vero, ombre poco leggibili |
| VFX | 1,5 | Sangue, scintille, flash ci sono; mancano volumetrie, fumo, polvere sotto torcia |
| UI/HUD | 1,5 | Funzionale ma generica (schede ciano), molto testo, sovrapposizioni (tutorial + cartello arma + barra boss) |
| Prove di prestazione | 2 | Ora c'è il benchmark con numeri reali prima/dopo |

**Media ≈ 1,35** (premium richiede ogni voce ≥ 2 e media ≥ 2,3).

## 3. Gameplay e funzionamento

Punti forti (da tenere): loop ondate solide in stile COD Zombies (porte a pagamento, armi a muro, cassa misteriosa, boss e miniboss, generatore ed evacuazione, power-up), 4 modalità Zombie + co-op 2–4 + TCT online 4v4, armeria e progressione, sfide giornaliere, account e classifica, rimappatura, tutorial, 416 test unitari e 36 E2E.

Difetti visti durante l'analisi:
- La **barra del boss resta visibile nel menu** dopo il ritorno dalla partita (si vede dietro i pannelli).
- **Sovrapposizioni a schermo**: suggerimento del tutorial, cartello dell'arma acquistabile e annuncio "nuovo nemico" si coprono al centro.
- Gli **zombie in massa fanno crollare gli FPS** (vedi sezione 1): proprio il momento più importante di un horror a ondate.
- Il meteo con particelle è stato tolto da METRO 7 perché entrerebbe nel sottosuolo (limite noto).

Da valutare con l'utente (ispirazione COD): modalità mancanti tipo serie di uccisioni, vantaggi da bibita (perk), "pack-a-punch", mappe con storia e obiettivi principali (easter egg), modalità multigiocatore classiche contro bot (deathmatch a squadre, dominio).

## 4. Priorità che ne seguono

1. **CPU degli zombie**: griglia spaziale degli ostacoli, IA a frequenza ridotta per gli zombie lontani, animazioni a scheletro più economiche (LOD delle animazioni, aggiornamento a metà frequenza oltre una distanza).
2. **CPU del rendering**: matrici statiche congelate, materiali condivisi (kit di materiali), unione e instancing degli oggetti ripetuti (skill `threejs-perf`), meno oggetti con ombra.
3. **Scatti**: riserva di zombie preriscaldata dimensionata sull'orda massima, creazione distribuita fra i frame, preriscaldamento shader completo all'avvio della mappa.
4. **Direzione artistica horror**: buio vero, torcia come luce principale, nebbia volumetrica economica, palette desaturata; zombie realistici generati con Tripo (con LOD), mani e braccia credibili.
5. **Mondo**: kit modulare di edifici danneggiati e oggetti di scena instanziati, niente skyline di scatole.
6. **UI horror**: HUD minimale e diegetico, niente sovrapposizioni.
7. **Modalità ispirate a COD** da scegliere con l'utente.

# Neon Arena 3D — piano generale v2 (horror realistico)

Data: 2026-11-27 · Sostituisce le tappe 2–6 di `2026-11-27-rivoluzione-3d-design.md` (la tappa 1 resta valida) · Basato su `docs/analisi/2026-11-27-analisi-completa.md` · Clone locale, mai push.

## Intento

Un FPS a zombie **horror realistico**, fluido a **60 FPS su Intel Iris Xe** (e meglio sulle schede superiori), con meccaniche e modalità ispirate a COD Zombies e al multigiocatore COD, senza copiarne nomi, mappe o modelli.

## Decisioni dell'utente

- Stile: horror realistico (buio, nebbia, luci scarse, zombie credibili).
- **Tutte le modalità proposte:** bibite con vantaggi (perk), potenziamento delle armi stile Pack-a-Punch, serie di uccisioni, missione principale con segreti nella mappa, deathmatch a squadre contro bot.
- **3 mappe nuove**, progettate da zero.
- **Ogni tipologia di zombie con un'estetica completamente diversa** (2026-11-30, tappa 5).
- **HUD minimale** e dentro il mondo.
- Modelli generati con **Tripo**, più avanti (la chiave la imposta l'utente quando servirà).
- Skill di riferimento: `threejs-game-director` e le sorelle, `threejs-perf`.

## Hardware di riferimento (decisione dell'utente, 2026-11-30)

Sostituisce l'Iris Xe in tutto il documento. Due riferimenti:

- **Preset alto:** Ryzen 7 7800X3D, RTX 3060 Ti o 4060 Ti, 16 GB DDR5 (meglio 32).
- **Preset basso e medio:** Intel Core Ultra 5 di prima generazione (Meteor Lake). Interpretazione di Claude, da confermare: portatile con la sola grafica integrata Arc (tipo Ultra 5 125H).

Obiettivo su entrambi: 60 FPS, p95 ≤ 20 ms; 1080p (presupposto di Claude, da confermare), con risoluzione dinamica ammessa su basso e medio.

Budget provvisori (stime, da misurare su macchine vere): basso ≤ 300 draw call e 600 mila triangoli; medio ≤ 500 e 1 M; alto ≤ 2.000 e 4 M. Post: 1, 2, 5 passaggi. Texture in memoria sull'alto ≤ 3 GB. Restano: numero di luci costante in partita, preriscaldamento degli shader, download contenuto. Conseguenza: gli oggetti nuovi hanno più livelli di dettaglio, e luci e materiali costosi si accendono solo sull'alto.

Il PC di sviluppo (Iris Xe) usa il preset basso per provare e misura solo le regressioni: non può confermare l'obiettivo.

## Obiettivi misurabili

- Benchmark `?bench=all` sul preset medio su Iris Xe: **≥ 60 FPS medi, p95 ≤ 20 ms, nessuno scatto > 100 ms** con orda di 24 zombie.
- Scorecard visiva della skill: **ogni voce ≥ 2, media ≥ 2,3** (premium) su schermate di gioco reale.
- Budget del caso peggiore: draw call ≤ 300, triangoli ≤ 750k, geometrie ≤ 300, texture ≤ 60, ≤ 2 luci con ombra.
- Test unitari ed E2E verdi senza allentare soglie.

## Anti-obiettivi

Grafica più bella con meno FPS; zombie realistici che scattano in massa; HUD che copre la scena; contenuti riconoscibili di COD; regressioni di co-op, TCT, account.

## Tappe

1. **Fluidità (in corso):** benchmark e risoluzione dinamica fatti; restano le correzioni della CPU:
   griglia spaziale degli ostacoli; IA a frequenza ridotta per gli zombie lontani; animazioni a scheletro più economiche con la distanza; matrici congelate per gli oggetti fermi; kit di materiali condivisi; instancing e unione degli oggetti ripetuti; meno oggetti con ombra; riserva di zombie dimensionata sull'orda massima, creata gradualmente; preriscaldamento shader completo. Chiude quando il benchmark rispetta gli obiettivi sulle mappe attuali.
2. **Direzione horror e luce:** palette desaturata, buio vero, torcia come luce principale (ombra solo sua), nebbia volumetrica economica, luci motivate (lampioni rotti, fuochi, emergenza), post minimo (≤ 2 passaggi). Mani e braccia credibili. Si prova su una mappa attuale come banco di prova.
3. **HUD minimale:** vita dal bordo dello schermo e dal respiro, munizioni vicino all'arma e solo quando servono, punteggio e crediti a scomparsa, prompt piccoli e contestuali, niente sovrapposizioni; menu e pausa nello stesso stile.
4. **Kit del mondo e 3 mappe nuove:** kit modulare instanziato di edifici danneggiati, interni, detriti, veicoli; tre mappe progettate per l'horror (percorsi a cerchio, punti stretti, zone buie, aree sbloccabili con porte) con missione principale. Le 6 mappe attuali vengono ritirate quando le 3 nuove sono pronte (*scelta mia: va confermata quando avremo le mappe*).
5. **Zombie e armi con Tripo:** zombie realistici con LOD e animazioni (camminata, corsa, attacco, morte), armi e braccia; budget per modello fissato prima della generazione.
   **Richiesta dell'utente (2026-11-30): estetica completamente diversa per OGNI tipologia di zombie.** Non bastano tinta, scala e accessori sullo stesso corpo (com'è oggi in `zombieVariants.ts`): ogni tipo ha il suo modello, con corpo, sagoma, abiti o carne e modo di muoversi propri. Vale per tutti e 12: Errante, Corridore, Corazzato, Strisciante, Sputatore, Urlatore, Saltatore, Gonfio, Ombra, Scudiero, Bruto, Tiranno. Anche i 3 miniboss (Rigenerante, Spettro, Corrosivo), che oggi riusano il corpo di altri tipi, vanno distinti con un modello proprio.
   Criteri di accettazione: ogni tipo si riconosce dalla sola sagoma nera a 20 m; nessun corpo condiviso fra due tipi; hitbox aggiornate alla nuova sagoma; LOD per ciascuno; 60 FPS con l'orda mista di 24. Prima della generazione: scheda di ogni tipo approvata dall'utente.
6. **Modalità:**
   bibite con vantaggi (macchinette sulla mappa, effetti come ricarica veloce, vita extra, rianimazione rapida);
   potenziamento delle armi (macchina che migliora l'arma a pagamento);
   serie di uccisioni (ricompense temporanee dopo N uccisioni senza morire);
   missione principale con passi segreti su ogni mappa nuova;
   deathmatch a squadre contro bot (riusa armi, mappe e IA).
   Ogni modalità ha la sua mini-discussione prima del piano.
7. **Audio horror e rifinitura**, poi **exe per PC** (Electron).

## Lasciato a chi costruisce

Tecniche precise dopo la misura, struttura dei moduli nuovi, nomi delle mappe e delle bibite (originali).

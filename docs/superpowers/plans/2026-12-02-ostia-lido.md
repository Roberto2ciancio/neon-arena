# Ostia Lido — prima mappa da modello 3D

**Obiettivo:** trasformare il pacchetto `ostia-lido-centro-game-map.zip` (modello GLB della stazione Lido Centro con collisioni `COL_`) in una mappa Zombie giocabile, con lo stesso standard di Ospedale e Borgo.

**Scelta dell'utente (2026-12-02):** area giocabile = stazione e piazzale (~110×110 m); il resto del quartiere resta sfondo oltre il confine.

## Decisioni

- **Importazione offline** (`scripts/import-ostia.py`, Python + PIL, nessun download): toglie dal GLB i nodi `COL_` e `Spawn_`, ricomprime le texture PNG in JPEG (126 → ~14 MB), applica la trasformazione verso il sistema del gioco (assi della stazione, centro dell'area nell'origine) e genera `src/game/ostiaLidoData.ts` con le collisioni come scatole ruotate sul proprio centro.
- **Caricamento pigro:** il GLB si scarica solo quando la mappa viene scelta (`mapModels.ts`); l'avvio del gioco non cambia per le altre mappe. Se il modello arriva a partita iniziata si aggiunge alla scena.
- **Collisioni sincrone:** i solidi vengono dal file generato, quindi test, navigazione e benchmark non dipendono dal caricamento.
- **Piani rialzati** (`MapDefinition.levels` e `levelLinks`): banchine (0,75 m) e atrio (0,87 m) diventano aree di navigazione con collegamenti a terra tramite gradini da 0,25–0,29 m. Niente rifugi irraggiungibili.
- **Sottopassaggio** sotto i binari con il sistema dei sotterranei esistente; il terreno del modello viene ritagliato sopra le scale (taglio dei triangoli al caricamento, vale per tutti i preset).
- Rampa d'ingresso inclinata → due gradini. Palazzi del contesto → rettangoli orientati (solo quelli vicini al confine).
- **Contenuti:** porte (cancello del sottopasso + due prefabbricati sul piazzale), postazioni su banchine, atrio e sottopasso, missione, 3 documenti, correzione colore, oggetti di scena, crediti CC BY-SA 4.0 e OpenStreetMap.
- **Marchi:** il logo sul bus ATAC è tolto dalla grafica; da controllare a schermo le scritte residue.

## Verifiche

Unit (mappe raggiungibili, gradini percorribili dal corpo fisico, taglio del terreno, file del modello), schermate, benchmark basso/medio, E2E completa.

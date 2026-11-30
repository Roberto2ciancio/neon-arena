# Schede degli zombie (tappa 5) — da approvare

Regola: ogni tipo si riconosce dalla sola sagoma nera a 20 m. Nessun corpo in comune. Tutto originale. Il punto debole resta dove il gioco lo prevede già.

| Tipo | Chi era | Sagoma | Pelle e abiti | Come si muove | Punto debole |
|---|---|---|---|---|---|
| **Errante** | paesano qualunque | uomo curvo, una spalla più bassa, braccio penzolante | cappotto invernale strappato, pelle grigia | trascina un piede | testa |
| **Corridore** | giovane sportiva | magrissima, gambe lunghe, testa in avanti | tuta da corsa lacera, muscoli scoperti sulle cosce | scatti con il busto quasi orizzontale | testa |
| **Corazzato** | artificiere | massiccio, collare alto e casco, senza collo visibile | tuta antibomba verde bruciata, piastre crepate | passi pesanti, braccia larghe | generatore luminoso |
| **Strisciante** | minatore schiacciato | a terra, senza gambe, braccia lunghissime, costole aperte | ossa e tela da lavoro, spina scoperta | si trascina a strappi sui gomiti | spina dorsale |
| **Sputatore** | operaio chimico | collo gonfio come un sacco, mascella spaccata in due | grembiule di gomma, pelle traslucida verdastra | barcolla, il collo pulsa prima dello sputo | gola |
| **Urlatore** | cantante del coro | altissima e scheletrica, bocca aperta fino al petto, dita lunghe | veste bianca sporca, capelli radi | quasi immobile, testa che scatta all'indietro | gola |
| **Saltatore** | acrobata | accucciato come una rana, gambe piegate enormi, spine ossee sulla schiena | pelle tesa e nuda, fasce ai polsi | a balzi, si aggrappa con le mani | spina luminosa |
| **Gonfio** | annegato | sfera su gambe corte, testa sprofondata | pelle livida e lucida, camicia scoppiata, pustole | ondeggia, il ventre ritarda | pustole |
| **Ombra** | suora di clausura | alta e stretta, velo lungo fino a terra, nessun volto | tessuto nero consunto, mani ossute | scivola senza oscillare | testa sotto il velo |
| **Scudiero** | agente antisommossa | rettangolo: scudo fuso al braccio, casco con visiera rotta | uniforme scura, braccio deforme attorno allo scudo | avanza di lato, spalla avanti | generatore sulla schiena |
| **Bruto** (boss) | cavatore | gigante asimmetrico, un braccio di marmo e roccia, testa piccola | cinghie di cuoio, polvere bianca, crepe rosse | gorilla: si appoggia al braccio di pietra | nucleo nel petto |
| **Tiranno** (boss) | massa di più corpi | torre con tre busti fusi, corona di braccia, sacca sulla spalla | carne cucita, catene | passo lentissimo, le braccia in alto si muovono da sole | sacca sulla spalla |
| **Rigenerante** (miniboss) | cavia di laboratorio | chirurgico, tubi e flebo che spuntano dalla schiena | camice aperto, carne nuova rosa | calmo, si ricuce da fermo | testa |
| **Spettro** (miniboss) | paziente spezzato | arti lunghi e piegati al contrario, testa capovolta | camicia di forza slacciata | a scatti, compare e scompare | testa |
| **Corrosivo** (miniboss) | operaio sciolto | corpo che cola, metà viso e un braccio liquefatti | plastica fusa addosso, acido fra le costole | lascia una scia | testa |

## Budget per modello

- Comuni: ≤ 9.000 triangoli, LOD a ≤ 2.500; una texture 1024; ≤ 60 ossa. Boss e miniboss: ≤ 16.000 triangoli, texture 1024.
- Una sola mesh e un solo materiale per zombie (una chiamata di disegno, più l'ombra).
- Orda mista di 24: ≥ 60 FPS medi su Iris Xe, preset medio; p95 ≤ 20 ms. Download totale ≤ 25 MB compresso, caricato per mappa quando serve.

## Animazioni

Fermo, camminata o corsa, attacco, colpito, morte, uscita da terra. Lo scheletro è quello del modello; Strisciante e Saltatore hanno movimenti propri, quindi il riadattamento automatico può non bastare: in quel caso l'animazione si scrive a mano sulle ossa.

## Ordine di lavoro

1. **Prova su un solo tipo** (Sputatore: sagoma estrema ma a due gambe). Si guarda in partita, si misura, si decide se continuare.
2. Registro dei modelli per tipo in `realisticEnemies.ts`, con ripiego sul modello attuale se un file manca.
3. Gli altri 11 tipi, a gruppi di 3, con benchmark dopo ogni gruppo. Poi i 3 miniboss.
4. Hitbox adattate alle sagome nuove; prova della sagoma a 20 m per tutte le coppie.

## Testo base per la generazione (inglese, uguale per tutti, più la riga del tipo)

`original horror creature, realistic, full body, A-pose, arms away from body, single fused mesh, front facing, strong unique silhouette, weathered PBR materials, game-ready, no text, no weapon unless stated`

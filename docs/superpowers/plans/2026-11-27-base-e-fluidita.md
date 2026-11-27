# Base e fluidità — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rendere misurabile e fluida la partita su Intel Iris Xe: benchmark ripetibile, risoluzione dinamica al posto del cambio di preset a metà partita, preset tarati sui numeri reali.

**Architecture:** Due moduli puri e testati (`frameStats.ts` per le statistiche dei frame, `dynamicResolution.ts` per la scala di rendering) usati da `Game.ts`/`TctGame.ts`; un modulo `benchmark.ts` che pilota la partita tramite l'API pubblica di `Game` e scrive i risultati; nitidezza in uscita nel `FinishShader` di `RenderPipeline.ts` quando la scala è sotto 1.

**Tech Stack:** Three.js 0.187, TypeScript, Vite, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-27-rivoluzione-3d-design.md` (sezione "Sottoprogetto 1").

## Global Constraints

- Lavoro solo nel clone `C:\Users\roberto.ciancio\Documents\neon-arena-3d`; mai `git push` (l'origin è la repo online locale).
- Riferimento: 60 FPS a 1080p su Iris Xe con preset automatico; frame time p95 < 20 ms.
- In partita non si cambia il numero di luci né si ricompilano shader (regola 6 di `CLAUDE.md`): la risoluzione dinamica cambia solo il pixel ratio.
- Niente timeout aumentati, test disattivati o soglie allentate. `git add` per nome, niente `-A`/`-a`.
- La fluidità ufficiale si misura su Chrome/Edge reale su questo PC, non in headless.
- Voce nel diario `docs/diario-integrazione.md` a fine lavoro.

## Review Focus

- Finestra ridimensionata o spostata su un altro monitor durante la partita → la scala dinamica resta applicata, nessun canvas sfocato o tagliato (test in Task 3).
- Scheda in secondo piano o pausa (frame lunghissimi) → la scala non crolla al minimo al ritorno (test in Task 2: frame > 250 ms ignorati).
- Cambio manuale del preset dalle impostazioni a metà partita → la scala riparte dal massimo del nuovo preset (test in Task 3).
- `devicePixelRatio` 1,25/1,5 dei portatili Windows → la scala massima non supera `min(devicePixelRatio, maxScale)` (test in Task 2).
- Benchmark su una mappa con sottosuolo (METRO 7) → il percorso di camera non attraversa muri né finisce sotto il terreno (Task 4: punti ricavati dagli spawn e dalle aree di navigazione).

---

### Task 1: Base di partenza (lavoro di Kimi verificato e committato)

**Files:**
- Commit dei file già modificati/non tracciati elencati da `git status --short` (18 modificati, `public/assets/`, i nuovi `src/game/*Assets*.ts`, `firstPersonRig*`, `realisticEnemies*`, `zombieVariants*`, `skyAssets.ts`), più spec e piano in `docs/superpowers/`.

- [ ] **Step 1:** `git status --short` e confronto con la lista sopra; nessun file inatteso (in particolare niente `.env.local`, `dist/`, `test-results/`).
- [ ] **Step 2:** `npm run build` → esce 0.
- [ ] **Step 3:** `npm test` → tutti verdi (attesi 391).
- [ ] **Step 4:** `CI=1 npx playwright test` → 34/34 verdi. Se qualcosa fallisce, si corregge la causa (skill systematic-debugging), non il test.
- [ ] **Step 5:** commit per nome, messaggio `Realistic restyle baseline (Kimi, 2026-11-25/26)` più spec e piano.

### Task 2: Statistiche dei frame e controllo della scala

**Files:**
- Create: `src/game/frameStats.ts`, `src/game/frameStats.test.ts`
- Create: `src/game/dynamicResolution.ts`, `src/game/dynamicResolution.test.ts`
- Modify: `src/game/graphics.ts` (sostituisce `pixelRatioCap` con `renderScale`), `src/game/graphics.test.ts`

**Interfaces:**
- Produces:
  - `class FrameStats { constructor(capacity = 600); push(frameMs: number): void; reset(): void; get count(): number; summary(): FrameSummary }`
  - `interface FrameSummary { averageFps: number; lowFps1: number; p95Ms: number; maxMs: number }` (`lowFps1` = FPS medi del peggior 1% dei frame)
  - `class DynamicResolution { constructor(range: RenderScaleRange, devicePixelRatio: number); get pixelRatio(): number; sample(frameMs: number, now: number): number | null; reset(range?: RenderScaleRange): void }` — `sample` ritorna il nuovo pixel ratio quando cambia, altrimenti `null`.
  - `interface RenderScaleRange { min: number; max: number }`
  - `GraphicsSettings.renderScale: RenderScaleRange` al posto di `pixelRatioCap`.

- [ ] **Step 1: test che falliscono.** `frameStats.test.ts`: 60 frame da 16,67 ms → `averageFps` ≈ 60 (±0,5), `p95Ms` ≈ 16,67; 99 frame da 10 ms + 1 da 100 ms → `maxMs` 100, `lowFps1` = 10; oltre `capacity` si scartano i più vecchi. `dynamicResolution.test.ts`:
  - parte da `min(devicePixelRatio, max)`; con dpr 1,25 e range `{min:0.7,max:1.5}` → `pixelRatio` 1,25;
  - frame da 25 ms per 1 s → scende di un passo da 0,05; mai sotto `min`;
  - frame da 12 ms per 2 s → risale di un passo; mai sopra `min(dpr, max)`;
  - fra 15 e 18 ms non cambia (isteresi);
  - frame > 250 ms ignorati (schede in secondo piano, pausa);
  - dopo un cambio, nessun altro cambio per 1 s (niente oscillazioni);
  - `reset(range)` riporta al massimo del nuovo range.
  `graphics.test.ts`: low `{min:0.7,max:1}`, medium `{min:0.75,max:1}`, high `{min:0.85,max:1.5}` (valori iniziali, ritarati in Task 5).
- [ ] **Step 2:** `npx vitest run src/game/frameStats.test.ts src/game/dynamicResolution.test.ts src/game/graphics.test.ts` → FAIL (moduli assenti).
- [ ] **Step 3:** implementare. Scala decisa sulla media degli ultimi 30 frame: sopra 18 ms scende, sotto 15 ms sale (con 2 s di attesa per salire, 1 s per scendere). Aggiornare i chiamanti di `pixelRatioCap` (`Game.ts:627`, `TctGame.ts:213`) temporaneamente a `settings.renderScale.max` per tenere la build verde.
- [ ] **Step 4:** stesso comando → PASS; `npm run build` → 0.
- [ ] **Step 5:** commit `Frame statistics and dynamic resolution controller`.

### Task 3: Risoluzione dinamica in partita al posto del cambio di preset

**Files:**
- Modify: `src/game/Game.ts` (`setGraphicsQuality` ~623, `animate` ~4505, HUD `performance` ~4448), `src/game/TctGame.ts` (~212 e loop), `src/game/RenderPipeline.ts` (nitidezza nel `FinishShader`, `setSharpen(amount)`), `src/main.ts` (~455: qualità automatica), `src/game/automaticQuality.ts` + test
- Test: `src/game/automaticQuality.test.ts`, E2E nuovo in `e2e/game.spec.ts`

**Interfaces:**
- Consumes: `FrameStats`, `DynamicResolution`, `GraphicsSettings.renderScale` (Task 2).
- Produces:
  - `HudData.performance` diventa `{ fps: number; drawCalls: number; renderScale: number; p95Ms: number }`.
  - `RenderPipeline.setSharpen(amount: number): void` (0–1, uniform, nessuna ricompilazione).
  - `Game.getFrameSummary(): FrameSummary` e `Game.resetFrameStats(): void` (usati dal benchmark).
  - `AutomaticQuality.sample(quality, fps, now, atScaleFloor: boolean)`: propone un preset più basso solo se `atScaleFloor` è vero da 10 s e FPS < 50.

- [ ] **Step 1: test che falliscono.** `automaticQuality.test.ts`: con `atScaleFloor=false` non propone mai cambi anche a 20 FPS; con `true` per 10 s e 40 FPS propone `medium` da `high`; a 55 FPS non propone. E2E `risoluzione dinamica in partita`: avvia una partita, legge `__neonArena.game` → `renderer.getPixelRatio()` uguale a `performance.renderScale` dell'HUD; dopo `page.setViewportSize` la dimensione del canvas in pixel = viewport × `renderScale` (±1 px); dopo cambio preset da impostazioni la scala riparte dal massimo del nuovo preset.
- [ ] **Step 2:** `npx vitest run src/game/automaticQuality.test.ts` e `CI=1 npx playwright test -g "risoluzione dinamica"` → FAIL.
- [ ] **Step 3:** implementare. In `animate`, in stato `playing`, ogni frame `frameStats.push` e `dynamicResolution.sample`; se ritorna un valore: `renderer.setPixelRatio(v)` + `resize()` (che chiama `pipeline.setSize`), e `pipeline.setSharpen(clamp((1 - v / devicePixelRatio) * 2, 0, 0.6))`. Nitidezza: filtro a croce di 5 campioni sul colore finale prima del tone mapping, peso dato dall'uniform. `setGraphicsQuality` chiama `dynamicResolution.reset(settings.renderScale)`. `main.ts` passa `atScaleFloor` (scala == min del preset) a `AutomaticQuality`.
- [ ] **Step 4:** test di Step 2 → PASS; `npm test` tutto verde.
- [ ] **Step 5:** commit `Dynamic resolution in game, preset changes only as last resort`.

### Task 4: Benchmark integrato (`?bench=`)

**Files:**
- Create: `src/game/benchmark.ts`, `src/game/benchmark.test.ts`
- Modify: `src/main.ts` (avvio da URL, overlay risultati), `src/game/Game.ts` (`debugSpawn(kind: EnemyKind, count: number): void`, accanto a `debugPlace` ~727), `index.html` (overlay `#bench-result` nascosto)
- Test: E2E `benchmark breve` in `e2e/game.spec.ts`

**Interfaces:**
- Consumes: `Game.debugPlace`, `Game.start`, `Game.getFrameSummary`, `Game.resetFrameStats`, `MAPS` da `maps.ts`, `getMapStructures`/aree di navigazione da `mapGeometry.ts`.
- Produces:
  - `buildBenchmarkPath(map: MapDefinition): BenchmarkPoint[]` con `BenchmarkPoint { x: number; y: number; z: number; yaw: number; pitch: number; t: number }` (secondi dall'inizio).
  - `interface BenchmarkResult { mapId: string; quality: GraphicsQuality; seconds: number; summary: FrameSummary; drawCallsMax: number; trianglesMax: number; renderScaleAverage: number; shaderCompileMs: number; userAgent: string }`
  - `runBenchmark(game: Game, maps: MapDefinition[], quality: GraphicsQuality, seconds = 30): Promise<BenchmarkResult[]>`; risultati anche in `window.__benchResult` e in `console.table`.
  - URL: `?bench=all` o `?bench=<mapId>`, opzionali `&quality=low|medium|high` e `&seconds=N`.

- [ ] **Step 1: test che falliscono.** `benchmark.test.ts`: per ogni mappa di `MAPS` il percorso ha ≥ 6 punti, `t` crescente, ogni punto è su terreno percorribile (dentro un'area di navigazione o a quota strada entro `arenaLimit`), nessun segmento attraversa un solido statico (raggio da `createStaticSolids`); per METRO 7 almeno un punto è nel mezzanino (`y` ≈ −4,2). E2E `benchmark breve`: `/?bench=station-13&seconds=3` → entro 30 s `window.__benchResult` ha 1 risultato con `summary.averageFps > 0` e `drawCallsMax > 0`, e l'overlay è visibile.
- [ ] **Step 2:** `npx vitest run src/game/benchmark.test.ts` → FAIL.
- [ ] **Step 3:** implementare. Percorso: spawn del giocatore → postazioni e centro delle aree di navigazione più grandi, interpolato; metà del tempo con 24 zombie misti generati da `debugSpawn` davanti alla camera (nemici non attaccano: `debugSpawn` li crea con il flag usato in co-op per le repliche ferme, o con IA in pausa). `shaderCompileMs`: tempo del primo frame dopo `start` misurato con `performance.now()`. Audio silenziato durante il benchmark.
- [ ] **Step 4:** unit e E2E di Step 1 → PASS.
- [ ] **Step 5:** commit `Built-in benchmark (?bench=)`.

### Task 5: Misura reale, correzioni e preset tarati

**Files:**
- Create: `docs/benchmark/2026-11-27-iris-xe.md` (tabella prima/dopo)
- Modify (secondo i risultati): `src/game/graphics.ts`, `src/game/colorGrading.ts` (`getPostEffects`), `src/game/RenderPipeline.ts`, asset/materiali più costosi

- [ ] **Step 1:** `npm run build && npx vite preview --port 4173`; aprire Chrome reale a schermo intero 1080p su `http://localhost:4173/?bench=all&quality=medium` (e `low`, `high`); salvare i risultati nella tabella. Lo fa l'utente o Claude in Chrome; serve la finestra in primo piano.
- [ ] **Step 2:** individuare i tre costi maggiori (da draw call, triangoli, p95, `shaderCompileMs`, prova a passaggi spenti). Candidati: SSAO a 16 campioni sull'alto, MSAA 4× sul medio, cielo HDR, materiali glTF non fusi, ombre.
- [ ] **Step 3:** per ogni correzione: modifica → `npm test` verde → benchmark della mappa peggiore → riga nella tabella. Si tiene solo ciò che migliora p95 senza peggiorare l'immagine (screenshot prima/dopo in `docs/benchmark/`).
- [ ] **Step 4:** ritarare `renderScale` e `getPostEffects` in modo che il **medio** tenga 60 FPS medi e p95 < 20 ms su Iris Xe in tutte le mappe con scala media ≥ 0,85; aggiornare `graphics.test.ts`.
- [ ] **Step 5:** verifica completa: `npm run build`, `npm test`, `CI=1 npx playwright test` tutti verdi.
- [ ] **Step 6:** voce nel diario (file, numeri prima/dopo, punti aperti) e commit per nome `Tuned presets for integrated GPUs`.

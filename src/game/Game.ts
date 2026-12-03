import { createSurfaceLookup, getGroundSolidId, StepTracker } from './footsteps'
import type { Surface } from './footsteps'
import { getMusicIntensity, MusicEngine, smoothIntensity } from './music'
import { getActionKeyLabel, remapKeyEvent } from './keyBindings'
import type { GameKeyEvent } from './keyBindings'
import { DEFAULT_THEME } from './maps'
import { FollowLights } from './followLights'
import { FLASHLIGHT, FLASHLIGHT_SHADOW_ENEMIES, getFlashlightShadowSize, HORROR_LIGHTING, pickShadowCasters, toHorrorTheme } from './horrorLighting'
import { GoreSystem } from './gore'
import { chooseFallStyle, createCombo, createFeats, getRunMedals, EXECUTION_CREDITS, EXECUTION_HEAL_SHARE, EXECUTION_HINT_RANGE, FALL_DURATION, FALL_STYLES, getBloodColor, getBloodCount, getComboMultiplier, getDeathImpulse, getHitStop, HIT_STOP_TIME_SCALE, isExecutable, normalizeGore, PART_HEAD, PART_LEFT_ARM, PART_LEFT_LEG, PART_RIGHT_ARM, PART_RIGHT_LEG, registerComboKill, rollDismemberment, tickCombo } from './killFeel'
import type { ComboState, RunFeats, FallStyle, GoreLevel, HitStopEvent, KillCause } from './killFeel'
import { BOUNTY_CREDITS, BOUNTY_TIME, CHAIN_BLAST_COOLDOWN, CHAIN_BLAST_RADIUS, filterSpawnPool, getBountyTarget, getChainBlastDamage, getWaveEventModifiers, getZoneDamageMultiplier, GOLDEN_CREDITS, GOLDEN_HEALTH_MULTIPLIER, GOLDEN_LIFETIME, GOLDEN_POWER_UPS, GOLDEN_SPAWN_DELAY, GOLDEN_SPEED_MULTIPLIER, GOLDEN_TEAM_CREDITS, rollWaveEvent, SUPPLY_DROP_COUNT, WAVE_EVENTS } from './waveEvents'
import type { WaveEventId, WaveEventModifiers } from './waveEvents'
import { shouldSprint, TOUCH_ACTION_KEYS, TOUCH_LOOK_SCALE } from './touchInput'
import type { TouchAction, TouchTarget } from './touchInput'
import { animateWeather } from './weather'
import { animateFlames } from './bonfires'
import { RARITIES, rollMysteryBox } from './mysteryBox'
import type { FieldTier } from './fieldWeapons'
import { ATTACHMENTS } from './attachments'
import { UPGRADE_DEFINITIONS } from './upgrades'
import { CREDIT_SYMBOL, getKillCredits, getRunShards, getWeaponKillXp } from './economy'
import { WEAPON_XP } from './armory'
import { GRAVITY } from './world'
import { getAimSensitivityScale } from './accessibility'
import { EXTRA_PROJECTILE_DAMAGE } from './upgrades'
import { getRangeMultiplier } from './weapons'
import { getSpatialSound } from './spatialAudio'
import { CoopTeammates } from './coop/CoopTeammates'
import type { CoopSession } from './coop/CoopSession'
import { COOP_HOST_ID } from './coop/CoopSession'
import { BLEED_OUT_SECONDS, getCoopScaling, isTeamWiped, MAX_COOP_HIT_DAMAGE, respawnAtWave, REVIVE_HEALTH_SHARE, REVIVE_RANGE, REVIVE_SECONDS, scaleMaxActive } from './coop/coopRules'
import type { CoopPlayerStatus } from './coop/coopRules'
import { ENEMY_FLAG_ATTACK, ENEMY_FLAG_ELITE, ENEMY_FLAG_EXPOSED, ENEMY_FLAG_GOLDEN, ENEMY_FLAG_MINIBOSS_SHIFT, ENEMY_FLAG_RISING, ENEMY_FLAG_SLAM, packEnemy, unpackEnemy } from './coop/coopProtocol'
import { getMinibossForWave, getRegeneration, MINIBOSS, MINIBOSS_IDS, MINIBOSSES } from './minibosses'
import type { MinibossId } from './minibosses'
import { createBeacon, createGeneratorModel, createLorePickup, createSupplyCrate, createToxicCloud, setGeneratorLook } from './objectiveModels'
import { findLorePoint, getLoreForMap, LORE_PICKUP_RANGE } from './lore'
import { chooseSupplyReward, getSupplyCredits, shouldDropSupplyCrate, SUPPLY_CRATE, SUPPLY_LABELS } from './waveBreak'
import type { SupplyReward } from './waveBreak'
import { getRewardMultiplier, getRunModifierEffects, RUN_MODIFIERS } from './runModifiers'
import { createSeededRandom } from './dailyRun'
import { allowsRevive, DEFEND, getDefendHealth, getSurvivalWave, LAST_STAND, repairGenerator, SURVIVAL } from './gameModes'
import type { GameMode } from './gameModes'
import type { RunModifierEffects, RunModifierId } from './runModifiers'
import { canBeRevived, COVER, ESCORT, getCoverHealth, getEscortPoint, isRareEventId, pickRevivals, RARE_EVENT, RARE_EVENTS, rollRareEvent } from './enemyTactics'
import type { Corpse, RareEventId } from './enemyTactics'
import { CURSED_BOX, hasToxicCloud, isBoxCursed, isInsideToxicCloud, shouldLockDoor, DOOR_LOCK, stepToxicCloud, TOXIC_CLOUD } from './mapHazards'
import { BLOOD_OATH_HEAL_SHARE, getNewSynergies, SYNERGIES } from './synergies'
import type { SynergyId } from './synergies'
import { canStartGenerator, createGenerator, EVACUATION, GENERATOR, getPoweredCost, isInsideExtraction, startGenerator, tickEvacuation, tickGenerator } from './objectives'
import type { GeneratorState, GeneratorStatus } from './objectives'
import { DOOR_BREACH_RANGE, distanceToDoor, getDoorHealth, getDoorHitDamage } from './doorBreach'
import { BRUTE_PHASES, getBossPhase, getLobVelocity, getShockwaveRadius, getTyrantSummons, GROUND_SLAM, isHitByShockwave, PHASE_CHANGE_EXPOSED, shouldSpawnTyrant, TYRANT } from './bosses'
import type { BossPhase } from './bosses'
import type { CoopClientMessage, CoopHostMessage, CoopLobbyPlayer, CoopPlayerState, Vec3 } from './coop/coopProtocol'
import { gunshotProfileForRemote } from './coop/coopAudio'
import { getLowHealthWarning, getMedkitDropChance, getPassiveRegen, MEDKIT_PICKUP_HEAL, MEDKIT_PICKUP_LIFETIME } from './healing'
import { FIELD_TIERS, getFieldTier, getFieldWeaponCost, rollStationWeapons } from './fieldWeapons'
import * as THREE from 'three'
import { GameAudio, getMusicOutput } from './audio'
import { RenderPipeline } from './RenderPipeline'
import { getHurtAberration } from './colorGrading'
import { getGaitPose } from './gait'
import { animateEmbers, LIGHT_SHAFT_TAG } from './atmosphere'
import { DecalEffects } from './decals'
import { getGraphicsSettings } from './graphics'
import type { GraphicsQuality } from './graphics'
import { FrameStats } from './frameStats'
import type { FrameSummary } from './frameStats'
import { DynamicResolution } from './dynamicResolution'
import { markSolidsChanged } from './solidGrid'
import { createSolid, footprintContains, raycastObstacles } from './collision'
import { insideTrain, isLethal, trainStateAt } from './trainSchedule'
import { createTrainModel, poseTrain } from './trains'
import type { TrainModel } from './trains'
import type { CollisionObstacle } from './collision'
import { createNavigation, getMapStructures } from './mapGeometry'
import { GroundPaths } from './groundPaths'
import { advanceWaypoints } from './navigation'
import type { NavigationGraph } from './navigation'
import type { NavPoint } from './structures'
import { getGroundHeight, isStreetLevel, moveBody, resolveBodyCollisions, steerBody } from './world'
import type { Body } from './world'
import { getRollDip, HARD_LANDING_SPEED, PlayerController, readMovementInput } from './PlayerController'
import { createMobilityState, DASH_INVULNERABILITY, DOUBLE_JUMP_SPEED, getMaxCharges, getOutOfReachDamage, getRechargeProgress, getSlamDamage, GRAPPLE_RANGE, isZombieReachable, MOBILITY, MOBILITY_KEY, OUT_OF_REACH_GRACE, OUT_OF_REACH_WARNING, rechargeOnKill, refillOnGround, SLAM_RADIUS, tickMobility, useMobility } from './mobility'
import type { MobilityModifiers, MobilityState } from './mobility'
import { WeaponHandler } from './WeaponHandler'
import type { ActiveSlot } from './WeaponHandler'
import { DEFAULT_LOADOUT, resolveLoadout } from './armory'
import type { ResolvedLoadout } from './armory'
import { resolveWeapon } from './attachments'
import type { ResolvedWeapon } from './attachments'
import { DEFAULT_COSMETICS } from './cosmetics'
import { EQUIPMENT } from './equipment'
import type { EquipmentSlot } from './equipment'
import { EquipmentSystem } from './EquipmentSystem'
import type { DeployableKind, EquipmentTarget, ThrowableKind } from './EquipmentSystem'
import { CombatEffects } from './effects'
import { createStationModel, disposeObject, setStationLabel, STATION_COLORS } from './equipmentModels'
import { disposeGeometry } from './assetResources'
import type { StationModel } from './equipmentModels'
import { buildMap, attachMapModel } from './mapBuilder'
import { onMapModelLoaded } from './mapModels'
import { disposeMaterialVariants, setMenuBasicMaterials } from './materialQuality'
import type { BuiltDoor } from './mapBuilder'
import type { AccessibilitySettings } from './accessibility'
import { FIELD_ATTACHMENTS, MAPS, STATION_13, STATION_COSTS } from './maps'
import type { MapDefinition, PurchasableWeapon, StationDefinition } from './maps'
import { createEnemyModel, getTorsoPitch } from './models'
import type { EnemyModel } from './models'
import { getAnimationStep, isRealisticEnemy, selectRealisticClip, setRealisticClip, updateRealisticEnemyMixer } from './realisticEnemies'
import { applyUpgrade, createBaseStats, FIRST_LEVEL_XP, getNextLevelXp, getUpgradeChoices, UPGRADE_KEYS } from './upgrades'
import { WEAPONS } from './weapons'
import type { WeaponId } from './weapons'
import { BURN_DURATION, CHAIN_LIGHTNING_RADIUS, getBurnDamagePerSecond, getChainLightningDamage, getChainTargetCount, getHeadshotExplosionDamage, HEADSHOT_EXPLOSION_RADIUS } from './specialEffects'
import { BLOATER_BLAST, ENEMY_FIRST_WAVE, ENEMY_INTEL, FINAL_WAVE, getEliteChance, isBoss, getMaxActiveZombies, getMeleeDamage, getSpawnPool, pickPoolRefill, PATH_BUDGET_PER_FRAME, getWaveSpawnCount, getZombieColor, getZombieStats, SHIELD_FRONT_REDUCTION, WAVE_BREAK_SECONDS } from './zombies'
import { INSTA_KILL_BOSS_MULTIPLIER, POWER_UP_LIFETIME, POWER_UPS, rollPowerUp, SHOCKWAVE_RADIUS } from './powerups'
import type { PowerUpId } from './powerups'
import type { EnemyKind, GameEvents, GameState, HitZone, HudData, MetaBonuses, RunResult } from './types'
import { isSoftwareRenderer, rendererName } from './softwareRenderer'

/** Durata del lampo sul punto debole colpito. */
const WEAK_FLASH_TIME = 0.16

interface PowerUpPickup {
  /** Identificativo condiviso in co-op. */
  netId: number
  id: PowerUpId
  group: THREE.Group
  life: number
  baseY: number
  phase: number
}

interface Enemy {
  model: EnemyModel
  elite: boolean
  /** Ultimo colpo ricevuto: decide smembramento e caduta. */
  lastCause: KillCause
  lastZone: HitZone | null
  lastHitDir: THREE.Vector3
  lastHitDistance: number
  /** Zombie dorato dell'evento: scappa dopo un po' e lascia un grosso bottino. */
  golden: boolean
  /** Secondi prima che lo zombie dorato scappi (solo host). */
  goldenLife: number
  /** Identificativo condiviso fra host e compagni in co-op. */
  netId: number
  /** Attesa prima di potersi arrampicare di nuovo. */
  climbCooldown: number
  /** Sputatore: caricamento visibile prima dello sputo. */
  windup: number
  /** Ultimo giocatore che l'ha colpito (null = giocatore locale): riceve la ricompensa. */
  lastHitBy: string | null
  /** Solo client co-op: posizione e rotazione ricevute dall'host. */
  netTarget: THREE.Vector3 | null
  netYaw: number
  maxHealth: number
  /** Il corpo condivide la posizione del modello: `y` è la quota dei piedi. */
  body: Body
  path: NavPoint[]
  pathTimer: number
  spawnTimer: number
  flinch: number
  attackAnim: number
  stunTimer: number
  knockback: THREE.Vector3
  /** Bersaglio per granate, torrette e gadget. */
  target: EquipmentTarget
  marker: THREE.Object3D
  kind: EnemyKind
  health: number
  speed: number
  damage: number
  radius: number
  attackCooldown: number
  attackInterval: number
  specialCooldown: number
  hitFlash: number
  slowTimer: number
  buffTimer: number
  armorHealth: number
  chargeTimer: number
  coreExposedTimer: number
  /** Miniboss con nome e abilità (null per gli zombie normali). */
  miniboss: MinibossId | null
  /** Secondi dall'ultimo colpo subito (rigenerazione del miniboss). */
  sinceHit: number
  abilityTimer: number
  /** Secondi passati bloccato contro una copertura. */
  coverTimer: number
  /** Porta chiusa che lo zombie sta andando ad abbattere (giocatore irraggiungibile altrimenti). */
  breachDoor: Door | null
  /** Boss: fase attuale (1–3) e caricamento del colpo a terra o del lancio. */
  bossPhase: BossPhase
  slamWindup: number
  slamCooldown: number
  summonCooldown: number
  burnTimer: number
  burnDamagePerSecond: number
  burnTick: number
  chargeDirection: THREE.Vector3
  score: number
  xp: number
  phase: number
}

interface DyingEnemy {
  model: EnemyModel
  kind: EnemyKind
  life: number
  baseY: number
  style: FallStyle
  /** Asse di rotazione della caduta (perpendicolare alla spinta). */
  axis: THREE.Vector3
  /** Spinta orizzontale e, per le esplosioni, verticale. */
  push: THREE.Vector3
  /** Orientamento al momento della morte. */
  base: THREE.Quaternion
  elapsed: number
  landed: boolean
}

interface Projectile {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  velocity: THREE.Vector3
  damage: number
  life: number
  radius: number
  /** Macigno del Tiranno: cade in parabola ed esplode in un'area. */
  gravity?: number
  blast?: number
}

interface PlayerProjectile {
  mesh: THREE.Mesh
  /** Posizione vera della traiettoria (parte dall'occhio). */
  position: THREE.Vector3
  velocity: THREE.Vector3
  gravity: number
  kind: 'bolt' | 'grenade'
  damage: number
  blast: number
  pierceLeft: number
  hit: Set<Enemy>
  life: number
  critical: boolean
  /** Arma che l'ha sparato: conta anche se nel frattempo si cambia arma. */
  weapon: ResolvedWeapon
  /** 1 = mesh ancora sulla bocca dell'arma, 0 = sulla traiettoria. */
  visualBlend: number
}

interface Shockwave {
  origin: THREE.Vector3
  elapsed: number
  damage: number
  /** Giocatori già colpiti da questo anello (null = locale). */
  hit: Set<string | null>
}

interface Pickup {
  mesh: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshStandardMaterial>
  value: number
  phase: number
  baseY: number
}

/** Kit medico caduto da uno zombie: cura passandoci sopra. */
interface MedkitPickup {
  group: THREE.Group
  baseY: number
  life: number
}

interface Particle {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  velocity: THREE.Vector3
  life: number
  maxLife: number
}

interface Tracer {
  line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>
  life: number
  maxLife: number
}

interface Hazard {
  mesh: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>
  life: number
}

interface Station {
  definition: StationDefinition
  model: StationModel
  /** Arma e prezzo attuali (cambiano a ogni ondata). */
  weapon?: WeaponId
  cost: number
}

type Interaction =
  | { kind: 'door'; door: Door }
  | { kind: 'station'; station: Station }
  | { kind: 'generator' }

interface Door extends BuiltDoor {
  open: boolean
  progress: number
  /** Resistenza agli zombie che la sfondano (si ripara a ogni ondata). */
  breachHealth: number
  breachWarned: boolean
  /** Bloccata dall'host per un'ondata (non si compra e gli zombie non ci passano). */
  locked?: boolean
}

interface HitscanHit {
  enemy: Enemy
  point: THREE.Vector3
  distance: number
  zone: HitZone
}

const SPAWN_RISE = 0.7

function getWeakPointZone(kind: EnemyKind): HitZone {
  switch (kind) {
    case 'armored': return 'generator'
    case 'crawler': return 'spine'
    case 'spitter':
    case 'screamer': return 'throat'
    case 'brute': return 'core'
    case 'bloater': return 'belly'
    case 'shielder': return 'back'
    case 'leaper': return 'spine'
    default: return 'head'
  }
}

/** Mesh di un modello che proiettano ombra (raccolte una volta e conservate nel modello). */
function shadowMeshesOf(group: THREE.Object3D): THREE.Mesh[] {
  let meshes = group.userData.shadowMeshes as THREE.Mesh[] | undefined
  if (!meshes) {
    meshes = []
    group.traverse((object) => {
      if (object instanceof THREE.Mesh && object.castShadow) meshes!.push(object)
    })
    group.userData.shadowMeshes = meshes
  }
  return meshes
}

/** La partita Zombie usa la versione horror del tema di ogni mappa (tappa 2). */
const horrorThemeOf = (map: MapDefinition) => toHorrorTheme(map.theme ?? DEFAULT_THEME)
const withHorrorTheme = (map: MapDefinition): MapDefinition => ({ ...map, theme: horrorThemeOf(map) })

/** Tipi di zombie tenuti in riserva (tutti quelli che possono comparire in una run). */
const POOL_KINDS: readonly EnemyKind[] = [...(Object.keys(ENEMY_FIRST_WAVE) as EnemyKind[]), 'brute', 'tyrant']

/** Torcia all'altezza degli occhi, 60 cm avanti; in mira passa oltre la bocca dell'arma. */
const FLASHLIGHT_Z = -0.6
const WEAPON_LIGHT = 3.2

export class Game implements TouchTarget {
  /** Secondi al prossimo aggiornamento della mappa d'ombra. */
  private shadowTimer = 0
  private readonly scene = new THREE.Scene()
  private readonly decals = new DecalEffects(this.scene)
  private readonly effects = new CombatEffects(this.scene)
  private readonly camera = new THREE.PerspectiveCamera(75, 1, 0.05, 240)
  private readonly renderer: THREE.WebGLRenderer
  /** Il browser disegna senza GPU: profilo minimo (vedi `softwareRenderer.ts`). */
  readonly softwareRendering: boolean
  private readonly pipeline: RenderPipeline
  private readonly keys = new Set<string>()
  private readonly controller = new PlayerController()
  /** Piedi del giocatore: stesso vettore del corpo fisico del controller. */
  private readonly player = this.controller.body.position
  private readonly weapons = new WeaponHandler(this.camera)
  private readonly equipment: EquipmentSystem
  private readonly targetOwners = new WeakMap<EquipmentTarget, Enemy>()
  private loadout: ResolvedLoadout = resolveLoadout(DEFAULT_LOADOUT, DEFAULT_COSMETICS)
  private readonly cooldowns: Record<EquipmentSlot, number> = { lethal: 0, tactical: 0, gadget: 0 }
  private decoy: { position: THREE.Vector3; life: number } | null = null
  private radarTimer = 0
  private readonly powerPickups: PowerUpPickup[] = []
  private readonly activePowerUps = new Map<PowerUpId, number>()
  private readonly audio = new GameAudio()
  /** Passi del giocatore: superficie dalla mappa, ritmo dalla distanza percorsa. */
  private readonly steps = new StepTracker()
  private surfaceAt: (solidId: string | null) => Surface = () => 'concrete'
  private readonly lastFootPosition = new THREE.Vector3()
  /** Musica dinamica: segue l'intensità della partita. */
  private readonly music = new MusicEngine(getMusicOutput)
  private musicIntensity = 0
  private readonly enemies: Enemy[] = []
  private readonly enemyPool = new Map<EnemyKind, EnemyModel[]>()
  private pathBudget = 0
  /** Tipi di zombie già presentati in questa run. */
  private readonly introducedKinds = new Set<EnemyKind>()
  private readonly dyingEnemies: DyingEnemy[] = []
  private readonly projectiles: Projectile[] = []
  private readonly shockwaves: Shockwave[] = []
  private readonly playerProjectiles: PlayerProjectile[] = []
  private readonly boltGeometry = new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6).rotateX(Math.PI / 2)
  private readonly launcherGrenadeGeometry = new THREE.SphereGeometry(0.07, 10, 8)
  private readonly launcherMaterial = new THREE.MeshStandardMaterial({ color: 0x5a5f68, roughness: 0.45, metalness: 0.6, emissive: 0x332211, emissiveIntensity: 0.4 })
  // --- Obiettivi ---
  private generator: GeneratorStatus = createGenerator()
  private generatorDamage = 0
  /** Corrente tornata: postazioni scontate. */
  private powered = false
  /** Avanzamento dell'evacuazione finale (-1 = non iniziata). */
  private evacuation = -1
  private readonly generatorModel = createGeneratorModel()
  private readonly beacon = createBeacon()
  private readonly supplyCrate = createSupplyCrate()
  /** Sinergie attive nella run. */
  private readonly activeSynergies = new Set<SynergyId>()
  /** La cassa misteriosa di quest'ondata è maledetta (decisa per ogni giocatore). */
  private cursedBox = false
  private cursedWave = -1
  /** Nube tossica dell'ondata (null se non c'è) e la sua mesh. */
  private toxicCloud: { x: number; z: number } | null = null
  private toxicTick = 0
  private readonly toxicCloudMesh = createToxicCloud()
  /** Coperture abbattute (si ripristinano a inizio run) e resistenza di quelle colpite. */
  private readonly destroyedCovers = new Map<string, CollisionObstacle | null>()
  private readonly coverHealth = new Map<string, number>()
  private coverNoticeShown = false
  /** Zombie caduti di recente, che un Urlatore può rianimare. */
  private corpses: Corpse[] = []
  private reviveNoticeShown = false
  /** Evento raro della run (deciso all'inizio) e stato dell'orda o del Tiranno in arrivo. */
  private rareEvent: { id: RareEventId; wave: number } | null = null
  /** Carte della run (solo partite in solitaria) e loro effetti. */
  private runModifiers: RunModifierId[] = []
  private runEffects: RunModifierEffects = getRunModifierEffects([])
  /** Run del giorno: eventi, miniboss ed eventi rari dallo stesso seme per tutti. */
  private dailyKey: string | null = null
  /** Registrazioni della storia ancora da raccogliere in questa run. */
  private lorePickups: { id: string; group: THREE.Group }[] = []
  /** Modalità della partita e loro stato (Sopravvivi: secondi; Difendi: integrità del generatore). */
  private mode: GameMode = 'classic'
  private modeTime = 0
  private defendHealth = 0
  private defendMax = 1
  private random: () => number = Math.random
  private hordeRemaining = 0
  private hordeTimer = 0
  private rogueTyrantTimer = 0
  /** Ricompensa della cassa della pausa in corso (null = nessuna cassa). */
  private supplyReward: SupplyReward | null = null
  private readonly pickups: Pickup[] = []
  private readonly particles: Particle[] = []
  private readonly particlePool: Particle[] = []
  private readonly tracers: Tracer[] = []
  private readonly hazards: Hazard[] = []
  private map: MapDefinition = STATION_13
  private mapContent = buildMap(withHorrorTheme(this.map), HORROR_LIGHTING)
  /** Modello della mappa arrivato a partita iniziata: si aggiunge alla scena. */
  /** Treno della mappa (Metromare a Ostia): modello, solido durante la sosta, corse già annunciate. */
  private train: TrainModel | null = null
  private trainSolid: CollisionObstacle | null = null
  private trainSounds = { arrive: -1, depart: -1, doors: -1, hit: -1, rumble: 0 }
  private readonly stopModelUpdates = onMapModelLoaded(() => {
    if (attachMapModel(this.mapContent, withHorrorTheme(this.map))) this.setGraphicsQuality(this.graphicsQuality)
  })
  /** Luci vere: seguono il giocatore sui lampioni e sulle luci fisse più vicine. */
  private readonly followLights = new FollowLights(4)
  private obstacles = this.mapContent.obstacles
  private doors: Door[] = this.mapContent.doors.map((door) => ({ ...door, open: false, progress: 0, breachHealth: getDoorHealth(1), breachWarned: false }))
  private navigation: NavigationGraph = createNavigation(this.map)
  private groundPaths = new GroundPaths(getMapStructures(this.map).areas, this.map.arenaLimit)
  private readonly detourPoint = { x: 0, z: 0 }
  private stations: Station[] = []
  private shardsCollected = 0
  private readonly particleGeometry = new THREE.BoxGeometry(0.07, 0.07, 0.07)
  private readonly acidGeometry = new THREE.SphereGeometry(0.22, 10, 8)
  private readonly acidMaterial = new THREE.MeshBasicMaterial({ color: 0xb6ff5c })
  private readonly acidRingGeometry = new THREE.RingGeometry(1.35, 1.55, 32)
  /** Il giocatore locale è dentro una pozza acida (bordo verde nell'HUD). */
  private inAcid = false
  private readonly pickupGeometry = new THREE.OctahedronGeometry(0.25)
  private readonly medkitBoxGeometry = new THREE.BoxGeometry(0.42, 0.42, 0.36)
  private readonly medkitBoxMaterial = new THREE.MeshStandardMaterial({ color: 0xf2f4f7, emissive: 0x2a3a30, emissiveIntensity: 0.6, roughness: 0.5 })
  private readonly medkitCrossMaterial = new THREE.MeshBasicMaterial({ color: 0xff3b4f })
  private readonly pickupMaterial = new THREE.MeshStandardMaterial({ color: 0x6affea, emissive: 0x24c9b7, emissiveIntensity: 1.4 })

  private state: GameState = 'menu'
  private graphicsQuality: GraphicsQuality = 'medium'
  private stats = createBaseStats()
  private health = 100
  private score = 0
  private wave = 0
  private level = 1
  private xp = 0
  private xpNext = FIRST_LEVEL_XP
  private pendingUpgrades = 0
  private shards = 0
  private kills = 0
  private invulnerability = 0
  private spawnQueue = 0
  private spawnTimer = 0
  private waveActive = false
  private waveBreak = 0
  private highContrast = false
  /** Seme della run: decide i miniboss (e in futuro la run del giorno). */
  private runSeed = 0
  private minibossSpawned = false
  /** Colpo appena subito (1 → 0 in mezzo secondo): aberrazione cromatica ai bordi. */
  private hurtFlash = 0
  /** Transizione 0–1 della profondità di campo in mira. */
  private aimFocus = 0
  /** Modulo di mobilità equipaggiato (null senza modulo). */
  private mobility: MobilityState | null = null
  /** Secondi passati fermi su una superficie che nessuno zombie raggiunge. */
  private outOfReachTime = 0
  private outOfReachTick = 0
  private jetpackSoundTimer = 0
  private cameraShake = 0
  /** Spinta della visuale dovuta allo sparo (0–1) e verso casuale dell'inclinazione. */
  private firePunch = 0
  private punchRoll = 1
  private precisionHitThisShot = false
  private adrenalineTimer = 0
  private shield = 0
  private shieldDelay = 0
  private secondWindUsed = false
  // --- Eventi casuali delle ondate ---------------------------------------------------------
  private waveEvent: WaveEventId | null = null
  private waveMods: WaveEventModifiers = getWaveEventModifiers(null)
  private usedWaveEvents: WaveEventId[] = []
  private lastEventWave = 0
  private bounty: { kills: number; target: number; time: number } | null = null
  private goldenPending = 0
  private chainCooldown = 0
  /** Luci della mappa con l'intensità originale, per il Blackout (nessuna luce aggiunta o tolta). */
  private mapLights: { light: THREE.Light; base: number }[] = []
  private mapLightsGroup: THREE.Object3D | null = null
  private baseFogDensity = 0
  private lightScale = 1
  private fogScale = 1
  // --- Controlli touch ---------------------------------------------------------------------
  private touchMode = false
  private touchMoveX = 0
  private touchMoveY = 0
  // --- Co-op -------------------------------------------------------------------------------
  private coop: CoopSession | null = null
  private coopUnsubscribe: (() => void)[] = []
  private readonly teammates = new CoopTeammates(this.scene)
  // --- Sensazione d'uccisione --------------------------------------------------------------
  private readonly gore = new GoreSystem(this.scene)
  private goreLevel: GoreLevel = 'full'
  private damageNumbers = false
  private combo: ComboState = createCombo()
  private feats: RunFeats = createFeats()
  private headshotRun = 0
  /** Punti deboli che lampeggiano dopo un colpo di precisione. */
  private readonly weakFlashes: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; base: number; time: number }[] = []
  private hitStop = 0
  private frameKills = 0
  private readonly tiltQuaternion = new THREE.Quaternion()
  private readonly spinQuaternion = new THREE.Quaternion()
  /** Giocatori della partita co-op (1 = da solo). */
  private coopPlayers = 1
  private coopStatus: CoopPlayerStatus = 'alive'
  private bleedOut = 0
  private reviveProgress = 0
  private coopNetTimer = 0
  private coopRemaining = 0
  private readonly teammateKills = new Map<string, number>()
  private nextEnemyId = 1
  private nextPowerId = 1
  private medkits: MedkitPickup[] = []
  /** Secondi dall'ultimo danno subito (rigenerazione naturale). */
  private sinceDamage = 0
  private heartbeatTimer = 0
  /** Colpi alla testa o ai punti deboli nella run (statistiche del profilo). */
  private precisionHits = 0
  /** Esperienza accumulata da ogni arma in questa run. */
  private readonly weaponXp = new Map<string, number>()
  /** Uccisioni fatte con ogni arma nella run (classifica delle armi). */
  private readonly weaponKills = new Map<string, number>()
  /** Potenziamenti scelti in questa run, con il numero di volte. */
  private readonly chosenUpgrades = new Map<string, number>()
  private groanTimer = 2
  private reducedMotion = false
  private adsSensitivity = 1
  private mouseSensitivity = 0.002
  private hudTimer = 0
  private elapsed = 0
  private firing = false
  private aiming = false
  private yaw = 0
  private pitch = 0
  private doorDeniedTimer = 0
  private lastWheel = 0
  private currentUpgradeIds: string[] = []
  private animationId = 0
  private lastTime = performance.now()
  private fps = 60
  private readonly shadowDistances: number[] = []
  private readonly shadowPicks: boolean[] = []
  /** Torcia: luce principale e unica ombra della partita (esiste sempre: il numero di luci non cambia). */
  /** Riempimento corto per arma e mani; in mira si abbassa (l'ottica è a pochi centimetri). */
  private readonly weaponLight = new THREE.PointLight(0xc9d2e0, WEAPON_LIGHT, 1.6)
  private readonly flashlightOffset = new THREE.Vector3()
  private readonly flashlight = new THREE.SpotLight(FLASHLIGHT.color, FLASHLIGHT.intensity, FLASHLIGHT.distance, FLASHLIGHT.angle, FLASHLIGHT.penumbra, FLASHLIGHT.decay)
  /** Inquadratura del frame per decidere quali zombie animare a piena frequenza. */
  private readonly animationFrustum = new THREE.Frustum()
  private readonly animationMatrix = new THREE.Matrix4()
  private readonly animationSphere = new THREE.Sphere(new THREE.Vector3(), 1.6)
  private benchmarkMode = false
  private p95Ms = 0
  private readonly frameStats = new FrameStats()
  private readonly resolution = new DynamicResolution(getGraphicsSettings('medium').renderScale, window.devicePixelRatio || 1)
  private fpsTimer = 0
  private fpsFrames = 0
  private readonly frameVectors = {
    effect: new THREE.Vector3(),
    stun: new THREE.Vector3(),
    target: new THREE.Vector3(),
    toPlayer: new THREE.Vector3(),
    direction: new THREE.Vector3(),
    travel: new THREE.Vector3(),
    movement: new THREE.Vector3(),
    strafe: new THREE.Vector3(),
    eye: new THREE.Vector3(),
    aim: new THREE.Vector3(),
    separation: new THREE.Vector3(),
    projectilePrevious: new THREE.Vector3(),
    projectileDirection: new THREE.Vector3(),
  }

  constructor(
    private readonly container: HTMLElement,
    private readonly events: GameEvents,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.pipeline = new RenderPipeline(this.renderer, this.scene, this.camera)
    this.softwareRendering = isSoftwareRenderer(rendererName(this.renderer.getContext()))
    if (this.softwareRendering) this.pipeline.setEnvironmentEnabled(false)
    this.pipeline.setColorGrade(this.map.id)
    this.pipeline.setEnvironmentTheme(horrorThemeOf(this.map))
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.2
    this.renderer.domElement.setAttribute('aria-label', 'Neon Arena: sparatutto in prima persona')
    this.renderer.domElement.setAttribute('role', 'img')
    this.container.appendChild(this.renderer.domElement)

    const initialTheme = horrorThemeOf(this.map)
    this.scene.background = new THREE.Color(initialTheme.background)
    this.scene.fog = new THREE.FogExp2(initialTheme.fog, initialTheme.fogDensity)
    this.camera.rotation.order = 'YXZ'
    this.camera.position.set(0, 5, 16)
    this.weapons.configure(this.loadout)
    this.equipment = this.createEquipmentSystem()
    this.equipment.onTurretShot = (from, to) => this.spawnTracer(from, to)
    // Riempimento corto solo per arma e mani (la torcia è davanti a loro e non le illumina).
    this.weaponLight.position.set(0.2, 0.35, 0.25)
    this.camera.add(this.weaponLight)
    // Torcia all'altezza degli occhi, 60 cm avanti: arma e mani restano dietro la luce, così
    // non si bruciano a pochi centimetri e non proiettano la loro ombra sulla scena.
    this.flashlight.position.set(0, 0.04, FLASHLIGHT_Z)
    this.flashlight.target.position.set(0, -0.3, -10)
    this.flashlight.shadow.camera.near = 0.3
    this.flashlight.shadow.camera.far = FLASHLIGHT.distance
    this.flashlight.shadow.bias = -0.0006
    this.flashlight.shadow.normalBias = 0.03
    this.camera.add(this.flashlight, this.flashlight.target)
    this.scene.add(this.camera)
    this.scene.add(this.mapContent.group)
    this.scene.add(...this.followLights.lights)
    this.followLights.setSources(this.mapContent.lightSources)
    this.buildStations()
    this.buildTrain()
    this.bindEvents()
    this.resize()
    this.animationId = requestAnimationFrame(this.animate)
  }

  setActive(active: boolean): void {
    this.renderer.domElement.classList.toggle('hidden', !active)
    this.firing = false
    this.keys.clear()
    this.lastTime = performance.now()
  }

  setAccessibility(settings: AccessibilitySettings): void {
    this.reducedMotion = settings.reducedMotion
    this.highContrast = settings.highContrast
    this.mouseSensitivity = 0.002 * settings.sensitivity
    this.adsSensitivity = settings.adsSensitivity
    this.goreLevel = normalizeGore(settings.gore)
    this.damageNumbers = settings.damageNumbers === true
    if (settings.reducedMotion) this.cameraShake = 0
  }

  /** Costo dell'ultimo frame disegnato (benchmark). */
  getRenderInfo(): { calls: number; triangles: number; pixelRatio: number } {
    return { calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, pixelRatio: this.renderer.getPixelRatio() }
  }

  /** Statistiche dei frame giocati dall'ultimo azzeramento (benchmark). */
  getFrameSummary(): FrameSummary {
    return this.frameStats.summary()
  }

  resetFrameStats(): void {
    this.frameStats.reset()
  }

  setGraphicsQuality(quality: GraphicsQuality): void {
    setMenuBasicMaterials(this.mapContent.group, false)
    this.graphicsQuality = quality
    const settings = getGraphicsSettings(quality, this.softwareRendering)
    // Il preset fissa l'intervallo; dentro di esso decide la risoluzione dinamica.
    this.resolution.reset(settings.renderScale)
    this.renderer.setPixelRatio(this.resolution.pixelRatio)
    this.pipeline.setSharpen(0)
    this.pipeline.setQuality(quality)
    this.resize()
    this.renderer.shadowMap.enabled = settings.shadows
    // L'unica ombra è quella della torcia, che segue lo sguardo: si aggiorna a ogni frame.
    const flashlightShadow = getFlashlightShadowSize(quality)
    this.flashlight.castShadow = flashlightShadow > 0
    if (flashlightShadow > 0 && this.flashlight.shadow.mapSize.x !== flashlightShadow) {
      this.flashlight.shadow.mapSize.set(flashlightShadow, flashlightShadow)
      this.flashlight.shadow.map?.dispose()
      this.flashlight.shadow.map = null
    }
    this.renderer.shadowMap.autoUpdate = this.flashlight.castShadow
    this.renderer.shadowMap.needsUpdate = true
    this.effects.setLightsEnabled(quality !== 'low')
    this.gore.setQuality(quality)
    // Preset basso: niente pioggia, polvere o spore (meno carico sui computer deboli).
    if (this.mapContent.weather) this.mapContent.weather.visible = quality !== 'low'
    // Le luci fisse della mappa restano spente: le sostituiscono le luci che seguono il giocatore.
    this.followLights.setCount(settings.staticLights)
    this.mapContent.group.traverse((object) => {
      if (object instanceof THREE.PointLight) object.visible = false
      if (object.userData[LIGHT_SHAFT_TAG]) object.visible = quality !== 'low'
      if (!(object instanceof THREE.Mesh)) return
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of materials) {
        if (!(material instanceof THREE.MeshStandardMaterial)) continue
        if (quality === 'low') {
          if (material.normalMap) material.userData.normalMap = material.normalMap
          material.normalMap = null
        } else if (material.userData.normalMap instanceof THREE.Texture) {
          material.normalMap = material.userData.normalMap
        }
        material.needsUpdate = true
      }
    })
    setMenuBasicMaterials(this.mapContent.group, quality === 'low' && this.state === 'menu')
  }

  get isAudioMuted(): boolean {
    return this.audio.isMuted
  }

  /** Arma da fuoco attiva (la primaria quando si impugna l'arma bianca). */
  private get weaponDefinition(): ResolvedWeapon {
    return this.weapons.current ?? this.loadout.primary
  }

  private createEquipmentSystem(): EquipmentSystem {
    return new EquipmentSystem({
      scene: this.scene,
      effects: this.effects,
      solids: () => this.obstacles,
      targets: () => this.enemies.filter((enemy) => enemy.health > 0 && enemy.spawnTimer <= 0).map((enemy) => enemy.target),
      damage: (target, amount, source) => {
        const enemy = this.targetOwners.get(target)
        if (!enemy || enemy.health <= 0) return
        const explosive = source === 'grenade' || source === 'claymore' || source === 'molotov' ? 1 + (1 - this.stats.demolition) * 1.25 : 1
        this.dealDamage(enemy, this.scaleDamage(enemy, amount * (this.stats.damage / 20) * explosive * this.executionBonus(enemy)))
        if (source === 'grenade' || source === 'claymore') {
          this.recordHit(enemy, 'explosion', null, null)
          this.igniteFromExplosion(enemy)
        }
        enemy.hitFlash = 0.1
        enemy.flinch = Math.min(1, enemy.flinch + (source === 'molotov' ? 0.15 : 0.6))
        if (source === 'molotov') enemy.burnTimer = Math.max(enemy.burnTimer, 0.6)
      },
      stunTarget: (target, seconds) => {
        const enemy = this.targetOwners.get(target)
        if (enemy) enemy.stunTimer = Math.max(enemy.stunTimer, isBoss(enemy.kind) ? seconds * 0.4 : seconds)
      },
      slowTarget: (target, seconds) => {
        const enemy = this.targetOwners.get(target)
        if (enemy) enemy.slowTimer = Math.max(enemy.slowTimer, seconds)
      },
      localPlayer: () => ({ feet: this.player, eye: this.camera.position, forward: this.camera.getWorldDirection(new THREE.Vector3()), alive: this.state === 'playing' }),
      onLocalFlash: (intensity) => this.events.onFlash?.(intensity),
      onLocalStun: () => undefined,
      onLocalBurn: (damage) => {
        if (damage > 0) this.damagePlayer(damage)
      },
      onRefill: () => {
        this.weapons.topUp()
        for (const slot of ['lethal', 'tactical', 'gadget'] as const) {
          if (slot !== 'gadget') this.cooldowns[slot] = Math.max(0, this.cooldowns[slot] - 2)
        }
      },
      onReveal: (seconds) => {
        this.radarTimer = seconds
      },
      onDecoy: (position, seconds) => {
        this.decoy = { position, life: seconds }
      },
      addSolid: (solid) => {
        this.obstacles.push(solid)
        markSolidsChanged(this.obstacles)
      },
      removeSolid: (solid) => {
        const index = this.obstacles.indexOf(solid)
        if (index >= 0) {
          this.obstacles.splice(index, 1)
          markSolidsChanged(this.obstacles)
        }
      },
      playAt: (sound, position) => this.audio.playAt(sound, position, this.player, this.yaw),
      shake: (amount) => {
        this.cameraShake = Math.max(this.cameraShake, amount)
      },
    })
  }

  /** Benchmark: giocatore invulnerabile e niente pausa automatica (blur, puntatore). */
  setBenchmarkMode(active: boolean): void {
    this.benchmarkMode = active
  }

  /** Solo per test e benchmark: fa comparire subito `count` nemici del tipo indicato. */
  debugSpawn(kind: EnemyKind, count: number): void {
    for (let index = 0; index < count; index += 1) {
      this.spawnEnemy(kind)
    }
  }

  /** Solo per test e sviluppo: posiziona il giocatore e la visuale. */
  debugPlace(x: number, y: number, z: number, yaw: number, pitch: number): void {
    this.controller.reset(x, y, z)
    this.yaw = yaw
    this.pitch = pitch
  }

  setAudioMuted(muted: boolean): void {
    this.audio.setMuted(muted)
  }

  private setMap(map: MapDefinition): void {
    if (this.map.id === map.id) return
    this.scene.remove(this.mapContent.group)
    this.mapContent.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.Line) && !(object instanceof THREE.Points)) return
      disposeGeometry(object.geometry)
      if (object instanceof THREE.Mesh) disposeMaterialVariants(object)
      else {
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach((material) => material.dispose())
      }
    })
    this.map = map
    this.surfaceAt = createSurfaceLookup(map)
    const theme = horrorThemeOf(map)
    this.pipeline.setColorGrade(map.id)
    this.pipeline.setEnvironmentTheme(theme)
    this.scene.background = new THREE.Color(theme.background)
    this.scene.fog = new THREE.FogExp2(theme.fog, theme.fogDensity)
    this.mapContent = buildMap(withHorrorTheme(map), HORROR_LIGHTING)
    // Mappa nuova: le coperture abbattute appartenevano alla vecchia.
    this.destroyedCovers.clear()
    this.obstacles = this.mapContent.obstacles
    this.doors = this.mapContent.doors.map((door) => ({ ...door, open: false, progress: 0, breachHealth: getDoorHealth(1), breachWarned: false }))
    this.navigation = createNavigation(map)
    this.groundPaths = new GroundPaths(getMapStructures(map).areas, map.arenaLimit)
    this.scene.add(this.mapContent.group)
    this.followLights.setSources(this.mapContent.lightSources)
    this.buildStations()
    this.buildTrain()
    this.setGraphicsQuality(this.graphicsQuality)
  }

  private buildStations(): void {
    for (const station of this.stations) {
      this.scene.remove(station.model.group)
      disposeObject(station.model.group)
    }
    this.stations = this.map.stations.map((definition) => {
      const title = definition.kind === 'weapon' && definition.weapon
        ? WEAPONS[definition.weapon].name.split(' //')[0]!
        : definition.kind === 'ammo' ? 'MUNIZIONI' : definition.kind === 'box' ? 'CASSA MISTERIOSA' : 'KIT MEDICO'
      const model = createStationModel(definition.kind, title, definition.cost)
      model.group.position.set(definition.x, definition.y, definition.z)
      model.group.rotation.y = Math.atan2(this.map.playerSpawn.x - definition.x, this.map.playerSpawn.z - definition.z)
      this.scene.add(model.group)
      return { definition, model, weapon: definition.weapon, cost: definition.cost }
    })
  }

  /** Cambia le armi delle postazioni per l'ondata: stesse armi per tutti, grado e prezzo crescenti. */
  private rotateStations(wave: number): void {
    const weaponStations = this.stations.filter((station) => station.definition.kind === 'weapon')
    const premium = new Set(weaponStations.filter((station) => station.definition.premium).map((station) => station.definition.id))
    const rolled = rollStationWeapons(this.map.id, weaponStations.map((station) => station.definition.id), Math.max(1, wave), premium)
    const tier = getFieldTier(Math.max(1, wave))
    for (const station of weaponStations) {
      const weaponId = rolled[station.definition.id] as PurchasableWeapon | undefined
      if (!weaponId) continue
      station.weapon = weaponId
      station.cost = getPoweredCost(getFieldWeaponCost(STATION_COSTS[weaponId], tier), this.powered)
      setStationLabel(station.model, 'weapon', `${WEAPONS[weaponId].shortName} ${FIELD_TIERS[tier].name}`, `${CREDIT_SYMBOL} ${station.cost}`)
    }
    // A volte la cassa misteriosa è maledetta per tutta l'ondata (non per i compagni co-op:
    // l'élite evocata esisterebbe solo da loro).
    if (this.cursedWave !== wave) {
      this.cursedWave = wave
      this.cursedBox = this.coopRole !== 'client' && isBoxCursed(wave, this.random)
    }
    for (const station of this.stations) {
      if (station.definition.kind !== 'box') continue
      setStationLabel(station.model, 'box', this.cursedBox ? 'CASSA MALEDETTA' : 'CASSA MISTERIOSA', `${CREDIT_SYMBOL} ${getPoweredCost(station.definition.cost, this.powered)}`)
    }
    // Carte della run: le postazioni non disponibili lo dicono invece di non rispondere.
    for (const station of this.stations) {
      if (!this.isStationAllowed(station)) setStationLabel(station.model, station.definition.kind, 'POSTAZIONE SPENTA', 'CARTA DELLA RUN')
      else if (station.definition.kind === 'ammo' || station.definition.kind === 'medkit') {
        setStationLabel(station.model, station.definition.kind, station.definition.kind === 'ammo' ? 'MUNIZIONI' : 'KIT MEDICO', `${CREDIT_SYMBOL} ${getPoweredCost(station.definition.cost, this.powered)}`)
      }
    }
  }

  start(bonuses: MetaBonuses, map: MapDefinition = STATION_13, loadout?: ResolvedLoadout, options: RunOptions = {}): void {
    if (loadout) this.loadout = loadout
    // Le carte valgono solo in solitaria (in squadra tutti giocano con le stesse regole).
    this.runModifiers = this.coop ? [] : [...(options.modifiers ?? [])]
    this.runEffects = getRunModifierEffects(this.runModifiers)
    this.dailyKey = !this.coop && options.daily ? options.daily.key : null
    this.mode = options.mode ?? 'classic'
    this.modeTime = 0
    this.random = this.dailyKey && options.daily ? createSeededRandom(options.daily.seed) : Math.random
    this.clearEntities()
    this.setMap(map)
    setMenuBasicMaterials(this.mapContent.group, false)
    this.resetObjectives()
    this.setupMode()
    this.spawnLore(options.foundLore ?? [])
    this.prewarmEnemies()
    this.introducedKinds.clear()
    this.introducedKinds.add('walker')
    this.coopStatus = 'alive'
    this.bleedOut = 0
    this.reviveProgress = 0
    this.coopRemaining = 0
    this.nextEnemyId = 1
    this.nextPowerId = 1
    this.stats = createBaseStats(bonuses)
    this.stats.maxHealth = Math.max(1, Math.round(this.stats.maxHealth * this.runEffects.maxHealth))
    this.setupMobility()
    this.runSeed = Math.floor(this.random() * 1000)
    this.health = this.stats.maxHealth
    this.score = 0
    this.wave = 0
    this.level = 1
    this.xp = 0
    this.xpNext = FIRST_LEVEL_XP
    this.pendingUpgrades = 0
    this.shards = 0
    this.shardsCollected = 0
    this.kills = 0
    this.adrenalineTimer = 0
    this.shield = 0
    this.shieldDelay = 0
    this.secondWindUsed = false
    this.usedWaveEvents = []
    this.lastEventWave = 0
    this.endWaveEvent()
    this.collectMapLights()
    this.applyEventLighting(1, 1)
    this.touchMoveX = 0
    this.touchMoveY = 0
    this.precisionHits = 0
    this.weaponXp.clear()
    this.weaponKills.clear()
    this.chosenUpgrades.clear()
    this.elapsed = 0
    // Solo pistole: la pistola prende anche il posto dell'arma principale.
    this.weapons.configure(this.runEffects.pistolsOnly ? { ...this.loadout, primary: this.loadout.secondary } : this.loadout)
    this.equipment.clear()
    this.decoy = null
    this.radarTimer = 0
    this.activePowerUps.clear()
    this.invulnerability = 0
    this.currentUpgradeIds = []
    this.events.onUpgrade([], 0)
    this.firing = false
    this.aiming = false
    this.yaw = 0
    this.pitch = 0
    this.cooldowns.lethal = 0
    this.cooldowns.tactical = 0
    this.cooldowns.gadget = 0
    this.doorDeniedTimer = 0
    for (const door of this.doors) {
      door.open = false
      door.progress = 0
      door.breachHealth = getDoorHealth(1)
      door.breachWarned = false
      door.group.position.y = 0
      if (!this.obstacles.includes(door.obstacle)) {
        this.obstacles.push(door.obstacle)
        markSolidsChanged(this.obstacles)
      }
    }
    this.keys.clear()
    this.controller.reset(this.map.playerSpawn.x, 0, this.map.playerSpawn.z)
    this.camera.fov = 75
    this.camera.updateProjectionMatrix()
    this.updateFirstPersonCamera(0)
    this.audio.resume()
    this.setState('playing')
    this.nextWave()
    if (this.runModifiers.length > 0) {
      this.events.onNotice?.(`CARTE // ×${getRewardMultiplier(this.runModifiers).toLocaleString('it-IT')} FRAMMENTI ED ESPERIENZA`, this.runModifiers.map((id) => RUN_MODIFIERS[id].name).join(' · '), 0xffd166)
    }
    this.emitHud()
    this.requestMouse()
  }

  /**
   * Avvia una partita Zombie cooperativa. L'host simula zombie, ondate e bonus; i compagni
   * ricevono lo stato del mondo e inviano posizione e colpi.
   */
  startCoop(session: CoopSession, mapId: string, players: readonly CoopLobbyPlayer[], bonuses: MetaBonuses, loadout?: ResolvedLoadout, foundLore: readonly string[] = [], mode: GameMode = 'classic'): void {
    this.detachCoop()
    this.coop = session
    this.coopPlayers = Math.max(1, players.length)
    this.teammateKills.clear()
    const map = MAPS.find((candidate) => candidate.id === mapId) ?? STATION_13
    this.start(bonuses, map, loadout, { foundLore, mode })
    this.teammates.sync(players, session.localId, map.playerSpawn)
    if (session.isHost) {
      this.coopUnsubscribe.push(session.onClient((peerId, message) => this.handleCoopClient(peerId, message)))
      this.coopUnsubscribe.push(session.onPeerLeft((peerId) => {
        this.teammates.remove(peerId)
        this.coopPlayers = Math.max(1, this.teammates.all.length + 1)
      }))
    } else {
      this.coopUnsubscribe.push(session.onHost((message) => this.handleCoopHost(message)))
    }
  }

  /** Riepilogo per la scheda della pausa: armi in uso con accessori e potenziamenti della run. */
  getRunSummary(): RunSummary {
    const describe = (weapon: ResolvedWeapon | null) => weapon ? {
      name: weapon.shortName,
      attachments: Object.values(weapon.attachments).map((id) => ATTACHMENTS[id!].name),
      level: weapon.weaponLevel,
    } : null
    const slots = this.weapons.hudSlots
    return {
      weapons: [describe(this.weapons.currentOf('primary')), describe(this.weapons.currentOf('secondary'))].filter((entry): entry is NonNullable<typeof entry> => entry !== null),
      melee: this.loadout.melee.name,
      equipment: (['lethal', 'tactical', 'gadget'] as const).map((slot) => EQUIPMENT[this.loadout[slot]].name),
      upgrades: [...this.chosenUpgrades].map(([id, count]) => {
        const upgrade = UPGRADE_DEFINITIONS.find((candidate) => candidate.id === id)
        return { name: upgrade?.name ?? id, description: upgrade?.description ?? '', icon: upgrade?.icon ?? '•', count }
      }),
      stats: { damage: Math.round((this.stats.damage / 20 - 1) * 100), fireRate: Math.round((this.stats.fireRate / 8.5 - 1) * 100), crit: Math.round(this.stats.critChance * 100), armor: this.stats.armor, regen: this.stats.regen, shield: this.stats.energyShield, reload: Math.round((1 - this.stats.reloadTime) * 100) },
      slots: slots.length,
    }
  }

  get isCoop(): boolean {
    return this.coop !== null
  }

  private get coopRole(): 'host' | 'client' | null {
    return this.coop ? (this.coop.isHost ? 'host' : 'client') : null
  }

  private detachCoop(): void {
    for (const unsubscribe of this.coopUnsubscribe) unsubscribe()
    this.coopUnsubscribe = []
    this.coop = null
    this.coopPlayers = 1
    this.coopStatus = 'alive'
    this.teammates.clear()
  }

  pause(): void {
    if (this.state !== 'playing') return
    this.touchMoveX = 0
    this.touchMoveY = 0
    this.firing = false
    this.aiming = false
    this.keys.clear()
    this.setState('paused')
  }

  resume(): void {
    if (this.state !== 'paused') return
    this.audio.resume()
    this.setState('playing')
    this.requestMouse()
  }

  abandon(): void {
    this.detachCoop()
    if (!this.isRunActive()) return
    this.events.onRunEnd(this.createRunResult())
    this.returnToMenu()
  }

  returnToMenu(): void {
    this.detachCoop()
    this.clearEntities()
    this.endWaveEvent()
    this.applyEventLighting(1, 1)
    this.firing = false
    this.aiming = false
    this.keys.clear()
    this.controller.reset(0, 0, 0)
    this.setState('menu')
  }

  chooseUpgrade(upgradeId: string): void {
    if (!this.isRunActive() || !this.currentUpgradeIds.includes(upgradeId)) return
    const previousMaxHealth = this.stats.maxHealth
    for (const synergy of getNewSynergies(this.chosenUpgrades.keys(), upgradeId)) {
      this.activeSynergies.add(synergy)
      this.events.onNotice?.(`SINERGIA SCOPERTA // ${SYNERGIES[synergy].name}`, SYNERGIES[synergy].description, SYNERGIES[synergy].color)
    }
    this.stats = applyUpgrade(this.stats, upgradeId)
    if (upgradeId === 'double-charge' && this.mobility) this.mobility = { ...this.mobility, charges: this.mobility.charges + 1 }
    this.weapons.reloadMultiplier = this.stats.reloadTime
    this.shield = this.stats.energyShield
    this.chosenUpgrades.set(upgradeId, (this.chosenUpgrades.get(upgradeId) ?? 0) + 1)
    this.health = Math.max(1, Math.min(this.stats.maxHealth, this.health + this.stats.maxHealth - previousMaxHealth))
    this.currentUpgradeIds = []
    this.pendingUpgrades = Math.max(0, this.pendingUpgrades - 1)
    this.audio.play('upgrade')
    this.spawnBurst(this.player, 0x9a7bff, 18)
    this.offerNextUpgrade()
    this.emitHud()
  }

  private offerNextUpgrade(): void {
    if (this.currentUpgradeIds.length === 0 && this.pendingUpgrades > 0) {
      this.currentUpgradeIds = getUpgradeChoices(this.stats).map((upgrade) => upgrade.id)
    }
    this.events.onUpgrade(this.currentUpgradeIds, this.pendingUpgrades)
  }

  destroy(): void {
    this.stopModelUpdates()
    cancelAnimationFrame(this.animationId)
    window.removeEventListener('resize', this.resize)
    window.removeEventListener('keydown', this.onPhysicalKeyDown)
    window.removeEventListener('keyup', this.onPhysicalKeyUp)
    window.removeEventListener('wheel', this.onWheel)
    window.removeEventListener('blur', this.onBlur)
    window.removeEventListener('mouseup', this.onMouseButtonUp)
    document.removeEventListener('mousemove', this.onMouseMove)
    document.removeEventListener('pointerlockchange', this.onPointerLockChange)
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseButtonDown)
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu)
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock()
    this.clearEntities()
    for (const pool of this.enemyPool.values()) {
      for (const model of pool) this.disposeEnemy({ model })
    }
    this.enemyPool.clear()
    this.decals.dispose()
    this.gore.dispose()
    this.equipment.dispose()
    this.weapons.dispose()
    this.effects.dispose()
    for (const station of this.stations) disposeObject(station.model.group)
    this.pipeline.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  /** Passo sulla superficie sotto i piedi (pozza acida, cassa, container, suolo della mappa). */
  private updateFootsteps(landingSpeed: number): void {
    const position = this.controller.body.position
    const distance = Math.hypot(position.x - this.lastFootPosition.x, position.z - this.lastFootPosition.z)
    this.lastFootPosition.copy(position)
    // Teletrasporti (rampino, inizio run): niente raffica di passi.
    if (distance > 2) return
    const step = this.steps.update({
      distance,
      grounded: this.controller.body.grounded,
      sprinting: this.controller.sprinting,
      crouched: this.controller.crouched,
      sliding: this.controller.sliding,
      landingSpeed,
    })
    if (!step) return
    const surface = this.inAcid ? 'acid' : this.surfaceAt(getGroundSolidId(position.x, position.z, position.y, 0.45, this.obstacles))
    this.audio.footstep(surface, step.volume, step.landing)
  }

  private updateMusic(delta: number): void {
    if (this.state !== 'playing') return
    if (this.audio.isMuted) {
      this.music.stop()
      return
    }
    if (!this.music.isPlaying) this.music.start()
    let nearby = 0
    let boss = false
    for (const enemy of this.enemies) {
      if (isBoss(enemy.kind)) boss = true
      if (enemy.body.position.distanceToSquared(this.controller.body.position) < 400) nearby += 1
    }
    const waveBreak = this.waveBreak > 0
    const target = getMusicIntensity({ nearbyEnemies: nearby, healthRatio: this.health / Math.max(1, this.stats.maxHealth), wave: this.wave, waveBreak, boss })
    this.musicIntensity = smoothIntensity(this.musicIntensity, target, delta)
    this.music.setIntensity(this.musicIntensity, boss, waveBreak)
  }

  private setState(state: GameState): void {
    if (state !== 'playing') this.music.stop()
    this.state = state
    setMenuBasicMaterials(this.mapContent.group, state === 'menu' && this.graphicsQuality === 'low')
    this.pipeline.setCompositing(state !== 'menu')
    this.weapons.setVisible(state !== 'menu')
    if (state !== 'playing' && document.pointerLockElement === this.renderer.domElement) document.exitPointerLock()
    this.events.onStateChange(state)
  }

  private requestMouse(): void {
    if (this.touchMode || document.pointerLockElement === this.renderer.domElement) return
    try {
      const request = this.renderer.domElement.requestPointerLock() as Promise<void> | undefined
      void request?.catch(() => undefined)
    } catch {
      // Un click successivo sul canvas consente di riprovare.
    }
  }

  private isRunActive(): boolean {
    return this.state === 'playing' || this.state === 'paused'
  }

  private createRunResult(won = false): RunResult {
    // I frammenti spesi durante la run non riducono il premio permanente.
    return {
      score: Math.floor(this.score),
      wave: this.wave,
      kills: this.kills,
      shards: Math.round(getRunShards(this.wave, this.kills, won) * getRewardMultiplier(this.runModifiers)),
      time: Math.floor(this.elapsed),
      won,
      map: this.map.name,
      precisionHits: this.precisionHits,
      bestCombo: this.combo.best,
      medals: getRunMedals({ ...this.feats, bestCombo: this.combo.best }),
      weaponXp: Object.fromEntries(this.weaponXp),
      mapId: this.map.id,
      players: this.coopPlayers,
      weaponKills: Object.fromEntries(this.weaponKills),
      modifiers: [...this.runModifiers],
      rewardMultiplier: getRewardMultiplier(this.runModifiers),
      ...(this.dailyKey ? { dailyKey: this.dailyKey } : {}),
      ...(this.mode !== 'classic' ? { mode: this.mode } : {}),
    }
  }

  private finishRun(won: boolean): void {
    if (!this.isRunActive()) return
    this.firing = false
    this.aiming = false
    this.keys.clear()
    this.events.onRunEnd(this.createRunResult(won))
    this.setState(won ? 'victory' : 'gameover')
  }

  private nextWave(): void {
    this.wave += 1
    const previousTier = getFieldTier(Math.max(1, this.wave - 1))
    this.rotateStations(this.wave)
    const tier = getFieldTier(this.wave)
    this.startWaveEvent(rollWaveEvent(this.wave, this.usedWaveEvents, this.lastEventWave, this.random))
    // Con un evento in corso il banner dell'ondata lo descrive: l'avviso generico sulle postazioni si salta.
    if (this.wave > 1 && (tier > previousTier || !this.waveEvent)) {
      this.events.onNotice?.(tier > previousTier ? `ARMI ${FIELD_TIERS[tier].name} DISPONIBILI` : 'POSTAZIONI AGGIORNATE', tier > previousTier ? 'Le postazioni ora vendono armi più potenti, a un prezzo più alto.' : 'Le armi in vendita sulla mappa sono cambiate: controlla le postazioni.', 0x8f6bff)
    }
    this.spawnQueue = Math.max(1, Math.round(getWaveSpawnCount(this.wave) * getCoopScaling(this.coopPlayers).spawnCount * this.waveMods.spawnCount * this.runEffects.spawnCount))
    this.spawnTimer = 0.65
    this.onCoopWave()
    const rare = this.rareEvent && this.rareEvent.wave === this.wave ? this.rareEvent.id : null
    if (rare) this.startRareEvent(rare)
    if (this.coopRole === 'host') this.coop?.broadcast({ t: 'wave', wave: this.wave, event: this.waveEvent, ...(rare ? { rare } : {}) })
    this.waveBreak = 0
    this.waveActive = true
    this.minibossSpawned = false
    this.supplyCrate.visible = false
    this.supplyReward = null
    if (this.coopRole !== 'client') this.startWaveChanges()
    for (const door of this.doors) {
      if (door.open) continue
      door.breachHealth = getDoorHealth(this.wave)
      door.breachWarned = false
    }
    this.events.onWave(this.wave, this.waveEventInfo())
  }

  /**
   * Crea in anticipo i modelli di ogni tipo di zombie e compila i loro shader, così la prima
   * apparizione di un tipo nuovo (es. l'Ombra all'ondata 7) non provoca un blocco del frame.
   */
  private prewarmEnemies(): void {
    const created: EnemyModel[] = []
    // Durante il caricamento la riserva si riempie tutta (orda massima): in partita servirà solo
    // rimpiazzare la scorta, un modello per frame.
    for (let guard = 0; guard < 120; guard += 1) {
      const kind = this.nextPoolRefill()
      if (!kind) break
      const model = createEnemyModel(kind, getZombieColor(kind))
      model.group.position.set(0, -50, 0)
      const pool = this.enemyPool.get(kind) ?? []
      pool.push(model)
      this.enemyPool.set(kind, pool)
      created.push(model)
    }
    if (created.length === 0) return
    // Un frame vero con tutti i tipi davanti alla telecamera: prepara anche le varianti degli
    // shader usate da ombre e occlusione ambientale, che compile() da solo non copre.
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0).normalize()
    created.forEach((model, index) => {
      const offset = (index % 6) - 2.5
      model.group.position.copy(this.camera.position).addScaledVector(forward, 6 + Math.floor(index / 6) * 1.5)
      model.group.position.x += offset * 1.2
      model.group.position.y = 0
      this.scene.add(model.group)
    })
    const restoreGore = this.gore.prewarm(this.camera.position, forward)
    // Anche la colonna dell'evacuazione: compare solo alla fine della run.
    const beaconVisible = this.beacon.visible
    this.beacon.visible = true
    const crateVisible = this.supplyCrate.visible
    this.supplyCrate.visible = true
    const cloudVisible = this.toxicCloudMesh.visible
    this.toxicCloudMesh.visible = true
    this.toxicCloudMesh.position.copy(this.camera.position).addScaledVector(forward, 14).setY(0)
    this.supplyCrate.position.copy(this.camera.position).addScaledVector(forward, 7).setY(0)
    this.beacon.position.copy(this.camera.position).addScaledVector(forward, 8).setY(0)
    // Il treno compare solo a partita avviata: i suoi materiali si compilano adesso.
    const train = this.train?.group
    const trainPose = train ? { visible: train.visible, position: train.position.clone() } : null
    if (train) {
      train.visible = true
      train.position.copy(this.camera.position).addScaledVector(forward, 30).setY(0)
    }
    this.renderer.compile(this.scene, this.camera)
    this.renderer.shadowMap.needsUpdate = true
    // Anche i passaggi di composizione (si attivano solo in partita) vanno compilati qui.
    const compositing = this.pipeline.isCompositing
    this.pipeline.setCompositing(true)
    this.pipeline.render()
    this.pipeline.setCompositing(compositing)
    restoreGore()
    if (train && trainPose) {
      train.visible = trainPose.visible
      train.position.copy(trainPose.position)
    }
    this.beacon.visible = beaconVisible
    this.supplyCrate.visible = crateVisible
    this.toxicCloudMesh.visible = cloudVisible
    this.beacon.position.set(this.map.extraction.x, 0, this.map.extraction.z)
    for (const model of created) {
      this.scene.remove(model.group)
      model.group.position.set(0, 0, 0)
    }
  }

  /**
   * Un modello di zombie per frame finché la riserva non copre l'orda massima: così una
   * comparsa in massa riusa modelli pronti invece di crearne molti nello stesso frame.
   */
  /** Solo gli zombie più vicini proiettano l'ombra della torcia (ridisegnata a ogni frame). */
  private updateEnemyShadows(): void {
    if (!this.flashlight.castShadow) return
    this.shadowDistances.length = this.enemies.length
    for (let index = 0; index < this.enemies.length; index += 1) {
      const position = this.enemies[index]!.model.group.position
      this.shadowDistances[index] = (position.x - this.player.x) ** 2 + (position.z - this.player.z) ** 2
    }
    pickShadowCasters(this.shadowDistances, FLASHLIGHT_SHADOW_ENEMIES, this.shadowPicks)
    for (let index = 0; index < this.enemies.length; index += 1) {
      for (const mesh of shadowMeshesOf(this.enemies[index]!.model.group)) mesh.castShadow = this.shadowPicks[index]!
    }
  }

  private nextPoolRefill(): EnemyKind | null {
    const pooled: Partial<Record<EnemyKind, number>> = {}
    for (const [kind, pool] of this.enemyPool) pooled[kind] = pool.length
    const active: Partial<Record<EnemyKind, number>> = {}
    for (const enemy of this.enemies) active[enemy.kind] = (active[enemy.kind] ?? 0) + 1
    return pickPoolRefill(POOL_KINDS, pooled, active, scaleMaxActive(getMaxActiveZombies(this.graphicsQuality), this.coopPlayers))
  }

  private refillEnemyPool(): void {
    const kind = this.nextPoolRefill()
    if (!kind) return
    const model = createEnemyModel(kind, getZombieColor(kind))
    model.group.position.set(0, -50, 0)
    // Materiali e scheletro preparati adesso, non nel frame in cui lo zombie compare.
    this.renderer.compile(model.group, this.camera, this.scene)
    const pool = this.enemyPool.get(kind) ?? []
    pool.push(model)
    this.enemyPool.set(kind, pool)
  }

  private updateSpawning(delta: number): void {
    this.updateRareSpawns(delta)
    if (this.evacuation >= 0) {
      // Evacuazione: zombie in arrivo continuo finché l'elicottero non parte.
      if (this.enemies.length >= scaleMaxActive(getMaxActiveZombies(this.graphicsQuality), this.coopPlayers)) return
      this.spawnTimer -= delta
      if (this.spawnTimer <= 0) {
        this.spawnEnemy(this.randomEnemyKind())
        this.spawnTimer = EVACUATION.spawnInterval * getCoopScaling(this.coopPlayers).spawnInterval
      }
      return
    }
    if (this.goldenPending > 0) {
      this.goldenPending -= delta
      if (this.goldenPending <= 0) this.spawnEnemy('runner', undefined, true)
    }
    if (this.spawnQueue > 0) {
      // Il resto dell'ondata aspetta finché ci sono troppi zombie vivi.
      if (this.enemies.length >= scaleMaxActive(getMaxActiveZombies(this.graphicsQuality), this.coopPlayers)) return
      this.spawnTimer -= delta
      if (this.spawnTimer <= 0) {
        const bossWave = this.wave % 5 === 0
        const extraBoss = this.wave >= 10 && this.spawnQueue === Math.floor(getWaveSpawnCount(this.wave) * getCoopScaling(this.coopPlayers).spawnCount / 2)
        const kind = bossWave && (this.spawnQueue === 1 || extraBoss) ? (this.spawnQueue === 1 && shouldSpawnTyrant(this.map.id, this.wave) ? 'tyrant' : 'brute') : this.randomEnemyKind()
        const miniboss = getMinibossForWave(this.wave, this.runSeed)
        // Il miniboss arriva a metà ondata, al posto di uno zombie normale.
        if (miniboss && !this.minibossSpawned && this.spawnQueue <= Math.ceil(getWaveSpawnCount(this.wave) * getCoopScaling(this.coopPlayers).spawnCount * this.waveMods.spawnCount / 2)) {
          this.minibossSpawned = true
          this.makeMiniboss(this.spawnEnemy(MINIBOSSES[miniboss].kind), miniboss)
        } else this.spawnEnemy(kind)
        this.spawnQueue -= 1
        this.spawnTimer = Math.max(0.12, (0.75 - this.wave * 0.035) * getCoopScaling(this.coopPlayers).spawnInterval)
      }
      return
    }
    if (this.enemies.length > 0 || this.goldenPending > 0 || this.hordeRemaining > 0 || this.rogueTyrantTimer > 0) return
    if (this.waveActive) {
      this.waveActive = false
      this.endWaveEvent()
      this.endWaveChanges()
      if (this.mode === 'defend') {
        this.defendHealth = repairGenerator(this.defendHealth, this.defendMax)
        if (this.wave >= DEFEND.waves) {
          this.winMode('GENERATORE SALVO', `Hai difeso il generatore per ${DEFEND.waves} ondate.`)
          return
        }
      }
      if (this.mode === 'survival') {
        // Nessuna pausa: la prossima ondata arriva subito (e comunque ogni 30 secondi).
        this.nextWave()
        return
      }
      if (this.wave >= FINAL_WAVE) {
        this.beginEvacuation()
        return
      }
      this.waveBreak = WAVE_BREAK_SECONDS
      if (shouldDropSupplyCrate(this.wave, FINAL_WAVE) && this.dropSupplyCrate()) this.waveBreak += SUPPLY_CRATE.extraBreak
      this.health = Math.min(this.stats.maxHealth, this.health + this.stats.maxHealth * 0.08)
      this.startReload()
      return
    }
    this.waveBreak = Math.max(0, this.waveBreak - delta)
    if (this.waveBreak <= 0) this.nextWave()
  }

  private randomEnemyKind(): EnemyKind {
    const pool = filterSpawnPool(getSpawnPool(this.wave), this.waveMods.kinds, this.waveMods.forceKinds === true)
    return pool[Math.floor(Math.random() * pool.length)] ?? 'walker'
  }

  private pickSpawnPoint(radius: number): THREE.Vector3 {
    // Ingressi lungo il perimetro: preferisce quelli né troppo vicini né troppo lontani dal giocatore.
    const candidates: THREE.Vector3[] = []
    for (let index = 0; index < 24; index += 1) {
      const angle = (index / 24) * Math.PI * 2 + Math.random() * 0.2
      const point = new THREE.Vector3(Math.cos(angle) * this.map.enemySpawnRadius, 0, Math.sin(angle) * this.map.enemySpawnRadius)
      point.x = THREE.MathUtils.clamp(point.x, -this.map.arenaLimit + 1, this.map.arenaLimit - 1)
      point.z = THREE.MathUtils.clamp(point.z, -this.map.arenaLimit + 1, this.map.arenaLimit - 1)
      resolveBodyCollisions(point, radius, 1.8, this.obstacles)
      if (!isStreetLevel(point.x, point.z, radius, this.obstacles)) continue
      candidates.push(point)
    }
    const preferred = candidates.filter((point) => {
      const distance = Math.hypot(point.x - this.player.x, point.z - this.player.z)
      return distance > 12 && distance < 30
    })
    const pool = preferred.length > 0 ? preferred : candidates.filter((point) => Math.hypot(point.x - this.player.x, point.z - this.player.z) > 8)
    return (pool[Math.floor(Math.random() * pool.length)] ?? candidates[0] ?? new THREE.Vector3(0, 0, -this.map.enemySpawnRadius)).clone()
  }

  private spawnEnemy(kind: EnemyKind, replica?: { id: number; elite: boolean; position: THREE.Vector3; rising: boolean; golden?: boolean }, golden = false): Enemy {
    const scaling = getCoopScaling(this.coopPlayers)
    const mods = this.waveMods
    const isGolden = replica ? replica.golden === true : golden
    const elite = !isGolden && (replica ? replica.elite : !isBoss(kind) && Math.random() < getEliteChance(this.wave) + scaling.eliteBonus + mods.eliteBonus)
    const baseStats = getZombieStats(kind, this.wave, elite)
    // Il Bruto non cambia taglia con i Giganti: è già il boss.
    const eventScale = isBoss(kind) ? 1 : mods.scale * this.runEffects.zombieScale
    const stats = {
      ...baseStats,
      health: baseStats.health * scaling.health * mods.health * this.runEffects.zombieHealth * (isGolden ? GOLDEN_HEALTH_MULTIPLIER : 1),
      damage: baseStats.damage * scaling.damage * mods.damage * (isGolden ? 0.5 : 1),
      speed: baseStats.speed * mods.speed * this.stats.zombieSpeed * this.runEffects.zombieSpeed * (isGolden ? GOLDEN_SPEED_MULTIPLIER : 1),
      radius: baseStats.radius * eventScale,
      score: baseStats.score * (isGolden ? 10 : 1),
    }
    if (!this.introducedKinds.has(kind)) {
      this.introducedKinds.add(kind)
      const color = getZombieColor(kind)
      this.events.onNotice?.(`NUOVO NEMICO // ${getZombieStats(kind, 1).name.toUpperCase()}`, ENEMY_INTEL[kind], isBoss(kind) ? 0xff6b6b : color)
    }
    const pooled = this.enemyPool.get(kind)?.pop()
    const model = pooled ?? createEnemyModel(kind, getZombieColor(kind))
    model.group.visible = true
    model.group.rotation.set(0, 0, 0)
    model.group.scale.setScalar((elite ? 1.12 : isGolden ? 1.08 : 1) * eventScale)
    model.body.material.emissive.setHex(0x000000)
    model.body.material.emissiveIntensity = 0
    setRealisticClip(model, 'SPAWN')
    model.leftLeg.rotation.x = 0
    model.rightLeg.rotation.x = 0
    model.leftArm.rotation.x = 0
    model.rightArm.rotation.x = 0
    model.head.rotation.x = 0
    // Un modello riusato dopo uno smembramento ritorna intero.
    model.head.visible = true
    model.leftArm.visible = true
    model.rightArm.visible = true
    model.leftLeg.visible = true
    model.rightLeg.visible = true
    model.group.position.copy(replica ? replica.position : this.pickSpawnPoint(stats.radius))
    this.scene.add(model.group)
    this.effects.pulse(model.group.position, getZombieColor(kind), 1.4)
    this.spawnBurst(model.group.position.clone().setY(0.3), 0x3a3128, 6)
    let marker = model.group.userData.marker as THREE.Object3D | undefined
    if (!marker) {
      // Indicatore del drone radar, visibile attraverso i muri.
      marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xff4f6e, depthTest: false, transparent: true, opacity: 0.9 }))
      marker.position.y = model.height + 0.45
      marker.renderOrder = 999
      model.group.add(marker)
      model.group.userData.marker = marker
    }
    marker.visible = false
    const target: EquipmentTarget = { id: `z${Math.random().toString(36).slice(2, 9)}`, feet: model.group.position, height: model.height, radius: stats.radius }
    const enemy: Enemy = {
      model,
      elite,
      golden: isGolden,
      goldenLife: isGolden ? GOLDEN_LIFETIME : 0,
      lastCause: 'bullet',
      lastZone: null,
      lastHitDir: new THREE.Vector3(0, 0, -1),
      lastHitDistance: 10,
      netId: replica ? replica.id : this.nextEnemyId++,
      lastHitBy: null,
      climbCooldown: 0,
      windup: 0,
      netTarget: replica ? replica.position.clone() : null,
      netYaw: 0,
      body: { position: model.group.position, velocityY: 0, grounded: true },
      path: [],
      pathTimer: 0,
      spawnTimer: replica && !replica.rising ? 0 : SPAWN_RISE,
      flinch: 0,
      attackAnim: 0,
      stunTimer: 0,
      knockback: new THREE.Vector3(),
      target,
      marker,
      kind,
      health: stats.health,
      maxHealth: stats.health,
      speed: stats.speed,
      damage: stats.damage,
      radius: stats.radius,
      attackCooldown: 0,
      attackInterval: stats.attackInterval,
      specialCooldown: 1.5,
      hitFlash: 0,
      slowTimer: 0,
      buffTimer: 0,
      armorHealth: kind === 'armored' ? 85 * (1 + (this.wave - 1) * 0.05) : 0,
      chargeTimer: 0,
      coreExposedTimer: 0,
      breachDoor: null,
      miniboss: null,
      sinceHit: 0,
      abilityTimer: 2,
      coverTimer: 0,
      bossPhase: 1,
      slamWindup: 0,
      slamCooldown: 2,
      summonCooldown: 4,
      burnTimer: 0,
      burnDamagePerSecond: 0,
      burnTick: 0,
      chargeDirection: new THREE.Vector3(),
      score: stats.score,
      xp: stats.xp,
      phase: Math.random() * Math.PI * 2,
    }
    this.targetOwners.set(target, enemy)
    this.enemies.push(enemy)
    return enemy
  }

  private updatePlayer(delta: number): void {
    this.invulnerability = Math.max(0, this.invulnerability - delta)
    this.hurtFlash = Math.max(0, this.hurtFlash - delta * 2)
    this.pipeline.setHurt(getHurtAberration(this.health / this.stats.maxHealth, this.hurtFlash, this.reducedMotion || this.highContrast))
    this.doorDeniedTimer = Math.max(0, this.doorDeniedTimer - delta)
    this.health = Math.min(this.stats.maxHealth, this.health + this.stats.regen * delta)
    this.sinceDamage += delta
    this.adrenalineTimer = Math.max(0, this.adrenalineTimer - delta)
    this.shieldDelay = Math.max(0, this.shieldDelay - delta)
    if (this.shieldDelay <= 0 && this.shield < this.stats.energyShield) this.shield = Math.min(this.stats.energyShield, this.shield + 15 * delta)
    if (this.waveMods.passiveRegen && !this.stats.regenBlocked) this.health += getPassiveRegen(this.health, this.stats.maxHealth, this.sinceDamage, delta)
    const warning = getLowHealthWarning(this.health, this.stats.maxHealth)
    if (warning.intensity > 0) {
      this.heartbeatTimer -= delta
      if (this.heartbeatTimer <= 0) {
        this.audio.play('heartbeat')
        this.heartbeatTimer = warning.heartbeatInterval
      }
    } else {
      this.heartbeatTimer = 0
    }

    const input = readMovementInput(this.keys, this.aiming || this.firing || this.weapons.reloading)
    if (this.touchMoveX !== 0 || this.touchMoveY !== 0) {
      input.forward = THREE.MathUtils.clamp(input.forward + this.touchMoveY, -1, 1)
      input.right = THREE.MathUtils.clamp(input.right + this.touchMoveX, -1, 1)
      if (shouldSprint(this.touchMoveX, this.touchMoveY)) input.sprint = true
    }
    const result = this.controller.update(delta, input, this.yaw, {
      speed: (this.stats.speed * (this.adrenalineTimer > 0 ? 1.25 : 1)) * this.weaponDefinition.moveMultiplier,
      solids: this.obstacles,
      arenaLimit: this.map.arenaLimit,
    })
    if (result.landingSpeed > 7) this.cameraShake = Math.max(this.cameraShake, Math.min(0.3, (result.landingSpeed - 7) * 0.05))
    this.updateFootsteps(result.landingSpeed)
    this.updateMobility(delta, result.landingSpeed, result.slamLanded === true)
    this.updateOutOfReach(delta)

    const frameInput = { aiming: this.aiming, crouched: this.controller.crouched, blocked: this.controller.sprinting || this.controller.mantling || this.coopStatus !== 'alive' || this.state !== 'playing', fireRateMultiplier: (this.stats.fireRate / 8.5) * (this.activePowerUps.has('rapid-fire') ? 1.6 : 1) }
    const frame = this.weapons.update(delta, frameInput)
    for (const sound of frame.sounds) this.audio.play(sound)
    this.pitch = THREE.MathUtils.clamp(this.pitch - frame.recovery.pitch, -1.45, 1.45)
    this.yaw -= frame.recovery.yaw
    for (let shot = 0; shot < frame.shots; shot += 1) {
      const kick = this.weapons.kick(frameInput)
      this.pitch = THREE.MathUtils.clamp(this.pitch + kick.pitch, -1.45, 1.45)
      this.yaw += kick.yaw
      this.firePunch = Math.min(1, this.firePunch + this.weaponPunch())
      this.firePlayerWeapon()
    }
    this.updateFirstPersonCamera(delta)
  }

  private updateFirstPersonCamera(delta: number): void {
    this.controller.getEyePosition(this.camera.position, this.reducedMotion)
    if (!this.reducedMotion && this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - delta)
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake * 0.25
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.2
    }
    // Spinta dello sparo: la visuale sobbalza appena e il campo visivo si allarga per un istante.
    this.firePunch = Math.max(0, this.firePunch - delta * 9)
    const punch = this.reducedMotion ? 0 : this.firePunch
    this.camera.rotation.set(this.pitch + punch * 0.012 + this.rollDip(), this.yaw, (this.reducedMotion ? 0 : this.controller.roll) + punch * this.punchRoll * 0.01)
    if (this.coopStatus !== 'alive') {
      // A terra: visuale rasoterra e inclinata, come sdraiati.
      this.camera.position.y -= 1.15
      this.camera.rotation.z += 0.35
    }

    const weapon = this.weapons.current
    const aiming = this.aiming && weapon !== null
    // Profondità di campo in mira (alto): con l'ottica a forte ingrandimento c'è già la sovrimpressione.
    const focusTarget = aiming && this.weaponDefinition.adsFov > 30 ? 1 : 0
    this.aimFocus += (focusTarget - this.aimFocus) * Math.min(1, delta * 10)
    this.pipeline.setFocusBlur(this.aimFocus)
    const adsFov = weapon?.adsFov ?? 52
    const targetFov = aiming ? adsFov : this.controller.sliding ? 84 : this.controller.sprinting ? 80 : 75
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-delta * 12)) + punch * (aiming ? 0.4 : 1.4)
    this.camera.updateProjectionMatrix()
    this.weapons.setScoped(aiming && adsFov <= 30 && this.camera.fov < adsFov + 8)
    // In mira l'arma è sulla linea degli occhi: la torcia passa oltre la bocca (altrimenti illumina da
    // pochi centimetri canna e mirino e li brucia) e il riempimento dell'arma si abbassa.
    const blend = 1 - Math.exp(-delta * 14)
    let lightZ = FLASHLIGHT_Z
    if (aiming) {
      const muzzle = this.camera.worldToLocal(this.weapons.muzzlePosition(this.flashlightOffset))
      lightZ = Math.min(FLASHLIGHT_Z, muzzle.z - 0.15)
    }
    this.flashlight.position.z = THREE.MathUtils.lerp(this.flashlight.position.z, lightZ, blend)
    this.weaponLight.intensity = THREE.MathUtils.lerp(this.weaponLight.intensity, aiming ? WEAPON_LIGHT * 0.25 : WEAPON_LIGHT, blend)
    this.weapons.applyPose(delta, {
      aiming,
      sprinting: this.controller.sprinting,
      sliding: this.controller.sliding,
      crouchAmount: this.controller.crouchAmount,
      bob: this.controller.getBob(this.reducedMotion),
      strafe: this.controller.strafeAmount,
      landingKick: this.controller.landingKick,
      airborne: !this.controller.body.grounded,
      reducedMotion: this.reducedMotion,
    })
  }

  private switchSlot(slot: ActiveSlot): void {
    if (this.state !== 'playing') return
    if (this.weapons.switchTo(slot)) {
      this.aiming = false
      this.audio.play('switch')
      this.emitHud()
    }
  }

  private startReload(): void {
    if (this.state !== 'playing') return
    this.weapons.startReload()
  }

  /** Fendente con l'arma bianca: colpisce gli zombie nel cono frontale. */
  private performMelee(quick: boolean): void {
    if (this.state !== 'playing') return
    const melee = this.weapons.startMelee(quick)
    if (!melee) return
    this.audio.play('melee')
    const forward = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize()
    const minimumDot = Math.cos(melee.arc / 2)
    let hit = false
    for (const enemy of this.enemies) {
      if (enemy.health <= 0 || enemy.spawnTimer > 0) continue
      const offset = enemy.body.position.clone().sub(this.player)
      if (Math.abs(offset.y) > 1.4) continue
      offset.setY(0)
      const distance = offset.length()
      if (distance > melee.range + enemy.radius) continue
      if (distance > 0.3 && offset.divideScalar(distance).dot(forward) < minimumDot) continue
      // Gli zombie storditi o quasi morti si giustiziano con un colpo solo.
      if (isExecutable(enemy.kind, enemy.health, enemy.maxHealth, enemy.stunTimer > 0)) {
        this.recordHit(enemy, 'execution', 'head', null)
        this.dealDamage(enemy, enemy.health + 1)
        this.executeBonus()
      } else {
        // Dopo l'ondata 4 un fendente non basta più a uccidere: toglie al massimo il 60% della vita.
        const shieldFactor = enemy.kind === 'shielder' && this.isShieldFacing(enemy, this.player) ? 0.3 : 1
        this.dealDamage(enemy, this.scaleDamage(enemy, getMeleeDamage(melee.damage * (this.stats.damage / 20), this.wave, enemy.maxHealth) * shieldFactor))
        this.recordHit(enemy, 'melee', 'body', null)
      }
      enemy.hitFlash = 0.12
      enemy.flinch = 1
      enemy.knockback.addScaledVector(forward, isBoss(enemy.kind) ? 1 : 4)
      this.spawnBlood(enemy.model.body.getWorldPosition(new THREE.Vector3()), forward, enemy.kind, 8)
      hit = true
    }
    if (hit) {
      this.events.onHit(false)
      this.audio.play('meleeHit')
      this.cameraShake = Math.max(this.cameraShake, 0.12)
    }
    this.killDestroyedEnemies()
  }

  private firePlayerWeapon(): void {
    const profile = this.weapons.soundProfile()
    if (profile) this.audio.gunshot(profile)
    if (this.weaponDefinition.projectile) {
      this.fireLauncher()
      return
    }
    if (this.weaponDefinition.pellets === 1 || Math.random() < 0.5) this.audio.play('shell')
    this.precisionHitThisShot = false

    const origin = this.camera.getWorldPosition(new THREE.Vector3())
    const baseDirection = this.camera.getWorldDirection(new THREE.Vector3())
    const muzzlePosition = this.weapons.muzzlePosition()
    const critical = Math.random() < this.stats.critChance
    let hitAny = false

    const shotCount = this.weaponDefinition.pellets + this.stats.projectileCount - 1
    for (let shot = 0; shot < shotCount; shot += 1) {
      const direction = baseDirection.clone()
      const stance = this.controller.crouched ? 0.7 : 1
      const spread = ((this.aiming ? this.weaponDefinition.adsSpread : this.weaponDefinition.hipSpread) + shot * 0.004) * stance
      direction.x += (Math.random() - 0.5) * spread
      direction.y += (Math.random() - 0.5) * spread
      direction.z += (Math.random() - 0.5) * spread
      direction.normalize()
      const wallDistance = raycastObstacles(origin, direction, this.weaponDefinition.range, this.obstacles)
      const hits = this.rayZoneHits(origin, direction, this.weaponDefinition.range, wallDistance)
      const targets: HitscanHit[] = []
      const hitEnemies = new Set<Enemy>()
      for (const hit of hits) {
        if (hitEnemies.has(hit.enemy)) continue
        hitEnemies.add(hit.enemy)
        targets.push(hit)
        if (targets.length >= this.stats.pierce + 1) break
      }
      for (const hit of targets) {
        hitAny = true
        this.applyZombieHit(hit, critical, shot >= this.weaponDefinition.pellets ? EXTRA_PROJECTILE_DAMAGE : 1)
      }
      const wallPoint = wallDistance === null ? null : origin.clone().addScaledVector(direction, wallDistance)
      const endPoint = targets.at(-1)?.point ?? wallPoint ?? origin.clone().addScaledVector(direction, this.weaponDefinition.range)
      this.spawnTracer(muzzlePosition, endPoint)
      if (this.coop && shot === 0) {
        const message = { t: 'shot' as const, from: toVec3(muzzlePosition), to: toVec3(endPoint) }
        if (this.coop.isHost) this.coop.broadcast({ ...message, by: COOP_HOST_ID })
        else this.coop.send(message)
      }
      if (targets.length === 0 && wallPoint) {
        this.effects.sparks(wallPoint, origin.clone().sub(wallPoint).normalize(), 0xffd59a, 4)
        this.decals.spawn(wallPoint, origin)
      }
    }
    if (hitAny) this.audio.play(this.precisionHitThisShot ? 'headshot' : 'hit')
    this.killDestroyedEnemies()
  }

  /** Zone colpite (testa, corpo, punti deboli) lungo un raggio, ordinate per distanza. */
  private rayZoneHits(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number, wallDistance: number | null): HitscanHit[] {
    const ray = new THREE.Ray(origin, direction)
    const hits: HitscanHit[] = []
    for (const enemy of this.enemies) {
      if (enemy.health <= 0) continue
      const zones: { point: THREE.Vector3 | null; zone: HitZone }[] = [
        {
          point: ray.intersectSphere(new THREE.Sphere(
            enemy.model.head.getWorldPosition(new THREE.Vector3()),
            enemy.model.height * 0.14,
          ), new THREE.Vector3()),
          zone: 'head',
        },
        {
          point: ray.intersectSphere(new THREE.Sphere(
            enemy.model.body.getWorldPosition(new THREE.Vector3()),
            enemy.radius * 0.9,
          ), new THREE.Vector3()),
          zone: 'body',
        },
      ]
      if (enemy.kind === 'runner') {
        zones.push({
          point: ray.intersectSphere(new THREE.Sphere(
            enemy.model.group.position.clone().add(new THREE.Vector3(0, 0.45, 0)),
            0.48,
          ), new THREE.Vector3()),
          zone: 'legs',
        })
      }
      const hasWeakPoint = enemy.kind === 'armored' || enemy.kind === 'crawler'
        || enemy.kind === 'spitter' || enemy.kind === 'screamer'
        || enemy.kind === 'bloater' || enemy.kind === 'shielder' || enemy.kind === 'leaper'
        || (isBoss(enemy.kind) && enemy.coreExposedTimer > 0)
      if (hasWeakPoint) {
        zones.push({
          point: ray.intersectSphere(new THREE.Sphere(
            enemy.model.weakPoint.getWorldPosition(new THREE.Vector3()),
            isBoss(enemy.kind) ? 0.36 : 0.3,
          ), new THREE.Vector3()),
          zone: getWeakPointZone(enemy.kind),
        })
      }
      for (const zone of zones) {
        if (!zone.point) continue
        const distance = origin.distanceTo(zone.point)
        if (distance > maxDistance || (wallDistance !== null && distance > wallDistance)) continue
        hits.push({ enemy, point: zone.point, distance, zone: zone.zone })
      }
    }
    return hits.sort((a, b) => a.distance - b.distance)
  }

  // --- Lanciatori (balestra e lanciagranate) -------------------------------------------------
  private fireLauncher(): void {
    const weapon = this.weaponDefinition
    const profile = weapon.projectile!
    const direction = this.camera.getWorldDirection(new THREE.Vector3())
    const spread = (this.aiming ? weapon.adsSpread : weapon.hipSpread) * (this.controller.crouched ? 0.7 : 1)
    direction.x += (Math.random() - 0.5) * spread
    direction.y += (Math.random() - 0.5) * spread
    direction.z += (Math.random() - 0.5) * spread
    direction.normalize()
    // Parte dall'occhio (così colpisce dove si mira) ma si disegna dalla bocca dell'arma.
    const mesh = new THREE.Mesh(profile.kind === 'bolt' ? this.boltGeometry : this.launcherGrenadeGeometry, this.launcherMaterial)
    mesh.position.copy(this.weapons.muzzlePosition())
    mesh.lookAt(mesh.position.clone().add(direction))
    this.scene.add(mesh)
    this.playerProjectiles.push({
      mesh,
      position: this.camera.position.clone(),
      velocity: direction.multiplyScalar(profile.speed),
      gravity: profile.gravity,
      kind: profile.kind,
      damage: weapon.damage * (this.stats.damage / 20),
      blast: profile.blastRadius ?? 0,
      pierceLeft: (profile.pierce ?? 0) + this.stats.pierce,
      hit: new Set(),
      life: 4,
      critical: Math.random() < this.stats.critChance,
      weapon,
      visualBlend: 1,
    })
  }

  private updatePlayerProjectiles(delta: number): void {
    for (let index = this.playerProjectiles.length - 1; index >= 0; index -= 1) {
      const projectile = this.playerProjectiles[index]!
      projectile.life -= delta
      projectile.velocity.y -= projectile.gravity * delta
      const step = projectile.velocity.length() * delta
      const direction = projectile.velocity.clone().normalize()
      const wall = raycastObstacles(projectile.position, direction, step, this.obstacles)
      const floor = getGroundHeight(projectile.position.x, projectile.position.z, projectile.position.y, 0.1, this.obstacles)
      const hits = this.rayZoneHits(projectile.position, direction, step, wall).filter((hit) => !projectile.hit.has(hit.enemy))
      let stopped = false
      for (const hit of hits) {
        // Testa e corpo dello stesso zombie nello stesso passo: conta una volta sola.
        if (projectile.hit.has(hit.enemy)) continue
        if (projectile.kind === 'grenade') {
          this.launcherBlast(hit.point, projectile)
          stopped = true
          break
        }
        projectile.hit.add(hit.enemy)
        // Il dardo usa le stesse regole dei colpi (punti deboli, armature, scudi) e poi prosegue.
        this.applyZombieHit(hit, projectile.critical, 1, projectile.weapon)
        this.audio.play(hit.zone === 'head' ? 'headshot' : 'hit')
        if (projectile.pierceLeft <= 0) {
          stopped = true
          break
        }
        projectile.pierceLeft -= 1
      }
      if (!stopped && wall !== null) {
        const impact = projectile.position.clone().addScaledVector(direction, wall)
        if (projectile.kind === 'grenade') this.launcherBlast(impact, projectile)
        else {
          this.effects.sparks(impact, direction.clone().negate(), 0xd8e2ff, 4)
          this.decals.spawn(impact, projectile.position)
        }
        stopped = true
      }
      if (!stopped) projectile.position.addScaledVector(direction, step)
      if (!stopped && (projectile.position.y <= floor || projectile.life <= 0)) {
        if (projectile.kind === 'grenade') this.launcherBlast(projectile.position.clone().setY(Math.max(floor, projectile.position.y)), projectile)
        stopped = true
      }
      if (stopped) {
        this.scene.remove(projectile.mesh)
        this.playerProjectiles.splice(index, 1)
        continue
      }
      // La mesh parte dalla bocca dell'arma e raggiunge in fretta la traiettoria vera.
      projectile.visualBlend = Math.max(0, projectile.visualBlend - delta * 8)
      projectile.mesh.position.lerp(projectile.position, 1 - projectile.visualBlend * 0.5)
      projectile.mesh.lookAt(projectile.mesh.position.clone().add(direction))
    }
    this.killDestroyedEnemies()
  }

  /** Granata del lanciagranate: danno ad area decrescente, esplosivi potenziati da Esplosivista. */
  private launcherBlast(point: THREE.Vector3, projectile: PlayerProjectile): void {
    const radius = projectile.blast
    const ground = getGroundHeight(point.x, point.z, point.y + 0.3, 0.3, this.obstacles)
    this.effects.explosion(point.clone(), radius, 0xffa04a, ground)
    this.audio.playAt('explosion', point, this.player, this.yaw)
    if (point.distanceTo(this.player) < radius * 2.5) this.cameraShake = Math.max(this.cameraShake, 0.3)
    const explosive = 1 + (1 - this.stats.demolition) * 1.25
    for (const enemy of this.enemies) {
      if (enemy.health <= 0 || enemy.spawnTimer > 0) continue
      const center = enemy.body.position.clone().setY(enemy.body.position.y + Math.min(enemy.model.height, 1.9) / 2)
      const distance = center.distanceTo(point)
      if (distance > radius + enemy.radius) continue
      const falloff = 1 - 0.5 * Math.min(1, distance / radius)
      this.dealDamage(enemy, this.scaleDamage(enemy, projectile.damage * falloff * explosive * this.executionBonus(enemy)))
      this.recordHit(enemy, 'explosion', null, null, point)
      this.igniteFromExplosion(enemy)
      const push = enemy.body.position.clone().sub(point).setY(0)
      if (push.lengthSq() > 0.0001) enemy.knockback.addScaledVector(push.normalize(), isBoss(enemy.kind) ? 1 : 6)
      enemy.hitFlash = 0.12
      enemy.flinch = 1
    }
    this.killDestroyedEnemies()
  }

  private applyZombieHit(hit: HitscanHit, critical: boolean, shotFactor = 1, weapon: ResolvedWeapon = this.weaponDefinition): void {
    const enemy = hit.enemy
    // Danno pieno entro la distanza efficace della categoria, poi cala; i colpi di Colpo multiplo valgono meno.
    const baseDamage = weapon.damage * (this.stats.damage / 20) * shotFactor * getRangeMultiplier(weapon, this.camera.position.distanceTo(hit.point))
    let multiplier = hit.zone === 'head' ? weapon.headshotMultiplier : 1

    if (enemy.kind === 'runner' && hit.zone === 'legs') {
      enemy.slowTimer = 2.2
      multiplier = 1.35
    }
    if (enemy.kind === 'armored') {
      if (hit.zone === 'generator') multiplier = 2.4
      else if (enemy.armorHealth > 0) {
        enemy.armorHealth = Math.max(0, enemy.armorHealth - baseDamage)
        multiplier = hit.zone === 'head' ? 0.35 : 0.12
        if (enemy.armorHealth === 0) this.spawnBurst(hit.point, 0xffc36b, 14)
      } else if (hit.zone === 'head') multiplier = 1.4
    }
    if (isBoss(enemy.kind)) {
      if (hit.zone === 'core' && enemy.coreExposedTimer > 0) multiplier = 3
      else multiplier = hit.zone === 'head' ? 0.65 : 0.3
    }
    if (enemy.kind === 'crawler' && hit.zone === 'spine') multiplier = 2.2
    if (enemy.kind === 'leaper' && hit.zone === 'spine') multiplier = 2.2
    if (enemy.kind === 'bloater' && hit.zone === 'belly') multiplier = 2.4
    if (enemy.kind === 'shielder') {
      if (hit.zone === 'back') multiplier = 2.4
      else if (this.isShieldFacing(enemy, this.camera.position)) {
        // Lo scudo assorbe i colpi frontali: bisogna aggirarlo.
        multiplier *= 1 - SHIELD_FRONT_REDUCTION
        this.effects.sparks(hit.point, this.camera.position.clone().sub(hit.point).normalize(), 0xffe0a0, 5)
      }
    }
    if (enemy.kind === 'spitter' && hit.zone === 'throat') multiplier = 2.5
    if (enemy.kind === 'screamer' && hit.zone === 'throat') {
      multiplier = 2.3
      enemy.specialCooldown = Math.max(enemy.specialCooldown, 3)
    }

    const precisionZone = hit.zone === 'head' || hit.zone === 'generator' || hit.zone === 'core' || hit.zone === 'spine' || hit.zone === 'throat' || hit.zone === 'back' || hit.zone === 'belly'
    const damage = this.scaleDamage(enemy, baseDamage * multiplier * (critical ? this.stats.critMultiplier : 1) * this.executionBonus(enemy) * getZoneDamageMultiplier(this.waveMods, precisionZone))
    const healthBefore = enemy.health
    this.dealDamage(enemy, damage, precisionZone)
    enemy.hitFlash = 0.08
    this.recordHit(enemy, weapon.pellets > 1 ? 'shotgun' : 'bullet', hit.zone, hit.point)
    this.spawnBlood(hit.point, enemy.lastHitDir, enemy.kind, hit.zone === 'head' ? 7 : 3)
    if (this.damageNumbers) this.emitDamageNumber(hit.point, damage, healthBefore > 0 && enemy.health <= 0 ? 'kill' : precisionZone ? 'head' : 'body')
    // Reazione al colpo: sobbalzo e piccola spinta all'indietro.
    enemy.flinch = Math.min(1, enemy.flinch + (isBoss(enemy.kind) ? 0.25 : 0.7))
    const push = hit.point.clone().sub(this.camera.position).setY(0)
    if (push.lengthSq() > 0) enemy.knockback.addScaledVector(push.normalize(), isBoss(enemy.kind) ? 0.4 : 1.6)
    if (this.stats.incendiary > 0) {
      enemy.burnTimer = BURN_DURATION
      enemy.burnDamagePerSecond = getBurnDamagePerSecond(this.stats.incendiary, this.stats.damage)
      enemy.burnTick = Math.min(enemy.burnTick, 0.5)
    }
    this.triggerSpecialEffects(hit, critical)
    const precisionHit = hit.zone === 'head' || hit.zone === 'generator' || hit.zone === 'core'
      || hit.zone === 'spine' || hit.zone === 'throat'
    if (precisionHit) this.score += hit.zone === 'head' ? 25 : 50
    if (precisionHit) {
      this.precisionHitThisShot = true
      this.precisionHits += 1
      this.flashWeakPoint(enemy.model.weakPoint)
    }
    this.events.onHit(precisionHit)
    this.spawnBurst(hit.point, precisionHit ? 0xffd166 : 0x9b3147, precisionHit ? 7 : 4)
  }

  private triggerSpecialEffects(hit: HitscanHit, critical: boolean): void {
    if (hit.zone === 'head' && this.stats.headshotExplosion > 0) {
      const damage = getHeadshotExplosionDamage(this.stats.headshotExplosion, this.stats.damage)
      this.spawnBurst(hit.point, 0xff7b38, 16)
      for (const enemy of this.enemies) {
        if (enemy === hit.enemy || enemy.health <= 0) continue
        const distance = enemy.model.group.position.distanceTo(hit.point)
        if (distance > HEADSHOT_EXPLOSION_RADIUS) continue
        this.dealDamage(enemy, damage * Math.max(0.35, 1 - distance / HEADSHOT_EXPLOSION_RADIUS))
        enemy.hitFlash = 0.1
      }
    }

    if (!critical || this.stats.chainLightning <= 0) return
    const origin = hit.enemy.model.body.getWorldPosition(new THREE.Vector3())
    const candidates = this.enemies
      .filter((enemy) => enemy !== hit.enemy && enemy.health > 0)
      .map((enemy) => ({ enemy, distance: enemy.model.group.position.distanceTo(hit.enemy.model.group.position) }))
      .filter((candidate) => candidate.distance <= CHAIN_LIGHTNING_RADIUS)
      .sort((a, b) => a.distance - b.distance)
    let linked = 0
    for (const candidate of candidates) {
      if (linked >= getChainTargetCount(this.stats.chainLightning)) break
      const target = candidate.enemy.model.body.getWorldPosition(new THREE.Vector3())
      const direction = target.clone().sub(origin)
      const blocked = raycastObstacles(origin, direction.normalize(), candidate.distance, this.obstacles) !== null
      if (blocked) continue
      this.dealDamage(candidate.enemy, getChainLightningDamage(this.stats.chainLightning, this.stats.damage))
      candidate.enemy.hitFlash = 0.08
      this.spawnTracer(origin, target)
      linked += 1
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3): void {
    const geometry = new THREE.BufferGeometry().setFromPoints([start, end])
    const material = new THREE.LineBasicMaterial({ color: 0xaafff3, transparent: true, opacity: 0.85 })
    const line = new THREE.Line(geometry, material)
    this.scene.add(line)
    this.tracers.push({ line, life: 0.065, maxLife: 0.065 })
  }

  private fireAcid(enemy: Enemy, target: THREE.Vector3 = this.camera.position): void {
    const mesh = new THREE.Mesh(this.acidGeometry, this.acidMaterial)
    mesh.position.copy(enemy.model.group.position)
    mesh.position.y += enemy.model.height * 0.72
    const direction = target.clone().sub(mesh.position).normalize()
    this.scene.add(mesh)
    this.projectiles.push({ mesh, velocity: direction.multiplyScalar(7.5), damage: enemy.damage, life: 4, radius: 0.25 })
    if (this.coopRole === 'host') this.coop?.broadcast({ t: 'acid', pos: toVec3(mesh.position), vel: toVec3(direction) })
    this.audio.playAt('enemyShoot', enemy.model.group.position, this.player, this.yaw)
  }

  private spawnHazard(position: THREE.Vector3): void {
    const ground = getGroundHeight(position.x, position.z, position.y + 0.3, 0.3, this.obstacles)
    const mesh = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 24),
      new THREE.MeshBasicMaterial({ color: 0x72e454, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }),
    )
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(position.x, ground + 0.035, position.z)
    const ring = new THREE.Mesh(this.acidRingGeometry, new THREE.MeshBasicMaterial({ color: 0xc8ff6a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }))
    ring.position.z = 0.005
    mesh.add(ring)
    this.scene.add(mesh)
    this.effects.pulse(mesh.position, 0x8cff62, 1.6)
    this.hazards.push({ mesh, life: 5 })
  }

  private getNearbyDoor(): Door | null {
    let nearest: Door | null = null
    let nearestDistance = 2.6
    for (const door of this.doors) {
      if (door.open || door.locked) continue
      const distance = this.player.distanceTo(door.group.position)
      if (distance < nearestDistance) {
        nearest = door
        nearestDistance = distance
      }
    }
    return nearest
  }

  private getNearbyInteraction(): Interaction | null {
    let best: Interaction | null = null
    let bestDistance = Number.POSITIVE_INFINITY
    const door = this.getNearbyDoor()
    if (door) {
      best = { kind: 'door', door }
      bestDistance = this.player.distanceTo(door.group.position)
    }
    for (const station of this.stations) {
      if (!this.isStationAllowed(station)) continue
      const horizontal = Math.hypot(station.definition.x - this.player.x, station.definition.z - this.player.z)
      if (horizontal > 1.9 || Math.abs(station.definition.y - this.player.y) > 1.2 || horizontal >= bestDistance) continue
      best = { kind: 'station', station }
      bestDistance = horizontal
    }
    const generator = this.mode === 'classic' ? this.map.generator : undefined
    if (generator && canStartGenerator(this.generator, this.wave) && this.player.y < 1) {
      const horizontal = Math.hypot(generator.x - this.player.x, generator.z - this.player.z)
      if (horizontal < GENERATOR.interactRange && horizontal < bestDistance) best = { kind: 'generator' }
    }
    return best
  }

  private describeInteraction(interaction: Interaction): { label: string; cost: number } {
    if (interaction.kind === 'door') return { label: 'APRI PORTA', cost: interaction.door.definition.cost }
    if (interaction.kind === 'generator') return { label: `AVVIA IL GENERATORE // DIFENDILO ${GENERATOR.defendSeconds} s`, cost: 0 }
    const { definition } = interaction.station
    if (definition.kind === 'medkit') return { label: 'KIT MEDICO // CURA COMPLETA', cost: getPoweredCost(definition.cost, this.powered) }
    if (definition.kind === 'ammo') return { label: 'RIFORNIMENTO MUNIZIONI', cost: getPoweredCost(definition.cost, this.powered) }
    if (definition.kind === 'box') return { label: this.cursedBox ? 'CASSA MALEDETTA // LEGGENDARIA GARANTITA, MA ARRIVA UN’ÉLITE' : 'CASSA MISTERIOSA // ARMA A SORPRESA', cost: getPoweredCost(definition.cost, this.powered) }
    const station = interaction.station
    const weaponId = station.weapon!
    const name = `${WEAPONS[weaponId].shortName} ${FIELD_TIERS[getFieldTier(Math.max(1, this.wave))].name}`
    // Un'arma già posseduta si ricarica a metà prezzo.
    return this.weapons.has(weaponId)
      ? { label: `MUNIZIONI ${name}`, cost: Math.ceil(station.cost / 2) }
      : { label: `ACQUISTA ${name}`, cost: station.cost }
  }

  private interact(): void {
    if (this.state !== 'playing' || this.coopStatus !== 'alive') return
    const interaction = this.getNearbyInteraction()
    if (!interaction) return
    const { cost } = this.describeInteraction(interaction)
    if (this.shards < cost) {
      this.doorDeniedTimer = 1.4
      this.audio.play('damage')
      this.emitHud()
      return
    }
    if (interaction.kind === 'generator') {
      if (this.coopRole === 'client') this.coop?.send({ t: 'gen' })
      else this.beginGenerator()
      return
    }
    if (interaction.kind === 'door') {
      this.shards -= cost
      this.openDoor(interaction.door)
      if (this.coopRole === 'client') this.coop?.send({ t: 'door', id: interaction.door.definition.id })
      else if (this.coopRole === 'host') this.coop?.broadcast({ t: 'door', id: interaction.door.definition.id })
    } else {
      const { definition, model } = interaction.station
      if (definition.kind === 'medkit' && this.health >= this.stats.maxHealth) return
      this.shards -= cost
      if (definition.kind === 'medkit') {
        this.health = this.stats.maxHealth
        this.audio.play('heal')
      } else if (definition.kind === 'ammo') {
        this.weapons.refill()
        this.cooldowns.lethal = 0
        this.cooldowns.tactical = 0
      } else if (definition.kind === 'box') {
        // Arma a caso: le comuni escono spesso, le leggendarie di rado e con un grado MK in più.
        const owned = (['primary', 'secondary'] as const).map((slot) => this.weapons.currentOf(slot)?.id).filter((id): id is WeaponId => id !== undefined)
        const cursed = this.cursedBox
        const { weapon, rarity } = rollMysteryBox(Math.random, owned, cursed ? 'legendary' : undefined)
        if (cursed) this.summonCursedElite()
        const tier = Math.min(3, getFieldTier(Math.max(1, this.wave)) + RARITIES[rarity].tierBonus) as FieldTier
        const purchasable = weapon as PurchasableWeapon
        this.weapons.replace(resolveWeapon(WEAPONS[weapon], FIELD_ATTACHMENTS[purchasable], { fieldTier: tier, level: this.loadout.weaponLevels[weapon] }))
        this.events.onNotice?.(`${RARITIES[rarity].name} // ${WEAPONS[weapon].shortName} ${FIELD_TIERS[tier].name}`, WEAPONS[weapon].description, RARITIES[rarity].color)
      } else if (interaction.station.weapon) {
        const weaponId = interaction.station.weapon as PurchasableWeapon
        // Un'arma nuova sostituisce quella dello stesso slot; una posseduta si ricarica.
        if (this.weapons.has(weaponId)) this.weapons.refill(weaponId)
        else this.weapons.replace(resolveWeapon(WEAPONS[weaponId], FIELD_ATTACHMENTS[weaponId], { fieldTier: getFieldTier(Math.max(1, this.wave)), level: this.loadout.weaponLevels[weaponId] }))
      }
      this.effects.pulse(model.group.position, STATION_COLORS[definition.kind], 1.8)
      this.spawnBurst(model.group.position.clone().setY(model.group.position.y + 1.3), STATION_COLORS[definition.kind], 14)
    }
    this.audio.play('upgrade')
    this.emitHud()
  }

  /** Carte "Niente acquisti" e "Solo pistole": postazioni spente o limitate alle pistole. */
  private isStationAllowed(station: Station): boolean {
    if (this.runEffects.noShop) return false
    if (!this.runEffects.pistolsOnly) return true
    if (station.definition.kind === 'box') return false
    return station.definition.kind !== 'weapon' || (station.weapon !== undefined && WEAPONS[station.weapon].slot === 'secondary')
  }

  /** Porta chiusa vicina ai primi punti del percorso: quella da sfondare. */
  private findBlockingDoor(path: readonly NavPoint[]): Door | null {
    for (const point of path.slice(0, 3)) {
      for (const door of this.doors) {
        if (!door.open && this.doorDistance(door, point.x, point.z) < 2.2) return door
      }
    }
    return null
  }

  private doorDistance(door: Door, x: number, z: number): number {
    const { min, max } = door.obstacle.local ?? door.obstacle.box
    return distanceToDoor(x, z, { minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z }, door.obstacle.turn)
  }

  private hitDoor(door: Door, damage: number): void {
    const box = door.obstacle.box
    const center = new THREE.Vector3((box.min.x + box.max.x) / 2, 1.2, (box.min.z + box.max.z) / 2)
    door.breachHealth -= damage
    this.audio.playAt('meleeHit', center, this.player, this.yaw)
    this.spawnBurst(center, 0xffb657, 3)
    if (!door.breachWarned) {
      door.breachWarned = true
      this.events.onNotice?.('PORTA SOTTO ATTACCO', 'Gli zombie stanno sfondando una porta chiusa per raggiungerti.', 0xffb657)
    }
    if (door.breachHealth > 0) return
    this.openDoor(door)
    this.effects.explosion(center, 1.6, 0xffb657, box.min.y)
    this.events.onNotice?.('PORTA SFONDATA', 'La porta è caduta: ora è aperta per tutti.', 0xff6b6b)
    if (this.coopRole === 'host') this.coop?.broadcast({ t: 'door', id: door.definition.id })
  }

  private openDoor(door: Door): void {
    if (door.open) return
    door.open = true
    const obstacleIndex = this.obstacles.indexOf(door.obstacle)
    if (obstacleIndex >= 0) {
      this.obstacles.splice(obstacleIndex, 1)
      markSolidsChanged(this.obstacles)
    }
    this.spawnBurst(door.group.position.clone().setY(1), 0xffb657, 16)
    this.effects.pulse(door.group.position, 0xffb657, 2.4)
  }

  private updateStations(delta: number): void {
    for (const station of this.stations) {
      station.model.hologram.rotation.y += delta * 1.4
      station.model.hologram.position.y = 1.35 + Math.sin(this.elapsed * 2 + station.definition.x) * 0.06
      station.model.screen.lookAt(this.camera.position.x, station.model.group.position.y + 2, this.camera.position.z)
    }
  }

  private updateDoors(delta: number): void {
    for (const door of this.doors) {
      // Una porta bloccata si richiude; sbloccata torna su.
      if (!door.open && door.progress > 0) {
        door.progress = Math.max(0, door.progress - delta * 1.8)
        door.group.position.y = door.definition.height * door.progress
        continue
      }
      if (!door.open || door.progress >= 1) continue
      door.progress = Math.min(1, door.progress + delta * 1.4)
      door.group.position.y = door.definition.height * door.progress
    }
  }

  private useEquipment(slot: EquipmentSlot): void {
    if (this.state !== 'playing' || this.cooldowns[slot] > 0) return
    const id = this.loadout[slot]
    const definition = EQUIPMENT[id]
    if (definition.thrown) {
      const direction = this.camera.getWorldDirection(new THREE.Vector3())
      const position = this.camera.position.clone().addScaledVector(direction, 0.6)
      const velocity = direction.multiplyScalar(13)
      velocity.y += 3.5
      velocity.add(this.controller.velocity.clone().multiplyScalar(0.5))
      this.equipment.throw(id as ThrowableKind, position, velocity, { owned: true, hostile: false })
      this.weapons.animator.startSwitch()
    } else {
      const forward = this.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize()
      const position = this.player.clone().addScaledVector(forward, id === 'shield' ? 1.4 : 1.6)
      resolveBodyCollisions(position, 0.5, 1, this.obstacles)
      position.y = getGroundHeight(position.x, position.z, this.player.y + 0.3, 0.5, this.obstacles)
      this.equipment.deploy(id as DeployableKind, position, this.yaw, { owned: true, hostile: false })
      this.audio.play('upgrade')
    }
    this.cooldowns[slot] = definition.cooldown * this.stats.demolition
    this.emitHud()
  }

  private updateEquipment(delta: number): void {
    for (const slot of ['lethal', 'tactical', 'gadget'] as const) this.cooldowns[slot] = Math.max(0, this.cooldowns[slot] - delta)
    this.equipment.update(delta)
    this.radarTimer = Math.max(0, this.radarTimer - delta)
    if (this.decoy) {
      this.decoy.life -= delta
      if (Math.sin(this.decoy.life * 9) > 0.6) this.effects.muzzle(this.decoy.position.clone().setY(this.decoy.position.y + 0.3), 0xffe066)
      if (this.decoy.life <= 0) this.decoy = null
    }
    this.killDestroyedEnemies()
  }

  private updateAnimationFrustum(): void {
    this.camera.updateMatrixWorld()
    this.animationMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)
    this.animationFrustum.setFromProjectionMatrix(this.animationMatrix)
  }

  private animationStepFor(position: THREE.Vector3): number {
    this.animationSphere.center.set(position.x, position.y + 1, position.z)
    const distance = Math.hypot(position.x - this.player.x, position.z - this.player.z)
    return getAnimationStep(distance, this.animationFrustum.intersectsSphere(this.animationSphere))
  }

  private updateEnemies(delta: number): void {
    this.updateAnimationFrustum()
    for (const enemy of this.enemies) {
      updateRealisticEnemyMixer(enemy.model, delta, this.animationStepFor(enemy.model.group.position))
      enemy.attackCooldown -= delta
      enemy.specialCooldown -= delta
      enemy.slowTimer = Math.max(0, enemy.slowTimer - delta)
      enemy.buffTimer = Math.max(0, enemy.buffTimer - delta)
      enemy.coreExposedTimer = Math.max(0, enemy.coreExposedTimer - delta)
      enemy.sinceHit += delta
      if (enemy.miniboss && enemy.health > 0 && enemy.spawnTimer <= 0) this.updateMinibossAbility(enemy, delta)
      enemy.hitFlash = Math.max(0, enemy.hitFlash - delta)
      enemy.burnTimer = Math.max(0, enemy.burnTimer - delta)
      if (enemy.burnTimer > 0 && enemy.burnDamagePerSecond > 0) {
        enemy.burnTick -= delta
        if (enemy.burnTick <= 0) {
          enemy.health -= enemy.burnDamagePerSecond * 0.5
          enemy.burnTick += 0.5
          this.spawnBurst(enemy.model.body.getWorldPosition(this.frameVectors.effect), 0xff7b38, 2)
        }
      }
      if (enemy.health <= 0) continue
      // Le élite hanno un alone dorato pulsante, riconoscibile a distanza.
      const eliteGlow = enemy.golden ? 1.3 + Math.sin(this.elapsed * 8) * 0.4 : enemy.elite ? 0.55 + Math.sin(this.elapsed * 5 + enemy.phase) * 0.25 : 0
      enemy.model.body.material.emissive.setHex(enemy.hitFlash > 0 ? 0x882233 : enemy.burnTimer > 0 ? 0x8a2f09 : enemy.golden ? 0xb88a00 : enemy.elite ? 0x7a5200 : 0x000000)
      enemy.model.body.material.emissiveIntensity = enemy.hitFlash > 0 ? 1.8 : enemy.burnTimer > 0 ? 1.2 : eliteGlow
      if (isBoss(enemy.kind)) {
        enemy.model.weakPoint.material.emissiveIntensity = enemy.coreExposedTimer > 0 ? 3 : 0.12
      }

      enemy.flinch = Math.max(0, enemy.flinch - delta * 4)
      enemy.attackAnim = Math.max(0, enemy.attackAnim - delta * 3)
      if (enemy.spawnTimer > 0) {
        // Emersione dal terreno: il nemico non si muove né attacca.
        enemy.spawnTimer = Math.max(0, enemy.spawnTimer - delta)
        const rise = 1 - enemy.spawnTimer / SPAWN_RISE
        enemy.model.group.position.y = -enemy.model.height * (1 - rise) ** 2
        enemy.model.group.rotation.z = Math.sin(rise * 14 + enemy.phase) * 0.12 * (1 - rise)
        enemy.model.leftArm.rotation.x = -2.4 + rise
        enemy.model.rightArm.rotation.x = -2.2 + rise
        if (enemy.spawnTimer === 0) enemy.model.group.position.y = 0
        setRealisticClip(enemy.model, 'SPAWN')
        continue
      }

      const executableHint = this.coopStatus === 'alive' && isExecutable(enemy.kind, enemy.health, enemy.maxHealth, enemy.stunTimer > 0)
        && enemy.body.position.distanceToSquared(this.player) < EXECUTION_HINT_RANGE * EXECUTION_HINT_RANGE
      enemy.marker.visible = this.radarTimer > 0 || executableHint
      ;(enemy.marker as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.setHex(executableHint ? 0xffd166 : 0xff4f6e)
      enemy.stunTimer = Math.max(0, enemy.stunTimer - delta)
      if (enemy.stunTimer > 0) {
        // Stordito dal flashbang: barcolla sul posto.
        enemy.model.group.rotation.z = Math.sin(this.elapsed * 11 + enemy.phase) * 0.16
        enemy.model.leftArm.rotation.x = -0.3
        enemy.model.rightArm.rotation.x = -0.5
        moveBody(enemy.body, this.frameVectors.stun.copy(enemy.knockback).multiplyScalar(delta), delta, enemy.radius, Math.min(enemy.model.height, 1.9), this.obstacles, this.map.arenaLimit)
        enemy.knockback.multiplyScalar(Math.exp(-delta * 8))
        setRealisticClip(enemy.model, 'IDLE')
        continue
      }
      // Bersaglio: l'esca se è vicina, una posizione falsata se il giocatore è nel fumo.
      const victim = this.chooseVictim(enemy)
      let targetPoint: THREE.Vector3 = victim.position
      if (this.decoy && enemy.body.position.distanceTo(this.decoy.position) < 22) targetPoint = this.decoy.position
      else if (victim.id === null && this.equipment.isInSmoke(this.camera.position) && enemy.body.position.distanceTo(this.player) > 3) {
        targetPoint = this.frameVectors.target.copy(this.player)
        targetPoint.x += Math.sin(enemy.phase) * 6
        targetPoint.z += Math.cos(enemy.phase) * 6
      }
      const verticalGap = victim.position.y - enemy.body.position.y
      const sameLevel = Math.abs(verticalGap) < 1.3
      const playerDistance = Math.hypot(victim.position.x - enemy.body.position.x, victim.position.z - enemy.body.position.z)
      const detailDistance = this.graphicsQuality === 'low' ? 14 : 18
      const detailed = Math.hypot(this.player.x - enemy.body.position.x, this.player.z - enemy.body.position.z) < detailDistance
      for (const detail of enemy.model.details) detail.visible = detailed
      const toPlayer = this.frameVectors.toPlayer.copy(targetPoint).sub(enemy.model.group.position).setY(0)
      const distance = Math.max(toPlayer.length(), 0.001)
      const direction = this.frameVectors.direction.copy(toPlayer).divideScalar(distance)
      // Percorso fra piani e porte; inseguimento diretto quando si è nella stessa area.
      enemy.pathTimer -= delta
      if (enemy.pathTimer <= 0 && this.pathBudget > 0 && !(this.navigation.isOnStairs(enemy.body.position) && enemy.path.length > 0)) {
        this.pathBudget -= 1
        enemy.path = this.navigation.findPath(enemy.body.position, targetPoint, (doorId) => this.doors.some((door) => door.definition.id === doorId && door.open))
        enemy.breachDoor = null
        // Nessun percorso con le porte aperte: si passa da una porta chiusa e la si abbatte.
        if (enemy.path.length === 0 && this.navigation.areaOf(enemy.body.position) !== this.navigation.areaOf(targetPoint)) {
          const forced = this.navigation.findPath(enemy.body.position, targetPoint)
          if (forced.length > 0) {
            enemy.path = forced
            enemy.breachDoor = this.findBlockingDoor(forced)
          }
        }
        enemy.pathTimer = 0.45 + Math.random() * 0.2
      }
      advanceWaypoints(enemy.body.position, enemy.path)
      const waypoint = enemy.path[0]
      // Muri ed edifici in mezzo: si aggirano. Una copertura bassa vicino al bersaglio invece si abbatte.
      let detour = enemy.body.grounded && this.groundPaths.next(enemy.body.position, waypoint ?? targetPoint, enemy.radius, this.detourPoint)
      if (detour && waypoint === undefined && sameLevel && playerDistance < 6 && !isBoss(enemy.kind) && enemy.kind !== 'leaper' && this.isCoverFirst(enemy, direction, distance)) detour = false
      const followingPath = waypoint !== undefined || detour
      const travelDirection = detour
        ? this.frameVectors.travel.set(this.detourPoint.x - enemy.body.position.x, 0, this.detourPoint.z - enemy.body.position.z).normalize()
        : waypoint !== undefined
        ? this.frameVectors.travel.set(waypoint.x - enemy.body.position.x, 0, waypoint.z - enemy.body.position.z).normalize()
        : this.frameVectors.travel.copy(direction)
      const movement = this.frameVectors.movement.copy(travelDirection)
      let charging = enemy.chargeTimer > 0

      if (enemy.kind === 'runner' && !followingPath) {
        movement.add(this.frameVectors.strafe.set(-direction.z, 0, direction.x).multiplyScalar(Math.sin(this.elapsed * 4 + enemy.phase) * 0.7)).normalize()
      }
      if (enemy.kind === 'crawler') {
        if (charging) {
          enemy.chargeTimer -= delta
          movement.copy(enemy.chargeDirection)
        } else if (enemy.specialCooldown <= 0 && distance < 4.5 && sameLevel) {
          enemy.chargeTimer = 0.38
          enemy.chargeDirection.copy(direction)
          enemy.specialCooldown = 2.4
          charging = true
        }
      }
      if (enemy.kind === 'spitter') {
        if (!followingPath && distance < 7) movement.multiplyScalar(-1)
        else if (!followingPath && distance < 11) movement.set(-direction.z, 0, direction.x)
        const eye = this.frameVectors.eye.copy(enemy.model.group.position).setY(enemy.body.position.y + enemy.model.height * 0.72)
        const victimEye = victim.id === null ? this.camera.position : victim.position.clone().setY(victim.position.y + 1.6)
        const aim = this.frameVectors.aim.copy(victimEye).sub(eye).normalize()
        const clearShot = raycastObstacles(eye, aim, eye.distanceTo(victimEye), this.obstacles) === null
        if (enemy.windup > 0) {
          // Caricamento: la gola si illumina e lampeggia, lo zombie si ferma per mirare.
          enemy.windup -= delta
          movement.set(0, 0, 0)
          enemy.model.weakPoint.material.emissiveIntensity = 2.5 + Math.sin(this.elapsed * 40) * 1.5
          if (enemy.windup <= 0) {
            enemy.model.weakPoint.material.emissiveIntensity = 1.5
            this.fireAcid(enemy, victimEye)
          }
        } else if (distance < 17 && enemy.specialCooldown <= 0 && clearShot) {
          enemy.windup = SPITTER_WINDUP
          enemy.specialCooldown = 2.8
          this.audio.playAt('acidCharge', enemy.model.group.position, this.player, this.yaw)
        }
      }
      if (enemy.kind === 'screamer') {
        if (!followingPath && distance < 8) movement.multiplyScalar(-1)
        else if (!followingPath && distance < 12) movement.set(0, 0, 0)
        if (distance < 16 && enemy.specialCooldown <= 0) {
          for (const ally of this.enemies) {
            if (ally !== enemy && ally.model.group.position.distanceTo(enemy.model.group.position) < 9) ally.buffTimer = 4
          }
          enemy.specialCooldown = 7
          this.reviveCorpses(enemy)
          this.spawnBurst(this.frameVectors.effect.copy(enemy.model.group.position).setY(enemy.model.height * 0.7), 0xc486ff, 20)
          this.audio.playAt('enemyShoot', enemy.model.group.position, this.player, this.yaw)
        }
      }
      if (isBoss(enemy.kind)) {
        // Cambio di fase: ruggito e nucleo scoperto per qualche secondo.
        const phase = getBossPhase(enemy.health, enemy.maxHealth)
        if (phase > enemy.bossPhase) {
          enemy.bossPhase = phase
          enemy.coreExposedTimer = PHASE_CHANGE_EXPOSED
          enemy.chargeTimer = 0
          enemy.slamWindup = 0
          charging = false
          this.effects.pulse(enemy.body.position, 0xff6b6b, 4)
          this.audio.playAt('groanBig', enemy.body.position, this.player, this.yaw)
          const name = getZombieStats(enemy.kind, 1).name.toUpperCase()
          this.events.onNotice?.(phase === 2 ? `${name} // FASE 2` : `${name} INFURIATO`, phase === 2
            ? (enemy.kind === 'brute' ? 'Ora colpisce il terreno: salta l’onda d’urto.' : 'Ora richiama gli Striscianti.')
            : 'Più veloce e aggressivo, ma il nucleo resta scoperto meno a lungo.', 0xff6b6b)
        }
      }
      if (enemy.kind === 'brute') {
        const rules = BRUTE_PHASES[enemy.bossPhase]
        enemy.slamCooldown -= delta
        if (enemy.slamWindup > 0) {
          enemy.slamWindup -= delta
          movement.set(0, 0, 0)
          if (enemy.slamWindup <= 0) this.startShockwave(enemy.body.position, enemy.damage * GROUND_SLAM.damageShare)
        } else if (charging) {
          enemy.chargeTimer -= delta
          movement.copy(enemy.chargeDirection)
          if (enemy.chargeTimer <= 0) {
            enemy.coreExposedTimer = rules.coreExposed
            charging = false
          }
        } else if (rules.groundSlam && enemy.coreExposedTimer <= 0 && enemy.slamCooldown <= 0 && distance < GROUND_SLAM.triggerRange && sameLevel) {
          enemy.slamWindup = GROUND_SLAM.windup
          enemy.slamCooldown = GROUND_SLAM.cooldown
          movement.set(0, 0, 0)
          this.audio.playAt('acidCharge', enemy.body.position, this.player, this.yaw)
        } else if (enemy.coreExposedTimer <= 0 && enemy.specialCooldown <= 0 && distance < 10 && distance > 2.4 && sameLevel && !followingPath) {
          enemy.chargeTimer = 0.8
          enemy.chargeDirection.copy(direction)
          enemy.specialCooldown = rules.chargeCooldown
          charging = true
          movement.copy(direction)
        }
        if (enemy.coreExposedTimer > 0) movement.set(0, 0, 0)
      }
      if (enemy.kind === 'tyrant') {
        enemy.summonCooldown -= delta
        if (enemy.slamWindup > 0) {
          // Caricamento del lancio: si ferma e alza il macigno.
          enemy.slamWindup -= delta
          movement.set(0, 0, 0)
          if (enemy.slamWindup <= 0) {
            this.throwBoulder(enemy, victim.position)
            enemy.coreExposedTimer = TYRANT.coreExposed
          }
        } else if (enemy.specialCooldown <= 0 && distance > 4 && distance < 30) {
          enemy.slamWindup = 0.8
          enemy.specialCooldown = TYRANT.boulderCooldown * (enemy.bossPhase === 3 ? 0.7 : 1)
        }
        const summons = getTyrantSummons(enemy.bossPhase)
        if (summons > 0 && enemy.summonCooldown <= 0) {
          enemy.summonCooldown = TYRANT.summonCooldown
          this.summonCrawlers(enemy, summons)
        }
        if (enemy.coreExposedTimer > 0) movement.multiplyScalar(0.25)
      }

      // Lo Scudiero fa da scudo allo Sputatore più vicino, restando rivolto al bersaglio.
      if (enemy.kind === 'shielder' && !followingPath && playerDistance > ESCORT.minPlayerDistance) {
        const spitter = this.enemies.find((other) => other.kind === 'spitter' && other.health > 0 && other.spawnTimer <= 0 && other.body.position.distanceTo(enemy.body.position) < ESCORT.searchRadius)
        if (spitter) {
          const point = getEscortPoint(spitter.body.position.x, spitter.body.position.z, victim.position.x, victim.position.z)
          const toPoint = this.frameVectors.strafe.set(point.x - enemy.body.position.x, 0, point.z - enemy.body.position.z)
          if (toPoint.lengthSq() > 0.25) movement.copy(toPoint.normalize())
          else movement.set(0, 0, 0)
        }
      }
      // Copertura bassa fra lo zombie e il bersaglio vicino: invece di aggirarla la abbatte.
      if (sameLevel && playerDistance < 6 && !followingPath && !isBoss(enemy.kind) && enemy.kind !== 'leaper') {
        const cover = this.findCoverAhead(enemy, direction)
        if (cover) {
          enemy.coverTimer += delta
          if (enemy.coverTimer > COVER.stuckTime) {
            movement.set(0, 0, 0)
            if (enemy.attackCooldown <= 0) {
              enemy.attackAnim = 1
              enemy.attackCooldown = enemy.attackInterval
              this.hitCover(cover, enemy.damage * (enemy.kind === 'armored' ? 2 : 1))
            }
          }
        } else enemy.coverTimer = Math.max(0, enemy.coverTimer - delta)
      }
      const breach = enemy.breachDoor
      if (breach && !breach.open && this.doorDistance(breach, enemy.body.position.x, enemy.body.position.z) < DOOR_BREACH_RANGE + enemy.radius) {
        movement.set(0, 0, 0)
        if (enemy.attackCooldown <= 0) {
          enemy.attackAnim = 1
          enemy.attackCooldown = enemy.attackInterval
          this.hitDoor(breach, getDoorHitDamage(enemy.damage, isBoss(enemy.kind)))
        }
      } else if (breach?.open) enemy.breachDoor = null
      if (enemy.kind === 'leaper' && enemy.body.grounded && enemy.specialCooldown <= 0 && distance > 4.5 && distance < 12 && sameLevel && !followingPath) {
        // Balzo verso il giocatore: può superare coperture basse.
        enemy.body.velocityY = 7.4
        enemy.body.grounded = false
        enemy.chargeDirection.copy(direction)
        enemy.specialCooldown = 3.8
        this.effects.pulse(enemy.body.position, getZombieColor('leaper'), 1)
      }
      // Arrampicata: se il bersaglio è sopra un ostacolo vicino, lo zombie salta su.
      enemy.climbCooldown = Math.max(0, enemy.climbCooldown - delta)
      if (!sameLevel && verticalGap > 0.6 && verticalGap < 3.2 && playerDistance < 2.8 && enemy.body.grounded && enemy.climbCooldown <= 0 && enemy.kind !== 'brute' && enemy.kind !== 'crawler') {
        enemy.body.velocityY = Math.sqrt(2 * GRAVITY * (verticalGap + 0.5))
        enemy.body.grounded = false
        enemy.climbCooldown = 1.6
      }
      const leaping = enemy.kind === 'leaper' && !enemy.body.grounded && enemy.specialCooldown > 3
      if (leaping) movement.copy(enemy.chargeDirection)
      if (enemy.kind === 'stalker') {
        // L'Ombra è quasi invisibile finché non è vicina o viene colpita.
        const opacity = enemy.hitFlash > 0 ? 1 : THREE.MathUtils.clamp((14 - playerDistance) / 7, 0.1, 1)
        for (const material of (enemy.model.group.userData.fadeMaterials as THREE.Material[] | undefined) ?? []) material.opacity = opacity
      }
      if (enemy.kind === 'bloater' && playerDistance < 1.8 && sameLevel) enemy.health = 0
      const speed = leaping ? 8.5 : enemy.speed * (enemy.slowTimer > 0 ? 0.45 : 1) * (enemy.buffTimer > 0 ? 1.3 : 1)
        * (charging ? (enemy.kind === 'brute' ? BRUTE_PHASES[enemy.bossPhase].chargeSpeed : 3.2) : 1)
        * (enemy.kind === 'brute' ? BRUTE_PHASES[enemy.bossPhase].speed : 1)
      const bodyHeight = Math.min(enemy.model.height, 1.9)
      // Sul percorso calcolato la sterzata locale non serve: scambierebbe un passaggio stretto per un muro.
      const onDetour = detour && movement.dot(travelDirection) > 0.999
      const steering = movement.lengthSq() > 0 && !onDetour ? steerBody(enemy.body.position, movement, enemy.radius, bodyHeight, this.obstacles) : movement
      const flinchSlow = 1 - enemy.flinch * 0.6
      const displacement = steering.multiplyScalar(speed * flinchSlow * delta).addScaledVector(enemy.knockback, delta)
      enemy.knockback.multiplyScalar(Math.exp(-delta * 8))
      moveBody(enemy.body, displacement, delta, enemy.radius, bodyHeight, this.obstacles, this.map.arenaLimit)
      const facing = detour || (followingPath && !sameLevel) ? travelDirection : direction
      const targetYaw = Math.atan2(-facing.x, -facing.z)
      const yawDelta = Math.atan2(Math.sin(targetYaw - enemy.model.group.rotation.y), Math.cos(targetYaw - enemy.model.group.rotation.y))
      enemy.model.group.rotation.y += yawDelta * Math.min(1, delta * 10)
      // Sobbalzo all'indietro quando viene colpito.
      enemy.model.group.rotation.x = -enemy.flinch * 0.28

      // Camminata del tipo (zoppia, falcata, passo pesante, dondolio); da fermi quasi immobili.
      const pose = getGaitPose(enemy.kind, this.elapsed, enemy.phase, movement.lengthSq() > 0 ? 1 : 0.15)
      enemy.model.leftLeg.rotation.x = pose.leftLeg
      enemy.model.rightLeg.rotation.x = pose.rightLeg
      enemy.model.leftArm.rotation.x = pose.leftArm
      enemy.model.rightArm.rotation.x = pose.rightArm
      enemy.model.group.rotation.z = pose.bodyRoll
      enemy.model.body.rotation.x = getTorsoPitch(enemy.kind) + pose.torsoPitch
      enemy.model.head.rotation.z = pose.headRoll
      enemy.model.head.rotation.x = pose.headPitch
      if (isBoss(enemy.kind) && enemy.slamWindup > 0) {
        // Braccia alzate: colpo a terra (Bruto) o macigno pronto al lancio (Tiranno).
        enemy.model.leftArm.rotation.x = -2.9
        enemy.model.rightArm.rotation.x = -2.9
      } else if (isBoss(enemy.kind) && charging) {
        enemy.model.leftArm.rotation.x = -1.3
        enemy.model.rightArm.rotation.x = -1.3
      } else if (enemy.kind === 'screamer' && enemy.specialCooldown > 6.4) {
        enemy.model.leftArm.rotation.x = -2.1
        enemy.model.rightArm.rotation.x = -2.1
      }

      if (enemy.attackAnim > 0) {
        // Fendente: le braccia si alzano e calano verso il giocatore.
        const swing = Math.sin(enemy.attackAnim * Math.PI)
        enemy.model.leftArm.rotation.x = -1.2 - swing * 1.4
        enemy.model.rightArm.rotation.x = -1.1 - swing * 1.6
      }
      setRealisticClip(enemy.model, selectRealisticClip({
        spawnTimer: enemy.spawnTimer,
        attackAnim: enemy.attackAnim,
        hitFlash: enemy.hitFlash,
        moving: movement.lengthSq() > 0,
        running: enemy.kind === 'runner' || enemy.speed > 3.4,
      }))
      // Chi sale su casse o coperture basse non è più al sicuro: gli zombie colpiscono verso l'alto.
      const verticalReach = isBoss(enemy.kind) ? 2.6 : 1.9
      const canStrike = sameLevel ? playerDistance < enemy.radius + 0.65 : verticalGap > 0 && verticalGap < verticalReach && playerDistance < enemy.radius + 0.9
      if (canStrike && enemy.attackCooldown <= 0) {
        enemy.attackAnim = 1
        this.hitVictim(victim, enemy.damage)
        enemy.attackCooldown = enemy.attackInterval * (enemy.buffTimer > 0 ? 0.75 : 1)
        if (charging) {
          enemy.chargeTimer = 0
          enemy.coreExposedTimer = BRUTE_PHASES[enemy.bossPhase].coreExposed
          charging = false
        }
      }
    }

    for (let first = 0; first < this.enemies.length; first += 1) {
      for (let second = first + 1; second < this.enemies.length; second += 1) {
        const a = this.enemies[first]
        const b = this.enemies[second]
        if (!a || !b) continue
        if (Math.abs(a.body.position.y - b.body.position.y) > 1) continue
        const separation = this.frameVectors.separation.copy(b.model.group.position).sub(a.model.group.position).setY(0)
        const distance = separation.length()
        const minimum = (a.radius + b.radius) * 0.8
        if (distance > 0 && distance < minimum) {
          separation.normalize().multiplyScalar((minimum - distance) * 0.25)
          a.model.group.position.addScaledVector(separation, -1)
          b.model.group.position.add(separation)
          resolveBodyCollisions(a.model.group.position, a.radius, Math.min(a.model.height, 1.9), this.obstacles)
          resolveBodyCollisions(b.model.group.position, b.radius, Math.min(b.model.height, 1.9), this.obstacles)
        }
      }
    }
    this.killDestroyedEnemies()
  }

  private updateProjectiles(delta: number): void {
    for (let index = this.projectiles.length - 1; index >= 0; index -= 1) {
      const projectile = this.projectiles[index]
      if (!projectile) continue
      projectile.life -= delta
      if (projectile.gravity) projectile.velocity.y -= projectile.gravity * delta
      const previousPosition = this.frameVectors.projectilePrevious.copy(projectile.mesh.position)
      const travelDistance = projectile.velocity.length() * delta
      const travelDirection = this.frameVectors.projectileDirection.copy(projectile.velocity).normalize()
      const wallDistance = raycastObstacles(previousPosition, travelDirection, travelDistance, this.obstacles)
      if (wallDistance !== null) {
        const impact = previousPosition.addScaledVector(travelDirection, wallDistance)
        this.spawnBurst(impact, 0x8cff62, 3)
        if (projectile.blast) this.boulderBlast(impact, projectile)
        this.spawnHazard(impact)
        this.removeProjectile(index)
        continue
      }
      projectile.mesh.position.addScaledVector(projectile.velocity, delta)
      if (Math.random() < 0.6) this.spawnBurst(projectile.mesh.position, 0x8cff62, 1)
      const limit = this.map.arenaLimit + 2
      const floor = getGroundHeight(projectile.mesh.position.x, projectile.mesh.position.z, projectile.mesh.position.y, 0.1, this.obstacles)
      if (projectile.life <= 0 || projectile.mesh.position.y <= floor || Math.abs(projectile.mesh.position.x) > limit || Math.abs(projectile.mesh.position.z) > limit) {
        if (projectile.blast) this.boulderBlast(projectile.mesh.position, projectile)
        this.spawnHazard(projectile.mesh.position)
        this.removeProjectile(index)
        continue
      }
      const dx = projectile.mesh.position.x - this.player.x
      const dz = projectile.mesh.position.z - this.player.z
      const withinHeight = projectile.mesh.position.y > this.player.y - 0.2 && projectile.mesh.position.y < this.player.y + this.controller.height + 0.2
      if (withinHeight && dx * dx + dz * dz < (projectile.radius + 0.45) ** 2) {
        if (projectile.blast) {
          this.boulderBlast(projectile.mesh.position, projectile)
          this.removeProjectile(index)
          continue
        }
        this.damagePlayer(projectile.damage)
        this.spawnHazard(projectile.mesh.position)
        this.removeProjectile(index)
        continue
      }
      if (this.coopRole === 'host' && projectile.damage > 0) {
        const struck = this.teammates.all.find((mate) => mate.status === 'alive'
          && Math.hypot(mate.feet.x - projectile.mesh.position.x, mate.feet.z - projectile.mesh.position.z) < projectile.radius + 0.45
          && projectile.mesh.position.y > mate.feet.y - 0.2 && projectile.mesh.position.y < mate.feet.y + 2)
        if (struck) {
          this.hitPlayer(struck.id, projectile.damage)
          this.spawnHazard(projectile.mesh.position)
          this.removeProjectile(index)
        }
      }
    }
  }

  private buildTrain(): void {
    this.train = this.map.trains ? createTrainModel(this.map.trains) : null
    // Il modello vive nel gruppo della mappa: sparisce con lei al cambio di mappa.
    if (this.train) this.mapContent.group.add(this.train.group)
    this.trainSolid = null
    this.trainSounds = { arrive: -1, depart: -1, doors: -1, hit: -1, rumble: 0 }
  }

  /** Treni: posa dall'orario, solido durante la sosta, suoni, chi resta sui binari viene travolto. */
  private updateTrain(delta: number): void {
    const line = this.map.trains
    if (!line || !this.train) return
    const state = trainStateAt(line, this.elapsed)
    poseTrain(this.train, state)
    const dwelling = state?.phase === 'dwelling'
    if (dwelling && !this.trainSolid) {
      const z = state.track.z
      this.trainSolid = createSolid('treno', -line.length / 2, 0, z - line.width / 2, line.length / 2, 3.8, z + line.width / 2)
      this.obstacles.push(this.trainSolid)
      markSolidsChanged(this.obstacles)
    } else if (!dwelling && this.trainSolid) {
      const index = this.obstacles.indexOf(this.trainSolid)
      if (index >= 0) this.obstacles.splice(index, 1)
      markSolidsChanged(this.obstacles)
      this.trainSolid = null
    }
    if (!state) return
    const player = this.controller.body.position
    // Il suono parte dal punto del treno più vicino al giocatore.
    const near = new THREE.Vector3(THREE.MathUtils.clamp(player.x, state.center - line.length / 2, state.center + line.length / 2), 2, state.track.z)
    const front = new THREE.Vector3(state.center + state.track.direction * line.length / 2, 2.5, state.track.z)
    if (state.phase === 'arriving' && this.trainSounds.arrive !== state.run) {
      this.trainSounds.arrive = state.run
      this.audio.playAt('trainHorn', front, this.player, this.yaw)
    }
    if (dwelling && state.doors > 0 && this.trainSounds.doors !== state.run) {
      this.trainSounds.doors = state.run
      this.audio.playAt('trainChime', near, this.player, this.yaw)
    }
    if (state.phase === 'departing' && this.trainSounds.depart !== state.run) {
      this.trainSounds.depart = state.run
      this.audio.playAt('trainChime', near, this.player, this.yaw)
    }
    this.trainSounds.rumble -= delta
    if (Math.abs(state.speed) > 0.5 && this.trainSounds.rumble <= 0) {
      this.trainSounds.rumble = 0.45
      this.audio.playAt('trainRumble', near, this.player, this.yaw)
    }
    if (!isLethal(state)) return
    if (this.trainSounds.hit !== state.run && this.invulnerability <= 0 && insideTrain(line, state, player.x, player.y, player.z)) {
      this.trainSounds.hit = state.run
      // Lo scudo non ferma un treno: il danno lo attraversa.
      this.damagePlayer(85 + this.shield)
      this.cameraShake = 1
      // Sbalzato sulla banchina più vicina (i binari sono a 3 m dai bordi).
      player.z = state.track.z + (player.z >= state.track.z ? 1 : -1) * 3.4
      player.y = Math.max(player.y, 0.8)
    }
    if (this.coopRole === 'client') return
    for (let index = this.enemies.length - 1; index >= 0; index -= 1) {
      const enemy = this.enemies[index]!
      if (isBoss(enemy.kind) || enemy.miniboss) continue
      const position = enemy.body.position
      if (!insideTrain(line, state, position.x, position.y, position.z)) continue
      enemy.health = -enemy.maxHealth * 3
      enemy.lastCause = 'explosion'
      enemy.lastHitBy = null
      enemy.lastHitDir.set(Math.sign(state.speed), 0, position.z >= state.track.z ? 0.4 : -0.4).normalize()
      this.killEnemy(index)
    }
  }

  private updateHazards(delta: number): void {
    this.inAcid = false
    for (let index = this.hazards.length - 1; index >= 0; index -= 1) {
      const hazard = this.hazards[index]
      if (!hazard) continue
      hazard.life -= delta
      hazard.mesh.material.opacity = Math.min(0.42, hazard.life * 0.14)
      // Bordo che pulsa e bolle: la pozza si riconosce anche con la coda dell'occhio.
      const ring = hazard.mesh.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | undefined
      if (ring) ring.material.opacity = Math.min(1, hazard.life * 0.4) * (0.55 + Math.sin(this.elapsed * 7 + index) * 0.35)
      if (Math.random() < delta * 6) this.spawnBurst(hazard.mesh.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.4, 0.05, (Math.random() - 0.5) * 2.4)), 0xb6ff5c, 1)
      const dx = this.player.x - hazard.mesh.position.x
      const dz = this.player.z - hazard.mesh.position.z
      if (dx * dx + dz * dz < 1.55 ** 2 && Math.abs(this.player.y - hazard.mesh.position.y) < 0.6) {
        this.inAcid = true
        this.damagePlayer(5)
      }
      if (this.coopRole === 'host') {
        for (const mate of this.teammates.all) {
          if (mate.status !== 'alive' || mate.hazardCooldown > 0) continue
          if ((mate.feet.x - hazard.mesh.position.x) ** 2 + (mate.feet.z - hazard.mesh.position.z) ** 2 < 1.55 ** 2 && Math.abs(mate.feet.y - hazard.mesh.position.y) < 0.6) {
            mate.hazardCooldown = 0.32
            this.hitPlayer(mate.id, 5)
          }
        }
      }
      if (hazard.life <= 0) {
        this.scene.remove(hazard.mesh)
        hazard.mesh.geometry.dispose()
        hazard.mesh.material.dispose()
        ;(hazard.mesh.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | undefined)?.material.dispose()
        this.hazards.splice(index, 1)
      }
    }
  }

  private killDestroyedEnemies(): void {
    for (let index = this.enemies.length - 1; index >= 0; index -= 1) {
      const enemy = this.enemies[index]
      if (enemy && enemy.health <= 0) this.killEnemy(index)
    }
  }

  /** Esecutore: danno bonus contro i nemici quasi sconfitti. */
  private executionBonus(enemy: Enemy): number {
    return this.stats.executioner > 0 && enemy.health < enemy.maxHealth * 0.3 ? 1 + this.stats.executioner : 1
  }

  /** Spinta della visuale per colpo, proporzionale alla potenza dell'arma impugnata. */
  private weaponPunch(): number {
    this.punchRoll = Math.random() < 0.5 ? -1 : 1
    const weapon = this.weaponDefinition
    return Math.min(1, 0.25 + weapon.recoil.vertical * 30 + (weapon.pellets > 1 ? 0.35 : 0))
  }

  /** Versi degli zombie: ogni tanto uno vicino ringhia, così si sentono arrivare anche alle spalle. */
  private updateGroans(delta: number): void {
    this.groanTimer -= delta
    if (this.groanTimer > 0 || this.enemies.length === 0) return
    this.groanTimer = 1.4 + Math.random() * 2.2 - Math.min(0.8, this.enemies.length * 0.03)
    const candidates = this.enemies.filter((enemy) => enemy.health > 0 && enemy.spawnTimer <= 0 && enemy.body.position.distanceTo(this.player) < 22)
    const enemy = candidates[Math.floor(Math.random() * candidates.length)]
    if (!enemy) return
    this.audio.playAt(isBoss(enemy.kind) || enemy.kind === 'bloater' ? 'groanBig' : 'groan', enemy.body.position, this.player, this.yaw)
  }

  /** Vero se lo scudo dello Scudiero è rivolto verso il punto indicato. */
  private isShieldFacing(enemy: Enemy, point: THREE.Vector3): boolean {
    const forward = new THREE.Vector3(-Math.sin(enemy.model.group.rotation.y), 0, -Math.cos(enemy.model.group.rotation.y))
    const toPoint = point.clone().sub(enemy.body.position).setY(0)
    return toPoint.lengthSq() > 0 && forward.dot(toPoint.normalize()) > 0.25
  }

  /** Il Gonfio esplode in una nube acida che ferisce il giocatore e gli zombie vicini. */
  private explodeBloater(position: THREE.Vector3): void {
    const center = position.clone().setY(position.y + 1)
    this.effects.explosion(center, BLOATER_BLAST.radius, getZombieColor('bloater'), position.y)
    this.spawnHazard(position)
    this.audio.playAt('explosion', position, this.player, this.yaw)
    const playerDistance = this.player.distanceTo(position)
    if (playerDistance < BLOATER_BLAST.radius && Math.abs(this.player.y - position.y) < 1.6) {
      this.damagePlayer(BLOATER_BLAST.playerDamage * Math.max(0.3, 1 - playerDistance / BLOATER_BLAST.radius))
    }
    if (this.coopRole === 'host') {
      for (const mate of this.teammates.all) {
        const distance = mate.feet.distanceTo(position)
        if (mate.status === 'alive' && distance < BLOATER_BLAST.radius) this.hitPlayer(mate.id, BLOATER_BLAST.playerDamage * Math.max(0.3, 1 - distance / BLOATER_BLAST.radius))
      }
    }
    for (const other of this.enemies) {
      if (other.health <= 0 || other.body.position.distanceTo(position) > BLOATER_BLAST.radius) continue
      other.health -= BLOATER_BLAST.zombieDamage
      other.hitFlash = 0.12
    }
  }

  private killEnemy(index: number): void {
    const enemy = this.enemies[index]
    if (!enemy) return
    const position = enemy.model.group.position.clone()
    if (enemy.kind === 'bloater') this.explodeBloater(position)
    if (this.coopRole !== 'client' && canBeRevived(enemy.kind) && !enemy.miniboss && !enemy.golden) {
      this.corpses.push({ kind: enemy.kind, x: position.x, y: position.y, z: position.z, time: this.elapsed })
      if (this.corpses.length > 24) this.corpses.shift()
    }
    const score = enemy.score * this.wave * this.lootMultiplier * this.waveMods.score
    const shards = isBoss(enemy.kind) ? 8 : Math.random() < 0.26 ? 1 : 0
    const killer = enemy.lastHitBy
    const active = new Set<PowerUpId>([...this.activePowerUps.keys(), ...this.powerPickups.map((pickup) => pickup.id)])
    // Il miniboss lascia sempre un bonus, come il Bruto.
    const dropped = rollPowerUp(enemy.miniboss ? 'brute' : enemy.kind, Math.random, active, this.stats.luck)
    if (dropped) this.spawnPowerPickup(position, dropped)
    if (enemy.golden) this.dropGoldenLoot(position, active)
    if (this.waveEvent === 'chain-reaction') this.chainBlast(enemy, position)
    // Smembramento deciso qui (in co-op dall'host) come con il sangue completo; ognuno lo mostra secondo la sua impostazione.
    const overkill = Math.max(0, -enemy.health / enemy.maxHealth)
    const goreMask = rollDismemberment({ cause: enemy.lastCause, zone: enemy.lastZone, kind: enemy.kind, distance: enemy.lastHitDistance, overkill })
    const fall = chooseFallStyle(enemy.lastCause, enemy.lastZone)
    const impulse = getDeathImpulse(enemy.lastCause, overkill)
    const dirX = round2(enemy.lastHitDir.x)
    const dirZ = round2(enemy.lastHitDir.z)
    if (this.coopRole === 'host') {
      this.coop?.broadcast({ t: 'kill', enemy: enemy.netId, by: killer ?? COOP_HOST_ID, kind: enemy.kind, pos: toVec3(position), score, xp: enemy.xp, shards, precision: false, credits: enemy.golden ? GOLDEN_CREDITS : 0, gore: goreMask, dir: [dirX, dirZ], fall: FALL_STYLES.indexOf(fall), impulse: round2(impulse) })
      if (killer) this.teammateKills.set(killer, (this.teammateKills.get(killer) ?? 0) + 1)
    }
    if (killer === null) {
      const variant = enemy.lastCause === 'execution' ? 'execution' : (goreMask & PART_HEAD) !== 0 || enemy.lastZone === 'head' ? 'headshot' : 'kill'
      if (enemy.lastCause === 'explosion') this.feats.explosiveKills += 1
      this.rewardKill(enemy.kind, position, score, enemy.xp, shards, enemy.elite, enemy.golden ? GOLDEN_CREDITS : 0, variant)
      if (enemy.miniboss) {
        this.shards += MINIBOSS.credits
        this.events.onNotice?.(`${MINIBOSSES[enemy.miniboss].name} ABBATTUTO`, `+${MINIBOSS.credits} crediti e un bonus a terra.`, MINIBOSSES[enemy.miniboss].color)
      }
      this.requestHitStop({ boss: isBoss(enemy.kind), lethalHeadshot: enemy.lastZone === 'head', execution: enemy.lastCause === 'execution' })
    } else if (enemy.golden) this.shareGoldenCredits()
    this.advanceBounty()
    this.enemies.splice(index, 1)
    this.startDeath(enemy.model, enemy.kind, position, goreMask, fall, enemy.lastHitDir, impulse)
    this.audio.playAt('kill', position, this.player, this.yaw)
  }

  /** Memorizza causa, zona e direzione dell'ultimo colpo (per caduta e smembramento). */
  private recordHit(enemy: Enemy, cause: KillCause, zone: HitZone | null, point: THREE.Vector3 | null, origin: THREE.Vector3 = this.camera.position): void {
    // Un'esplosione resta la causa anche se nello stesso istante arriva un proiettile.
    enemy.lastCause = cause
    enemy.lastZone = zone
    const target = point ?? enemy.body.position
    enemy.lastHitDistance = origin.distanceTo(target)
    enemy.lastHitDir.set(enemy.body.position.x - origin.x, 0, enemy.body.position.z - origin.z)
    if (enemy.lastHitDir.lengthSq() < 0.0001) enemy.lastHitDir.set(0, 0, -1)
    enemy.lastHitDir.normalize()
  }

  /**
   * Inizio della morte, uguale per host, client e partita in solitaria: parti staccate,
   * sangue a terra e caduta nella direzione del colpo.
   */
  private startDeath(model: EnemyModel, kind: EnemyKind, position: THREE.Vector3, goreMask: number, style: FallStyle, direction: THREE.Vector3, impulse: number): void {
    const dir = direction.clone().setY(0)
    if (dir.lengthSq() < 0.0001) dir.set(0, 0, -1)
    dir.normalize()
    const bloodColor = getBloodColor(kind, this.goreLevel)
    const chest = position.clone().setY(position.y + model.height * 0.6)
    if (bloodColor === null) {
      this.spawnBurst(chest, getZombieColor(kind), isBoss(kind) ? 28 : 12)
    } else {
      this.spawnBlood(chest, dir, kind, isBoss(kind) ? 26 : 12)
      this.gore.splat(position, position.y, isBoss(kind) ? 2.1 : 0.7 + Math.random() * 0.5, bloodColor)
    }
    if (this.goreLevel === 'full' && goreMask !== 0) {
      const parts: [number, THREE.Object3D][] = [[PART_HEAD, model.head], [PART_LEFT_ARM, model.leftArm], [PART_RIGHT_ARM, model.rightArm], [PART_LEFT_LEG, model.leftLeg], [PART_RIGHT_LEG, model.rightLeg]]
      const push = dir.clone().multiplyScalar(impulse * 0.8)
      for (const [bit, part] of parts) {
        if ((goreMask & bit) === 0) continue
        this.gore.detach(part, push, position.y)
        this.spawnBlood(part.getWorldPosition(new THREE.Vector3()), dir, kind, bit === PART_HEAD ? 10 : 6)
      }
      if ((goreMask & PART_HEAD) !== 0) this.audio.playAt('headPop', position, this.player, this.yaw)
    }
    const axis = new THREE.Vector3(dir.z, 0, -dir.x)
    const push = style === 'launch'
      ? dir.clone().multiplyScalar(impulse).setY(4 + impulse * 0.35)
      : dir.clone().multiplyScalar(impulse * 0.35)
    model.group.updateMatrix()
    this.dyingEnemies.push({ model, kind, life: FALL_DURATION, baseY: position.y, style, axis, push, base: model.group.quaternion.clone(), elapsed: 0, landed: false })
  }

  /** Il punto debole visibile si illumina un istante quando viene colpito. */
  private flashWeakPoint(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>): void {
    if (!mesh.visible) return
    const existing = this.weakFlashes.find((flash) => flash.mesh === mesh)
    if (existing) existing.time = WEAK_FLASH_TIME
    else this.weakFlashes.push({ mesh, base: mesh.material.emissiveIntensity, time: WEAK_FLASH_TIME })
  }

  private updateWeakFlashes(delta: number): void {
    for (let index = this.weakFlashes.length - 1; index >= 0; index -= 1) {
      const flash = this.weakFlashes[index]!
      flash.time -= delta
      if (flash.time <= 0) {
        flash.mesh.material.emissiveIntensity = flash.base
        this.weakFlashes.splice(index, 1)
      } else {
        flash.mesh.material.emissiveIntensity = Math.max(flash.mesh.material.emissiveIntensity, flash.base + 5 * (flash.time / WEAK_FLASH_TIME))
      }
    }
  }

  /** Pausa d'impatto: solo in solitaria, decisa dalle regole pure. */
  private requestHitStop(event: HitStopEvent): void {
    this.hitStop = Math.max(this.hitStop, getHitStop(event, this.coop !== null, this.reducedMotion))
  }

  /** Esecuzione riuscita: cura, crediti extra, suono dedicato e scossone. */
  private executeBonus(): void {
    this.health = Math.min(this.stats.maxHealth, this.health + this.stats.maxHealth * (this.activeSynergies.has('blood-oath') ? BLOOD_OATH_HEAL_SHARE : EXECUTION_HEAL_SHARE))
    this.shards += EXECUTION_CREDITS
    this.audio.play('execution')
    this.cameraShake = Math.max(this.cameraShake, 0.2)
    this.events.onCombo?.('ESECUZIONE', 0)
  }

  /** Sangue direzionale secondo l'impostazione; senza sangue restano le scintille del tipo. */
  private spawnBlood(position: THREE.Vector3, direction: THREE.Vector3, kind: EnemyKind, base: number): void {
    const color = getBloodColor(kind, this.goreLevel)
    if (color === null) {
      this.spawnBurst(position, getZombieColor(kind), Math.ceil(base * 0.5))
      return
    }
    this.spawnBurst(position, color, getBloodCount(this.goreLevel, base), direction)
  }

  private emitDamageNumber(point: THREE.Vector3, amount: number, kind: 'body' | 'head' | 'kill'): void {
    const projected = point.clone().project(this.camera)
    if (projected.z > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1) return
    this.events.onDamageNumber?.((projected.x + 1) / 2, (1 - projected.y) / 2, Math.round(amount), kind)
  }

  /** Ricompense dell'uccisione per il giocatore locale: punti, esperienza, frammenti e kit. */
  private rewardKill(kind: EnemyKind, position: THREE.Vector3, score: number, xp: number, shards: number, elite = false, bonusCredits = 0, variant: 'kill' | 'headshot' | 'execution' = 'kill'): void {
    this.score += score
    this.kills += 1
    // Combo: uccisioni ravvicinate aumentano i crediti fino a ×2.
    const combo = registerComboKill(this.combo)
    this.combo = combo.state
    if (this.mobility) this.mobility = rechargeOnKill(this.mobility, this.mobilityModifiers)
    if (this.stats.wallRunFrenzy > 0 && this.mobility?.id === 'wall-run' && combo.state.count === 3) {
      this.controller.wallRunBoost = this.stats.wallRunFrenzy
      this.events.onNotice?.('CORSA SENZA FINE', `Corri sui muri senza limite per ${this.stats.wallRunFrenzy} secondi.`, 0x58f5e5)
    }
    if (combo.announcement) {
      this.events.onCombo?.(combo.announcement, combo.state.count)
      this.audio.play('combo')
    }
    this.frameKills += 1
    if (this.frameKills === 2) this.requestHitStop({ multiKill: true })
    if (variant === 'execution') this.feats.executions += 1
    if (variant === 'headshot') {
      this.headshotRun += 1
      this.feats.headshotStreak = Math.max(this.feats.headshotStreak, this.headshotRun)
    } else if (variant === 'kill') this.headshotRun = 0
    // Crediti per comprare in partita e esperienza per l'arma impugnata.
    this.shards += Math.round(getKillCredits(kind, elite) * this.lootMultiplier * this.waveMods.credits * getComboMultiplier(this.combo.count) * this.stats.creditMultiplier)
    // Scudo cinetico: ogni uccisione ricarica lo scudo.
    if (this.activeSynergies.has('kinetic-shield') && this.stats.energyShield > 0) {
      this.shield = this.stats.energyShield
      this.shieldDelay = 0
    }
    if (bonusCredits > 0) {
      this.shards += bonusCredits
      this.events.onNotice?.('ZOMBIE DORATO ABBATTUTO', `+${bonusCredits} crediti e bonus a terra.`, WAVE_EVENTS['golden-zombie'].color)
    }
    const weaponId = this.weapons.current?.id
    if (weaponId) this.weaponKills.set(weaponId, (this.weaponKills.get(weaponId) ?? 0) + 1)
    if (weaponId && this.weapons.slot !== 'melee') this.weaponXp.set(weaponId, (this.weaponXp.get(weaponId) ?? 0) + getWeaponKillXp(kind, elite, WEAPON_XP.zombieKill))
    if (Math.random() < getMedkitDropChance(kind, this.health / this.stats.maxHealth) * this.stats.luck) this.spawnMedkit(position)
    if (this.stats.lifesteal > 0 && this.coopStatus === 'alive') this.health = Math.min(this.stats.maxHealth, this.health + this.stats.lifesteal)
    if (this.stats.adrenaline > 0) this.adrenalineTimer = this.stats.adrenaline
    for (let drop = 0; drop < shards; drop += 1) {
      const offset = shards > 1 ? new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3) : new THREE.Vector3()
      this.spawnPickup(position.clone().add(offset), 1)
    }
    this.gainXp(xp)
    this.events.onKill?.(variant)
  }

  private get lootMultiplier(): number {
    return this.activePowerUps.has('double-loot') ? 2 : 1
  }

  /** Colpo letale: uccide gli zombie comuni e quadruplica il danno sul Bruto. */
  private scaleDamage(enemy: Enemy, damage: number): number {
    if (!this.activePowerUps.has('insta-kill')) return damage
    return isBoss(enemy.kind) ? damage * INSTA_KILL_BOSS_MULTIPLIER : Math.max(damage, enemy.health + 1)
  }

  private spawnPowerPickup(position: THREE.Vector3, id: PowerUpId, netId?: number): void {
    if (this.coopRole === 'client' && netId === undefined) return
    const definition = POWER_UPS[id]
    const group = new THREE.Group()
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.28, 1),
      new THREE.MeshStandardMaterial({ color: definition.color, emissive: definition.color, emissiveIntensity: 1.8, metalness: 0.3, roughness: 0.25 }),
    )
    group.add(core)
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.03, 8, 32),
      new THREE.MeshBasicMaterial({ color: definition.color, transparent: true, opacity: 0.8 }),
    )
    ring.rotation.x = Math.PI / 2
    group.add(ring)
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 128
    const context = canvas.getContext('2d')
    if (context) {
      context.fillStyle = `#${definition.color.toString(16).padStart(6, '0')}`
      context.font = 'bold 92px sans-serif'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(definition.icon, 64, 70)
    }
    const texture = new THREE.CanvasTexture(canvas)
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }))
    icon.scale.setScalar(0.7)
    icon.position.y = 0.75
    group.add(icon)
    // Colonna di luce visibile da lontano.
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.35, 5, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: definition.color, transparent: true, opacity: 0.18, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    beam.position.y = 2.5
    group.add(beam)
    const baseY = getGroundHeight(position.x, position.z, position.y + 0.3, 0.2, this.obstacles)
    group.position.set(position.x, baseY + 0.6, position.z)
    this.scene.add(group)
    this.effects.pulse(group.position.clone().setY(baseY), definition.color, 1.4)
    const shared = netId ?? this.nextPowerId++
    this.powerPickups.push({ netId: shared, id, group, life: POWER_UP_LIFETIME, baseY, phase: Math.random() * Math.PI * 2 })
    if (this.coopRole === 'host') this.coop?.broadcast({ t: 'power-spawn', id: shared, power: id, pos: toVec3(position) })
  }

  private removePowerPickup(index: number): void {
    const pickup = this.powerPickups[index]
    if (!pickup) return
    this.scene.remove(pickup.group)
    disposeObject(pickup.group)
    this.powerPickups.splice(index, 1)
  }

  private activatePowerUp(id: PowerUpId, origin: THREE.Vector3 = this.player): void {
    const definition = POWER_UPS[id]
    this.audio.play('upgrade')
    this.effects.pulse(this.player, definition.color, 3)
    this.events.onPowerUp?.(definition.name, definition.description, definition.color)
    this.audio.play('powerUp')
    if (id === 'full-ammo') {
      this.weapons.refill()
      this.cooldowns.lethal = 0
      this.cooldowns.tactical = 0
    } else if (id === 'shockwave') {
      this.effects.explosion(origin.clone().setY(origin.y + 1), 6, definition.color, origin.y)
      this.cameraShake = Math.max(this.cameraShake, 0.4)
      // L'onda d'urto elimina gli zombie: in co-op lo decide l'host.
      if (this.coopRole !== 'client') {
        for (const enemy of this.enemies) {
          if (isBoss(enemy.kind) || enemy.health <= 0) continue
          if (enemy.body.position.distanceTo(origin) <= SHOCKWAVE_RADIUS) enemy.health = 0
        }
        this.killDestroyedEnemies()
      }
    }
    if (definition.duration > 0) this.activePowerUps.set(id, definition.duration)
    this.emitHud()
  }

  private updatePowerUps(delta: number): void {
    for (const [id, remaining] of this.activePowerUps) {
      if (remaining - delta <= 0) this.activePowerUps.delete(id)
      else this.activePowerUps.set(id, remaining - delta)
    }
    for (let index = this.powerPickups.length - 1; index >= 0; index -= 1) {
      const pickup = this.powerPickups[index]!
      pickup.life -= delta
      pickup.group.rotation.y += delta * 2
      pickup.group.position.y = pickup.baseY + 0.6 + Math.sin(this.elapsed * 3 + pickup.phase) * 0.15
      // Negli ultimi secondi lampeggia prima di sparire.
      pickup.group.visible = pickup.life > 5 || Math.sin(pickup.life * 14) > 0
      // In co-op solo l'host decide chi lo raccoglie (lui o un compagno): l'effetto vale per tutti.
      if (this.coopRole === 'client') {
        if (pickup.life <= 0) this.removePowerPickup(index)
        continue
      }
      const near = (feet: THREE.Vector3) => Math.hypot(pickup.group.position.x - feet.x, pickup.group.position.z - feet.z) < 1.5 && Math.abs(pickup.baseY - feet.y) < 1.4
      const taker = this.coopStatus === 'alive' && near(this.player) ? COOP_HOST_ID : this.teammates.all.find((mate) => mate.status === 'alive' && near(mate.feet))?.id
      if (taker) {
        const id = pickup.id
        if (this.coopRole === 'host') this.coop?.broadcast({ t: 'power-take', id: pickup.netId, power: id, by: taker })
        this.removePowerPickup(index)
        this.activatePowerUp(id, taker === COOP_HOST_ID ? this.player : this.teammates.get(taker)?.feet)
        continue
      }
      if (pickup.life <= 0) this.removePowerPickup(index)
    }
  }

  private gainXp(amount: number): void {
    if (this.state !== 'playing') return
    this.xp += amount
    let leveled = false
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext
      this.level += 1
      this.pendingUpgrades += 1
      this.xpNext = getNextLevelXp(this.xpNext)
      leveled = true
    }
    if (leveled) {
      this.audio.play('upgrade')
      this.offerNextUpgrade()
    }
  }

  private spawnMedkit(position: THREE.Vector3): void {
    const group = new THREE.Group()
    const box = new THREE.Mesh(this.medkitBoxGeometry, this.medkitBoxMaterial)
    group.add(box)
    for (const [width, height] of [[0.34, 0.1], [0.1, 0.34]] as const) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.02), this.medkitCrossMaterial)
      cross.position.z = 0.19
      group.add(cross)
      const back = cross.clone()
      back.position.z = -0.19
      group.add(back)
    }
    const baseY = getGroundHeight(position.x, position.z, position.y + 0.3, 0.2, this.obstacles)
    group.position.set(position.x + (Math.random() - 0.5) * 0.8, baseY + 0.45, position.z + (Math.random() - 0.5) * 0.8)
    this.scene.add(group)
    this.medkits.push({ group, baseY, life: MEDKIT_PICKUP_LIFETIME })
  }

  private updateMedkits(delta: number): void {
    for (let index = this.medkits.length - 1; index >= 0; index -= 1) {
      const medkit = this.medkits[index]!
      medkit.life -= delta
      medkit.group.rotation.y += delta * 1.8
      medkit.group.position.y = medkit.baseY + 0.45 + Math.sin(this.elapsed * 3 + index) * 0.08
      medkit.group.visible = medkit.life > 5 || Math.sin(this.elapsed * 14) > 0
      const close = Math.hypot(medkit.group.position.x - this.player.x, medkit.group.position.z - this.player.z) < 1.1
        && Math.abs(this.player.y - medkit.baseY) < 1.2
      // Si raccoglie solo se serve: a vita piena resta a terra per dopo.
      const take = close && this.health < this.stats.maxHealth
      if (!take && medkit.life > 0) continue
      if (take) {
        this.health = Math.min(this.stats.maxHealth, this.health + this.stats.maxHealth * MEDKIT_PICKUP_HEAL)
        this.effects.pulse(medkit.group.position.clone().setY(medkit.baseY), 0x7dff9b, 1.2)
        this.events.onNotice?.('KIT MEDICO', `+${Math.round(MEDKIT_PICKUP_HEAL * 100)}% integrità`, 0x7dff9b)
        this.audio.play('heal')
      }
      this.scene.remove(medkit.group)
      this.medkits.splice(index, 1)
    }
  }

  private spawnPickup(position: THREE.Vector3, value: number): void {
    const mesh = new THREE.Mesh(this.pickupGeometry, this.pickupMaterial)
    const baseY = getGroundHeight(position.x, position.z, position.y + 0.3, 0.2, this.obstacles)
    mesh.position.set(position.x, baseY + 0.35, position.z)
    this.scene.add(mesh)
    this.pickups.push({ mesh, value, phase: Math.random() * Math.PI * 2, baseY })
  }

  private updatePickups(delta: number): void {
    for (let index = this.pickups.length - 1; index >= 0; index -= 1) {
      const pickup = this.pickups[index]
      if (!pickup) continue
      pickup.mesh.rotation.y += delta * 2.5
      pickup.mesh.position.y = pickup.baseY + 0.38 + Math.sin(this.elapsed * 4 + pickup.phase) * 0.12
      const direction = this.player.clone().sub(pickup.mesh.position).setY(0)
      const sameFloor = Math.abs(this.player.y - pickup.baseY) < 1.2
      const distance = sameFloor ? direction.length() : Number.POSITIVE_INFINITY
      if (distance < this.stats.magnetRadius && distance > 0.01) {
        pickup.mesh.position.addScaledVector(direction.normalize(), (5 + this.stats.magnetRadius - distance) * delta)
      }
      if (distance < 0.8) {
        const value = pickup.value * this.lootMultiplier
        this.shards += value
        this.shardsCollected += value
        this.score += 25 * value
        this.effects.pulse(pickup.mesh.position.clone().setY(pickup.baseY), 0x6affea, 0.8)
        this.audio.play('pickup')
        this.scene.remove(pickup.mesh)
        this.pickups.splice(index, 1)
      }
    }
  }

  private spawnBurst(position: THREE.Vector3, color: number, count: number, direction?: THREE.Vector3): void {
    const available = Math.max(0, 130 - this.particles.length)
    for (let index = 0; index < Math.min(count, available); index += 1) {
      const particle = this.particlePool.pop() ?? {
        mesh: new THREE.Mesh(this.particleGeometry, new THREE.MeshBasicMaterial({ transparent: true })),
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 0,
      }
      particle.mesh.material.color.setHex(color)
      particle.mesh.material.opacity = 1
      particle.mesh.position.copy(position)
      particle.mesh.scale.setScalar(1)
      particle.velocity.set((Math.random() - 0.5) * 6, Math.random() * 3.5, (Math.random() - 0.5) * 6)
      // Il sangue esce nella direzione del colpo.
      if (direction) particle.velocity.multiplyScalar(0.55).addScaledVector(direction, 3 + Math.random() * 4)
      particle.life = 0.25 + Math.random() * 0.35
      particle.maxLife = particle.life
      this.scene.add(particle.mesh)
      this.particles.push(particle)
    }
  }

  /**
   * Caduta credibile senza motore fisico: inclinazione con accelerazione, rimbalzo leggero,
   * arti che seguono in ritardo; le esplosioni lanciano il corpo con una parabola.
   */
  private animateDeath(dying: DyingEnemy, delta: number): void {
    dying.elapsed += delta
    const t = dying.elapsed
    const group = dying.model.group
    const realistic = isRealisticEnemy(dying.model)
    if (realistic) {
      setRealisticClip(dying.model, 'DEAD')
      updateRealisticEnemyMixer(dying.model, delta)
    }
    let angle: number
    if (dying.style === 'launch') {
      dying.push.y -= 18 * delta
      group.position.addScaledVector(dying.push, delta)
      if (group.position.y <= dying.baseY) {
        group.position.y = dying.baseY
        dying.push.multiplyScalar(0.4)
        dying.push.y = 0
      }
      angle = Math.min(1.55, t * 4)
    } else {
      group.position.x += dying.push.x * delta
      group.position.z += dying.push.z * delta
      dying.push.multiplyScalar(Math.exp(-6 * delta))
      if (dying.style === 'knees') {
        // Prima cede sulle ginocchia, poi crolla in avanti verso chi ha sparato.
        const kneel = Math.min(1, t / 0.22)
        group.position.y = dying.baseY - kneel * 0.32
        const fall = Math.max(0, Math.min(1, (t - 0.18) / 0.45))
        angle = -fall * fall * 1.4
      } else {
        const fall = Math.min(1, t / 0.5)
        angle = fall * fall * 1.5
        if (fall >= 1) angle -= Math.sin((t - 0.5) * 22) * 0.07 * Math.exp(-(t - 0.5) * 7)
      }
    }
    if (!realistic) {
      this.tiltQuaternion.setFromAxisAngle(dying.axis, angle)
      if (dying.style === 'spin') {
        this.spinQuaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.min(1, t / 0.5) * 2.4)
        group.quaternion.copy(this.tiltQuaternion).multiply(this.spinQuaternion).multiply(dying.base)
      } else {
        group.quaternion.copy(this.tiltQuaternion).multiply(dying.base)
      }
    }
    // Arti e testa seguono con un piccolo ritardo, come se fossero molli.
    const flail = Math.exp(-t * 3.5)
    dying.model.leftArm.rotation.x = -1.1 * (1 - flail) + Math.sin(t * 13) * 0.4 * flail
    dying.model.rightArm.rotation.x = -0.8 * (1 - flail) + Math.cos(t * 11) * 0.4 * flail
    dying.model.leftLeg.rotation.x = 0.25 * (1 - flail)
    dying.model.head.rotation.x = Math.sin(t * 12) * 0.35 * flail
    if (!dying.landed && Math.abs(angle) > 1.3) {
      dying.landed = true
      this.audio.playAt('bodyFall', group.position, this.player, this.yaw)
    }
    // Negli ultimi istanti affonda nel terreno prima di sparire.
    const sink = Math.max(0, 0.25 - dying.life) / 0.25
    if (sink > 0 && dying.style !== 'launch') group.position.y = Math.min(group.position.y, dying.baseY - (dying.style === 'knees' ? 0.32 : 0) - sink * 0.35)
  }

  private updateEffects(delta: number): void {
    this.gore.update(delta)
    this.updateWeakFlashes(delta)
    this.decals.update(delta)
    this.effects.update(delta)
    for (let index = this.dyingEnemies.length - 1; index >= 0; index -= 1) {
      const dying = this.dyingEnemies[index]
      if (!dying) continue
      dying.life -= delta
      this.animateDeath(dying, delta)
      if (dying.life <= 0) {
        this.releaseEnemyModel(dying.kind, dying.model)
        this.dyingEnemies.splice(index, 1)
      }
    }
    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index]
      if (!particle) continue
      particle.life -= delta
      particle.mesh.position.addScaledVector(particle.velocity, delta)
      particle.velocity.y -= 7 * delta
      particle.mesh.material.opacity = Math.max(0, particle.life / particle.maxLife)
      particle.mesh.scale.setScalar(Math.max(0.1, particle.life / particle.maxLife))
      if (particle.life <= 0) {
        this.scene.remove(particle.mesh)
        this.particles.splice(index, 1)
        this.particlePool.push(particle)
      }
    }
    for (let index = this.tracers.length - 1; index >= 0; index -= 1) {
      const tracer = this.tracers[index]
      if (!tracer) continue
      tracer.life -= delta
      tracer.line.material.opacity = Math.max(0, tracer.life / tracer.maxLife)
      if (tracer.life <= 0) {
        this.scene.remove(tracer.line)
        tracer.line.geometry.dispose()
        tracer.line.material.dispose()
        this.tracers.splice(index, 1)
      }
    }
  }

  private damagePlayer(amount: number): void {
    if (this.state !== 'playing' && !(this.coop && this.state === 'paused')) return
    if (this.benchmarkMode || this.invulnerability > 0 || this.activePowerUps.has('barrier') || this.coopStatus !== 'alive') return
    this.shieldDelay = 5
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, amount)
      this.shield -= absorbed
      amount -= absorbed
      this.effects.pulse(this.player, 0x6ad8ff, 0.8)
      if (amount <= 0) return
    }
    if (this.stats.secondWind > 0 && !this.secondWindUsed && this.health - Math.max(1, amount - this.stats.armor) <= 0) {
      this.secondWindUsed = true
      this.health = 1
      this.invulnerability = 2
      this.events.onNotice?.('SECONDO RESPIRO', 'Sopravvissuto a un colpo letale: hai 2 secondi per metterti al sicuro.', 0xffd166)
      return
    }
    // Carta "Un colpo e sei a terra": ogni colpo che supera lo scudo è fatale.
    if (this.runEffects.oneHit) amount = Math.max(amount, this.health + this.stats.armor + 1)
    this.health = Math.max(0, this.health - Math.max(1, amount - this.stats.armor))
    this.hurtFlash = 1
    this.invulnerability = 0.32
    this.sinceDamage = 0
    this.cameraShake = 0.4
    this.events.onDamage()
    this.audio.play('damage')
    if (this.health > 0) return
    if (this.coop) this.goDown()
    else this.finishRun(false)
  }

  // --- Obiettivi -----------------------------------------------------------------------------
  private resetObjectives(): void {
    this.generator = createGenerator()
    this.generatorDamage = 0
    this.powered = false
    this.evacuation = -1
    const generator = this.map.generator
    this.generatorModel.visible = generator !== undefined
    if (generator) this.generatorModel.position.set(generator.x, 0, generator.z)
    setGeneratorLook(this.generatorModel, 'off', 0)
    if (!this.generatorModel.parent) this.scene.add(this.generatorModel)
    this.beacon.position.set(this.map.extraction.x, 0, this.map.extraction.z)
    this.beacon.visible = false
    if (!this.beacon.parent) this.scene.add(this.beacon)
    this.supplyCrate.visible = false
    this.supplyReward = null
    if (!this.supplyCrate.parent) this.scene.add(this.supplyCrate)
    this.activeSynergies.clear()
    this.cursedBox = false
    this.cursedWave = -1
    this.toxicCloud = null
    this.toxicCloudMesh.visible = false
    if (!this.toxicCloudMesh.parent) this.scene.add(this.toxicCloudMesh)
    this.restoreCovers()
    this.corpses = []
    this.coverNoticeShown = false
    this.reviveNoticeShown = false
    this.rareEvent = this.coopRole === 'client' ? null : rollRareEvent(this.random)
    this.hordeRemaining = 0
    this.rogueTyrantTimer = 0
    for (const door of this.doors) door.locked = false
  }

  // --- Modalità alternative (piano gameplay G7) ----------------------------------------------
  private setupMode(): void {
    this.defendMax = getDefendHealth(this.coopPlayers)
    this.defendHealth = this.mode === 'defend' ? this.defendMax : 0
    if (this.mode !== 'defend') return
    // Il generatore da difendere sta nella zona aperta dell'estrazione (o al suo posto sulla mappa).
    const point = this.map.generator ?? this.map.extraction
    this.generatorModel.position.set(point.x, 0, point.z)
    this.generatorModel.visible = true
    setGeneratorLook(this.generatorModel, 'on', 0)
  }

  private updateMode(delta: number): void {
    if (this.mode === 'defend') {
      setGeneratorLook(this.generatorModel, this.defendHealth / this.defendMax < 0.3 ? 'starting' : 'on', this.elapsed)
      if (this.coopRole === 'client') return
      if (this.generatorDamage > 0) {
        this.defendHealth -= this.generatorDamage
        this.generatorDamage = 0
        if (this.defendHealth <= 0) {
          this.defendHealth = 0
          this.effects.explosion(this.generatorModel.position.clone().setY(1), 3, 0xff8a4a, 0)
          this.events.onNotice?.('GENERATORE DISTRUTTO', 'Gli zombie hanno abbattuto il generatore.', 0xff6b6b)
          if (this.coopRole === 'host') this.coop?.broadcast({ t: 'end', wave: this.wave, won: false })
          this.finishRun(false)
        }
      }
      return
    }
    if (this.mode !== 'survival' || this.coopRole === 'client') return
    this.modeTime += delta
    if (this.modeTime >= SURVIVAL.duration) {
      this.winMode('SOPRAVVISSUTO', 'Cinque minuti senza pause: ce l’hai fatta.')
      return
    }
    if (getSurvivalWave(this.modeTime) > this.wave) this.nextWave()
  }

  private winMode(title: string, text: string): void {
    this.events.onNotice?.(title, text, 0x58f5e5)
    if (this.coopRole === 'host') this.coop?.broadcast({ t: 'end', wave: this.wave, won: true })
    this.finishRun(true)
  }

  // --- Storia a frammenti (piano gameplay G6) ------------------------------------------------
  private spawnLore(found: readonly string[]): void {
    for (const pickup of this.lorePickups) {
      this.scene.remove(pickup.group)
      disposeObject(pickup.group)
    }
    this.lorePickups = []
    const isFree = (x: number, z: number) => {
      if (!isStreetLevel(x, z, 0.8, this.obstacles) || this.navigation.areaHeightOf({ x, y: 0, z }) > 0) return false
      const point = new THREE.Vector3(x, 0, z)
      resolveBodyCollisions(point, 0.8, 1, this.obstacles)
      return point.distanceTo(new THREE.Vector3(x, 0, z)) < 0.01
    }
    for (const entry of getLoreForMap(this.map.id)) {
      if (found.includes(entry.id)) continue
      const point = findLorePoint(entry.id, this.map.arenaLimit, isFree)
      if (!point) continue
      const group = createLorePickup()
      group.position.set(point.x, 0, point.z)
      this.scene.add(group)
      this.lorePickups.push({ id: entry.id, group })
    }
  }

  private updateLore(): void {
    for (let index = this.lorePickups.length - 1; index >= 0; index -= 1) {
      const pickup = this.lorePickups[index]!
      const pad = pickup.group.userData.pad as THREE.Object3D
      pad.rotation.y = this.elapsed * 1.2
      pad.position.y = 1 + Math.sin(this.elapsed * 2 + index) * 0.08
      if (this.coopStatus !== 'alive') continue
      if (Math.hypot(pickup.group.position.x - this.player.x, pickup.group.position.z - this.player.z) > LORE_PICKUP_RANGE || Math.abs(this.player.y - pickup.group.position.y) > 1.5) continue
      const entry = getLoreForMap(this.map.id).find((candidate) => candidate.id === pickup.id)
      this.scene.remove(pickup.group)
      disposeObject(pickup.group)
      this.lorePickups.splice(index, 1)
      if (!entry) continue
      this.audio.play('pickup')
      this.events.onNotice?.(`REGISTRAZIONE // ${entry.title}`, `${entry.author}: «${entry.text}»`, 0xffc94a)
      this.events.onLoreFound?.(entry.id)
    }
  }

  // --- Coperture, nemici che si combinano, eventi rari (piano gameplay G3) -------------------
  private findCoverAhead(enemy: Enemy, direction: THREE.Vector3): CollisionObstacle | null {
    const probeX = enemy.body.position.x + direction.x * (enemy.radius + 0.45)
    const probeZ = enemy.body.position.z + direction.z * (enemy.radius + 0.45)
    for (const obstacle of this.obstacles) {
      if (!this.mapContent.covers.has(obstacle.id) || this.destroyedCovers.has(obstacle.id)) continue
      if (!footprintContains(obstacle, probeX, probeZ, 0.15)) continue
      if (obstacle.box.min.y > enemy.body.position.y + 0.5) continue
      return obstacle
    }
    return null
  }

  /** Vero se il primo solido fra lo zombie e il bersaglio è una copertura abbattibile. */
  private isCoverFirst(enemy: Enemy, direction: THREE.Vector3, distance: number): boolean {
    const origin = this.frameVectors.eye.copy(enemy.body.position)
    origin.y += 0.6
    const ray = raycastObstacles(origin, direction, distance, this.obstacles)
    if (ray === null) return false
    const point = this.frameVectors.aim.copy(direction).multiplyScalar(ray + 0.02).add(origin)
    return this.obstacles.some((solid) => this.mapContent.covers.has(solid.id) && !this.destroyedCovers.has(solid.id) && solid.box.containsPoint(point) && footprintContains(solid, point.x, point.z))
  }

  private hitCover(cover: CollisionObstacle, damage: number): void {
    const health = (this.coverHealth.get(cover.id) ?? getCoverHealth(this.wave)) - damage
    this.coverHealth.set(cover.id, health)
    const center = cover.box.getCenter(new THREE.Vector3())
    this.audio.playAt('meleeHit', center, this.player, this.yaw)
    this.spawnBurst(center, 0x8a9aa4, 3)
    if (health > 0) return
    this.destroyCover(cover.id)
    if (this.coopRole === 'host') this.coop?.broadcast({ t: 'cover', id: cover.id })
  }

  /** La copertura sparisce: istanza ridotta a zero e collisione rimossa (si ripristina a inizio run). */
  private destroyCover(id: string): void {
    const entry = this.mapContent.covers.get(id)
    if (!entry || this.destroyedCovers.has(id)) return
    entry.mesh.setMatrixAt(entry.index, new THREE.Matrix4().makeScale(0, 0, 0))
    entry.mesh.instanceMatrix.needsUpdate = true
    const index = this.obstacles.findIndex((obstacle) => obstacle.id === id)
    const obstacle = index >= 0 ? this.obstacles[index] : undefined
    if (index >= 0) {
      this.obstacles.splice(index, 1)
      markSolidsChanged(this.obstacles)
    }
    // L'ostacolo rimosso si conserva per rimetterlo a inizio run.
    this.destroyedCovers.set(id, obstacle ?? null)
    if (obstacle) {
      const center = obstacle.box.getCenter(new THREE.Vector3())
      this.effects.explosion(center, 1.4, 0xb8c4cc, obstacle.box.min.y)
      this.spawnBurst(center, 0x8a9aa4, 16)
    }
    this.renderer.shadowMap.needsUpdate = true
    if (!this.coverNoticeShown) {
      this.coverNoticeShown = true
      this.events.onNotice?.('COPERTURA ABBATTUTA', 'Gli zombie distruggono le coperture basse dietro cui ti nascondi.', 0xb8c4cc)
    }
  }

  private restoreCovers(): void {
    for (const [id, solid] of this.destroyedCovers) {
      const entry = this.mapContent.covers.get(id)
      if (!entry) continue
      entry.mesh.setMatrixAt(entry.index, entry.matrix)
      entry.mesh.instanceMatrix.needsUpdate = true
      if (solid && !this.obstacles.includes(solid)) {
        this.obstacles.push(solid)
        markSolidsChanged(this.obstacles)
      }
    }
    this.destroyedCovers.clear()
    this.coverHealth.clear()
  }

  /** L'Urlatore rianima gli zombie caduti da poco attorno a lui. */
  private reviveCorpses(screamer: Enemy): void {
    if (this.coopRole === 'client') return
    const revivals = pickRevivals(this.corpses, screamer.body.position.x, screamer.body.position.z, this.elapsed)
    for (const corpse of revivals) {
      this.corpses.splice(this.corpses.indexOf(corpse), 1)
      const revived = this.spawnEnemy(corpse.kind)
      revived.body.position.set(corpse.x, corpse.y, corpse.z)
      this.effects.pulse(revived.body.position, 0xc486ff, 1.6)
    }
    if (revivals.length > 0 && !this.reviveNoticeShown) {
      this.reviveNoticeShown = true
      this.events.onNotice?.('L’URLATORE RIANIMA I CADUTI', 'Abbattilo per primo: finché urla, gli zombie appena uccisi si rialzano.', 0xc486ff)
    }
  }

  private startRareEvent(id: RareEventId): void {
    const event = RARE_EVENTS[id]
    this.events.onNotice?.(`EVENTO RARO // ${event.name}`, event.description, event.color)
    if (id === 'pitch-black') {
      this.waveMods = { ...this.waveMods, lightScale: 0.12, fogScale: 2.6, credits: this.waveMods.credits * 2 }
      return
    }
    if (this.coopRole === 'client') return
    if (id === 'horde') {
      this.hordeRemaining = Math.round(RARE_EVENT.hordeSize * getCoopScaling(this.coopPlayers).spawnCount)
      this.hordeTimer = 2
    } else this.rogueTyrantTimer = 4
  }

  private updateRareSpawns(delta: number): void {
    if (this.rogueTyrantTimer > 0) {
      this.rogueTyrantTimer -= delta
      if (this.rogueTyrantTimer <= 0) {
        this.rogueTyrantTimer = 0
        this.spawnEnemy('tyrant')
      }
    }
    if (this.hordeRemaining <= 0) return
    if (this.enemies.length >= scaleMaxActive(getMaxActiveZombies(this.graphicsQuality), this.coopPlayers)) return
    this.hordeTimer -= delta
    if (this.hordeTimer > 0) return
    this.hordeTimer = RARE_EVENT.hordeInterval
    this.hordeRemaining -= 1
    this.spawnEnemy('runner')
  }

  // --- Mappe che cambiano, sinergie, cassa maledetta (piano gameplay G2) ---------------------
  private igniteFromExplosion(enemy: Enemy): void {
    if (!this.activeSynergies.has('wildfire') || enemy.health <= 0) return
    enemy.burnTimer = Math.max(enemy.burnTimer, 3)
    enemy.burnDamagePerSecond = Math.max(enemy.burnDamagePerSecond, this.stats.damage * 0.6)
  }

  /** Cassa maledetta: un'élite potenziata compare alle spalle di chi l'ha aperta. */
  private summonCursedElite(): void {
    const kinds = getSpawnPool(Math.max(3, this.wave)).filter((kind) => kind !== 'bloater')
    const kind = kinds[Math.floor(Math.random() * kinds.length)] ?? 'walker'
    const behind = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(5)
    const point = this.player.clone().add(behind)
    resolveBodyCollisions(point, 0.8, 1.8, this.obstacles)
    const enemy = this.spawnEnemy(kind)
    enemy.body.position.copy(point)
    enemy.elite = true
    enemy.health *= CURSED_BOX.eliteHealth
    enemy.maxHealth = enemy.health
    enemy.model.group.scale.multiplyScalar(1.15)
    this.events.onNotice?.('LA CASSA ERA MALEDETTA', 'Un’élite è comparsa alle tue spalle.', 0xff4f6e)
    this.audio.play('groanBig')
  }

  /** Inizio ondata (host o solitaria): nube tossica e porte bloccate. */
  private startWaveChanges(): void {
    if (hasToxicCloud(this.wave)) {
      const angle = Math.random() * Math.PI * 2
      const radius = this.map.arenaLimit - 4
      this.toxicCloud = { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }
      this.toxicCloudMesh.visible = true
      this.events.onNotice?.('NUBE TOSSICA', 'Una nube velenosa avanza lenta verso di te: tieniti in movimento.', 0x9dff4a)
    }
    if (!shouldLockDoor(this.wave, FINAL_WAVE, this.random)) return
    const players = [this.player, ...this.teammates.all.filter((mate) => mate.status !== 'dead').map((mate) => mate.feet)]
    const candidates = this.doors.filter((door) => door.open && !door.locked && players.every((feet) => feet.distanceTo(door.group.position) > DOOR_LOCK.safeDistance))
    const door = candidates[Math.floor(Math.random() * candidates.length)]
    if (!door) return
    this.setDoorLocked(door, true)
    if (this.coopRole === 'host') this.coop?.broadcast({ t: 'door-lock', id: door.definition.id, locked: true })
  }

  /** Fine ondata: la nube si dissolve e le porte bloccate si riaprono. */
  private endWaveChanges(): void {
    this.toxicCloud = null
    this.toxicCloudMesh.visible = false
    for (const door of this.doors) {
      if (!door.locked) continue
      this.setDoorLocked(door, false)
      if (this.coopRole === 'host') this.coop?.broadcast({ t: 'door-lock', id: door.definition.id, locked: false })
    }
  }

  private setDoorLocked(door: Door, locked: boolean): void {
    door.locked = locked
    if (locked) {
      door.open = false
      if (!this.obstacles.includes(door.obstacle)) {
        this.obstacles.push(door.obstacle)
        markSolidsChanged(this.obstacles)
      }
      this.events.onNotice?.('PORTA BLOCCATA', 'Una porta si è richiusa: si riaprirà a fine ondata.', 0xffb657)
    } else {
      this.openDoor(door)
    }
  }

  private updateToxicCloud(delta: number): void {
    const cloud = this.toxicCloud
    if (!cloud) return
    if (this.coopRole !== 'client') {
      // Avanza verso il giocatore in piedi più vicino.
      const targets = [...(this.coopStatus === 'alive' ? [this.player] : []), ...this.teammates.all.filter((mate) => mate.status === 'alive').map((mate) => mate.feet)]
      const target = targets.sort((a, b) => Math.hypot(a.x - cloud.x, a.z - cloud.z) - Math.hypot(b.x - cloud.x, b.z - cloud.z))[0]
      if (target) Object.assign(cloud, stepToxicCloud(cloud.x, cloud.z, target.x, target.z, delta))
    }
    this.toxicCloudMesh.position.set(cloud.x, 0, cloud.z)
    this.toxicCloudMesh.rotation.y += delta * 0.2
    if (this.coopStatus !== 'alive' || !isInsideToxicCloud(this.player.x, this.player.z, cloud.x, cloud.z) || this.player.y > 3) {
      this.toxicTick = 0
      return
    }
    this.toxicTick -= delta
    if (this.toxicTick <= 0) {
      this.toxicTick = 0.5
      this.damagePlayer(this.stats.maxHealth * TOXIC_CLOUD.damageShare * 0.5)
    }
  }

  /** Cassa in una zona aperta a media distanza, circondata da pozze acide. */
  private dropSupplyCrate(): boolean {
    if (this.coopStatus !== 'alive') return false
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const angle = Math.random() * Math.PI * 2
      const distance = SUPPLY_CRATE.minDistance + Math.random() * (SUPPLY_CRATE.maxDistance - SUPPLY_CRATE.minDistance)
      const point = new THREE.Vector3(this.player.x + Math.cos(angle) * distance, 0, this.player.z + Math.sin(angle) * distance)
      if (Math.abs(point.x) > this.map.arenaLimit - 2 || Math.abs(point.z) > this.map.arenaLimit - 2) continue
      if (!isStreetLevel(point.x, point.z, 0.8, this.obstacles) || this.navigation.areaHeightOf(point) > 0) continue
      const check = point.clone()
      resolveBodyCollisions(check, 0.8, 1, this.obstacles)
      if (check.distanceTo(point) > 0.01) continue
      const weapon = this.weapons.current
      const reserve = this.weapons.reserve
      const reserveShare = weapon && reserve !== null && weapon.reserveAmmo ? reserve / weapon.reserveAmmo : 1
      this.supplyReward = chooseSupplyReward(this.health / this.stats.maxHealth, reserveShare)
      this.supplyCrate.position.copy(point)
      this.supplyCrate.visible = true
      for (let index = 0; index < SUPPLY_CRATE.hazards; index += 1) {
        const side = angle + Math.PI / 2 + index * Math.PI
        this.spawnHazard(point.clone().add(new THREE.Vector3(Math.cos(side) * SUPPLY_CRATE.hazardDistance, 0, Math.sin(side) * SUPPLY_CRATE.hazardDistance)))
      }
      this.events.onNotice?.('RIFORNIMENTI LANCIATI', `Una cassa di ${SUPPLY_LABELS[this.supplyReward].toLowerCase()} è caduta vicino: raggiungila prima della prossima ondata.`, 0x58f5e5)
      return true
    }
    return false
  }

  private updateSupplyCrate(delta: number): void {
    if (!this.supplyReward || !this.supplyCrate.visible) return
    // Ripartita l'ondata (anche per i compagni co-op, che non passano da nextWave): la cassa sparisce.
    if (this.waveBreak <= 0) {
      this.supplyCrate.visible = false
      this.supplyReward = null
      return
    }
    this.supplyCrate.rotation.y += delta * 0.6
    if (this.coopStatus !== 'alive') return
    if (Math.hypot(this.supplyCrate.position.x - this.player.x, this.supplyCrate.position.z - this.player.z) > SUPPLY_CRATE.pickupRange || Math.abs(this.player.y - this.supplyCrate.position.y) > 1.5) return
    const reward = this.supplyReward
    if (reward === 'credits') this.shards += getSupplyCredits(this.wave)
    else if (reward === 'ammo') this.weapons.refill()
    else this.health = Math.min(this.stats.maxHealth, this.health + this.stats.maxHealth * SUPPLY_CRATE.healShare)
    this.audio.play(reward === 'heal' ? 'heal' : 'pickup')
    this.spawnBurst(this.supplyCrate.position.clone().setY(0.6), 0x58f5e5, 14)
    this.events.onNotice?.('RIFORNIMENTO RECUPERATO', reward === 'credits' ? `+${getSupplyCredits(this.wave)} crediti.` : reward === 'ammo' ? 'Munizioni e caricatori pieni.' : `+${Math.round(SUPPLY_CRATE.healShare * 100)}% di integrità.`, 0x58f5e5)
    this.supplyCrate.visible = false
    this.supplyReward = null
  }

  /** Host o partita in solitaria: avvio del generatore (anche su richiesta di un compagno). */
  private beginGenerator(): void {
    if (!this.map.generator || !canStartGenerator(this.generator, this.wave)) return
    this.generator = startGenerator(this.generator, this.wave)
    this.generatorDamage = 0
    this.audio.playAt('powerUp', this.generatorModel.position, this.player, this.yaw)
    this.events.onNotice?.('GENERATORE IN AVVIO', `Difendilo per ${GENERATOR.defendSeconds} secondi: gli zombie vicini proveranno a distruggerlo.`, 0xffd166)
  }

  private beginEvacuation(): void {
    this.evacuation = 0
    this.waveActive = false
    this.spawnTimer = 2
    this.beacon.visible = true
    this.events.onNotice?.('EVACUAZIONE', `L'elicottero sta arrivando: resta nella zona di estrazione per ${EVACUATION.holdSeconds} secondi.`, 0x58f5e5)
    this.audio.play('powerUp')
  }

  private updateObjectives(delta: number): void {
    this.updateMode(delta)
    if (this.state !== 'playing') return
    this.updateLore()
    this.updateSupplyCrate(delta)
    this.updateToxicCloud(delta)
    const generator = this.mode === 'classic' ? this.map.generator : undefined
    if (generator) {
      setGeneratorLook(this.generatorModel, this.generator.state, this.elapsed)
      if (this.coopRole !== 'client') {
        const result = tickGenerator(this.generator, delta, this.generatorDamage, this.wave)
        this.generatorDamage = 0
        this.generator = result.status
        if (result.event === 'started') this.onGeneratorStarted()
        if (result.event === 'failed') this.onGeneratorFailed()
      }
    }
    if (this.evacuation < 0) return
    this.beacon.rotation.y += delta * 0.8
    if (this.coopRole === 'client') return
    const point = this.map.extraction
    const inside = (this.coopStatus === 'alive' && isInsideExtraction(this.player.x, this.player.z, point))
      || this.teammates.all.some((mate) => mate.status === 'alive' && isInsideExtraction(mate.feet.x, mate.feet.z, point))
    this.evacuation = tickEvacuation(this.evacuation, delta, inside)
    if (this.evacuation >= 1) {
      if (this.coopRole === 'host') this.coop?.broadcast({ t: 'end', wave: this.wave, won: true })
      this.finishRun(true)
    }
  }

  private onGeneratorStarted(): void {
    this.powered = true
    this.shards += GENERATOR.credits
    this.rotateStations(this.wave)
    this.effects.pulse(this.generatorModel.position, 0xffd166, 5)
    this.audio.play('powerUp')
    this.events.onNotice?.('CORRENTE RIPRISTINATA', `Postazioni scontate del ${Math.round(GENERATOR.discount * 100)}% per il resto della run e +${GENERATOR.credits} crediti.`, 0xffd166)
  }

  private onGeneratorFailed(): void {
    this.effects.explosion(this.generatorModel.position.clone().setY(1), 2.4, 0xff8a4a, 0)
    this.audio.playAt('explosion', this.generatorModel.position, this.player, this.yaw)
    this.events.onNotice?.('GENERATORE DISTRUTTO', 'Gli zombie l’hanno messo fuori uso: potrai ripararlo dall’ondata successiva.', 0xff6b6b)
  }

  /** Client co-op: stato degli obiettivi deciso dall'host. */
  private applyRemoteObjectives(values: number[]): void {
    const [state = 0, progress = 0, health = 1, evacuation = -1, cloudX, cloudZ] = values
    // Nube tossica: la posizione la decide l'host, il danno lo calcola ognuno per sé.
    this.toxicCloud = cloudX !== undefined && cloudZ !== undefined ? { x: cloudX, z: cloudZ } : null
    this.toxicCloudMesh.visible = this.toxicCloud !== null
    const next: GeneratorState = state === 2 ? 'on' : state === 1 ? 'starting' : 'off'
    const previous = this.generator.state
    this.generator = { ...this.generator, state: next, progress, health: health * GENERATOR.health }
    if (next === 'starting' && previous !== 'starting') this.events.onNotice?.('GENERATORE IN AVVIO', `Difendilo per ${GENERATOR.defendSeconds} secondi.`, 0xffd166)
    if (next === 'on' && previous !== 'on') this.onGeneratorStarted()
    if (next === 'off' && previous === 'starting') this.onGeneratorFailed()
    if (evacuation >= 0 && this.evacuation < 0) this.beginEvacuation()
    this.evacuation = evacuation
  }

  private hudObjective(): HudData['objective'] {
    if (this.mode === 'survival') {
      const remaining = Math.max(0, Math.ceil(SURVIVAL.duration - this.modeTime))
      return { title: 'SOPRAVVIVI', detail: `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')} // ondata ${this.wave}`, progress: Math.min(1, this.modeTime / SURVIVAL.duration), color: 0xff6b6b }
    }
    if (this.mode === 'defend') {
      return { title: 'DIFENDI IL GENERATORE', detail: `Ondata ${this.wave}/${DEFEND.waves} // integrità ${Math.max(0, Math.round((this.defendHealth / this.defendMax) * 100))}%`, progress: Math.max(0, this.defendHealth / this.defendMax), color: 0xffd166 }
    }
    if (this.evacuation >= 0) {
      const point = this.map.extraction
      const distance = Math.hypot(point.x - this.player.x, point.z - this.player.z)
      const inside = distance <= EVACUATION.radius
      return { title: 'EVACUAZIONE', detail: inside ? 'Resta nella zona: l’elicottero sta atterrando' : `Raggiungi la zona di estrazione // ${Math.round(distance)} m`, progress: this.evacuation, color: 0x58f5e5 }
    }
    // Priorità: difesa del generatore, poi cassa della pausa, poi l'avviso sul generatore spento.
    if (this.map.generator && this.generator.state === 'starting') {
      return { title: 'DIFENDI IL GENERATORE', detail: `Integrità ${Math.round((this.generator.health / GENERATOR.health) * 100)}%`, progress: this.generator.progress, color: 0xffd166 }
    }
    if (this.supplyReward && this.supplyCrate.visible) {
      const distance = Math.hypot(this.supplyCrate.position.x - this.player.x, this.supplyCrate.position.z - this.player.z)
      return { title: 'RIFORNIMENTO', detail: `${SUPPLY_LABELS[this.supplyReward]} prima della prossima ondata // ${Math.round(distance)} m`, progress: Math.max(0, this.waveBreak / (WAVE_BREAK_SECONDS + SUPPLY_CRATE.extraBreak)), color: 0x58f5e5 }
    }
    if (!this.map.generator) return undefined
    if (this.generator.state === 'off') {
      return this.wave >= this.generator.retryWave
        ? { title: 'OBIETTIVO', detail: `Avvia il generatore (E): postazioni scontate del ${Math.round(GENERATOR.discount * 100)}%`, color: 0xffd166 }
        : { title: 'GENERATORE GUASTO', detail: `Riparabile dall’ondata ${this.generator.retryWave}`, color: 0x8a93ad }
    }
    return undefined
  }


  // --- Miniboss -----------------------------------------------------------------------------
  /** Trasforma uno zombie appena creato nel miniboss dell'ondata. */
  private makeMiniboss(enemy: Enemy, id: MinibossId): void {
    const definition = MINIBOSSES[id]
    enemy.miniboss = id
    enemy.elite = true
    if (this.coopRole !== 'client') {
      enemy.health *= MINIBOSS.health
      enemy.maxHealth = enemy.health
      enemy.damage *= MINIBOSS.damage
    } else {
      enemy.maxHealth *= MINIBOSS.health
      enemy.health = enemy.maxHealth
    }
    enemy.score *= 4
    enemy.xp *= 4
    enemy.model.group.scale.multiplyScalar(MINIBOSS.scale)
    enemy.radius *= 1.15
    enemy.abilityTimer = MINIBOSS.blinkCooldown * 0.5
    this.events.onNotice?.(`MINIBOSS // ${definition.name}`, definition.intel, definition.color)
    this.audio.playAt('groanBig', enemy.body.position, this.player, this.yaw)
  }

  private updateMinibossAbility(enemy: Enemy, delta: number): void {
    if (this.coopRole === 'client') return
    const definition = MINIBOSSES[enemy.miniboss!]
    if (definition.id === 'regenerator') {
      const before = enemy.health
      enemy.health = Math.min(enemy.maxHealth, enemy.health + getRegeneration(enemy.sinceHit, enemy.maxHealth, delta))
      if (enemy.health > before && Math.random() < delta * 4) this.spawnBurst(enemy.body.position.clone().setY(enemy.body.position.y + 1.4), definition.color, 2)
      return
    }
    enemy.abilityTimer -= delta
    if (enemy.abilityTimer > 0) return
    if (definition.id === 'corroder') {
      enemy.abilityTimer = MINIBOSS.trailInterval
      this.spawnHazard(enemy.body.position.clone())
      return
    }
    // Spettro: ricompare alle spalle del bersaglio (il giocatore locale o il compagno più vicino).
    enemy.abilityTimer = MINIBOSS.blinkCooldown
    const victim = this.chooseVictim(enemy)
    if (victim.turret || victim.generator) return
    if (victim.position.distanceTo(enemy.body.position) < 5) return
    const behind = victim.id === null
      ? new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw))
      : enemy.body.position.clone().sub(victim.position).setY(0).normalize().negate()
    this.effects.pulse(enemy.body.position, definition.color, 2)
    const target = victim.position.clone().addScaledVector(behind, MINIBOSS.blinkDistance)
    target.y = victim.position.y
    resolveBodyCollisions(target, enemy.radius, 1.8, this.obstacles)
    enemy.body.position.copy(target)
    enemy.path = []
    this.effects.pulse(target, definition.color, 2)
    this.audio.playAt('grapple', target, this.player, this.yaw)
  }

  // --- Boss ---------------------------------------------------------------------------------
  /** Colpo a terra del Bruto: anello che si allarga; chi è a terra nella fascia viene colpito. */
  private startShockwave(origin: THREE.Vector3, damage: number): void {
    this.effects.shockwave(origin, 0xff6b4a, GROUND_SLAM.maxRadius, GROUND_SLAM.duration)
    this.effects.explosion(origin.clone().setY(origin.y + 0.2), 2.2, 0xff8a4a, origin.y)
    this.audio.playAt('slam', origin, this.player, this.yaw)
    if (origin.distanceTo(this.player) < GROUND_SLAM.maxRadius + 4) this.cameraShake = Math.max(this.cameraShake, 0.3)
    this.shockwaves.push({ origin: origin.clone(), elapsed: 0, damage, hit: new Set() })
  }

  private updateShockwaves(delta: number): void {
    for (let index = this.shockwaves.length - 1; index >= 0; index -= 1) {
      const wave = this.shockwaves[index]!
      wave.elapsed += delta
      const radius = getShockwaveRadius(wave.elapsed)
      if (wave.damage > 0) {
        const local = Math.hypot(this.player.x - wave.origin.x, this.player.z - wave.origin.z)
        if (!wave.hit.has(null) && this.coopStatus === 'alive' && isHitByShockwave(local, radius, this.controller.body.grounded, this.player.y - wave.origin.y)) {
          wave.hit.add(null)
          this.damagePlayer(wave.damage)
          const push = this.player.clone().sub(wave.origin).setY(0)
          if (push.lengthSq() > 0.0001) this.controller.velocity.addScaledVector(push.normalize(), 7)
        }
        if (this.coopRole === 'host') {
          for (const mate of this.teammates.all) {
            if (mate.status !== 'alive' || wave.hit.has(mate.id)) continue
            const distance = Math.hypot(mate.feet.x - wave.origin.x, mate.feet.z - wave.origin.z)
            // I compagni non dichiarano se sono in aria: conta la quota dei piedi.
            if (isHitByShockwave(distance, radius, mate.feet.y - wave.origin.y < 0.4, mate.feet.y - wave.origin.y)) {
              wave.hit.add(mate.id)
              this.hitPlayer(mate.id, wave.damage)
            }
          }
        }
      }
      if (wave.elapsed >= GROUND_SLAM.duration) this.shockwaves.splice(index, 1)
    }
  }

  /** Il Tiranno lancia un macigno acido in parabola verso il bersaglio. */
  private throwBoulder(enemy: Enemy, target: THREE.Vector3): void {
    const mesh = new THREE.Mesh(this.acidGeometry, this.acidMaterial)
    mesh.scale.setScalar(2.4)
    mesh.position.copy(enemy.model.group.position)
    mesh.position.y += enemy.model.height * 0.95
    // Mira un po' davanti al bersaglio se si muove (solo il giocatore locale ha una velocità nota).
    const aim = target.clone()
    if (target === this.player) aim.addScaledVector(this.controller.velocity.clone().setY(0), 0.35)
    const lob = getLobVelocity(aim.x - mesh.position.x, aim.y + 0.3 - mesh.position.y, aim.z - mesh.position.z, TYRANT.boulderSpeed, GRAVITY)
    const velocity = new THREE.Vector3(lob.x, lob.y, lob.z)
    this.scene.add(mesh)
    this.projectiles.push({ mesh, velocity, damage: enemy.damage * TYRANT.boulderDamageShare, life: 5, radius: 0.6, gravity: GRAVITY, blast: TYRANT.boulderRadius })
    if (this.coopRole === 'host') this.coop?.broadcast({ t: 'acid', pos: toVec3(mesh.position), vel: toVec3(velocity), boulder: true })
    this.audio.playAt('enemyShoot', enemy.model.group.position, this.player, this.yaw)
  }

  /** Esplosione del macigno: danno ai giocatori nel raggio (decrescente) e pozza acida. */
  private boulderBlast(position: THREE.Vector3, projectile: Projectile): void {
    const radius = projectile.blast ?? 0
    this.effects.explosion(position.clone(), radius, 0x8cff62, getGroundHeight(position.x, position.z, position.y + 0.3, 0.3, this.obstacles))
    this.audio.playAt('explosion', position, this.player, this.yaw)
    if (projectile.damage <= 0) return
    const local = position.distanceTo(this.player.clone().setY(this.player.y + 0.9))
    if (local < radius) this.damagePlayer(projectile.damage * Math.max(0.35, 1 - local / radius))
    if (this.coopRole === 'host') {
      for (const mate of this.teammates.all) {
        const distance = position.distanceTo(mate.feet.clone().setY(mate.feet.y + 0.9))
        if (mate.status === 'alive' && distance < radius) this.hitPlayer(mate.id, projectile.damage * Math.max(0.35, 1 - distance / radius))
      }
    }
  }

  /** Il Tiranno richiama Striscianti che emergono attorno a lui (contano nell'ondata). */
  private summonCrawlers(boss: Enemy, count: number): void {
    const free = scaleMaxActive(getMaxActiveZombies(this.graphicsQuality), this.coopPlayers) + 4 - this.enemies.length
    const total = Math.min(count, Math.max(0, free))
    for (let index = 0; index < total; index += 1) {
      const angle = (index / Math.max(1, total)) * Math.PI * 2 + Math.random() * 0.5
      const crawler = this.spawnEnemy('crawler')
      crawler.body.position.set(boss.body.position.x + Math.cos(angle) * 2.6, boss.body.position.y, boss.body.position.z + Math.sin(angle) * 2.6)
      resolveBodyCollisions(crawler.body.position, crawler.radius, 1, this.obstacles)
    }
    if (total > 0) {
      this.effects.pulse(boss.body.position, getZombieColor('tyrant'), 3.5)
      this.audio.playAt('groanBig', boss.body.position, this.player, this.yaw)
    }
  }

  private removeProjectile(index: number): void {
    const projectile = this.projectiles[index]
    if (!projectile) return
    this.scene.remove(projectile.mesh)
    this.projectiles.splice(index, 1)
  }

  private clearEntities(): void {
    for (const medkit of this.medkits) this.scene.remove(medkit.group)
    this.medkits = []
    this.sinceDamage = 0
    this.decals.clear()
    this.gore.clear()
    this.combo = createCombo()
    this.feats = createFeats()
    this.headshotRun = 0
    for (const flash of this.weakFlashes) flash.mesh.material.emissiveIntensity = flash.base
    this.weakFlashes.length = 0
    this.hitStop = 0
    for (const enemy of this.enemies) this.releaseEnemyModel(enemy.kind, enemy.model)
    for (const dying of this.dyingEnemies) this.releaseEnemyModel(dying.kind, dying.model)
    for (const projectile of this.projectiles) this.scene.remove(projectile.mesh)
    for (const pickup of this.pickups) this.scene.remove(pickup.mesh)
    for (const particle of this.particles) {
      this.scene.remove(particle.mesh)
      this.particlePool.push(particle)
    }
    for (const tracer of this.tracers) {
      this.scene.remove(tracer.line)
      tracer.line.geometry.dispose()
      tracer.line.material.dispose()
    }
    for (const hazard of this.hazards) {
      this.scene.remove(hazard.mesh)
      hazard.mesh.geometry.dispose()
      hazard.mesh.material.dispose()
    }
    this.equipment.clear()
    this.effects.clear()
    for (let index = this.powerPickups.length - 1; index >= 0; index -= 1) this.removePowerPickup(index)
    this.enemies.length = 0
    this.dyingEnemies.length = 0
    this.projectiles.length = 0
    this.shockwaves.length = 0
    for (const projectile of this.playerProjectiles) this.scene.remove(projectile.mesh)
    this.playerProjectiles.length = 0
    this.pickups.length = 0
    this.particles.length = 0
    this.tracers.length = 0
    this.hazards.length = 0
  }

  private releaseEnemyModel(kind: EnemyKind, model: EnemyModel): void {
    this.scene.remove(model.group)
    const pool = this.enemyPool.get(kind) ?? []
    pool.push(model)
    this.enemyPool.set(kind, pool)
  }

  private disposeEnemy(enemy: { model: EnemyModel }): void {
    enemy.model.group.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
        object.geometry.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        materials.forEach((material) => material.dispose())
      }
    })
  }

  // =========================================================================================
  // Co-op
  // =========================================================================================

  /** Compagno a terra abbastanza vicino da essere rianimato. */
  private findRevivable(): { id: string; name: string } | null {
    if (!allowsRevive(this.mode)) return null
    if (!this.coop) return null
    const mate = this.teammates.all.find((candidate) => candidate.status === 'down' && candidate.feet.distanceTo(this.player) < REVIVE_RANGE)
    return mate ? { id: mate.id, name: mate.name } : null
  }

  /** Zombie: insegue il giocatore in piedi più vicino (in solitaria sempre quello locale). */
  private chooseVictim(enemy: Enemy): Victim {
    let best: Victim = { position: this.player, id: null }
    const score = (feet: THREE.Vector3) => Math.hypot(feet.x - enemy.body.position.x, feet.z - enemy.body.position.z) + Math.abs(feet.y - enemy.body.position.y) * 3
    let bestScore = this.coopStatus === 'alive' ? score(this.player) : Number.POSITIVE_INFINITY
    if (this.coop) {
      for (const mate of this.teammates.all) {
        if (mate.status !== 'alive') continue
        const value = score(mate.feet)
        if (value < bestScore) {
          bestScore = value
          best = { position: mate.feet, id: mate.id }
        }
      }
    }
    // Difendi il generatore: lo puntano anche da lontano, più volentieri del giocatore.
    if (this.mode === 'defend' && this.defendHealth > 0) {
      const feet = this.generatorModel.position
      const value = score(feet) * 0.75
      if (value < DEFEND.aggroRange && value < bestScore) {
        bestScore = value
        best = { position: feet, id: null, generator: true }
      }
    }
    // Il generatore in avvio attira gli zombie vicini: va difeso.
    if (this.generator.state === 'starting' && this.map.generator) {
      const feet = this.generatorModel.position
      const value = score(feet)
      if (value < GENERATOR.aggroRange && value < bestScore) {
        bestScore = value
        best = { position: feet, id: null, generator: true }
      }
    }
    // Una torretta vicina attira gli zombie più del giocatore lontano: la attaccano finché non esplode.
    for (const turret of this.equipment.attackableTurrets()) {
      const value = score(turret.position)
      if (value < TURRET_AGGRO_RANGE && value < bestScore) {
        bestScore = value
        best = { position: turret.position, id: null, turret }
      }
    }
    return best
  }

  private hitVictim(victim: Victim, amount: number): void {
    if (victim.generator) this.generatorDamage += amount
    else if (victim.turret) victim.turret.damage(amount)
    else this.hitPlayer(victim.id, amount)
  }

  private hitPlayer(id: string | null, amount: number): void {
    if (id === null) this.damagePlayer(amount)
    else this.coop?.sendTo(id, { t: 'damage', target: id, amount: Math.round(amount * 10) / 10 })
  }

  /** Danno inflitto dal giocatore locale. Il client lo dichiara all'host e non uccide da solo. */
  private dealDamage(enemy: Enemy, amount: number, precision = false): void {
    if (amount <= 0 || enemy.health <= 0) return
    if (this.coopRole === 'client') {
      this.coop?.send({ t: 'hit', enemy: enemy.netId, damage: Math.min(MAX_COOP_HIT_DAMAGE, Math.round(amount * 10) / 10), precision })
      enemy.health = Math.max(1, enemy.health - amount)
      return
    }
    enemy.health -= amount
    enemy.sinceHit = 0
    enemy.lastHitBy = null
  }

  private goDown(): void {
    this.coopStatus = 'down'
    this.bleedOut = BLEED_OUT_SECONDS
    this.health = 0
    this.firing = false
    this.aiming = false
    this.weapons.setVisible(false)
    this.sendCoopState()
  }

  private standUp(healthShare: number): void {
    this.weapons.setVisible(true)
    this.coopStatus = 'alive'
    this.bleedOut = 0
    this.health = this.stats.maxHealth * healthShare
    this.invulnerability = 1.5
    this.sinceDamage = 0
    this.audio.play('heal')
    this.sendCoopState()
  }

  /** Inizio ondata: chi era eliminato rientra con vita piena. */
  private onCoopWave(): void {
    if (!this.coop) return
    // Ultimo in piedi: chi è caduto non rientra; chi resta da solo guadagna di più.
    if (!allowsRevive(this.mode)) {
      const alone = this.coopStatus === 'alive' && this.teammates.all.every((mate) => mate.status !== 'alive')
      if (alone && this.teammates.all.length > 0 && this.wave > 1) {
        this.shards += LAST_STAND.soloBonusPerWave
        this.events.onNotice?.('ULTIMO IN PIEDI', `Sei rimasto solo: +${LAST_STAND.soloBonusPerWave} crediti per ogni ondata.`, 0xffd166)
      }
      return
    }
    if (respawnAtWave(this.coopStatus) === 'alive' && this.coopStatus === 'dead') {
      this.controller.reset(this.map.playerSpawn.x, 0, this.map.playerSpawn.z)
      this.standUp(1)
      this.events.onNotice?.('DI NUOVO IN CAMPO', 'Nuova ondata: rientri con la vita piena.', 0x58f5e5)
    }
  }

  private updateCoop(delta: number): void {
    const coop = this.coop
    if (!coop) return
    this.teammates.update(delta, this.elapsed)
    // Dissanguamento a terra.
    if (this.coopStatus === 'down') {
      this.bleedOut = Math.max(0, this.bleedOut - delta)
      if (this.bleedOut <= 0) {
        this.coopStatus = 'dead'
        this.sendCoopState()
      }
    }
    // Rianimazione: tieni premuto E vicino a un compagno a terra.
    const downed = this.coopStatus === 'alive' && this.state === 'playing' && this.keys.has('KeyE') ? this.findRevivable() : null
    if (downed) {
      this.reviveProgress += delta
      if (this.reviveProgress >= REVIVE_SECONDS) {
        this.reviveProgress = 0
        if (coop.isHost) this.applyRevive(downed.id, COOP_HOST_ID)
        else coop.send({ t: 'revive', target: downed.id })
      }
    } else {
      this.reviveProgress = 0
    }
    this.coopNetTimer -= delta
    if (this.coopNetTimer > 0) return
    this.coopNetTimer = 1 / 15
    if (coop.isHost) {
      this.broadcastWorld()
      const statuses = [this.coopStatus, ...this.teammates.all.map((mate) => mate.status)]
      if (isTeamWiped(statuses) && this.isRunActive()) {
        coop.broadcast({ t: 'end', wave: this.wave, won: false })
        this.finishRun(false)
      }
    } else {
      this.sendCoopState()
    }
  }

  private sendCoopState(): void {
    if (this.coopRole !== 'client') return
    this.coop?.send({
      t: 'state', x: round2(this.player.x), y: round2(this.player.y), z: round2(this.player.z), yaw: round2(this.yaw), pitch: round2(this.pitch),
      crouch: this.controller.crouched, health: Math.round(this.health), status: this.coopStatus,
    })
  }

  private localPlayerState(id: string): CoopPlayerState {
    return { id, x: round2(this.player.x), y: round2(this.player.y), z: round2(this.player.z), yaw: round2(this.yaw), pitch: round2(this.pitch), crouch: this.controller.crouched, health: Math.round(this.health), status: this.coopStatus, kills: this.kills }
  }

  private broadcastWorld(): void {
    const enemies = this.enemies.filter((enemy) => enemy.health > 0).map((enemy) => packEnemy(
      enemy.netId, enemy.kind, enemy.body.position.x, enemy.body.position.y, enemy.body.position.z, enemy.model.group.rotation.y,
      enemy.health / enemy.maxHealth,
      (enemy.elite ? ENEMY_FLAG_ELITE : 0) | (enemy.spawnTimer > 0 ? ENEMY_FLAG_RISING : 0) | (enemy.attackAnim > 0 ? ENEMY_FLAG_ATTACK : 0) | (enemy.golden ? ENEMY_FLAG_GOLDEN : 0)
        | (enemy.coreExposedTimer > 0 ? ENEMY_FLAG_EXPOSED : 0) | (enemy.kind === 'brute' && enemy.slamWindup > 0 ? ENEMY_FLAG_SLAM : 0)
        | (enemy.miniboss ? (MINIBOSS_IDS.indexOf(enemy.miniboss) + 1) << ENEMY_FLAG_MINIBOSS_SHIFT : 0),
    ))
    const players: CoopPlayerState[] = [
      this.localPlayerState(COOP_HOST_ID),
      ...this.teammates.all.map((mate) => ({ id: mate.id, x: round2(mate.target.x), y: round2(mate.target.y), z: round2(mate.target.z), yaw: round2(mate.targetYaw), pitch: 0, crouch: mate.crouch, health: Math.round(mate.health), status: mate.status, kills: this.teammateKills.get(mate.id) ?? 0 })),
    ]
    const generatorState = this.generator.state === 'off' ? 0 : this.generator.state === 'starting' ? 1 : 2
    const md = this.mode === 'classic' ? undefined : [round2(this.modeTime), round2(this.defendHealth / this.defendMax)]
    this.coop?.broadcast({ t: 'world', wave: this.wave, waveBreak: round2(this.waveBreak), remaining: this.enemies.length + this.spawnQueue, enemies, players, obj: [generatorState, round2(this.generator.progress), round2(this.generator.health / GENERATOR.health), round2(this.evacuation), ...(this.toxicCloud ? [round2(this.toxicCloud.x), round2(this.toxicCloud.z)] : [])], ...(md ? { md } : {}) })
  }

  private applyRevive(target: string, by: string): void {
    if (this.coopRole === 'host') this.coop?.broadcast({ t: 'revived', target, by })
    if (target === this.coop?.localId) {
      if (this.coopStatus === 'down') this.standUp(REVIVE_HEALTH_SHARE)
      return
    }
    const mate = this.teammates.get(target)
    if (mate && mate.status === 'down') {
      this.teammates.setStatus(mate, 'alive')
      mate.health = Math.round(100 * REVIVE_HEALTH_SHARE)
    }
  }

  /** Host: messaggi dei compagni. */
  private handleCoopClient(peerId: string, message: CoopClientMessage): void {
    switch (message.t) {
      case 'state': {
        const mate = this.teammates.get(peerId)
        if (!mate) return
        const limit = this.map.arenaLimit
        this.teammates.applyState({
          id: peerId, x: THREE.MathUtils.clamp(message.x, -limit, limit), y: THREE.MathUtils.clamp(message.y, 0, 16), z: THREE.MathUtils.clamp(message.z, -limit, limit),
          yaw: message.yaw, pitch: message.pitch, crouch: message.crouch, health: message.health, status: message.status, kills: this.teammateKills.get(peerId) ?? 0,
        })
        return
      }
      case 'hit': {
        const enemy = this.enemies.find((candidate) => candidate.netId === message.enemy)
        if (!enemy || enemy.health <= 0 || enemy.spawnTimer > 0) return
        enemy.health -= this.scaleDamage(enemy, message.damage)
        enemy.hitFlash = 0.08
        enemy.flinch = Math.min(1, enemy.flinch + 0.5)
        enemy.lastHitBy = peerId
        this.killDestroyedEnemies()
        return
      }
      case 'shot':
        this.coop?.broadcast({ t: 'shot', by: peerId, from: message.from, to: message.to })
        this.showRemoteShot(message.from, message.to)
        return
      case 'door': {
        const door = this.doors.find((candidate) => candidate.definition.id === message.id)
        if (!door) return
        this.openDoor(door)
        this.coop?.broadcast({ t: 'door', id: message.id })
        return
      }
      case 'gen':
        this.beginGenerator()
        return
      case 'revive':
        this.applyRevive(message.target, peerId)
        return
      default:
        return
    }
  }

  /** Client: messaggi dell'host. */
  private handleCoopHost(message: CoopHostMessage): void {
    if (!this.isRunActive() && message.t !== 'end') return
    const localId = this.coop?.localId
    switch (message.t) {
      case 'world': {
        // Inizio della pausa decisa dall'host: anche il compagno riceve la sua cassa.
        if (message.waveBreak > 0 && this.waveBreak <= 0 && !this.supplyReward && shouldDropSupplyCrate(this.wave, FINAL_WAVE)) this.dropSupplyCrate()
        this.waveBreak = message.waveBreak
        if (message.waveBreak > 0 && this.waveEvent) this.endWaveEvent()
        this.coopRemaining = message.remaining
        if (message.wave !== this.wave && message.wave > 0) this.applyRemoteWave(message.wave)
        const seen = new Set<number>()
        for (const packed of message.enemies) {
          const data = unpackEnemy(packed)
          seen.add(data.id)
          const enemy = this.enemies.find((candidate) => candidate.netId === data.id)
          if (!enemy) {
            const replica = this.spawnEnemy(data.kind, { id: data.id, elite: (data.flags & ENEMY_FLAG_ELITE) !== 0, position: new THREE.Vector3(data.x, data.y, data.z), rising: (data.flags & ENEMY_FLAG_RISING) !== 0, golden: (data.flags & ENEMY_FLAG_GOLDEN) !== 0 })
            const minibossIndex = (data.flags >> ENEMY_FLAG_MINIBOSS_SHIFT) & 3
            if (minibossIndex > 0) this.makeMiniboss(replica, MINIBOSS_IDS[minibossIndex - 1]!)
            continue
          }
          enemy.netTarget?.set(data.x, data.y, data.z)
          enemy.netYaw = data.yaw
          enemy.health = Math.max(1, data.healthShare * enemy.maxHealth)
          if ((data.flags & ENEMY_FLAG_ATTACK) !== 0 && enemy.attackAnim <= 0) enemy.attackAnim = 1
          enemy.coreExposedTimer = (data.flags & ENEMY_FLAG_EXPOSED) !== 0 ? Math.max(enemy.coreExposedTimer, 0.2) : 0
          const slamming = (data.flags & ENEMY_FLAG_SLAM) !== 0
          // Fine del caricamento visto dall'host: l'anello parte (solo grafica, il danno lo decide l'host).
          if (!slamming && enemy.slamWindup > 0) this.startShockwave(enemy.body.position, 0)
          enemy.slamWindup = slamming ? GROUND_SLAM.windup : 0
        }
        // Zombie spariti senza messaggio di uccisione (es. fuori sincronia): si rimuovono.
        for (let index = this.enemies.length - 1; index >= 0; index -= 1) {
          const enemy = this.enemies[index]!
          if (seen.has(enemy.netId)) continue
          this.enemies.splice(index, 1)
          this.releaseEnemyModel(enemy.kind, enemy.model)
        }
        for (const player of message.players) if (player.id !== localId) this.teammates.applyState(player)
        if (message.obj) this.applyRemoteObjectives(message.obj)
        if (message.md && message.md.length >= 2) {
          this.modeTime = message.md[0] ?? this.modeTime
          this.defendHealth = (message.md[1] ?? 1) * this.defendMax
        }
        return
      }
      case 'wave':
        this.applyRemoteWave(message.wave, message.event ?? null)
        if (isRareEventId(message.rare)) this.startRareEvent(message.rare)
        return
      case 'kill': {
        const index = this.enemies.findIndex((candidate) => candidate.netId === message.enemy)
        const position = new THREE.Vector3(...message.pos)
        const direction = new THREE.Vector3(message.dir?.[0] ?? 0, 0, message.dir?.[1] ?? -1)
        if (index >= 0) {
          const enemy = this.enemies[index]!
          this.enemies.splice(index, 1)
          this.startDeath(enemy.model, enemy.kind, position, message.gore ?? 0, FALL_STYLES[message.fall ?? 0] ?? 'back', direction, message.impulse ?? 1.6)
        }
        if (message.kind === 'bloater') this.effects.explosion(position.clone().setY(position.y + 1), BLOATER_BLAST.radius, getZombieColor('bloater'), position.y)
        else if (this.waveEvent === 'chain-reaction' && this.chainCooldown <= 0) {
          this.chainCooldown = CHAIN_BLAST_COOLDOWN
          this.effects.explosion(position.clone().setY(position.y + 0.8), CHAIN_BLAST_RADIUS, WAVE_EVENTS['chain-reaction'].color, position.y)
        }
        this.audio.playAt('kill', position, this.player, this.yaw)
        if (message.by === localId) this.rewardKill(message.kind, position, message.score, message.xp, message.shards, false, message.credits ?? 0, ((message.gore ?? 0) & PART_HEAD) !== 0 ? 'headshot' : 'kill')
        else if ((message.credits ?? 0) > 0) this.shareGoldenCredits()
        return
      }
      case 'damage':
        if (message.target === localId) this.damagePlayer(message.amount)
        return
      case 'acid': {
        const mesh = new THREE.Mesh(this.acidGeometry, this.acidMaterial)
        mesh.position.set(...message.pos)
        this.scene.add(mesh)
        // Solo effetto visivo: il danno ai giocatori lo calcola l'host.
        if (message.boulder) {
          mesh.scale.setScalar(2.4)
          this.projectiles.push({ mesh, velocity: new THREE.Vector3(...message.vel), damage: 0, life: 5, radius: 0.6, gravity: GRAVITY, blast: TYRANT.boulderRadius })
        } else {
          this.projectiles.push({ mesh, velocity: new THREE.Vector3(...message.vel).multiplyScalar(7.5), damage: 0, life: 4, radius: 0.25 })
        }
        return
      }
      case 'power-spawn':
        this.spawnPowerPickup(new THREE.Vector3(...message.pos), message.power, message.id)
        return
      case 'power-take': {
        const index = this.powerPickups.findIndex((pickup) => pickup.netId === message.id)
        if (index >= 0) this.removePowerPickup(index)
        const origin = message.by === localId ? this.player : this.teammates.get(message.by)?.feet ?? this.player
        this.activatePowerUp(message.power, origin)
        return
      }
      case 'door': {
        const door = this.doors.find((candidate) => candidate.definition.id === message.id)
        if (door) this.openDoor(door)
        return
      }
      case 'door-lock': {
        const door = this.doors.find((candidate) => candidate.definition.id === message.id)
        if (door) this.setDoorLocked(door, message.locked)
        return
      }
      case 'cover':
        this.destroyCover(message.id)
        return
      case 'bounty':
        this.applyRemoteBounty(message)
        return
      case 'revived':
        this.applyRevive(message.target, message.by)
        return
      case 'shot':
        if (message.by !== localId) this.showRemoteShot(message.from, message.to)
        return
      case 'end':
        this.finishRun(message.won)
        return
      default:
        return
    }
  }

  private applyRemoteWave(wave: number, event: WaveEventId | null = null): void {
    if (wave === this.wave) return
    this.wave = wave
    this.startWaveEvent(event)
    const previousTier = getFieldTier(Math.max(1, wave - 1))
    this.rotateStations(wave)
    const tier = getFieldTier(wave)
    if (wave > 1 && (tier > previousTier || !this.waveEvent)) this.events.onNotice?.(tier > previousTier ? `ARMI ${FIELD_TIERS[tier].name} DISPONIBILI` : 'POSTAZIONI AGGIORNATE', 'Le armi in vendita sulla mappa sono cambiate: controlla le postazioni.', 0x8f6bff)
    this.onCoopWave()
    this.events.onWave(wave, this.waveEventInfo())
  }

  private showRemoteShot(from: Vec3, to: Vec3): void {
    const start = new THREE.Vector3(...from)
    this.spawnTracer(start, new THREE.Vector3(...to))
    this.effects.muzzle(start, 0x8effd9)
    this.audio.gunshot(gunshotProfileForRemote(), getSpatialSound(start, this.player, this.yaw))
  }

  /** Client: zombie replicati, interpolati verso lo stato dell'host e animati in locale. */
  private updateReplicas(delta: number): void {
    this.updateAnimationFrustum()
    const blend = 1 - Math.exp(-12 * delta)
    for (const enemy of this.enemies) {
      if (enemy.spawnTimer > 0) {
        enemy.spawnTimer = Math.max(0, enemy.spawnTimer - delta)
        enemy.model.group.position.y = (enemy.netTarget?.y ?? 0) - enemy.model.height * (enemy.spawnTimer / SPAWN_RISE)
      }
      const before = enemy.model.group.position.clone()
      if (enemy.netTarget && enemy.spawnTimer <= 0) enemy.model.group.position.lerp(enemy.netTarget, blend)
      const yawDelta = Math.atan2(Math.sin(enemy.netYaw - enemy.model.group.rotation.y), Math.cos(enemy.netYaw - enemy.model.group.rotation.y))
      enemy.model.group.rotation.y += yawDelta * blend
      enemy.hitFlash = Math.max(0, enemy.hitFlash - delta)
      enemy.attackAnim = Math.max(0, enemy.attackAnim - delta * 3)
      const eliteGlow = enemy.golden ? 1.3 + Math.sin(this.elapsed * 8) * 0.4 : enemy.elite ? 0.55 + Math.sin(this.elapsed * 5 + enemy.phase) * 0.25 : 0
      enemy.model.body.material.emissive.setHex(enemy.hitFlash > 0 ? 0x882233 : enemy.golden ? 0xb88a00 : enemy.elite ? 0x7a5200 : 0x000000)
      enemy.model.body.material.emissiveIntensity = enemy.hitFlash > 0 ? 1.8 : eliteGlow
      const speed = before.distanceTo(enemy.model.group.position) / Math.max(delta, 0.001)
      updateRealisticEnemyMixer(enemy.model, delta, this.animationStepFor(enemy.model.group.position))
      setRealisticClip(enemy.model, selectRealisticClip({ spawnTimer: enemy.spawnTimer, attackAnim: enemy.attackAnim, hitFlash: enemy.hitFlash, moving: speed > 0.08, running: speed > 3.4 }))
      const walk = Math.sin(this.elapsed * 7 + enemy.phase) * Math.min(1, speed / 2) * 0.6
      enemy.model.leftLeg.rotation.x = walk
      enemy.model.rightLeg.rotation.x = -walk
      const swing = enemy.attackAnim > 0 ? Math.sin(enemy.attackAnim * Math.PI) : 0
      enemy.model.leftArm.rotation.x = -1.2 - swing * 1.4 - walk * 0.3
      enemy.model.rightArm.rotation.x = -1.1 - swing * 1.6 + walk * 0.3
      const detailed = Math.hypot(this.player.x - enemy.body.position.x, this.player.z - enemy.body.position.z) < (this.graphicsQuality === 'low' ? 14 : 18)
      for (const detail of enemy.model.details) detail.visible = detailed
      if (enemy.kind === 'stalker') {
        const distance = enemy.body.position.distanceTo(this.player)
        const opacity = enemy.hitFlash > 0 ? 1 : THREE.MathUtils.clamp((14 - distance) / 7, 0.1, 1)
        for (const material of (enemy.model.group.userData.fadeMaterials as THREE.Material[] | undefined) ?? []) material.opacity = opacity
      }
    }
  }

  private emitHud(): void {
    this.events.onHud({
      health: this.health,
      maxHealth: this.stats.maxHealth,
      mapName: this.map.name,
      score: Math.floor(this.score),
      wave: this.wave,
      level: this.level,
      xp: this.xp,
      xpNext: this.xpNext,
      shards: this.shards,
      kills: this.kills,
      ammo: this.weapons.ammo,
      magazineSize: this.weapons.current?.magazineSize ?? 0,
      reserveAmmo: this.weapons.reserve,
      weaponName: this.weapons.weaponName,
      reloading: this.weapons.reloading,
      melee: this.weapons.slot === 'melee',
      scoped: this.weapons.current !== null && this.aiming && this.weaponDefinition.adsFov <= 30,
      aiming: this.aiming,
      waveBreak: this.waveBreak,
      inAcid: this.inAcid,
      enemiesRemaining: this.coopRole === 'client' ? this.coopRemaining : this.enemies.length + this.spawnQueue,
      coop: this.coop ? {
        status: this.coopStatus,
        bleedOut: this.bleedOut,
        revive: this.reviveProgress > 0 ? this.reviveProgress / REVIVE_SECONDS : 0,
        team: this.teammates.all.map((mate) => ({ name: mate.name, health: mate.health, status: mate.status })),
      } : undefined,
      powerUps: [...this.activePowerUps].map(([id, remaining]) => ({
        id,
        name: POWER_UPS[id].name,
        icon: POWER_UPS[id].icon,
        remaining,
        duration: POWER_UPS[id].duration,
        color: POWER_UPS[id].color,
      })),
      equipment: (['lethal', 'tactical', 'gadget'] as const).map((slot) => ({
        key: slot === 'lethal' ? 'G' : slot === 'tactical' ? 'Q' : 'T',
        name: EQUIPMENT[this.loadout[slot]].name,
        cooldown: this.cooldowns[slot],
      })),
      objective: this.hudObjective(),
      boss: (() => {
        const boss = this.enemies.find((enemy) => isBoss(enemy.kind) && enemy.health > 0 && enemy.spawnTimer <= 0)
          ?? this.enemies.find((enemy) => enemy.miniboss && enemy.health > 0 && enemy.spawnTimer <= 0)
        if (!boss) return undefined
        if (boss.miniboss) return { name: MINIBOSSES[boss.miniboss].name, health: Math.max(0, boss.health / boss.maxHealth), phase: 1, exposed: false, miniboss: true }
        return { name: getZombieStats(boss.kind, 1).name.toUpperCase(), health: Math.max(0, boss.health / boss.maxHealth), phase: getBossPhase(boss.health, boss.maxHealth), exposed: boss.coreExposedTimer > 0 }
      })(),
      mobility: this.mobility ? {
        key: getActionKeyLabel('mobility'),
        name: MOBILITY[this.mobility.id].name,
        charges: this.mobility.charges,
        maxCharges: getMaxCharges(this.mobility.id, this.mobilityModifiers),
        progress: getRechargeProgress(this.mobility, this.mobilityModifiers),
        cooldown: this.mobility.cooldown,
        fuel: this.mobility.id === 'jetpack' ? this.controller.jetpackFuel : undefined,
        active: this.controller.dashing || this.controller.wallRunning || this.controller.grappling || this.controller.slamActive,
        usesKey: MOBILITY[this.mobility.id].trigger === 'key',
      } : undefined,
      interaction: (() => {
        const downed = this.findRevivable()
        if (this.coopStatus !== 'alive') return null
        if (downed) return { label: `TIENI PREMUTO E // RIANIMA ${downed.name}${this.reviveProgress > 0 ? ` ${Math.round((this.reviveProgress / REVIVE_SECONDS) * 100)}%` : ''}`, cost: 0, canAfford: true, denied: false }
        const interaction = this.getNearbyInteraction()
        if (!interaction) return null
        const { label, cost } = this.describeInteraction(interaction)
        return { label, cost, canAfford: this.shards >= cost, denied: this.doorDeniedTimer > 0 }
      })(),
      weaponSlots: this.weapons.hudSlots,
      stance: this.controller.sliding ? 'slide' : this.controller.crouched ? 'crouch' : 'stand',
      waveEvent: this.hudWaveEvent(),
      combo: this.combo.count >= 2 ? { count: this.combo.count, multiplier: getComboMultiplier(this.combo.count), timer: this.combo.timer / 2.5 } : undefined,
      execution: this.canExecute(),
      performance: { fps: this.fps, drawCalls: this.renderer.info.render.calls, renderScale: this.resolution.pixelRatio, p95Ms: this.p95Ms, atScaleFloor: this.resolution.atFloor },
    })
  }

  private update(delta: number): void {
    this.elapsed += delta
    this.mapContent.ambient.rotation.y += delta * 0.015
    animateWeather(this.mapContent.weather, delta)
    animateEmbers(this.mapContent.embers, delta)
    this.updatePlayer(delta)
    if (!this.isRunActive()) return
    this.updateMusic(delta)
    if (this.coopRole === 'client') {
      this.updateReplicas(delta)
    } else {
      this.updateSpawning(delta)
      if (!this.isRunActive()) return
      this.updateEnemies(delta)
    }
    this.updateEnemyShadows()
    this.refillEnemyPool()
    if (this.coop) this.updateCoop(delta)
    if (!this.isRunActive()) return
    if (!this.isRunActive()) return
    this.updateWaveEvent(delta)
    this.updateDoors(delta)
    this.updateStations(delta)
    this.updateEquipment(delta)
    if (this.state !== 'playing') return
    this.updateObjectives(delta)
    if (this.state !== 'playing') return
    this.updatePlayerProjectiles(delta)
    if (this.state !== 'playing') return
    this.updateProjectiles(delta)
    this.updateShockwaves(delta)
    this.updateHazards(delta)
    this.updateTrain(delta)
    if (this.state !== 'playing') return
    this.updatePickups(delta)
    this.updateMedkits(delta)
    this.updatePowerUps(delta)
    this.updateGroans(delta)
    this.updateEffects(delta)
    this.hudTimer -= delta
    if (this.hudTimer <= 0) {
      this.emitHud()
      this.hudTimer = 0.05
    }
  }

  private updateMenu(time: number): void {
    this.mapContent.ambient.rotation.y = time * 0.000015
    const radius = this.map.arenaLimit * 0.75
    this.camera.position.set(Math.sin(time * 0.00008) * radius, 7 + Math.sin(time * 0.00005) * 1.5, Math.cos(time * 0.00008) * radius)
    this.camera.rotation.z = 0
    this.camera.lookAt(0, 2, 0)
  }

  private readonly animate = (time: number): void => {
    const frameDuration = Math.max(0, (time - this.lastTime) / 1000)
    let delta = Math.min(frameDuration, 0.05)
    // Pausa d'impatto: il mondo rallenta per qualche centesimo di secondo.
    if (this.hitStop > 0) {
      this.hitStop -= frameDuration
      delta *= HIT_STOP_TIME_SCALE
    }
    this.lastTime = time
    if (this.renderer.domElement.classList.contains('hidden')) {
      this.animationId = requestAnimationFrame(this.animate)
      return
    }
    if (this.state === 'playing') {
      const frameMs = frameDuration * 1000
      this.frameStats.push(frameMs)
      const pixelRatio = this.resolution.sample(frameMs, time)
      if (pixelRatio !== null) this.pipeline.applyPixelRatio(pixelRatio, window.devicePixelRatio || 1)
    }
    this.fpsTimer += frameDuration
    this.fpsFrames += 1
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTimer)
      this.p95Ms = this.frameStats.summary().p95Ms
      this.fpsTimer = 0
      this.fpsFrames = 0
    }
    this.pathBudget = PATH_BUDGET_PER_FRAME
    this.groundPaths.beginFrame(this.obstacles)
    this.frameKills = 0
    if (this.state === 'playing' || (this.state === 'paused' && this.coop)) this.update(delta)
    else if (this.state === 'menu') this.updateMenu(time)
    animateFlames(this.mapContent.flames, time / 1000)
    this.followLights.update(this.camera.position, frameDuration)
    this.shadowTimer -= frameDuration
    if (this.shadowTimer <= 0) {
      this.renderer.shadowMap.needsUpdate = true
      this.shadowTimer = SHADOW_REFRESH_SECONDS
    }
    if (document.hasFocus()) this.pipeline.render()
    this.animationId = requestAnimationFrame(this.animate)
  }

  private readonly resize = (): void => {
    const width = this.container.clientWidth
    const height = this.container.clientHeight
    this.renderer.setSize(width, height)
    this.pipeline.setSize(width, height)
    this.camera.aspect = width / Math.max(height, 1)
    this.camera.updateProjectionMatrix()
  }

  /** Tastiera reale: il tasto premuto viene tradotto nel codice dell'azione assegnata. */
  private readonly onPhysicalKeyDown = (event: KeyboardEvent): void => this.onKeyDown(remapKeyEvent(event))
  private readonly onPhysicalKeyUp = (event: KeyboardEvent): void => this.onKeyUp(remapKeyEvent(event))

  private readonly onKeyDown = (event: GameKeyEvent): void => {
    if (event.code === 'Escape') {
      if (this.state === 'playing') this.pause()
      else if (this.state === 'paused') this.resume()
      return
    }
    if (this.state !== 'playing') return
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault()
    this.keys.add(event.code)
    if (event.code === 'Digit1') this.switchSlot('primary')
    if (event.code === 'Digit2') this.switchSlot('secondary')
    if (event.code === 'Digit3') this.switchSlot('melee')
    if (event.code === 'KeyF' && !event.repeat) this.performMelee(true)
    const upgradeIndex = UPGRADE_KEYS.indexOf(event.code)
    if (upgradeIndex >= 0 && !event.repeat) {
      const upgradeId = this.currentUpgradeIds[upgradeIndex]
      if (upgradeId) this.chooseUpgrade(upgradeId)
    }
    if (event.code === 'KeyR') this.startReload()
    if (event.code === 'KeyE') this.interact()
    if (event.code === 'KeyC' && !event.repeat) this.controller.pressCrouch()
    if (event.code === 'KeyG') this.useEquipment('lethal')
    if (event.code === 'KeyQ') this.useEquipment('tactical')
    if (event.code === 'KeyT') this.useEquipment('gadget')
    if (event.code === 'Space' && !event.repeat) this.jump()
    if (event.code === MOBILITY_KEY && !event.repeat) this.activateMobility()
  }

  // --- Moduli di mobilità ----------------------------------------------------------------
  private get mobilityModifiers(): MobilityModifiers {
    return { extraCharges: this.stats.mobilityCharges, killRecharge: this.stats.mobilityKillRecharge }
  }

  private setupMobility(): void {
    const id = this.loadout.mobility
    this.stats.mobilityModule = id ?? ''
    this.mobility = id ? createMobilityState(id) : null
    this.controller.wallRunEnabled = id === 'wall-run'
    this.controller.jetpackEnabled = id === 'jetpack'
    this.outOfReachTime = 0
    this.outOfReachTick = 0
  }

  private jump(): void {
    if (this.coopStatus !== 'alive') return
    if (this.controller.jump(this.obstacles)) return
    if (this.mobility?.id === 'double-jump') this.tryAirJump()
  }

  private tryAirJump(): boolean {
    if (!this.mobility || this.controller.body.grounded || this.controller.mantling) return false
    const next = useMobility(this.mobility)
    if (!next || !this.controller.airJump(DOUBLE_JUMP_SPEED)) return false
    this.mobility = next
    this.audio.play('airJump')
    this.spawnBurst(this.player, 0x58f5e5, 8)
    return true
  }

  /** Tasto del modulo (B). */
  private activateMobility(): void {
    const state = this.mobility
    if (!state || this.coopStatus !== 'alive' || this.state !== 'playing') return
    if (state.id === 'double-jump') {
      this.tryAirJump()
      return
    }
    if (MOBILITY[state.id].trigger !== 'key') return
    const next = useMobility(state)
    if (!next) {
      this.audio.play('dry')
      return
    }
    if (state.id === 'dash') {
      const input = readMovementInput(this.keys, false)
      const forward = THREE.MathUtils.clamp(input.forward + this.touchMoveY, -1, 1)
      const right = THREE.MathUtils.clamp(input.right + this.touchMoveX, -1, 1)
      const direction = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw))
      if (Math.abs(forward) > 0.1 || Math.abs(right) > 0.1) {
        direction.multiplyScalar(forward).addScaledVector(new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), right)
      }
      if (!this.controller.startDash(direction)) return
      this.invulnerability = Math.max(this.invulnerability, DASH_INVULNERABILITY)
      this.audio.play('dash')
      if (!this.reducedMotion) this.firePunch = Math.min(1, this.firePunch + 0.6)
    } else if (state.id === 'slam') {
      if (!this.controller.startSlam()) {
        this.audio.play('dry')
        return
      }
      this.audio.play('dash')
    } else if (state.id === 'grapple') {
      const origin = this.camera.position.clone()
      const direction = this.camera.getWorldDirection(new THREE.Vector3())
      const distance = raycastObstacles(origin, direction, GRAPPLE_RANGE, this.obstacles)
      if (distance === null || distance > GRAPPLE_RANGE || distance < 1.5) {
        this.audio.play('dry')
        return
      }
      const point = origin.addScaledVector(direction, distance - 0.3)
      if (!this.controller.startGrapple(point)) return
      this.audio.play('grapple')
    }
    this.mobility = next
  }

  private updateMobility(delta: number, landingSpeed: number, slamLanded: boolean): void {
    if (!this.mobility) return
    const modifiers = this.mobilityModifiers
    this.mobility = tickMobility(this.mobility, delta, modifiers)
    if (this.controller.body.grounded) this.mobility = refillOnGround(this.mobility, modifiers)
    if (slamLanded) {
      this.slamBlast(SLAM_RADIUS, this.stats.explosiveLanding > 0 ? 1.5 : 1)
    } else if (this.stats.explosiveLanding > 0 && landingSpeed > HARD_LANDING_SPEED) {
      this.slamBlast(SLAM_RADIUS * 0.75, 0.6)
    }
    if (this.mobility.id === 'jetpack' && this.controller.jetpackFuel > 0 && !this.controller.body.grounded && this.keys.has('Space')) {
      this.jetpackSoundTimer -= delta
      if (this.jetpackSoundTimer <= 0) {
        this.audio.play('jetpack')
        this.jetpackSoundTimer = 0.16
      }
    } else {
      this.jetpackSoundTimer = 0
    }
  }

  /** Schianto: onda d'urto ai piedi che ferisce e allontana gli zombie vicini. */
  private slamBlast(radius: number, bonus: number): void {
    const origin = this.player.clone()
    this.effects.explosion(origin.clone().setY(origin.y + 0.4), radius, 0x58f5e5, origin.y)
    this.audio.play('slam')
    this.cameraShake = Math.max(this.cameraShake, 0.35)
    for (const enemy of this.enemies) {
      if (enemy.health <= 0 || enemy.spawnTimer > 0) continue
      const distance = enemy.body.position.distanceTo(origin)
      if (distance > radius) continue
      const damage = getSlamDamage(distance * (SLAM_RADIUS / radius), bonus) * (this.stats.damage / 20)
      this.dealDamage(enemy, this.scaleDamage(enemy, damage * this.executionBonus(enemy)))
      this.recordHit(enemy, 'explosion', null, null, origin)
      this.igniteFromExplosion(enemy)
      const push = enemy.body.position.clone().sub(origin).setY(0)
      if (push.lengthSq() > 0.0001) enemy.knockback.addScaledVector(push.normalize(), isBoss(enemy.kind) ? 2 : 9)
      enemy.hitFlash = 0.12
      enemy.flinch = 1
      enemy.stunTimer = Math.max(enemy.stunTimer, isBoss(enemy.kind) ? 0.2 : 0.6)
    }
  }

  /**
   * Zone fuori portata: chi resta su una superficie che nessuno zombie può raggiungere viene
   * avvisato e poi perde integrità, così i moduli non creano rifugi inattaccabili.
   */
  private updateOutOfReach(delta: number): void {
    const controller = this.controller
    if (this.waveBreak > 0 || this.coopStatus !== 'alive') {
      this.outOfReachTime = 0
      return
    }
    // In aria o durante la salita il conteggio resta sospeso (saltare sul posto non lo azzera).
    if (!controller.body.grounded || controller.mantling) return
    const position = controller.body.position
    if (isZombieReachable(position.y, this.navigation.areaHeightOf(position))) {
      this.outOfReachTime = 0
      return
    }
    const before = this.outOfReachTime
    this.outOfReachTime += delta
    if (before < OUT_OF_REACH_WARNING && this.outOfReachTime >= OUT_OF_REACH_WARNING) {
      this.events.onNotice?.('FUORI PORTATA', `Gli zombie non ti raggiungono: scendi entro ${Math.round(OUT_OF_REACH_GRACE - OUT_OF_REACH_WARNING)} secondi o perderai integrità.`, 0xff8f3a)
    }
    if (this.outOfReachTime < OUT_OF_REACH_GRACE) {
      this.outOfReachTick = 0
      return
    }
    this.outOfReachTick -= delta
    if (this.outOfReachTick <= 0) {
      this.outOfReachTick = 1
      this.damagePlayer(getOutOfReachDamage(this.outOfReachTime, this.stats.maxHealth))
    }
  }

  /** Rotella del mouse: scorre primaria, secondaria e arma bianca. */
  private readonly onWheel = (event: WheelEvent): void => {
    if (!this.wheelReady(event)) return
    this.switchSlot(this.weapons.nextSlot(event.deltaY > 0 ? 1 : -1))
  }

  private wheelReady(event: WheelEvent): boolean {
    if (event.deltaY === 0 || this.state !== 'playing') return false
    const now = performance.now()
    // Una tacca della rotella produce spesso più eventi ravvicinati: uno solo per cambio.
    if (now - this.lastWheel < 140) return false
    this.lastWheel = now
    return true
  }

  private readonly onKeyUp = (event: GameKeyEvent): void => {
    this.keys.delete(event.code)
  }

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (this.state !== 'playing' || document.pointerLockElement !== this.renderer.domElement) return
    const sensitivity = this.mouseSensitivity * (this.aiming ? getAimSensitivityScale(this.camera.fov, 75, this.adsSensitivity) : 1)
    this.yaw -= event.movementX * sensitivity
    this.pitch -= event.movementY * sensitivity
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.45, 1.45)
    this.weapons.animator.addLook(event.movementX, event.movementY)
  }

  private readonly onMouseButtonDown = (event: MouseEvent): void => {
    if (this.state !== 'playing') return
    this.audio.resume()
    if (document.pointerLockElement !== this.renderer.domElement) {
      this.requestMouse()
      return
    }
    if (event.button === 0) {
      this.firing = true
      if (this.weapons.slot === 'melee') this.performMelee(false)
      else this.weapons.setTrigger(true)
    }
    if (event.button === 2) this.aiming = true
  }

  private readonly onMouseButtonUp = (event: MouseEvent): void => {
    if (event.button === 0) {
      this.firing = false
      this.weapons.setTrigger(false)
    }
    if (event.button === 2) this.aiming = false
  }

  private readonly onPointerLockChange = (): void => {
    if (!this.touchMode && !this.benchmarkMode && this.state === 'playing' && document.pointerLockElement !== this.renderer.domElement) this.pause()
  }

  private readonly onContextMenu = (event: MouseEvent): void => event.preventDefault()

  private readonly onBlur = (): void => {
    this.firing = false
    this.aiming = false
    this.keys.clear()
    if (this.state === 'playing' && !this.benchmarkMode) this.pause()
  }

  // --- Controlli touch ---------------------------------------------------------------------

  setTouchMode(enabled: boolean): void {
    this.touchMode = enabled
    if (!enabled) this.setTouchMove(0, 0)
  }

  /** Levetta virtuale: x verso destra, y in avanti, entrambe in −1…1. */
  setTouchMove(x: number, y: number): void {
    this.touchMoveX = x
    this.touchMoveY = y
  }

  /** Trascinamento del pollice: spostamento in pixel come quello del mouse. */
  touchLook(dx: number, dy: number): void {
    if (this.state !== 'playing') return
    const sensitivity = this.mouseSensitivity * TOUCH_LOOK_SCALE * (this.aiming ? getAimSensitivityScale(this.camera.fov, 75, this.adsSensitivity) : 1)
    this.yaw -= dx * sensitivity
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sensitivity, -1.45, 1.45)
    this.weapons.animator.addLook(dx, dy)
  }

  touchAction(action: TouchAction, down: boolean): void {
    if (action === 'pause') {
      if (down) this.pause()
      return
    }
    if (this.state !== 'playing') {
      if (!down && action === 'fire') {
        this.firing = false
        this.weapons.setTrigger(false)
      }
      return
    }
    this.audio.resume()
    if (action === 'fire') {
      this.firing = down
      if (down && this.weapons.slot === 'melee') this.performMelee(false)
      else this.weapons.setTrigger(down)
      return
    }
    if (action === 'aim') {
      // Sul telefono la mira si attiva e disattiva con un tocco.
      if (down) this.aiming = !this.aiming
      return
    }
    if (action === 'swap') {
      if (down) this.switchSlot(this.weapons.nextSlot(1))
      return
    }
    const code = TOUCH_ACTION_KEYS[action]
    if (!code) return
    if (action === 'crouch') {
      if (!down) return
      if (this.keys.has(code)) this.keys.delete(code)
      else this.onKeyDown(new KeyboardEvent('keydown', { code }))
      return
    }
    if (down) this.onKeyDown(new KeyboardEvent('keydown', { code }))
    else this.keys.delete(code)
  }

  // --- Eventi casuali delle ondate -------------------------------------------------------

  private startWaveEvent(id: WaveEventId | null): void {
    this.endWaveEvent()
    if (!id) return
    this.waveEvent = id
    this.waveMods = getWaveEventModifiers(id)
    this.usedWaveEvents.push(id)
    this.lastEventWave = this.wave
    if (id === 'bounty') this.bounty = { kills: 0, target: getBountyTarget(this.wave, this.coopPlayers), time: BOUNTY_TIME }
    if (this.coopRole === 'client') return
    if (id === 'golden-zombie') this.goldenPending = GOLDEN_SPAWN_DELAY
    if (id === 'supply-drop') this.dropSupplies()
  }

  private endWaveEvent(): void {
    this.waveEvent = null
    this.waveMods = getWaveEventModifiers(null)
    this.bounty = null
    this.goldenPending = 0
  }

  private waveEventInfo(): { name: string; description: string; icon: string; color: number } | null {
    if (!this.waveEvent) return null
    const { name, description, icon, color } = WAVE_EVENTS[this.waveEvent]
    return { name, description, icon, color }
  }

  private hudWaveEvent(): HudData['waveEvent'] {
    if (!this.waveEvent) return undefined
    const { name, icon, color } = WAVE_EVENTS[this.waveEvent]
    let detail = ''
    if (this.bounty) detail = `${this.bounty.kills}/${this.bounty.target} · ${Math.ceil(this.bounty.time)}s`
    else if (this.waveEvent === 'golden-zombie') {
      const golden = this.enemies.find((enemy) => enemy.golden)
      detail = golden ? (this.coopRole === 'client' ? 'IN GIRO' : `SCAPPA TRA ${Math.ceil(golden.goldenLife)}s`) : this.goldenPending > 0 ? 'IN ARRIVO' : ''
    }
    return { name, icon, color, detail }
  }

  /** Visuale che si abbassa durante il rotolamento (mai con Riduci movimento). */
  private rollDip(): number {
    return this.reducedMotion ? 0 : getRollDip(this.controller.rollProgress)
  }

  /** C'è uno zombie da giustiziare a portata di corpo a corpo, davanti al giocatore. */
  private canExecute(): boolean {
    if (this.coopStatus !== 'alive') return false
    const forward = this.camera.getWorldDirection(this.frameVectors.effect).setY(0).normalize()
    for (const enemy of this.enemies) {
      if (enemy.spawnTimer > 0 || !isExecutable(enemy.kind, enemy.health, enemy.maxHealth, enemy.stunTimer > 0)) continue
      const dx = enemy.body.position.x - this.player.x
      const dz = enemy.body.position.z - this.player.z
      const distance = Math.hypot(dx, dz)
      if (distance > 2.6 || Math.abs(enemy.body.position.y - this.player.y) > 1.4) continue
      if (distance < 0.3 || (dx * forward.x + dz * forward.z) / distance > 0.5) return true
    }
    return false
  }

  private updateWaveEvent(delta: number): void {
    this.combo = tickCombo(this.combo, delta)
    this.chainCooldown = Math.max(0, this.chainCooldown - delta)
    this.updateEventLighting(delta)
    if (this.bounty) {
      this.bounty.time = Math.max(0, this.bounty.time - delta)
      // In squadra la scadenza la decide l'host, che avvisa tutti.
      if (this.bounty.time <= 0 && this.coopRole !== 'client') {
        const { kills, target } = this.bounty
        this.bounty = null
        if (this.coopRole === 'host') this.coop?.broadcast({ t: 'bounty', s: 'failed', kills, target, time: 0 })
        this.notifyBountyFailed()
      }
    }
    if (this.coopRole === 'client') return
    for (let index = this.enemies.length - 1; index >= 0; index -= 1) {
      const enemy = this.enemies[index]!
      if (!enemy.golden || enemy.health <= 0) continue
      enemy.goldenLife -= delta
      if (enemy.goldenLife > 0) continue
      // Scappa: sparisce senza ricompensa.
      this.effects.pulse(enemy.model.group.position, WAVE_EVENTS['golden-zombie'].color, 2)
      this.enemies.splice(index, 1)
      this.releaseEnemyModel(enemy.kind, enemy.model)
      this.events.onNotice?.('LO ZOMBIE DORATO È SCAPPATO', 'Sarà per la prossima volta.', WAVE_EVENTS['golden-zombie'].color)
    }
  }

  /** Host o partita in solitaria: ogni uccisione della squadra avanza il contatore unico. */
  private advanceBounty(): void {
    if (!this.bounty || this.coopRole === 'client') return
    this.bounty.kills += 1
    const { kills, target, time } = this.bounty
    const done = kills >= target
    if (this.coopRole === 'host') this.coop?.broadcast({ t: 'bounty', s: done ? 'done' : 'progress', kills, target, time: round2(time) })
    if (done) this.completeBounty()
  }

  private completeBounty(): void {
    this.bounty = null
    this.shards += BOUNTY_CREDITS
    this.weapons.refill()
    this.audio.play('powerUp')
    this.events.onNotice?.(this.coop ? 'TAGLIA DI SQUADRA RISCOSSA' : 'TAGLIA RISCOSSA', `+${BOUNTY_CREDITS} crediti e munizioni piene${this.coop ? ' per tutta la squadra' : ''}.`, WAVE_EVENTS.bounty.color)
  }

  private notifyBountyFailed(): void {
    this.events.onNotice?.('TAGLIA SCADUTA', 'Tempo finito: nessuna ricompensa questa volta.', WAVE_EVENTS.bounty.color)
  }

  /** Client: stato della taglia di squadra ricevuto dall'host. */
  private applyRemoteBounty(message: Extract<CoopHostMessage, { t: 'bounty' }>): void {
    if (this.waveEvent !== 'bounty') return
    if (message.s === 'done') {
      if (this.bounty) this.completeBounty()
      return
    }
    if (message.s === 'failed') {
      if (this.bounty) {
        this.bounty = null
        this.notifyBountyFailed()
      }
      return
    }
    this.bounty = { kills: message.kills, target: message.target, time: message.time }
  }

  /** Zombie dorato abbattuto da un compagno: una quota dei crediti va anche agli altri. */
  private shareGoldenCredits(): void {
    this.shards += GOLDEN_TEAM_CREDITS
    this.events.onNotice?.('ZOMBIE DORATO ABBATTUTO', `Un compagno l’ha preso: +${GOLDEN_TEAM_CREDITS} crediti anche a te.`, WAVE_EVENTS['golden-zombie'].color)
  }

  /** Tre bonus sparsi attorno al giocatore, lontani abbastanza da doverli cercare. */
  private dropSupplies(): void {
    const ids = (Object.keys(POWER_UPS) as PowerUpId[]).sort(() => Math.random() - 0.5).slice(0, SUPPLY_DROP_COUNT)
    const limit = this.map.arenaLimit - 2
    ids.forEach((id, index) => {
      const angle = (index / ids.length) * Math.PI * 2 + Math.random() * 1.2
      const distance = 6 + Math.random() * Math.min(12, this.map.arenaLimit * 0.4)
      const point = new THREE.Vector3(
        THREE.MathUtils.clamp(this.player.x + Math.cos(angle) * distance, -limit, limit),
        0,
        THREE.MathUtils.clamp(this.player.z + Math.sin(angle) * distance, -limit, limit),
      )
      resolveBodyCollisions(point, 0.4, 1.8, this.obstacles)
      this.spawnPowerPickup(point, id)
    })
  }

  private dropGoldenLoot(position: THREE.Vector3, active: Set<PowerUpId>): void {
    for (let drop = 0; drop < GOLDEN_POWER_UPS; drop += 1) {
      const id = rollPowerUp('brute', Math.random, active, this.stats.luck)
      if (!id) return
      active.add(id)
      const offset = new THREE.Vector3((Math.random() - 0.5) * 2.5, 0, (Math.random() - 0.5) * 2.5)
      this.spawnPowerPickup(position.clone().add(offset), id)
    }
  }

  /** Reazione a catena: piccola esplosione che ferisce solo gli zombie vicini. */
  private chainBlast(source: Enemy, position: THREE.Vector3): void {
    if (this.chainCooldown > 0 || source.kind === 'bloater') return
    this.chainCooldown = CHAIN_BLAST_COOLDOWN
    this.effects.explosion(position.clone().setY(position.y + 0.8), CHAIN_BLAST_RADIUS, WAVE_EVENTS['chain-reaction'].color, position.y)
    this.audio.playAt('explosion', position, this.player, this.yaw)
    const damage = getChainBlastDamage(this.wave)
    for (const other of this.enemies) {
      if (other === source || other.health <= 0) continue
      if (other.body.position.distanceTo(position) > CHAIN_BLAST_RADIUS) continue
      other.health -= damage
      other.hitFlash = 0.12
      other.lastHitBy = source.lastHitBy
      this.recordHit(other, 'explosion', null, null, position)
    }
  }

  /** Raccoglie le luci della mappa corrente con la loro intensità di partenza. */
  private collectMapLights(): void {
    if (this.mapLightsGroup === this.mapContent.group) return
    this.mapLightsGroup = this.mapContent.group
    this.mapLights = []
    this.mapContent.group.traverse((object) => {
      if (object instanceof THREE.Light) this.mapLights.push({ light: object, base: object.intensity })
    })
    this.baseFogDensity = horrorThemeOf(this.map).fogDensity
    this.lightScale = 1
    this.fogScale = 1
  }

  /** Blackout: luci e nebbia cambiano gradualmente; solo intensità e densità, mai il numero di luci. */
  private updateEventLighting(delta: number): void {
    const light = this.waveMods.lightScale * this.runEffects.lightScale
    const fog = this.waveMods.fogScale * this.runEffects.fogScale
    if (Math.abs(this.lightScale - light) < 0.002 && Math.abs(this.fogScale - fog) < 0.002) return
    const blend = 1 - Math.exp(-delta * 1.6)
    const nextLight = Math.abs(this.lightScale - light) < 0.002 ? light : this.lightScale + (light - this.lightScale) * blend
    const nextFog = Math.abs(this.fogScale - fog) < 0.002 ? fog : this.fogScale + (fog - this.fogScale) * blend
    this.applyEventLighting(nextLight, nextFog)
  }

  private applyEventLighting(lightScale: number, fogScale: number): void {
    this.lightScale = lightScale
    this.fogScale = fogScale
    for (const entry of this.mapLights) entry.light.intensity = entry.base * lightScale
    if (this.scene.fog instanceof THREE.FogExp2 && this.baseFogDensity > 0) this.scene.fog.density = this.baseFogDensity * fogScale
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.resize)
    window.addEventListener('keydown', this.onPhysicalKeyDown)
    window.addEventListener('keyup', this.onPhysicalKeyUp)
    window.addEventListener('wheel', this.onWheel, { passive: true })
    window.addEventListener('blur', this.onBlur)
    window.addEventListener('mouseup', this.onMouseButtonUp)
    document.addEventListener('mousemove', this.onMouseMove)
    document.addEventListener('pointerlockchange', this.onPointerLockChange)
    this.renderer.domElement.addEventListener('mousedown', this.onMouseButtonDown)
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu)
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function toVec3(vector: THREE.Vector3): Vec3 {
  return [round2(vector.x), round2(vector.y), round2(vector.z)]
}

/** Bersaglio di uno zombie: un giocatore (null = locale) oppure una torretta. */
/** Opzioni della run scelte nel menu: carte e run del giorno (seme uguale per tutti). */
export interface RunOptions {
  modifiers?: RunModifierId[]
  daily?: { key: string; seed: number }
  /** Registrazioni già trovate: non ricompaiono sulla mappa. */
  foundLore?: readonly string[]
  mode?: GameMode
}

interface Victim {
  position: THREE.Vector3
  id: string | null
  turret?: { position: THREE.Vector3; damage: (amount: number) => void }
  /** Il generatore in avvio: gli zombie vicini lo attaccano. */
  generator?: boolean
}

/** Distanza (pesata) entro cui una torretta attira gli zombie più del giocatore. */
const TURRET_AGGRO_RANGE = 9
/** Secondi di caricamento visibile prima dello sputo acido. */
const SPITTER_WINDUP = 0.6

export interface RunSummary {
  weapons: { name: string; attachments: string[]; level: number }[]
  melee: string
  equipment: string[]
  upgrades: { name: string; description: string; icon: string; count: number }[]
  stats: { damage: number; fireRate: number; crit: number; armor: number; regen: number; shield: number; reload: number }
  slots: number
}

/** Aggiornamento della mappa d'ombra: 10 volte al secondo bastano per giocatori e porte in movimento. */
const SHADOW_REFRESH_SECONDS = 0.1

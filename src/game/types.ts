export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';
export type EndOutcome = 'none' | 'victory' | 'defeat';

export type CharacterClass = 'knight' | 'archer' | 'mage';
export type CoopMode = 'solo' | 'local_coop' | 'online_host' | 'online_guest';
export type UltimateKind = 'void_shriek' | 'crimson_barrage' | 'astral_singularity';

export type SlashDirection = 'left' | 'right' | 'up' | 'down';

export type CharmId =
  | 'soul_catcher'
  | 'mark_of_pride'
  | 'shaman_stone'
  | 'fragile_heart'
  | 'sprintmaster'
  | 'thorns_of_agony';

export interface CharmDef {
  id: CharmId;
  name: string;
  cost: number; // notch cost
  description: string;
  accent: string;
}

export interface ShopItemDef {
  id: string;
  name: string;
  description: string;
  price: number;
  kind: 'charm' | 'notch_upgrade';
  charmId?: CharmId;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Platform extends Rect {
  kind: 'stone' | 'pillar' | 'gate' | 'bridge' | 'moss' | 'breakable' | 'city';
  oneWay?: boolean;
  isCeiling?: boolean;
  gateId?: string;
  broken?: boolean;
}

export interface BoulderRamp {
  id: string;
  x1: number; // High end X (top of slope)
  y1: number; // High end Y (top surface)
  x2: number; // Low end X (bottom of slope)
  y2: number; // Low end Y (top surface, y2 > y1)
  thickness: number;
}

export interface BoulderPusherNpc {
  id: string;
  x: number; // Feet center X on dais
  y: number; // Dais surface Y
  facing: 1 | -1; // Direction he pushes boulders (-1 left, +1 right)
  cycleTimer: number;
  interval: number;
  state: 'idle' | 'windup' | 'push';
  stateTimer: number;
  boulderRadius: number;
  rampId: string;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlash: number;
  koTimer: number;
  hurtRecoil: number;
  geoDrop: number;
}

export interface RollingBoulder {
  id: string;
  x: number; // Center X
  y: number; // Center Y
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  grounded: boolean;
  onRamp: boolean;
  life: number;
  active: boolean;
}

export interface SpikeHazard extends Rect {
  orientation: 'up' | 'down' | 'left' | 'right';
  hazardKind?: 'spike' | 'acid';
}

export interface GrassBlade {
  x: number;
  y: number;
  height: number;
  lean: number;
  leanVel: number;
  cut: boolean;
  biome: 'slate' | 'greenpath';
}

export interface NpcEntity {
  id: string;
  name: string;
  role: 'dialogue' | 'shop';
  x: number;
  y: number; // ground surface y
  facing: 1 | -1;
  lines: string[];
  lineIndex: number;
}

export interface BenchProp {
  id: string;
  x: number;
  y: number; // ground surface y
  zoneId: string;
  label: string;
}

export interface SoulTotem {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  charges: number;
  maxCharges: number;
  hitFlash: number;
}

export interface GeoDeposit {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  geoReward: number;
  hitFlash: number;
  broken: boolean;
}

export type RelicKind = 'mask_shard' | 'sharpened_nail' | 'pure_nail' | 'mark_of_pride' | 'city_crest';

export interface RelicPickup {
  id: string;
  kind: RelicKind;
  x: number;
  y: number;
  name: string;
  description: string;
  collected: boolean;
  bobPhase: number;
}

export interface HangingLantern {
  x: number;
  y: number;
  chainLength: number;
  phase: number;
  radius: number;
  warmth: 'pale' | 'amber' | 'emerald';
}

export interface ZoneDef {
  id: string;
  name: string;
  subtitle: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  ambientTint: string;
  biome: 'dirtmouth' | 'crossroads' | 'greenpath' | 'city_of_tears';
}

export interface GeoCoin {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
  grounded: boolean;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
  dashing: boolean;
}

export interface CapeNode {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
}

export interface ActiveSlash {
  dir: SlashDirection;
  timer: number;
  duration: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hitIds: Set<string>;
  pogoTriggered: boolean;
  longNail: boolean;
  parity?: 1 | -1;
}

export interface SpellProjectile {
  id: string;
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  damage: number;
  life: number;
  maxLife: number;
  hitIds: Set<string>;
  empowered?: boolean;
  owner?: 1 | 2;
}

export interface ArrowProjectile {
  id: string;
  owner: 1 | 2;
  kind?: 'arrow' | 'arcane_bolt' | 'astral_orb';
  homing?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  damage: number;
  piercing: boolean;
  soulEmpowered: boolean;
  pureTier: boolean;
  life: number;
  maxLife: number;
  hitIds: Set<string>;
  trail: Array<{ x: number; y: number }>;
}

export interface ActiveUltimate {
  id: string;
  kind: UltimateKind;
  owner: 1 | 2;
  x: number;
  y: number;
  facing: 1 | -1;
  timer: number;
  duration: number;
  pulseTimer: number;
  waveCount: number;
  boltTargets: Array<{ x: number; y: number }>;
}

export interface Shockwave {
  id: string;
  x: number;
  y: number;
  vx: number;
  w: number;
  h: number;
  life: number;
  maxLife: number;
  friendly?: boolean;
  color?: string;
}

export interface FallingDebris {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  deflected: boolean;
  life: number;
  rotation: number;
  rotSpeed: number;
}

export interface SplatterMark {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
}

export interface ShadeEntity {
  active: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  heldGeo: number;
  hitFlash: number;
  zoneId: string;
  bobPhase: number;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  wallSlideDir: -1 | 0 | 1;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashBufferTimer: number;
  slashBufferTimer: number;
  // Dash (Mothwing Cloak)
  dashTimer: number;
  dashCooldown: number;
  canAirDash: boolean;
  dashDir: 1 | -1;
  // Monarch Wings (Double Jump) & Desolate Dive
  hasDoubleJump: boolean;
  canDoubleJump: boolean;
  hasDesolateDive: boolean;
  diving: boolean;
  diveTimer: number;
  // Nail attack
  slashCooldown: number;
  activeSlash: ActiveSlash | null;
  nailDamage: number;
  longNail: boolean;
  // Vitality & Soul
  masks: number;
  maxMasks: number;
  baseMaxMasks: number;
  soul: number; // 0..maxSoul
  maxSoul: number; // 99 normally, 66 when cracked by Shade
  vesselCracked: boolean;
  geo: number;
  invulnTimer: number;
  hurtKnockTimer: number;
  // Focus Heal
  focusing: boolean;
  focusTimer: number;
  // Charms & Progression
  unlockedCharms: CharmId[];
  equippedCharms: CharmId[];
  maxNotches: number;
  purchasedShopIds: string[];
  thornsTimer: number;
  // Sitting on bench
  restingBenchId: string | null;
  respawnX: number;
  respawnY: number;
  respawnBenchId: string;
  // Animation feel
  scaleX: number;
  scaleY: number;
  runDist: number;
  slashParity?: 1 | -1;
  blinkTimer?: number;
  capePoints: CapeNode[];
  afterimages: Afterimage[];
  // Run stats
  damageTaken: number;
  enemiesDefeated: number;
  relicsFound: number;
  deaths: number;
  // Character class, Archer kit & 2-player co-op state
  playerIndex: 1 | 2;
  characterClass: CharacterClass;
  bowAimDir: SlashDirection;
  bowRecoilTimer: number;
  bowDrawTimer: number;
  arrowCooldown: number;
  downed: boolean;
  downedTimer: number;
  reviveProgress: number;
  // Class-specific Ultimate gauge & bespoke activation state
  ultimateCharge: number;
  ultimateHoldTimer: number; // Knight: hold Attack [J] >= 0.52s then release
  ultimateDoubleTapTimer: number; // Mage: double-tap Spell [E] x2 within 0.42s
  ultimateActiveTimer: number;
  ultimateReadyFlash: number;
}

export type EnemyKind =
  | 'crawlid'
  | 'vengefly'
  | 'wandering_husk'
  | 'husk_guard'
  | 'mosskin'
  | 'squit'
  | 'sentry'
  | 'winged_sentry';

export type EnemyAIState = 'patrol' | 'idle' | 'telegraph' | 'attack' | 'recover' | 'ko';

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  spawnX: number;
  spawnY: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  geoDrop: number;
  aiState: EnemyAIState;
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  koTimer: number;
  patrolMinX: number;
  patrolMaxX: number;
  animPhase: number;
  alive: boolean;
  hazardCooldown?: number;
  attackVariant?: number;
}

export type BossAIState =
  | 'dormant'
  | 'intro'
  | 'idle'
  | 'leap_windup'
  | 'leap_air'
  | 'slam_windup'
  | 'slam_impact'
  | 'fury_windup'
  | 'fury_slams'
  | 'stagger_fall'
  | 'stagger_exposed'
  | 'stagger_recover'
  | 'defeated';

export interface FalseKnightBoss {
  id: string;
  active: boolean;
  engaged: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  phase: 1 | 2 | 3;
  armorHp: number;
  maxArmorHp: number;
  maggotHits: number;
  maggotHitsNeeded: number;
  totalHpDisplay: number;
  maxHpDisplay: number;
  aiState: BossAIState;
  stateTimer: number;
  furyCount: number;
  hitFlash: number;
  maggotFlash: number;
  maceAngle: number;
  scaleX: number;
  scaleY: number;
  arenaMinX: number;
  arenaMaxX: number;
  floorY: number;
}

export type SoulMasterAIState =
  | 'dormant'
  | 'intro'
  | 'hover'
  | 'teleport_out'
  | 'orb_cast'
  | 'dive_windup'
  | 'dive_slam'
  | 'dive_recover'
  | 'charge_windup'
  | 'charge_dash'
  | 'stagger'
  | 'defeated';

export interface SoulOrbProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  radius: number;
}

export interface SoulMasterBoss {
  id: string;
  active: boolean;
  engaged: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  aiState: SoulMasterAIState;
  stateTimer: number;
  hitFlash: number;
  hoverPhase: number;
  teleportAlpha: number;
  nextAction: 'orb' | 'dive' | 'charge';
  orbs: SoulOrbProjectile[];
  scaleX: number;
  scaleY: number;
  arenaMinX: number;
  arenaMaxX: number;
  floorY: number;
}

export type HornetAIState =
  | 'dormant'
  | 'intro'
  | 'idle'
  | 'lunge_windup'
  | 'lunge_dash'
  | 'needle_windup'
  | 'needle_throw'
  | 'air_jump'
  | 'air_dive_windup'
  | 'air_dive'
  | 'gossamer_windup'
  | 'gossamer_storm'
  | 'stagger'
  | 'defeated';

export interface HornetBoss {
  id: string;
  active: boolean;
  engaged: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  aiState: HornetAIState;
  stateTimer: number;
  hitFlash: number;
  needleOut: boolean;
  needleX: number;
  needleY: number;
  needleReturning: boolean;
  gossamerRadius: number;
  diveTargetVx: number;
  diveTargetVy: number;
  scaleX: number;
  scaleY: number;
  arenaMinX: number;
  arenaMaxX: number;
  floorY: number;
}

export type ParticleShape = 'dot' | 'spark' | 'shard' | 'smoke' | 'soul_wisp';

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  drag: number;
  glow?: boolean;
  shape?: ParticleShape;
  rotation?: number;
  rotSpeed?: number;
  homing?: boolean;
}

export type VfxKind =
  | 'hit_slash'
  | 'ring'
  | 'wing_burst'
  | 'dash_burst'
  | 'pogo_spark'
  | 'heal_pillar'
  | 'void_crack';

export interface VfxEffect {
  active: boolean;
  kind: VfxKind;
  x: number;
  y: number;
  angle: number;
  scale: number;
  color: string;
  secondaryColor: string;
  life: number;
  maxLife: number;
  dir: 1 | -1;
}

export interface ActiveDialogue {
  npcId: string;
  speaker: string;
  text: string;
}

export interface HudSnapshot {
  screen: GameScreenState;
  outcome: EndOutcome;
  masks: number;
  maxMasks: number;
  lastMaskEvent: 'none' | 'damage' | 'heal';
  maskEventSeq: number;
  soul: number;
  maxSoul: number;
  vesselCracked: boolean;
  geo: number;
  focusing: boolean;
  focusProgress: number;
  dashReady: boolean;
  longNail: boolean;
  nailUpgraded: boolean;
  pureNail: boolean;
  hasDoubleJump: boolean;
  hasDesolateDive: boolean;
  zoneId: string;
  zoneName: string;
  zoneSubtitle: string;
  zoneSeq: number;
  visitedZones: string[];
  discoveredBenches: string[];
  falseKnightDefeated: boolean;
  hornetDefeated: boolean;
  soulMasterDefeated: boolean;
  shadeActive: boolean;
  shadeX: number;
  shadeZoneId: string;
  shadeGeo: number;
  restingOnBench: boolean;
  unlockedCharms: CharmId[];
  equippedCharms: CharmId[];
  maxNotches: number;
  purchasedShopIds: string[];
  shopOpen: boolean;
  charmsOpen: boolean;
  mapOpen: boolean;
  dialogue: ActiveDialogue | null;
  gamepadConnected: boolean;
  promptText: string | null;
  toastTitle: string | null;
  toastBody: string | null;
  toastSeq: number;
  bossActive: boolean;
  bossName: string;
  bossHpRatio: number;
  bossPhase: number;
  bossStaggered: boolean;
  bossAccent: 'orange' | 'crimson' | 'soul';
  muted: boolean;
  elapsedSec: number;
  bestClearSec: number | null;
  damageTaken: number;
  enemiesDefeated: number;
  relicsFound: number;
  totalRelics: number;
  playerX: number;
  playerY: number;
  worldWidth: number;
  hasSavedGame: boolean;
  // Character & 2-Player Co-op state
  coopMode: CoopMode;
  p1Class: CharacterClass;
  p2Class: CharacterClass;
  // P1 Ultimate HUD state
  ultimateCharge: number;
  ultimateMax: number;
  ultimateReady: boolean;
  ultimateActive: boolean;
  ultimateChargingRatio: number;
  ultimateDoubleTapWindow: boolean;
  roomCode: string | null;
  onlineStatus: 'offline' | 'connecting' | 'waiting' | 'connected';
  p2: {
    active: boolean;
    characterClass: CharacterClass;
    masks: number;
    maxMasks: number;
    soul: number;
    maxSoul: number;
    focusing: boolean;
    dashReady: boolean;
    ultimateReady: boolean;
    downed: boolean;
    reviveProgress: number;
    x: number;
    y: number;
  } | null;
}

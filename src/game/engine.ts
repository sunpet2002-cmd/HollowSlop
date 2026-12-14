import { HallownestAudio } from './audio';
import { computeStereoPan, resolveFootstepSurface } from './audioProfiles';
import { GamepadController } from './gamepad';
import {
  cloneKeybinds,
  DEFAULT_KEYBINDS,
  loadKeybinds,
  saveKeybinds,
  type KeybindConfig,
} from './keybinds';
import { createLevelBlueprint, type LevelBlueprint } from './levelData';
import { CoopNetClient, type CoopWorldEventPacket, type RemotePlayerSyncPacket } from './netCoop';
import {
  PHYSICS,
  addCameraKick,
  addSoul,
  applyCapeWhip,
  applyEnemyHazardDamage,
  applyFalseKnightHit,
  applyJumpCut,
  applyPogoBounce,
  canTriggerDash,
  clamp,
  computeSlashHitbox,
  createActiveSlash,
  createCameraJuice,
  createCapeNodes,
  damageBoulderPusher,
  damp,
  getBoulderPusherRect,
  hasGroundSupport,
  moveAndCollide,
  rectsOverlap,
  resolveSlashDirection,
  startDash,
  stepBoulderPusher,
  stepCameraJuice,
  stepCapeCloth,
  stepFocusHeal,
  stepRollingBoulder,
  triggerCameraFlash,
  tryConsumeSpellSoul,
  type CameraJuiceState,
} from './physics';
import { HallownestRenderer } from './renderer';
import {
  computeCharmModifiers,
  parseBenchSave,
  purchaseShopItem,
  reclaimShade,
  serializeBenchSave,
  toggleCharmOnPlayer,
  triggerShadeDeath,
  type BenchSaveData,
} from './systems';
import type {
  ActiveDialogue,
  ActiveUltimate,
  ArrowProjectile,
  BoulderPusherNpc,
  CharacterClass,
  CharmId,
  CoopMode,
  EndOutcome,
  EnemyEntity,
  FallingDebris,
  GameScreenState,
  GeoCoin,
  HudSnapshot,
  NpcEntity,
  Particle,
  ParticleShape,
  Platform,
  PlayerState,
  RollingBoulder,
  ShadeEntity,
  Shockwave,
  SlashDirection,
  SpellProjectile,
  SplatterMark,
  UltimateKind,
  VfxEffect,
  VfxKind,
} from './types';
import {
  KNIGHT_HOLD_THRESHOLD,
  ULTIMATE_DEFS,
  addUltimateCharge,
  getUltimateMax,
  isUltimateReady,
  stepUltimateActivation,
  type UltimateChargeEvent,
} from './ultimates';

interface PlayerFrameInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  focusHeld: boolean;
  jumpPressed: boolean;
  jumpReleased: boolean;
  slashPressed: boolean;
  attackHeld: boolean;
  attackReleased: boolean;
  dashPressed: boolean;
  spellPressed: boolean;
  spellTapCount: number;
  interactPressed: boolean;
}

const MAX_PARTICLES = 400;
const MAX_VFX = 48;
const MAX_COINS = 90;
const MAX_SPLATTERS = 48;
const BEST_TIME_KEY = 'hk_hallownest_best_clear_sec';
const SAVE_STORAGE_KEY = 'hk_hallownest_bench_save_v1';

export class HallownestEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new HallownestRenderer();
  private audio = new HallownestAudio();
  private gamepad = new GamepadController(0);
  private gamepad2 = new GamepadController(1);
  private netCoop!: CoopNetClient;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private level!: LevelBlueprint;
  private player!: PlayerState;
  private player2: PlayerState | null = null;
  private shade!: ShadeEntity;
  private screen: GameScreenState = 'title';
  private outcome: EndOutcome = 'none';

  // Character selection & 2P Co-op state
  private coopMode: CoopMode = 'solo';
  private p1Class: CharacterClass = 'knight';
  private p2Class: CharacterClass = 'archer';
  private roomCode: string | null = null;
  private onlineStatus: 'offline' | 'connecting' | 'waiting' | 'connected' = 'offline';
  private remoteTarget: { x: number; y: number } | null = null;
  private coopZoom = 1;

  private rafId: number | null = null;
  private lastTs = 0;
  private time = 0;
  private elapsedSec = 0;
  private bestClearSec: number | null = null;
  private hitstopTimer = 0;
  private cameraJuice: CameraJuiceState = createCameraJuice();
  private shadeRespawnBeatTimer = 0;
  private victoryBeatTimer = 0;
  private footstepDistAccum = 0;
  private footstepDistAccumP2 = 0;
  private skidCooldown = 0;
  private capeTrailTimer = 0;

  private camX = 0;
  private camY = 0;
  private viewW = 1280;
  private viewH = 720;

  private bossGateClosed = false;
  private bossGateRect: Platform = { x: 3752, y: 400, w: 36, h: 220, kind: 'gate' };
  private eastSealClosed = true;
  private eastSealRect: Platform = { x: 4618, y: 400, w: 36, h: 220, kind: 'gate' };
  private hornetGateClosed = false;
  private hornetGateRect: Platform = { x: 5948, y: 400, w: 36, h: 220, kind: 'gate' };
  private citySealClosed = true;
  private citySealRect: Platform = { x: 6896, y: 400, w: 42, h: 220, kind: 'gate' };
  private soulMasterGateClosed = false;
  private soulMasterGateRect: Platform = { x: 9106, y: 400, w: 42, h: 220, kind: 'gate' };

  private falseKnightDefeated = false;
  private hornetDefeated = false;
  private soulMasterDefeated = false;

  private arrows: ArrowProjectile[] = [];
  private spells: SpellProjectile[] = [];
  private ultimates: ActiveUltimate[] = [];
  private ultimateSeq = 0;
  private shockwaves: Shockwave[] = [];
  private debris: FallingDebris[] = [];
  private boulders: RollingBoulder[] = [];
  private boulderSeq = 0;
  private splatters: SplatterMark[] = [];
  private coins: GeoCoin[] = [];
  private coinCursor = 0;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private vfxEffects: VfxEffect[] = [];
  private vfxCursor = 0;
  private ambientSpores: Array<{ x: number; y: number; r: number; speed: number; phase: number; depth: number }> = [];

  private get trauma(): number {
    return this.cameraJuice.trauma;
  }

  private set trauma(v: number) {
    this.cameraJuice.trauma = clamp(v, 0, 1);
  }

  // Overlays & NPC state
  private shopOpen = false;
  private charmsOpen = false;
  private mapOpen = false;
  private dialogue: ActiveDialogue | null = null;
  private visitedZones = new Set<string>(['dirtmouth_pass']);
  private discoveredBenches = new Set<string>(['bench_dirtmouth']);
  private gamepadConnected = false;
  private hasSavedGame = false;

  // Unified input hub (P1 + P2 split when local_coop is active)
  private keybinds: KeybindConfig = loadKeybinds();
  private rebindingActive = false;
  private keysHeld = new Set<string>();
  private mouseLeftHeld = false;
  private jumpJustPressed = false;
  private jumpJustReleased = false;
  private slashJustPressed = false;
  private slashJustReleased = false;
  private dashJustPressed = false;
  private spellJustPressed = false;
  private spellTapCount = 0;
  private interactJustPressed = false;
  private p2JumpJustPressed = false;
  private p2JumpJustReleased = false;
  private p2SlashJustPressed = false;
  private p2SlashJustReleased = false;
  private p2DashJustPressed = false;
  private p2SpellJustPressed = false;
  private p2SpellTapCount = 0;
  private p2InteractJustPressed = false;
  private attackTokenBudget = 3;

  // Discrete HUD event tracking
  private currentZoneId = 'dirtmouth_pass';
  private currentBiome: 'dirtmouth' | 'crossroads' | 'greenpath' | 'city_of_tears' = 'dirtmouth';
  private zoneName = 'Passe de Dirtmouth';
  private zoneSubtitle = 'Aux portes du royaume endormi';
  private zoneSeq = 0;
  private lastMaskEvent: 'none' | 'damage' | 'heal' = 'none';
  private maskEventSeq = 0;
  private toastTitle: string | null = null;
  private toastBody: string | null = null;
  private toastTimer = 0;
  private toastSeq = 0;
  private hudEmitAccum = 0;
  private lastHudKey = '';
  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;

    try {
      const saved = window.localStorage.getItem(BEST_TIME_KEY);
      if (saved) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed > 0) this.bestClearSec = parsed;
      }
      this.hasSavedGame = parseBenchSave(window.localStorage.getItem(SAVE_STORAGE_KEY)) !== null;
    } catch {
      // ignore storage errors
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        color: '#ffffff',
        alpha: 1,
        life: 0,
        maxLife: 0.5,
        gravity: 0,
        drag: 0.96,
        shape: 'dot',
        rotation: 0,
        rotSpeed: 0,
        homing: false,
      });
    }
    for (let i = 0; i < MAX_VFX; i++) {
      this.vfxEffects.push({
        active: false,
        kind: 'ring',
        x: 0,
        y: 0,
        angle: 0,
        scale: 1,
        color: '#ffffff',
        secondaryColor: '#a6ccf0',
        life: 0,
        maxLife: 0.25,
        dir: 1,
      });
    }
    for (let i = 0; i < MAX_COINS; i++) {
      this.coins.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        value: 2,
        life: 0,
        grounded: false,
      });
    }
    for (let i = 0; i < 62; i++) {
      this.ambientSpores.push({
        x: (i * 197.3) % 1800,
        y: (i * 113.7) % 900,
        r: 1.1 + (i % 4) * 0.65,
        speed: 8 + (i % 5) * 4.5,
        phase: i * 0.77,
        depth: (i % 10) / 10,
      });
    }

    this.netCoop = new CoopNetClient({
      onStatusChange: (status, code) => {
        this.onlineStatus = status;
        this.roomCode = code;
        this.emitHud(true);
      },
      onPeerJoined: (peerClass, role, code) => {
        this.p2Class = peerClass;
        this.coopMode = role === 'host' ? 'online_host' : 'online_guest';
        this.roomCode = code;
        this.onlineStatus = 'connected';
        if (this.screen === 'title') {
          this.resetWorld('playing');
          this.zoneSeq++;
        }
        const p2x = this.player.x - 42;
        const p2y = this.player.y;
        this.player2 = this.createPlayerState(2, peerClass, p2x, p2y, null);
        this.syncP2Progression();
        this.remoteTarget = { x: p2x, y: p2y };
        this.showToast(
          'Allié connecté !',
          `${peerClass === 'archer' ? "L'Archère de Soie" : 'Le Chevalier'} rejoint votre quête (Salle ${code}).`
        );
        this.spawnParticleBurst(p2x + 14, p2y + 22, 22, '#ffd8e8', 180, 0.55);
        this.emitHud(true);
      },
      onPeerLeft: () => {
        this.player2 = null;
        this.remoteTarget = null;
        this.showToast('Allié déconnecté', 'Votre compagnon a quitté la salle.');
        this.emitHud(true);
      },
      onRemoteSync: (pkt: RemotePlayerSyncPacket) => {
        this.applyRemotePlayerSync(pkt);
      },
      onWorldEvent: (evt: CoopWorldEventPacket) => {
        this.applyRemoteWorldEvent(evt);
      },
      onError: (message: string) => {
        this.showToast('Salle en ligne', message);
        this.emitHud(true);
      },
    });

    this.resetWorld('title');
    this.bindEvents();
    this.handleResize();
    this.emitHud(true);
    this.startLoop();
  }

  private createPlayerState(
    playerIndex: 1 | 2,
    characterClass: CharacterClass,
    x: number,
    y: number,
    restingBenchId: string | null
  ): PlayerState {
    return {
      x,
      y,
      w: 28,
      h: 44,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      wallSlideDir: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      dashBufferTimer: 0,
      slashBufferTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      canAirDash: true,
      dashDir: 1,
      hasDoubleJump: true,
      canDoubleJump: true,
      hasDesolateDive: false,
      diving: false,
      diveTimer: 0,
      slashCooldown: 0,
      activeSlash: null,
      nailDamage: PHYSICS.BASE_NAIL_DAMAGE,
      longNail: false,
      masks: 5,
      maxMasks: 5,
      baseMaxMasks: 5,
      soul: 33,
      maxSoul: PHYSICS.MAX_SOUL,
      vesselCracked: false,
      geo: 30,
      invulnTimer: 0,
      hurtKnockTimer: 0,
      focusing: false,
      focusTimer: 0,
      unlockedCharms: ['soul_catcher'],
      equippedCharms: ['soul_catcher'],
      maxNotches: 4,
      purchasedShopIds: [],
      thornsTimer: 0,
      restingBenchId,
      respawnX: this.level.spawnX,
      respawnY: this.level.spawnY,
      respawnBenchId: this.level.benches[0].id,
      scaleX: 1,
      scaleY: 1,
      runDist: 0,
      slashParity: 1,
      blinkTimer: 2.8,
      capePoints: createCapeNodes(x + 14, y + 20, 8, 1),
      afterimages: [],
      damageTaken: 0,
      enemiesDefeated: 0,
      relicsFound: 0,
      deaths: 0,
      playerIndex,
      characterClass,
      bowAimDir: 'right',
      bowRecoilTimer: 0,
      bowDrawTimer: 0,
      arrowCooldown: 0,
      downed: false,
      downedTimer: 0,
      reviveProgress: 0,
      ultimateCharge: 0,
      ultimateHoldTimer: 0,
      ultimateDoubleTapTimer: 0,
      ultimateActiveTimer: 0,
      ultimateReadyFlash: 0,
    };
  }

  private syncP2Progression(): void {
    const p2 = this.player2;
    if (!p2) return;
    const p1 = this.player;
    p2.nailDamage = p1.nailDamage;
    p2.longNail = p1.longNail;
    p2.hasDoubleJump = p1.hasDoubleJump;
    p2.hasDesolateDive = p1.hasDesolateDive;
    p2.baseMaxMasks = p1.baseMaxMasks;
    p2.maxMasks = p1.maxMasks;
    p2.masks = Math.min(p2.masks, p2.maxMasks);
    p2.equippedCharms = [...p1.equippedCharms];
    p2.unlockedCharms = [...p1.unlockedCharms];
    p2.respawnX = p1.respawnX;
    p2.respawnY = p1.respawnY;
    p2.respawnBenchId = p1.respawnBenchId;
  }

  private resetWorld(targetScreen: GameScreenState): void {
    this.level = createLevelBlueprint();
    const startResting = targetScreen === 'title';
    const sx = startResting ? this.level.benches[0].x - 14 : this.level.spawnX;
    const sy = this.level.spawnY;

    this.player = this.createPlayerState(
      1,
      this.p1Class,
      sx,
      sy,
      startResting ? this.level.benches[0].id : null
    );

    if (this.coopMode === 'local_coop' && targetScreen === 'playing') {
      this.player2 = this.createPlayerState(2, this.p2Class, Math.max(80, sx - 44), sy, null);
    } else if (
      (this.coopMode === 'online_host' || this.coopMode === 'online_guest') &&
      this.onlineStatus === 'connected' &&
      targetScreen === 'playing'
    ) {
      this.player2 = this.createPlayerState(2, this.p2Class, Math.max(80, sx - 44), sy, null);
    } else {
      this.player2 = null;
    }
    this.remoteTarget = null;
    this.coopZoom = 1;

    this.shade = {
      active: false,
      x: 0,
      y: 0,
      w: 32,
      h: 46,
      vx: 0,
      vy: 0,
      hp: 30,
      maxHp: 30,
      heldGeo: 0,
      hitFlash: 0,
      zoneId: 'dirtmouth_pass',
      bobPhase: 0,
    };

    this.screen = targetScreen;
    this.outcome = 'none';
    this.elapsedSec = 0;
    this.hitstopTimer = 0;
    this.cameraJuice = createCameraJuice();
    this.footstepDistAccum = 0;
    this.skidCooldown = 0;
    this.capeTrailTimer = 0;
    this.shadeRespawnBeatTimer = 0;
    this.victoryBeatTimer = 0;
    this.bossGateClosed = false;
    this.eastSealClosed = true;
    this.hornetGateClosed = false;
    this.citySealClosed = true;
    this.soulMasterGateClosed = false;
    this.falseKnightDefeated = false;
    this.hornetDefeated = false;
    this.soulMasterDefeated = false;
    this.shopOpen = false;
    this.charmsOpen = false;
    this.mapOpen = false;
    this.dialogue = null;
    this.visitedZones = new Set<string>(['dirtmouth_pass']);
    this.discoveredBenches = new Set<string>(['bench_dirtmouth']);

    this.arrows = [];
    this.spells = [];
    this.ultimates = [];
    this.shockwaves = [];
    this.debris = [];
    this.boulders = [];
    this.seedInitialBoulders();
    this.splatters = [];
    this.coins.forEach((c) => {
      c.active = false;
    });
    this.particles.forEach((pt) => {
      pt.active = false;
    });
    this.vfxEffects.forEach((fx) => {
      fx.active = false;
    });

    this.currentZoneId = this.level.zones[0].id;
    this.currentBiome = 'dirtmouth';
    this.zoneName = this.level.zones[0].name;
    this.zoneSubtitle = this.level.zones[0].subtitle;
    this.toastTitle = null;
    this.toastBody = null;
    this.toastTimer = 0;
    this.audio.setTheme('dirtmouth');
    this.audio.setPaused(false);
    this.clearInputs();

    this.camX = clamp(this.player.x - this.viewW * 0.28, 0, Math.max(0, this.level.worldWidth - this.viewW));
    this.camY = clamp(this.player.y - this.viewH * 0.68, 0, Math.max(0, this.level.worldHeight - this.viewH));
    this.syncBodyState();
  }

  private syncBodyState(): void {
    document.body.dataset.state = this.screen;
  }

  public setCharacterSelection(p1Class: CharacterClass, p2Class?: CharacterClass): void {
    this.p1Class = p1Class;
    if (p2Class) this.p2Class = p2Class;
    if (this.screen === 'title' && this.player) {
      this.player.characterClass = p1Class;
    }
    this.emitHud(true);
  }

  public startSolo(p1Class?: CharacterClass): void {
    if (p1Class) this.p1Class = p1Class;
    this.netCoop.disconnect();
    this.coopMode = 'solo';
    this.roomCode = null;
    this.onlineStatus = 'offline';
    this.startGame();
  }

  public startLocalCoop(p1Class?: CharacterClass, p2Class?: CharacterClass): void {
    if (p1Class) this.p1Class = p1Class;
    if (p2Class) this.p2Class = p2Class;
    this.netCoop.disconnect();
    this.coopMode = 'local_coop';
    this.roomCode = null;
    this.onlineStatus = 'offline';
    this.audio.unlock();
    this.resetWorld('playing');
    this.zoneSeq++;
    this.showToast(
      'Coop 2 Joueurs Active !',
      'J1 : Q/D/Z + Espace + J · J2 : Flèches + MajD + Entrée (ou 2 Manettes)'
    );
    this.emitHud(true);
  }

  public createOnlineRoom(p1Class?: CharacterClass): void {
    if (p1Class) this.p1Class = p1Class;
    this.audio.unlock();
    this.coopMode = 'online_host';
    this.resetWorld('playing');
    this.zoneSeq++;
    this.netCoop.createRoom(this.p1Class);
    this.emitHud(true);
  }

  public joinOnlineRoom(code: string, p1Class?: CharacterClass): void {
    if (p1Class) this.p1Class = p1Class;
    this.audio.unlock();
    this.coopMode = 'online_guest';
    this.netCoop.joinRoom(code, this.p1Class);
    this.emitHud(true);
  }

  public leaveOnlineRoom(): void {
    this.netCoop.disconnect();
    this.coopMode = 'solo';
    this.player2 = null;
    this.remoteTarget = null;
    this.roomCode = null;
    this.onlineStatus = 'offline';
    this.emitHud(true);
  }

  public startGame(): void {
    this.audio.unlock();
    this.clearInputs();
    if (this.screen === 'title') {
      this.player.characterClass = this.p1Class;
      this.player.restingBenchId = null;
      this.player.x = this.level.spawnX;
      this.player.y = this.level.spawnY;
      this.player.scaleX = 0.88;
      this.player.scaleY = 1.14;
      if (this.coopMode === 'local_coop') {
        this.player2 = this.createPlayerState(
          2,
          this.p2Class,
          Math.max(80, this.level.spawnX - 44),
          this.level.spawnY,
          null
        );
      }
      this.screen = 'playing';
      this.zoneSeq++;
      this.syncBodyState();
      this.spawnParticleBurst(this.player.x + 14, this.player.y + 34, 14, '#e6f2ff', 140, 0.55);
      this.emitHud(true);
      return;
    }

    this.resetWorld('playing');
    this.zoneSeq++;
    this.emitHud(true);
  }

  public continueAfterVictory(): void {
    if (this.screen === 'gameover' && this.outcome === 'victory') {
      this.screen = 'playing';
      this.outcome = 'none';
      this.syncBodyState();
      this.clearInputs();
      this.emitHud(true);
    }
  }

  private saveProgress(): void {
    const p = this.player;
    const payload: BenchSaveData = {
      version: 1,
      benchId: p.respawnBenchId,
      respawnX: Math.round(p.respawnX),
      respawnY: Math.round(p.respawnY),
      geo: Math.round(p.geo),
      baseMaxMasks: p.baseMaxMasks,
      nailDamage: p.nailDamage,
      hasDoubleJump: p.hasDoubleJump,
      hasDesolateDive: p.hasDesolateDive,
      unlockedCharms: [...p.unlockedCharms],
      equippedCharms: [...p.equippedCharms],
      maxNotches: p.maxNotches,
      purchasedShopIds: [...p.purchasedShopIds],
      collectedRelicIds: this.level.relics.filter((r) => r.collected).map((r) => r.id),
      visitedZones: Array.from(this.visitedZones),
      discoveredBenches: Array.from(this.discoveredBenches),
      falseKnightDefeated: this.falseKnightDefeated,
      hornetDefeated: this.hornetDefeated,
      soulMasterDefeated: this.soulMasterDefeated,
      elapsedSec: Math.round(this.elapsedSec),
      enemiesDefeated: p.enemiesDefeated,
      damageTaken: p.damageTaken,
      deaths: p.deaths,
    };
    try {
      window.localStorage.setItem(SAVE_STORAGE_KEY, serializeBenchSave(payload));
      this.hasSavedGame = true;
    } catch {
      // ignore storage quota errors
    }
  }

  public continueSavedGame(): void {
    this.audio.unlock();
    let loaded: BenchSaveData | null = null;
    try {
      loaded = parseBenchSave(window.localStorage.getItem(SAVE_STORAGE_KEY));
    } catch {
      loaded = null;
    }
    if (!loaded) {
      this.startGame();
      return;
    }

    this.resetWorld('playing');
    const p = this.player;
    const bench = this.level.benches.find((b) => b.id === loaded!.benchId) ?? this.level.benches[0];
    p.x = loaded.respawnX;
    p.y = loaded.respawnY;
    p.respawnX = loaded.respawnX;
    p.respawnY = loaded.respawnY;
    p.respawnBenchId = bench.id;
    p.restingBenchId = null;
    p.geo = loaded.geo;
    p.baseMaxMasks = loaded.baseMaxMasks;
    p.nailDamage = loaded.nailDamage;
    p.hasDoubleJump = loaded.hasDoubleJump;
    p.hasDesolateDive = loaded.hasDesolateDive;
    p.unlockedCharms = [...loaded.unlockedCharms];
    p.equippedCharms = [...loaded.equippedCharms];
    p.maxNotches = loaded.maxNotches;
    p.purchasedShopIds = [...loaded.purchasedShopIds];
    p.enemiesDefeated = loaded.enemiesDefeated;
    p.damageTaken = loaded.damageTaken;
    p.deaths = loaded.deaths;
    this.elapsedSec = loaded.elapsedSec;

    const mods = computeCharmModifiers(p.equippedCharms);
    p.longNail = mods.longNail;
    p.maxMasks = p.baseMaxMasks + mods.bonusMasks;
    p.masks = p.maxMasks;
    this.syncP2Progression();

    const collectedSet = new Set(loaded.collectedRelicIds);
    let relicsCount = 0;
    for (let i = 0; i < this.level.relics.length; i++) {
      const r = this.level.relics[i];
      if (collectedSet.has(r.id)) {
        r.collected = true;
        relicsCount++;
      }
    }
    p.relicsFound = relicsCount;

    this.visitedZones = new Set(loaded.visitedZones.length > 0 ? loaded.visitedZones : ['dirtmouth_pass']);
    this.discoveredBenches = new Set(
      loaded.discoveredBenches.length > 0 ? loaded.discoveredBenches : ['bench_dirtmouth']
    );
    this.falseKnightDefeated = loaded.falseKnightDefeated;
    this.hornetDefeated = loaded.hornetDefeated;
    this.soulMasterDefeated = Boolean(loaded.soulMasterDefeated);
    if (this.falseKnightDefeated) {
      this.eastSealClosed = false;
      this.level.boss.active = true;
      this.level.boss.aiState = 'defeated';
      this.level.boss.y = this.level.boss.floorY - this.level.boss.h;
    }
    if (this.hornetDefeated) {
      this.citySealClosed = false;
      this.level.hornet.active = true;
      this.level.hornet.aiState = 'defeated';
      this.level.hornet.y = this.level.hornet.floorY - this.level.hornet.h;
    }
    if (this.soulMasterDefeated) {
      this.soulMasterGateClosed = false;
      this.level.soulMaster.active = true;
      this.level.soulMaster.aiState = 'defeated';
      this.level.soulMaster.y = this.level.soulMaster.floorY - this.level.soulMaster.h;
      this.level.soulMaster.teleportAlpha = 1;
    }

    p.capePoints = createCapeNodes(p.x + 14, p.y + 20, 8, p.facing);
    this.camX = clamp(p.x - this.viewW * 0.45, 0, Math.max(0, this.level.worldWidth - this.viewW));
    this.camY = clamp(p.y - this.viewH * 0.65, 0, Math.max(0, this.level.worldHeight - this.viewH));
    this.updateZone();
    this.zoneSeq++;
    this.showToast('Partie chargée', `${bench.label} · Progression restaurée`);
    this.emitHud(true);
  }

  public restartGame(): void {
    this.audio.unlock();
    try {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
      this.hasSavedGame = false;
    } catch {
      // ignore storage errors
    }
    this.resetWorld('playing');
    this.zoneSeq++;
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.netCoop.disconnect();
    this.coopMode = 'solo';
    this.roomCode = null;
    this.onlineStatus = 'offline';
    this.resetWorld('title');
    this.emitHud(true);
  }

  public previewTeleport(
    x: number,
    y: number,
    upgraded = false,
    p1Class?: CharacterClass,
    coop = false,
    p2Class?: CharacterClass,
    defeatedBoss = false,
    chargeUltimate = false
  ): void {
    if (p1Class) this.p1Class = p1Class;
    if (p2Class) this.p2Class = p2Class;
    if (coop) {
      this.coopMode = 'local_coop';
      this.resetWorld('playing');
    } else {
      this.coopMode = 'solo';
      this.startGame();
      this.player.characterClass = this.p1Class;
    }
    const p = this.player;
    p.x = clamp(x, 60, this.level.worldWidth - 100);
    p.y = clamp(y, -1240, this.level.worldHeight - 120);
    p.vx = 0;
    p.vy = 0;
    p.restingBenchId = null;
    if (upgraded) {
      p.nailDamage = 26;
      p.longNail = true;
      p.hasDoubleJump = true;
      p.canDoubleJump = true;
      p.hasDesolateDive = true;
      p.soul = p.maxSoul;
      p.geo = Math.max(p.geo, 420);
      if (!p.unlockedCharms.includes('mark_of_pride')) p.unlockedCharms.push('mark_of_pride');
      if (!p.equippedCharms.includes('mark_of_pride')) p.equippedCharms.push('mark_of_pride');
      this.eastSealClosed = false;
      this.citySealClosed = false;
      if (x > 4700) this.falseKnightDefeated = true;
      if (x > 6900) this.hornetDefeated = true;
    }
    if (chargeUltimate) {
      p.ultimateCharge = getUltimateMax(p.characterClass);
      p.ultimateReadyFlash = 0.6;
    }
    if (defeatedBoss) {
      this.falseKnightDefeated = true;
      this.level.boss.active = true;
      this.level.boss.aiState = 'defeated';
      this.level.boss.x = 4240;
      this.level.boss.y = this.level.boss.floorY - this.level.boss.h;
      this.hornetDefeated = true;
      this.level.hornet.active = true;
      this.level.hornet.aiState = 'defeated';
      this.level.hornet.x = 6480;
      this.level.hornet.y = this.level.hornet.floorY - this.level.hornet.h;
      this.soulMasterDefeated = true;
      this.level.soulMaster.active = true;
      this.level.soulMaster.aiState = 'defeated';
      this.level.soulMaster.x = 9880;
      this.level.soulMaster.y = this.level.soulMaster.floorY - this.level.soulMaster.h;
      this.level.soulMaster.teleportAlpha = 1;
    }
    p.capePoints = createCapeNodes(p.x + p.w * 0.5, p.y + 20, 8, p.facing);
    if (this.player2) {
      this.player2.x = clamp(p.x - 56, 60, this.level.worldWidth - 100);
      this.player2.y = p.y;
      this.player2.vx = 0;
      this.player2.vy = 0;
      this.player2.facing = 1;
      if (chargeUltimate) {
        this.player2.ultimateCharge = getUltimateMax(this.player2.characterClass);
      }
      this.player2.soul = this.player2.maxSoul;
      this.syncP2Progression();
      this.player2.capePoints = createCapeNodes(this.player2.x + 14, this.player2.y + 20, 8, 1);
    }
    this.updateZone();
    const inShaft = p.x >= 1140 && p.x <= 2380 && p.y < 240;
    const minCamY = inShaft ? -1340 : 0;
    this.camX = clamp(p.x - this.viewW * 0.45, 0, Math.max(0, this.level.worldWidth - this.viewW));
    this.camY = clamp(p.y - this.viewH * 0.56, minCamY, Math.max(0, this.level.worldHeight - this.viewH));
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.shopOpen || this.charmsOpen || this.mapOpen || this.dialogue) {
      this.closeSubOverlays();
      return;
    }
    if (this.screen === 'playing') {
      this.screen = 'paused';
      this.clearInputs();
      this.audio.setPaused(true);
      this.syncBodyState();
      this.emitHud(true);
    } else if (this.screen === 'paused') {
      this.screen = 'playing';
      this.clearInputs();
      this.audio.setPaused(false);
      this.syncBodyState();
      this.emitHud(true);
    }
  }

  public toggleMap(): void {
    if (this.screen !== 'playing') return;
    this.shopOpen = false;
    this.charmsOpen = false;
    this.dialogue = null;
    this.mapOpen = !this.mapOpen;
    this.clearInputs();
    this.emitHud(true);
  }

  public openCharmsModal(): void {
    if (this.screen !== 'playing' || this.player.restingBenchId === null) return;
    this.mapOpen = false;
    this.shopOpen = false;
    this.dialogue = null;
    this.charmsOpen = true;
    this.clearInputs();
    this.emitHud(true);
  }

  public closeSubOverlays(): void {
    this.shopOpen = false;
    this.charmsOpen = false;
    this.mapOpen = false;
    this.dialogue = null;
    this.clearInputs();
    this.emitHud(true);
  }

  public handleToggleCharm(charmId: CharmId): void {
    if (this.player.restingBenchId === null) return;
    const res = toggleCharmOnPlayer(this.player, charmId);
    if (res.changed) {
      this.syncP2Progression();
      this.audio.playGeoPickup();
      this.saveProgress();
      this.emitHud(true);
    } else if (res.reason === 'not_enough_notches') {
      this.audio.playArmorClang();
    }
  }

  public handleBuyShopItem(itemId: string): void {
    const res = purchaseShopItem(this.player, itemId);
    if (res.ok && res.item) {
      this.syncP2Progression();
      this.audio.playFocusHeal();
      this.saveProgress();
      this.showToast(res.item.name, 'Acheté ! Reposez-vous sur un banc pour l’équiper.');
      this.emitHud(true);
    } else {
      this.audio.playArmorClang();
    }
  }

  public advanceDialogue(): void {
    if (!this.dialogue) return;
    const npc = this.level.npcs.find((n) => n.id === this.dialogue!.npcId);
    if (!npc) {
      this.dialogue = null;
      this.emitHud(true);
      return;
    }
    npc.lineIndex = (npc.lineIndex + 1) % npc.lines.length;
    if (npc.lineIndex === 0) {
      this.dialogue = null;
    } else {
      this.dialogue = { npcId: npc.id, speaker: npc.name, text: npc.lines[npc.lineIndex] };
    }
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud(true);
  }

  public getKeybinds(): KeybindConfig {
    return cloneKeybinds(this.keybinds);
  }

  public setKeybinds(cfg: KeybindConfig): void {
    this.keybinds = cloneKeybinds(cfg);
    saveKeybinds(this.keybinds);
    this.clearInputs();
    this.emitHud(true);
  }

  public resetKeybinds(): KeybindConfig {
    this.keybinds = cloneKeybinds(DEFAULT_KEYBINDS);
    saveKeybinds(this.keybinds);
    this.clearInputs();
    this.emitHud(true);
    return cloneKeybinds(this.keybinds);
  }

  public setRebinding(active: boolean): void {
    this.rebindingActive = active;
    if (active) {
      this.clearInputs();
    }
  }

  private isSubOverlayOpen(): boolean {
    return this.shopOpen || this.charmsOpen || this.mapOpen || this.dialogue !== null;
  }

  private clearInputs(): void {
    this.keysHeld.clear();
    this.mouseLeftHeld = false;
    this.jumpJustPressed = false;
    this.jumpJustReleased = false;
    this.slashJustPressed = false;
    this.slashJustReleased = false;
    this.dashJustPressed = false;
    this.spellJustPressed = false;
    this.spellTapCount = 0;
    this.interactJustPressed = false;
    this.p2JumpJustPressed = false;
    this.p2JumpJustReleased = false;
    this.p2SlashJustPressed = false;
    this.p2SlashJustReleased = false;
    this.p2DashJustPressed = false;
    this.p2SpellJustPressed = false;
    this.p2SpellTapCount = 0;
    this.p2InteractJustPressed = false;
  }

  private handleResize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width || window.innerWidth));
    const cssH = Math.max(240, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Closer Hollow Knight framing (~560 world units tall so Knight, NPCs & bosses have strong presence)
    const worldScale = clamp(cssH / 560, 1.0, 1.85);
    this.viewW = Math.max(320, Math.round(cssW / worldScale));
    this.viewH = Math.max(240, Math.round(cssH / worldScale));
    if (this.canvas.width !== Math.round(cssW * dpr) || this.canvas.height !== Math.round(cssH * dpr)) {
      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);
    }
    this.ctx.setTransform(dpr * worldScale, 0, 0, dpr * worldScale, 0, 0);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.rebindingActive) return;

    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    const code = e.code;
    const kb = this.keybinds;

    if (
      code === 'Space' ||
      code === 'Tab' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === kb.map
    ) {
      e.preventDefault();
    }

    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (this.screen === 'title') {
      if ((code === 'Enter' || code === 'Space') && !e.repeat) {
        this.startGame();
      }
      return;
    }

    if (code === kb.map && !e.repeat && this.screen === 'playing') {
      this.toggleMap();
      return;
    }

    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (this.screen === 'playing' || this.screen === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.screen !== 'playing') return;

    // Handle active dialogue / bench charms modal keys
    if (this.dialogue) {
      if (
        (code === 'Space' || code === 'Enter' || code === 'ArrowUp' || code === kb.p1.up || code === kb.p1.jump) &&
        !e.repeat
      ) {
        this.advanceDialogue();
      }
      return;
    }

    if (this.isSubOverlayOpen()) {
      return;
    }

    if (code === kb.charms && !e.repeat && this.player.restingBenchId !== null) {
      this.openCharmsModal();
      return;
    }

    const wasHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!wasHeld) {
      if (this.coopMode === 'local_coop') {
        // Split keyboard using customizable P1 & P2 bindings (+ convenient fallbacks)
        if (code === kb.p1.jump) this.jumpJustPressed = true;
        if (code === kb.p1.attack) this.slashJustPressed = true;
        if (code === kb.p1.dash) this.dashJustPressed = true;
        if (code === kb.p1.spell) {
          this.spellJustPressed = true;
          this.spellTapCount++;
        }
        if (code === kb.p1.up) this.interactJustPressed = true;

        if (code === kb.p2.jump || code === 'Numpad0' || code === 'KeyU') this.p2JumpJustPressed = true;
        if (code === kb.p2.attack || code === 'KeyK' || code === 'Numpad1') this.p2SlashJustPressed = true;
        if (code === kb.p2.dash || code === 'Numpad2' || code === 'Period') this.p2DashJustPressed = true;
        if (code === kb.p2.spell || code === 'Numpad3' || code === 'Semicolon') {
          this.p2SpellJustPressed = true;
          this.p2SpellTapCount++;
        }
        if (code === kb.p2.up) this.p2InteractJustPressed = true;
      } else {
        // Solo / Online controls: P1 custom bindings + non-conflicting secondary defaults
        const p1Vals = new Set(Object.values(kb.p1));
        if (code === kb.p1.jump || (!p1Vals.has('KeyZ') && code === 'KeyZ')) {
          this.jumpJustPressed = true;
        }
        if (code === kb.p1.attack || (!p1Vals.has('KeyX') && code === 'KeyX')) {
          this.slashJustPressed = true;
        }
        if (
          code === kb.p1.dash ||
          (!p1Vals.has('ShiftRight') && code === 'ShiftRight') ||
          (!p1Vals.has('KeyK') && code === 'KeyK')
        ) {
          this.dashJustPressed = true;
        }
        if (
          code === kb.p1.spell ||
          (!p1Vals.has('KeyL') && code === 'KeyL') ||
          (!p1Vals.has('KeyV') && code === 'KeyV')
        ) {
          this.spellJustPressed = true;
          this.spellTapCount++;
        }
        if (code === kb.p1.up || (!p1Vals.has('ArrowUp') && code === 'ArrowUp')) {
          this.interactJustPressed = true;
        }
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    const kb = this.keybinds;
    this.keysHeld.delete(code);
    if (code === kb.p1.jump || (this.coopMode !== 'local_coop' && code === 'KeyZ')) {
      this.jumpJustReleased = true;
    }
    if (
      code === kb.p1.attack ||
      (this.coopMode !== 'local_coop' && !Object.values(kb.p1).includes('KeyX') && code === 'KeyX')
    ) {
      this.slashJustReleased = true;
    }
    if (
      this.coopMode === 'local_coop' &&
      (code === kb.p2.jump || code === 'Numpad0' || code === 'KeyU')
    ) {
      this.p2JumpJustReleased = true;
    }
    if (
      this.coopMode === 'local_coop' &&
      (code === kb.p2.attack || code === 'KeyK' || code === 'Numpad1')
    ) {
      this.p2SlashJustReleased = true;
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.screen !== 'playing' || this.isSubOverlayOpen()) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button')) return;

    this.audio.unlock();
    if (e.button === 0) {
      this.mouseLeftHeld = true;
      this.slashJustPressed = true;
    } else if (e.button === 2) {
      this.dashJustPressed = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0 && this.mouseLeftHeld) {
      this.mouseLeftHeld = false;
      this.slashJustReleased = true;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.screen === 'playing') {
      e.preventDefault();
    }
  };

  private handleWindowBlur = (): void => {
    this.clearInputs();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('resize', this.handleResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas);
    }
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.netCoop.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.audio.dispose();
  }

  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      this.renderFrame();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.time += dt;
    stepCameraJuice(this.cameraJuice, dt);

    // Poll native Gamepad API every frame (Slot 0 = P1, Slot 1 = P2)
    const gp = this.gamepad.poll();
    const gp2 = this.gamepad2.poll();
    this.gamepadConnected = gp.connected || gp2.connected;

    if (gp.connected) {
      if (this.screen === 'title' && (gp.jumpJustPressed || gp.pauseJustPressed)) {
        this.startGame();
      } else if (this.screen === 'playing' || this.screen === 'paused') {
        if (gp.pauseJustPressed) this.togglePause();
        if (gp.mapJustPressed && this.screen === 'playing') this.toggleMap();
      }
    }

    if (this.screen === 'title') {
      const targetCamX = clamp(
        this.player.x - this.viewW * 0.28 + Math.sin(this.time * 0.28) * 34,
        0,
        Math.max(0, this.level.worldWidth - this.viewW)
      );
      const targetCamY = clamp(
        this.player.y - this.viewH * 0.72 + Math.cos(this.time * 0.22) * 8,
        0,
        Math.max(0, this.level.worldHeight - this.viewH)
      );
      this.camX = damp(this.camX, targetCamX, 2.5, dt);
      this.camY = damp(this.camY, targetCamY, 2.5, dt);
      this.updateParticles(dt);
      this.updateVfx(dt);
      return;
    }

    if (this.screen !== 'playing') {
      return;
    }

    if (this.isSubOverlayOpen()) {
      if (this.dialogue && gp.jumpJustPressed) this.advanceDialogue();
      this.consumeOneShotInputs();
      return;
    }

    // Brief dramatic Shade respawn beat instead of harsh permanent Game Over!
    if (this.shadeRespawnBeatTimer > 0) {
      this.shadeRespawnBeatTimer -= dt;
      this.updateParticles(dt);
      if (this.shadeRespawnBeatTimer <= 0) {
        const lostGeo = this.player.geo;
        triggerShadeDeath(this.player, this.shade, this.currentZoneId);
        this.player.downed = false;
        this.player.downedTimer = 0;
        this.player.reviveProgress = 0;
        this.player.capePoints = createCapeNodes(this.player.x + 14, this.player.y + 20, 8, this.player.facing);
        if (this.player2) {
          this.player2.x = Math.max(80, this.player.x - 42);
          this.player2.y = this.player.y;
          this.player2.vx = 0;
          this.player2.vy = 0;
          this.player2.masks = this.player2.maxMasks;
          this.player2.downed = false;
          this.player2.downedTimer = 0;
          this.player2.reviveProgress = 0;
          this.player2.capePoints = createCapeNodes(this.player2.x + 14, this.player2.y + 20, 8, 1);
        }
        // Reset active boss gates cleanly on bench respawn
        if (!this.falseKnightDefeated && this.level.boss.engaged) {
          this.bossGateClosed = false;
          this.level.boss.engaged = false;
          this.level.boss.active = false;
          this.level.boss.aiState = 'dormant';
          this.level.boss.phase = 1;
          this.level.boss.armorHp = this.level.boss.maxArmorHp;
          this.level.boss.totalHpDisplay = this.level.boss.maxHpDisplay;
        }
        if (!this.hornetDefeated && this.level.hornet.engaged) {
          this.hornetGateClosed = false;
          this.level.hornet.engaged = false;
          this.level.hornet.active = false;
          this.level.hornet.aiState = 'dormant';
          this.level.hornet.hp = this.level.hornet.maxHp;
          this.level.hornet.phase = 1;
          this.level.hornet.needleOut = false;
        }
        if (!this.soulMasterDefeated && this.level.soulMaster.engaged) {
          this.soulMasterGateClosed = false;
          this.level.soulMaster.engaged = false;
          this.level.soulMaster.active = false;
          this.level.soulMaster.aiState = 'dormant';
          this.level.soulMaster.hp = this.level.soulMaster.maxHp;
          this.level.soulMaster.phase = 1;
          this.level.soulMaster.orbs = [];
          this.level.soulMaster.teleportAlpha = 1;
        }
        this.arrows = [];
        this.shockwaves = [];
        this.debris = [];
        this.lastMaskEvent = 'heal';
        this.maskEventSeq++;
        this.updateZone();
        this.showToast(
          'Réveil au Banc · Ombre laissée',
          lostGeo > 0
            ? `Terrassez votre Ombre pour récupérer ${lostGeo} Geo et réparer votre Âme.`
            : "Terrassez votre Ombre pour réparer votre réceptacle d'Âme fissuré."
        );
        this.spawnParticleBurst(this.player.x + 14, this.player.y + 24, 24, '#e6f4ff', 170, 0.65);
        this.emitHud(true);
      }
      return;
    }

    if (this.victoryBeatTimer > 0) {
      this.victoryBeatTimer -= dt;
      this.updateParticles(dt);
      if (this.victoryBeatTimer <= 0) {
        if (this.bestClearSec === null || this.elapsedSec < this.bestClearSec) {
          this.bestClearSec = Math.round(this.elapsedSec);
          try {
            window.localStorage.setItem(BEST_TIME_KEY, String(this.bestClearSec));
          } catch {
            // ignore
          }
        }
        this.outcome = 'victory';
        this.screen = 'gameover';
        this.clearInputs();
        this.syncBodyState();
        this.emitHud(true);
      }
      return;
    }

    this.elapsedSec += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastTitle = null;
        this.toastBody = null;
      }
    }

    // Decay visual flashes during hitstop
    for (let i = 0; i < this.level.enemies.length; i++) {
      this.level.enemies[i].hitFlash = Math.max(0, this.level.enemies[i].hitFlash - dt);
    }
    this.level.boss.hitFlash = Math.max(0, this.level.boss.hitFlash - dt);
    this.level.boss.maggotFlash = Math.max(0, this.level.boss.maggotFlash - dt);
    this.level.hornet.hitFlash = Math.max(0, this.level.hornet.hitFlash - dt);
    this.level.soulMaster.hitFlash = Math.max(0, this.level.soulMaster.hitFlash - dt);
    this.shade.hitFlash = Math.max(0, this.shade.hitFlash - dt);
    this.player.thornsTimer = Math.max(0, this.player.thornsTimer - dt);
    if (this.player2) {
      this.player2.thornsTimer = Math.max(0, this.player2.thornsTimer - dt);
    }

    for (let i = 0; i < this.level.soulTotems.length; i++) {
      this.level.soulTotems[i].hitFlash = Math.max(0, this.level.soulTotems[i].hitFlash - dt);
    }
    for (let i = 0; i < this.level.geoDeposits.length; i++) {
      this.level.geoDeposits[i].hitFlash = Math.max(0, this.level.geoDeposits[i].hitFlash - dt);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      // Preserve player button presses during freeze-frames via input buffers!
      if (this.jumpJustPressed || gp.jumpJustPressed) this.player.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
      if (this.dashJustPressed || gp.dashJustPressed) this.player.dashBufferTimer = PHYSICS.DASH_BUFFER;
      if (this.slashJustPressed || gp.slashJustPressed) this.player.slashBufferTimer = PHYSICS.SLASH_BUFFER;
      if (this.player2 && this.coopMode === 'local_coop') {
        if (this.p2JumpJustPressed || gp2.jumpJustPressed) this.player2.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
        if (this.p2DashJustPressed || gp2.dashJustPressed) this.player2.dashBufferTimer = PHYSICS.DASH_BUFFER;
        if (this.p2SlashJustPressed || gp2.slashJustPressed) this.player2.slashBufferTimer = PHYSICS.SLASH_BUFFER;
      }
      this.updateParticles(dt);
      this.updateVfx(dt);
      this.consumeOneShotInputs();
      return;
    }

    const activePlatforms = [...this.level.platforms];
    if (this.bossGateClosed) activePlatforms.push(this.bossGateRect);
    if (this.eastSealClosed) activePlatforms.push(this.eastSealRect);
    if (this.hornetGateClosed) activePlatforms.push(this.hornetGateRect);
    if (this.citySealClosed) activePlatforms.push(this.citySealRect);
    if (this.soulMasterGateClosed) activePlatforms.push(this.soulMasterGateRect);

    this.updatePlayerEntity(this.player, dt, activePlatforms, this.buildP1Input(gp), this.gamepad);
    this.updateActiveSlash(this.player, activePlatforms);

    if (this.player2) {
      if (this.coopMode === 'local_coop') {
        this.updatePlayerEntity(this.player2, dt, activePlatforms, this.buildP2Input(gp2), this.gamepad2);
        this.updateActiveSlash(this.player2, activePlatforms);
      } else {
        this.updateRemotePlayer2(dt);
      }
      this.updateCoopReviveAndTether(dt);
    }

    if (this.netCoop.isConnected() && (this.coopMode === 'online_host' || this.coopMode === 'online_guest')) {
      const p = this.player;
      this.netCoop.sendPlayerSync({
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        vx: Math.round(p.vx),
        vy: Math.round(p.vy),
        facing: p.facing,
        grounded: p.grounded,
        wallSlideDir: p.wallSlideDir,
        dashing: p.dashTimer > 0,
        focusing: p.focusing,
        diving: p.diving,
        downed: p.downed,
        masks: p.masks,
        maxMasks: p.maxMasks,
        soul: Math.round(p.soul),
        maxSoul: p.maxSoul,
        characterClass: p.characterClass,
        bowAimDir: p.bowAimDir,
        bowRecoilTimer: p.bowRecoilTimer,
        nailDamage: p.nailDamage,
        runDist: p.runDist,
        slashDir: p.activeSlash ? p.activeSlash.dir : null,
      });
    }

    this.updateArrows(dt, activePlatforms);
    this.updateSpells(dt, activePlatforms);
    this.updateUltimates(dt);
    this.updateEnemies(dt, activePlatforms);
    this.updateShade(dt);
    this.updateBoss(dt, activePlatforms);
    this.updateHornet(dt, activePlatforms);
    this.updateSoulMaster(dt);
    this.updateShockwaves(dt);
    this.updateDebris(dt, activePlatforms);
    this.updateBoulderRoom(dt, activePlatforms);
    this.updateGeoCoins(dt, activePlatforms);
    this.updateRelics();
    this.updateGrass(dt);
    this.updateParticles(dt);
    this.updateVfx(dt);
    this.updateZone();
    this.updateCamera(dt);

    this.consumeOneShotInputs();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }
  }

  private consumeOneShotInputs(): void {
    this.jumpJustPressed = false;
    this.jumpJustReleased = false;
    this.slashJustPressed = false;
    this.slashJustReleased = false;
    this.dashJustPressed = false;
    this.spellJustPressed = false;
    this.spellTapCount = 0;
    this.interactJustPressed = false;
    this.p2JumpJustPressed = false;
    this.p2JumpJustReleased = false;
    this.p2SlashJustPressed = false;
    this.p2SlashJustReleased = false;
    this.p2DashJustPressed = false;
    this.p2SpellJustPressed = false;
    this.p2SpellTapCount = 0;
    this.p2InteractJustPressed = false;
  }

  private buildP1Input(gp: ReturnType<GamepadController['poll']>): PlayerFrameInput {
    const split = this.coopMode === 'local_coop';
    const p1 = this.keybinds.p1;
    const bound = new Set(Object.values(p1));
    return {
      left:
        this.keysHeld.has(p1.left) ||
        (!split && !bound.has('ArrowLeft') && this.keysHeld.has('ArrowLeft')) ||
        gp.left,
      right:
        this.keysHeld.has(p1.right) ||
        (!split && !bound.has('ArrowRight') && this.keysHeld.has('ArrowRight')) ||
        gp.right,
      up:
        this.keysHeld.has(p1.up) ||
        (!split && !bound.has('ArrowUp') && this.keysHeld.has('ArrowUp')) ||
        gp.up,
      down:
        this.keysHeld.has(p1.down) ||
        (!split && !bound.has('ArrowDown') && this.keysHeld.has('ArrowDown')) ||
        gp.down,
      focusHeld:
        this.keysHeld.has(p1.focus) ||
        (!split && !bound.has('KeyH') && this.keysHeld.has('KeyH')) ||
        gp.focusHeld,
      jumpPressed: this.jumpJustPressed || gp.jumpJustPressed,
      jumpReleased: this.jumpJustReleased || gp.jumpJustReleased,
      slashPressed: this.slashJustPressed || gp.slashJustPressed,
      attackHeld:
        this.keysHeld.has(p1.attack) ||
        (!split && !bound.has('KeyX') && this.keysHeld.has('KeyX')) ||
        this.mouseLeftHeld,
      attackReleased: this.slashJustReleased,
      dashPressed: this.dashJustPressed || gp.dashJustPressed,
      spellPressed: this.spellJustPressed || gp.spellJustPressed,
      spellTapCount: this.spellTapCount + (gp.spellJustPressed ? 1 : 0),
      interactPressed: this.interactJustPressed || gp.interactJustPressed,
    };
  }

  private buildP2Input(gp2: ReturnType<GamepadController['poll']>): PlayerFrameInput {
    const p2 = this.keybinds.p2;
    return {
      left: this.keysHeld.has(p2.left) || gp2.left,
      right: this.keysHeld.has(p2.right) || gp2.right,
      up: this.keysHeld.has(p2.up) || gp2.up,
      down: this.keysHeld.has(p2.down) || gp2.down,
      focusHeld: this.keysHeld.has(p2.focus) || this.keysHeld.has('Numpad4') || gp2.focusHeld,
      jumpPressed: this.p2JumpJustPressed || gp2.jumpJustPressed,
      jumpReleased: this.p2JumpJustReleased || gp2.jumpJustReleased,
      slashPressed: this.p2SlashJustPressed || gp2.slashJustPressed,
      attackHeld:
        this.keysHeld.has(p2.attack) ||
        this.keysHeld.has('KeyK') ||
        this.keysHeld.has('Numpad1'),
      attackReleased: this.p2SlashJustReleased,
      dashPressed: this.p2DashJustPressed || gp2.dashJustPressed,
      spellPressed: this.p2SpellJustPressed || gp2.spellJustPressed,
      spellTapCount: this.p2SpellTapCount + (gp2.spellJustPressed ? 1 : 0),
      interactPressed: this.p2InteractJustPressed || gp2.interactJustPressed,
    };
  }

  private getNearbyBench(): LevelBlueprint['benches'][number] | null {
    const px = this.player.x + this.player.w * 0.5;
    const py = this.player.y + this.player.h;
    for (let i = 0; i < this.level.benches.length; i++) {
      const b = this.level.benches[i];
      if (Math.abs(px - b.x) < 48 && Math.abs(py - b.y) < 32) {
        return b;
      }
    }
    return null;
  }

  private getNearbyNpc(): NpcEntity | null {
    const px = this.player.x + this.player.w * 0.5;
    const py = this.player.y + this.player.h;
    for (let i = 0; i < this.level.npcs.length; i++) {
      const n = this.level.npcs[i];
      if (Math.abs(px - n.x) < 54 && Math.abs(py - n.y) < 38) {
        return n;
      }
    }
    return null;
  }

  private updatePlayerEntity(
    p: PlayerState,
    dt: number,
    platforms: Platform[],
    input: PlayerFrameInput,
    pad: GamepadController
  ): void {
    const isP1 = p.playerIndex === 1;
    const isArcher = p.characterClass === 'archer';
    const isMage = p.characterClass === 'mage';
    const mods = computeCharmModifiers(p.equippedCharms);

    // Downed co-op state: kneel until revived by ally or auto-revive timer
    if (p.downed) {
      p.vx = damp(p.vx, 0, 12, dt);
      p.vy = Math.min(PHYSICS.MAX_FALL_SPEED, p.vy + PHYSICS.GRAVITY * dt);
      const col = moveAndCollide(p, platforms, dt, false, this.level.boulderRamps);
      p.grounded = col.grounded;
      p.activeSlash = null;
      p.focusing = false;
      p.diving = false;
      this.updateCapeAndAfterimages(p, dt);
      return;
    }

    const leftHeld = input.left;
    const rightHeld = input.right;
    const upHeld = input.up;
    const downHeld = input.down;
    const focusHeld = input.focusHeld;
    const jumpPressed = input.jumpPressed;
    const jumpReleased = input.jumpReleased;
    const slashPressed = input.slashPressed;
    const dashPressed = input.dashPressed;
    const spellPressed = input.spellPressed;
    const interactPressed = input.interactPressed;

    const moveDir: -1 | 0 | 1 = leftHeld === rightHeld ? 0 : rightHeld ? 1 : -1;

    // Bench & NPC interactions (P1 handles NPC menus; either player heals at bench)
    const nearBench = isP1 ? this.getNearbyBench() : null;
    const nearNpc = isP1 ? this.getNearbyNpc() : null;
    if (p.restingBenchId !== null) {
      if (moveDir !== 0 || jumpPressed || slashPressed || dashPressed) {
        p.restingBenchId = null;
        p.scaleX = 0.9;
        p.scaleY = 1.12;
        this.emitHud(true);
      } else {
        p.vx = 0;
        p.vy = 0;
        this.updateCapeAndAfterimages(p, dt);
        return;
      }
    } else if (
      isP1 &&
      interactPressed &&
      p.grounded &&
      !this.bossGateClosed &&
      !this.hornetGateClosed &&
      !this.soulMasterGateClosed
    ) {
      if (nearNpc) {
        if (nearNpc.role === 'shop') {
          this.shopOpen = true;
          this.clearInputs();
          this.emitHud(true);
          return;
        }
        this.dialogue = {
          npcId: nearNpc.id,
          speaker: nearNpc.name,
          text: nearNpc.lines[nearNpc.lineIndex],
        };
        this.clearInputs();
        this.emitHud(true);
        return;
      }
      if (nearBench) {
        p.restingBenchId = nearBench.id;
        p.x = nearBench.x - p.w * 0.5;
        p.y = nearBench.y - p.h;
        p.vx = 0;
        p.vy = 0;
        p.masks = p.maxMasks;
        if (this.player2) {
          this.player2.masks = this.player2.maxMasks;
          this.player2.downed = false;
          this.player2.downedTimer = 0;
        }
        p.respawnX = nearBench.x + 28;
        p.respawnY = nearBench.y - p.h;
        p.respawnBenchId = nearBench.id;
        this.discoveredBenches.add(nearBench.id);
        this.saveProgress();
        this.lastMaskEvent = 'heal';
        this.maskEventSeq++;
        this.audio.playFocusHeal();
        this.spawnParticleBurst(nearBench.x, nearBench.y - 26, 22, '#e6f4ff', 150, 0.7);
        this.showToast(nearBench.label, 'Progression sauvegardée · Appuyez sur C pour vos Charmes');
        this.emitHud(true);
        return;
      }
    }

    // Cooldown & buffer ticks
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hurtKnockTimer = Math.max(0, p.hurtKnockTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.slashCooldown = Math.max(0, p.slashCooldown - dt);
    p.arrowCooldown = Math.max(0, p.arrowCooldown - dt);
    p.bowRecoilTimer = Math.max(0, p.bowRecoilTimer - dt);
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    p.dashBufferTimer = Math.max(0, p.dashBufferTimer - dt);
    p.slashBufferTimer = Math.max(0, p.slashBufferTimer - dt);

    if (jumpPressed) p.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
    if (dashPressed) p.dashBufferTimer = PHYSICS.DASH_BUFFER;
    if (slashPressed) p.slashBufferTimer = PHYSICS.SLASH_BUFFER;

    p.scaleX = damp(p.scaleX, 1, 14, dt);
    p.scaleY = damp(p.scaleY, 1, 14, dt);

    // Keep Archer bow / Mage Soul Staff aim updated smoothly when not recoiling
    if ((isArcher || isMage) && p.bowRecoilTimer <= 0) {
      p.bowAimDir = resolveSlashDirection(p.facing, upHeld, downHeld, p.grounded);
    }

    // Handle active Desolate Dive plunge!
    if (p.diving) {
      p.diveTimer += dt;
      p.vx = 0;
      p.vy = 1040;
      const col = moveAndCollide(p, platforms, dt, false, this.level.boulderRamps);
      if (col.grounded || p.diveTimer > 0.85) {
        this.triggerDesolateDiveImpact(p, mods.diveDamage);
      }
      this.updateCapeAndAfterimages(p, dt);
      return;
    }

    // Blink animation tick
    p.blinkTimer = (p.blinkTimer ?? 2.8) - dt;
    if (p.blinkTimer <= -0.11) {
      p.blinkTimer = 2.4 + Math.random() * 2.8;
    }

    // Focus Heal
    const healed = stepFocusHeal(p, focusHeld, dt);
    if (p.focusing) {
      this.grantUltimateCharge(p, 'focus_tick', dt);
    }
    if (p.focusing && Math.random() < 0.55) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 38 + Math.random() * 18;
      this.spawnParticle(
        p.x + p.w * 0.5 + Math.cos(angle) * dist,
        p.y + p.h * 0.5 + Math.sin(angle) * dist,
        -Math.cos(angle) * 76,
        -Math.sin(angle) * 76,
        2.8,
        isArcher ? '#ffe2ee' : '#f4faff',
        0.38,
        0,
        'spark'
      );
    }
    if (healed) {
      if (isP1) {
        this.lastMaskEvent = 'heal';
        this.maskEventSeq++;
      }
      this.audio.playFocusHeal();
      pad.rumble(120, 0.2, 0.4);
      addCameraKick(this.cameraJuice, 0, -4, 0.18, 0.018);
      triggerCameraFlash(this.cameraJuice, '#eef7ff', 0.24);
      this.spawnVfx('heal_pillar', p.x + p.w * 0.5, p.y + p.h, 0, 1.1, '#ffffff', isArcher ? '#f5b2cc' : '#b8dcff', 0.38, p.facing);
      this.spawnVfx('ring', p.x + p.w * 0.5, p.y + p.h * 0.5, 0, 1.25, '#ffffff', isArcher ? '#e289aa' : '#9dc6ed', 0.34, p.facing);
      this.spawnDirectionalSparks(p.x + p.w * 0.5, p.y + p.h * 0.6, 0, -1, 16, '#ffffff', 250);
      this.emitHud(true);
    }

    // Bespoke Class Ultimate Rituals:
    // - Knight: Hold Attack [J] >= 0.52s then release -> Cri des Abysses
    // - Archer: While airborne, Up + Spell (↑+[E]) -> Pluie de Soie Écarlate
    // - Mage: Rapid double-tap Spell ([E] x2 within 0.42s) -> Singularité Astrale
    const ultStep = stepUltimateActivation(
      p,
      {
        attackHeld: input.attackHeld,
        attackReleased: input.attackReleased,
        upHeld,
        spellPressed,
        spellTapCount: input.spellTapCount,
      },
      dt
    );
    if (ultStep.openedDoubleTapWindow) {
      this.spawnVfx('ring', p.x + p.w * 0.5, p.y + p.h * 0.45, 0, 0.95, '#e8fbff', '#62c4ff', 0.28, p.facing);
      this.emitHud(true);
    }
    if (ultStep.triggered && ultStep.kind) {
      this.triggerUltimate(p, ultStep.kind);
    }

    // Spell Cast:
    // - Mage: Down+Spell = Nova d'Âme (radial arcane burst + floor waves, shatters cracked floors!)
    //         Neutral Spell = Orbes Astraux (3 homing sapphire Soul Orbs)
    // - Archer: Down+Spell = Pluie de Flèches (5 piercing downward arrows, breaks cracked floors!)
    //           Neutral Spell = Éventail d'Âme (3 piercing fanned arrows)
    // - Knight: Down+Spell (when unlocked) = Desolate Dive; Neutral Spell = Vengeful Spirit
    if (spellPressed && !ultStep.consumeSpellInput && p.dashTimer <= 0 && p.hurtKnockTimer <= 0) {
      if (isMage) {
        if (downHeld && tryConsumeSpellSoul(p)) {
          this.castMageArcaneNova(p, mods.shamanEmpowered);
          this.grantUltimateCharge(p, 'spell_cast');
        } else if (tryConsumeSpellSoul(p)) {
          this.castMageAstralOrbs(p, mods.shamanEmpowered);
          this.grantUltimateCharge(p, 'spell_cast');
        }
      } else if (isArcher) {
        if (downHeld && tryConsumeSpellSoul(p)) {
          this.fireArcherArrowRain(p, mods.shamanEmpowered);
          this.grantUltimateCharge(p, 'spell_cast');
        } else if (tryConsumeSpellSoul(p)) {
          this.fireArcherFanVolley(p, mods.shamanEmpowered);
          this.grantUltimateCharge(p, 'spell_cast');
        }
      } else {
        if (downHeld && p.hasDesolateDive && tryConsumeSpellSoul(p)) {
          p.diving = true;
          p.diveTimer = 0;
          p.invulnTimer = Math.max(p.invulnTimer, 0.55);
          p.vy = -190;
          this.audio.playSpellCast();
          addCameraKick(this.cameraJuice, 0, -5, 0.16, 0.015);
          this.spawnVfx('ring', p.x + p.w * 0.5, p.y + p.h * 0.5, 0, 0.9, '#ffffff', '#a7cff5', 0.22, p.facing);
          this.grantUltimateCharge(p, 'spell_cast');
          this.emitHud(true);
        } else if (tryConsumeSpellSoul(p)) {
          this.castVengefulSpirit(p, mods.spellDamage, mods.shamanEmpowered);
          this.grantUltimateCharge(p, 'spell_cast');
        }
      }
    }

    // Mothwing Cloak / Silk-Step / Astral Blink Dash
    if (p.dashBufferTimer > 0 && p.hurtKnockTimer <= 0 && canTriggerDash(p)) {
      p.dashBufferTimer = 0;
      startDash(p, moveDir, isArcher ? mods.dashCooldown * 0.88 : isMage ? mods.dashCooldown * 0.92 : mods.dashCooldown);
      applyCapeWhip(p.capePoints, -p.dashDir * 9, -1.6);
      if (isMage) this.audio.playMageBlink();
      else this.audio.playDash();
      pad.rumble(80, 0.22, 0.35);
      addCameraKick(this.cameraJuice, p.dashDir * 7, 0, 0.14, 0.01);
      this.spawnVfx(
        'dash_burst',
        p.x + p.w * 0.5 - p.dashDir * 8,
        p.y + p.h * 0.52,
        0,
        1.1,
        isMage ? '#d6f5ff' : isArcher ? '#ffe6f0' : '#eef6ff',
        isMage ? '#2a68c4' : isArcher ? '#8a294a' : '#2a3c58',
        0.24,
        p.dashDir
      );
      this.spawnVfx(
        'ring',
        p.x + p.w * 0.5,
        p.y + p.h * 0.52,
        0,
        0.78,
        isMage ? '#9fe2ff' : isArcher ? '#f6c2d6' : '#d2e6fa',
        isMage ? '#4998e8' : isArcher ? '#b64d72' : '#769bc2',
        0.22,
        p.dashDir
      );
      this.spawnDirectionalSparks(
        p.x + p.w * 0.5,
        p.y + p.h * 0.55,
        -p.dashDir,
        0,
        12,
        isMage ? '#9de2ff' : isArcher ? '#ffd2e4' : '#cfe4fa',
        260
      );
    }

    // Primary Attack: Mage 4-Way Arcane Bolt | Archer 4-Way Greatbow | Knight 4-Way Nail Slash
    if (isMage) {
      if (p.slashBufferTimer > 0 && p.arrowCooldown <= 0 && p.dashTimer <= 0) {
        p.slashBufferTimer = 0;
        p.focusing = false;
        p.focusTimer = 0;
        if (moveDir !== 0) p.facing = moveDir;
        const aimDir = resolveSlashDirection(p.facing, upHeld, downHeld, p.grounded);
        this.fireMageArcaneBolt(p, aimDir);
      }
    } else if (isArcher) {
      if (p.slashBufferTimer > 0 && p.arrowCooldown <= 0 && p.dashTimer <= 0) {
        p.slashBufferTimer = 0;
        p.focusing = false;
        p.focusTimer = 0;
        if (moveDir !== 0) p.facing = moveDir;
        const aimDir = resolveSlashDirection(p.facing, upHeld, downHeld, p.grounded);
        this.fireArcherPrimaryShot(p, aimDir);
      }
    } else if (p.slashBufferTimer > 0 && p.slashCooldown <= 0 && p.dashTimer <= 0) {
      p.slashBufferTimer = 0;
      p.focusing = false;
      p.focusTimer = 0;
      if (moveDir !== 0) p.facing = moveDir;
      const dir = resolveSlashDirection(p.facing, upHeld, downHeld, p.grounded);
      p.slashParity = p.slashParity === -1 ? 1 : -1;
      const slash = createActiveSlash(p, dir);
      slash.parity = p.slashParity;
      p.activeSlash = slash;
      p.slashCooldown = PHYSICS.SLASH_COOLDOWN;
      p.scaleX = dir === 'up' || dir === 'down' ? 0.92 : 1.12;
      p.scaleY = dir === 'up' || dir === 'down' ? 1.1 : 0.92;
      this.audio.playSlash({
        dir,
        pureTier: p.nailDamage >= 24,
        longNail: p.longNail,
        parity: p.slashParity,
        pan: isP1 ? 0 : computeStereoPan(p.x, this.player.x),
      });
    }

    this.skidCooldown = Math.max(0, this.skidCooldown - dt);

    // Horizontal & vertical locomotion (Archer moves 7% nimbler on foot!)
    const maxRunSpeed = isArcher ? mods.runSpeed * 1.07 : mods.runSpeed;
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDir * PHYSICS.DASH_SPEED;
      p.vy = 0;
      if (Math.random() < 0.72) {
        p.afterimages.push({ x: p.x, y: p.y, facing: p.facing, alpha: 0.78, dashing: true });
      }
      if (p.dashTimer <= 0) {
        p.vx = p.dashDir * maxRunSpeed * 0.78;
      }
    } else if (p.hurtKnockTimer > 0) {
      p.vy = Math.min(PHYSICS.MAX_FALL_SPEED, p.vy + PHYSICS.GRAVITY * dt);
    } else {
      const prevVx = p.vx;
      const wasStill = Math.abs(prevVx) < 28;
      if (moveDir !== 0 && !p.focusing) {
        const isSharpTurn = p.grounded && prevVx * moveDir < -115;
        p.facing = moveDir;
        const accel = p.grounded ? PHYSICS.GROUND_ACCEL : PHYSICS.AIR_ACCEL;
        p.vx += moveDir * accel * dt;
        p.vx = clamp(p.vx, -maxRunSpeed, maxRunSpeed);

        // Run-start heel dust burst + gentle cape snap
        if (p.grounded && wasStill && Math.abs(p.vx) > 45 && this.skidCooldown <= 0) {
          this.skidCooldown = 0.14;
          p.scaleX = 1.09;
          p.scaleY = 0.93;
          applyCapeWhip(p.capePoints, -moveDir * 3.8, -1.2);
          const mossy = this.currentBiome === 'greenpath';
          for (let k = 0; k < 3; k++) {
            this.spawnParticle(
              p.x + p.w * 0.5 - moveDir * (6 + k * 3),
              p.y + p.h - 2,
              -moveDir * (42 + Math.random() * 48),
              -14 - Math.random() * 24,
              3.4 + Math.random() * 2.2,
              mossy ? '#70be96' : '#8da5c2',
              0.3,
              45,
              'smoke'
            );
          }
        } else if (isSharpTurn && this.skidCooldown <= 0) {
          this.skidCooldown = 0.18;
          p.scaleX = 0.9;
          p.scaleY = 1.08;
          this.audio.playCapeTurn();
          applyCapeWhip(p.capePoints, -moveDir * 7.8, -3.2);
          const mossy = this.currentBiome === 'greenpath';
          const brakeDir = Math.sign(prevVx);
          for (let k = 0; k < 5; k++) {
            this.spawnParticle(
              p.x + p.w * 0.5 + brakeDir * (5 + Math.random() * 6),
              p.y + p.h - 2,
              brakeDir * (55 + Math.random() * 75),
              -18 - Math.random() * 34,
              3.8 + Math.random() * 2.6,
              mossy ? '#78c99f' : '#9bb3cf',
              0.34,
              55,
              'smoke'
            );
          }
          this.spawnParticle(
            p.x + p.w * 0.5 + brakeDir * 6,
            p.y + p.h - 3,
            brakeDir * (85 + Math.random() * 60),
            -65 - Math.random() * 40,
            2.4,
            mossy ? '#9de3bf' : '#c0d5ec',
            0.28,
            420,
            'shard'
          );
        }
      } else {
        const decel = p.grounded ? PHYSICS.GROUND_DECEL : PHYSICS.AIR_DECEL;
        if (Math.abs(p.vx) <= decel * dt) {
          p.vx = 0;
        } else {
          p.vx -= Math.sign(p.vx) * decel * dt;
        }
      }

      // Jump / Wall Jump / Monarch Wings Double Jump
      if (p.jumpBufferTimer > 0) {
        if (p.grounded || p.coyoteTimer > 0) {
          p.jumpBufferTimer = 0;
          p.coyoteTimer = 0;
          p.grounded = false;
          p.vy = PHYSICS.JUMP_VELOCITY;
          p.scaleX = 0.8;
          p.scaleY = 1.24;
          applyCapeWhip(p.capePoints, -p.facing * 2.2, 4.4);
          this.audio.playJump(false);
          this.spawnLandingDust(p.x + p.w * 0.5, p.y + p.h, false);
        } else if (p.wallSlideDir !== 0) {
          const wallX = p.wallSlideDir === 1 ? p.x + p.w : p.x;
          const kickDir = -p.wallSlideDir;
          p.jumpBufferTimer = 0;
          p.vx = kickDir * PHYSICS.WALL_JUMP_VX;
          p.vy = PHYSICS.WALL_JUMP_VY;
          p.facing = kickDir as 1 | -1;
          p.canAirDash = true;
          p.canDoubleJump = true;
          p.scaleX = 0.82;
          p.scaleY = 1.22;
          applyCapeWhip(p.capePoints, -kickDir * 5.2, 3.8);
          this.audio.playJump(false);
          this.spawnVfx('ring', wallX, p.y + p.h * 0.5, 0, 0.55, '#cfe3f7', '#7b99bd', 0.18, p.facing);
          this.spawnDirectionalSparks(wallX, p.y + p.h * 0.5, kickDir, -0.45, 9, '#d8e9fa', 180);
        } else if (p.hasDoubleJump && p.canDoubleJump) {
          p.jumpBufferTimer = 0;
          p.canDoubleJump = false;
          p.vy = PHYSICS.JUMP_VELOCITY * 0.94;
          p.scaleX = 0.78;
          p.scaleY = 1.28;
          applyCapeWhip(p.capePoints, -p.facing * 3.0, 5.6);
          this.audio.playJump(true);
          pad.rumble(45, 0.15, 0.25);
          addCameraKick(this.cameraJuice, 0, -4, 0.08, 0.008);
          this.spawnVfx('wing_burst', p.x + p.w * 0.5, p.y + p.h * 0.52, 0, 1.15, '#ffffff', isArcher ? '#f5bcd4' : '#bddbf7', 0.34, p.facing);
          this.spawnVfx('ring', p.x + p.w * 0.5, p.y + p.h - 4, 0, 0.85, '#f2f8ff', isArcher ? '#e288ab' : '#9dc2e6', 0.24, p.facing);
          this.spawnDirectionalSparks(p.x + p.w * 0.5, p.y + p.h - 4, 0, 0.85, 14, '#f2f9ff', 175);
        }
      }

      if (jumpReleased) {
        p.vy = applyJumpCut(p.vy);
      }

      p.vy += PHYSICS.GRAVITY * dt;
      const pressingTowardWall =
        (p.wallSlideDir === -1 && leftHeld) || (p.wallSlideDir === 1 && rightHeld);
      if (!p.grounded && p.wallSlideDir !== 0 && p.vy > PHYSICS.WALL_SLIDE_SPEED && pressingTowardWall) {
        p.vy = PHYSICS.WALL_SLIDE_SPEED;
        if (Math.random() < 0.42) {
          this.spawnParticle(
            p.wallSlideDir === 1 ? p.x + p.w : p.x,
            p.y + 8 + Math.random() * 24,
            -p.wallSlideDir * (22 + Math.random() * 26),
            -26 - Math.random() * 24,
            3.2 + Math.random() * 2.2,
            this.currentBiome === 'greenpath' ? '#79b899' : '#96afc9',
            0.34,
            35,
            'smoke'
          );
        }
      } else if (p.vy > PHYSICS.MAX_FALL_SPEED) {
        p.vy = PHYSICS.MAX_FALL_SPEED;
      }
    }

    // Active Ultimate Aerial Suspension:
    // - Knight levitates eerily during Cri des Abysses
    // - Vespera hangs gracefully on crimson silk ceiling threads during Pluie de Soie Écarlate
    if (p.characterClass === 'knight' && p.ultimateActiveTimer > 0.42) {
      p.vx = damp(p.vx, moveDir * 72, 9, dt);
      p.vy = damp(p.vy, -24, 11, dt);
    } else if (p.characterClass === 'archer' && p.ultimateActiveTimer > 0.2) {
      p.vx = damp(p.vx, moveDir * 105, 10, dt);
      p.vy = damp(p.vy, -8, 14, dt);
    }

    const wasGrounded = p.grounded;
    const prevVy = p.vy;
    const dropThrough = downHeld && jumpPressed;
    const col = moveAndCollide(p, platforms, dt, dropThrough, this.level.boulderRamps);

    p.grounded = col.grounded;
    p.wallSlideDir = col.grounded ? 0 : col.wallDir;

    if (p.grounded) {
      p.coyoteTimer = PHYSICS.COYOTE_TIME;
      p.canAirDash = true;
      p.canDoubleJump = true;
      const stepDelta = Math.abs(p.vx * dt);
      p.runDist += stepDelta;
      if (Math.abs(p.vx) > 85 && p.dashTimer <= 0) {
        if (isP1) this.footstepDistAccum += stepDelta;
        else this.footstepDistAccumP2 += stepDelta;
        const accum = isP1 ? this.footstepDistAccum : this.footstepDistAccumP2;
        if (accum >= 62) {
          if (isP1) this.footstepDistAccum = 0;
          else this.footstepDistAccumP2 = 0;
          const surface = resolveFootstepSurface(this.currentBiome, p.x + p.w * 0.5, p.y + p.h, platforms);
          const pan = isP1 ? 0 : computeStereoPan(p.x, this.player.x);
          this.audio.playFootstep(surface, pan, isP1 ? 1 : 0.72);
          const mossy = surface === 'moss';
          const wet = surface === 'wet';
          this.spawnParticle(
            p.x + p.w * 0.5 - p.facing * 7,
            p.y + p.h - 2,
            -p.facing * (38 + Math.random() * 34),
            -16 - Math.random() * 22,
            3.6 + Math.random() * 2.2,
            mossy ? '#6fc298' : wet ? '#84c5f8' : '#859db8',
            0.3,
            40,
            'smoke'
          );
          if (Math.random() < (wet ? 0.85 : 0.65)) {
            this.spawnParticle(
              p.x + p.w * 0.5 - p.facing * 5,
              p.y + p.h - 2,
              -p.facing * (56 + Math.random() * 52),
              -48 - Math.random() * 38,
              2.1 + Math.random() * 1.1,
              mossy ? '#9de6c0' : wet ? '#c8ecff' : '#b7cce3',
              0.26,
              380,
              'shard'
            );
          }
        }
      }
      if (!wasGrounded && prevVy > 180) {
        const heavyLand = prevVy > 435;
        const surface = resolveFootstepSurface(this.currentBiome, p.x + p.w * 0.5, p.y + p.h, platforms);
        p.scaleX = heavyLand ? 1.34 : 1.24;
        p.scaleY = heavyLand ? 0.68 : 0.76;
        applyCapeWhip(p.capePoints, -p.facing * (heavyLand ? 5.5 : 2.8), heavyLand ? -5.0 : -2.6);
        this.audio.playLand(heavyLand, surface);
        this.spawnLandingDust(p.x + p.w * 0.5, p.y + p.h, heavyLand);
        if (heavyLand) {
          pad.rumble(65, 0.22, 0.35);
          addCameraKick(this.cameraJuice, 0, 6.5, 0.16, 0.008);
          this.spawnVfx('ring', p.x + p.w * 0.5, p.y + p.h - 2, 0, 0.68, '#bfd4eb', '#6e89a8', 0.2, p.facing);
        }
      }
    }

    if (p.activeSlash) {
      p.activeSlash.timer -= dt;
      const box = computeSlashHitbox(p, p.activeSlash.dir);
      p.activeSlash.x = box.x;
      p.activeSlash.y = box.y;
      p.activeSlash.w = box.w;
      p.activeSlash.h = box.h;
      if (p.activeSlash.timer <= 0) {
        p.activeSlash = null;
      }
    }

    // Spikes & Greenpath Acid (upward & hanging downward wrought-iron pikes)
    for (let i = 0; i < this.level.spikes.length; i++) {
      const s = this.level.spikes[i];
      if (rectsOverlap(p, s)) {
        const knockDir = (p.x + p.w * 0.5 < s.x + s.w * 0.5 ? -1 : 1) as 1 | -1;
        this.damagePlayer(1, knockDir, true, p);
        if (s.orientation === 'down') {
          p.vy = 230;
        }
        break;
      }
    }

    // Trigger False Knight, Hornet & Soul Master Boss Arenas
    if (!this.level.boss.engaged && !this.falseKnightDefeated && p.x > this.level.bossTriggerX) {
      this.engageFalseKnight();
    }
    if (!this.level.hornet.engaged && !this.hornetDefeated && p.x > this.level.hornetTriggerX) {
      this.engageHornet();
    }
    if (!this.level.soulMaster.engaged && !this.soulMasterDefeated && p.x > this.level.soulMasterTriggerX) {
      this.engageSoulMaster();
    }

    this.updateCapeAndAfterimages(p, dt);
  }

  private spawnArrow(
    owner: 1 | 2,
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    piercing: boolean,
    soulEmpowered: boolean,
    pureTier: boolean,
    broadcast = true,
    kind: 'arrow' | 'arcane_bolt' | 'astral_orb' = 'arrow',
    homing = false
  ): void {
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const life = kind === 'astral_orb' ? 2.1 : soulEmpowered ? 0.95 : 0.88;
    this.arrows.push({
      id: `arr_${owner}_${Math.round(this.time * 1000)}_${Math.random()}`,
      owner,
      kind,
      homing,
      x,
      y,
      vx,
      vy,
      angle,
      damage,
      piercing,
      soulEmpowered,
      pureTier,
      life,
      maxLife: life,
      hitIds: new Set<string>(),
      trail: [{ x, y }],
    });
    if (broadcast && owner === 1 && this.netCoop.isConnected()) {
      this.netCoop.sendWorldEvent('arrow', {
        x,
        y,
        angle,
        speed,
        damage,
        piercing,
        soulEmpowered,
        pureTier,
        kind,
        homing,
      });
    }
  }

  private fireMageArcaneBolt(p: PlayerState, aimDir: SlashDirection): void {
    p.bowAimDir = aimDir;
    p.bowRecoilTimer = 0.18;
    p.arrowCooldown = 0.25;
    const pureTier = p.nailDamage >= 24;
    const angle =
      aimDir === 'right'
        ? 0
        : aimDir === 'left'
          ? Math.PI
          : aimDir === 'up'
            ? -Math.PI * 0.5
            : Math.PI * 0.5;
    const ox = p.x + p.w * 0.5 + Math.cos(angle) * 22;
    const oy = p.y + p.h * 0.44 + Math.sin(angle) * 18;
    const dmg = Math.max(9, Math.round(p.nailDamage * 0.92));
    this.spawnArrow(p.playerIndex, ox, oy, angle, 900, dmg, false, false, pureTier, true, 'arcane_bolt', false);
    this.audio.playMageBolt({
      pureTier,
      levitate: aimDir === 'down' && !p.grounded,
      pan: p.playerIndex === 1 ? 0 : computeStereoPan(p.x, this.player.x),
    });
    p.scaleX = aimDir === 'up' || aimDir === 'down' ? 0.92 : 1.08;
    p.scaleY = aimDir === 'up' || aimDir === 'down' ? 1.1 : 0.94;
    this.spawnVfx('ring', ox, oy, 0, 0.52, '#ffffff', pureTier ? '#f5cf72' : '#7ad6ff', 0.16, p.facing);
    this.spawnDirectionalSparks(ox, oy, Math.cos(angle), Math.sin(angle), 7, pureTier ? '#ffebb0' : '#b2ebff', 210);

    // Signature Mage Tech: Downward Arcane Levitation Pulse in mid-air!
    if (aimDir === 'down' && !p.grounded) {
      p.vy = -530;
      p.canAirDash = true;
      p.scaleX = 0.86;
      p.scaleY = 1.2;
      applyCapeWhip(p.capePoints, -p.facing * 2.2, 4.8);
      this.spawnVfx('ring', p.x + p.w * 0.5, p.y + p.h, 0, 0.82, '#e6f8ff', '#62c4ff', 0.22, p.facing);
    }
  }

  private castMageAstralOrbs(p: PlayerState, empowered: boolean): void {
    const baseAngle = p.facing === 1 ? 0 : Math.PI;
    const ox = p.x + p.w * 0.5 + p.facing * 20;
    const oy = p.y + p.h * 0.42;
    const dmg = empowered ? 22 : 18;
    const pureTier = p.nailDamage >= 24;
    const spreads = [-0.62, 0, 0.62];
    for (let i = 0; i < spreads.length; i++) {
      this.spawnArrow(
        p.playerIndex,
        ox,
        oy + (i - 1) * 10,
        baseAngle + spreads[i],
        460,
        dmg,
        false,
        true,
        pureTier,
        true,
        'astral_orb',
        true
      );
    }
    p.bowAimDir = p.facing === 1 ? 'right' : 'left';
    p.bowRecoilTimer = 0.24;
    p.vx = -p.facing * 110;
    p.scaleX = 0.88;
    p.scaleY = 1.14;
    this.audio.playMageAstralOrbs(empowered, p.playerIndex === 1 ? 0 : computeStereoPan(p.x, this.player.x));
    addCameraKick(this.cameraJuice, -p.facing * 5, 0, 0.2, 0.015);
    this.spawnVfx('ring', ox, oy, 0, 1.18, '#ffffff', '#6ecaff', 0.28, p.facing);
    this.spawnDirectionalSparks(ox, oy, p.facing, 0, 16, '#c8f0ff', 260);
    this.emitHud(true);
  }

  private castMageArcaneNova(p: PlayerState, empowered: boolean): void {
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5;
    const radius = empowered ? 185 : 155;
    const dmg = empowered ? 32 : 25;

    p.bowAimDir = 'down';
    p.bowRecoilTimer = 0.28;
    p.invulnTimer = Math.max(p.invulnTimer, 0.35);
    p.scaleX = 1.2;
    p.scaleY = 0.84;

    this.audio.playMageNova(empowered, p.playerIndex === 1 ? 0 : computeStereoPan(p.x, this.player.x));
    addCameraKick(this.cameraJuice, 0, 8, 0.45, 0.024);
    triggerCameraFlash(this.cameraJuice, '#c8eeff', 0.28);
    this.spawnVfx('ring', cx, cy, 0, 2.25, '#ffffff', '#6ac8ff', 0.38, p.facing);
    this.spawnVfx('heal_pillar', cx, p.y + p.h, 0, 1.35, '#ffffff', '#7fd4ff', 0.36, p.facing);
    this.spawnDirectionalSparks(cx, cy, 0, -0.3, 24, '#e0f6ff', 340);

    // Launch twin friendly sapphire floor shockwaves!
    const floorY = p.y + p.h;
    this.shockwaves.push(
      {
        id: `mnova_l_${Math.round(this.time * 1000)}`,
        x: cx - 32,
        y: floorY - 46,
        vx: -430,
        w: 52,
        h: 46,
        life: 0.72,
        maxLife: 0.72,
        friendly: true,
        color: '#82d8ff',
      },
      {
        id: `mnova_r_${Math.round(this.time * 1000)}`,
        x: cx - 20,
        y: floorY - 46,
        vx: 430,
        w: 52,
        h: 46,
        life: 0.72,
        maxLife: 0.72,
        friendly: true,
        color: '#82d8ff',
      }
    );

    // Shatter any cracked breakable floors within Nova reach below the Mage
    for (let i = 0; i < this.level.platforms.length; i++) {
      const pl = this.level.platforms[i];
      if (pl.kind === 'breakable' && !pl.broken) {
        const plCx = pl.x + pl.w * 0.5;
        if (Math.abs(plCx - cx) < pl.w * 0.6 + 80 && pl.y >= p.y && pl.y - (p.y + p.h) < 110) {
          pl.broken = true;
          this.spawnParticleBurst(plCx, pl.y + 10, 24, '#84d8b2', 260, 0.65);
          this.showToast('Passage Secret Ouvert', "La Nova d'Âme brise le sol fissuré !");
        }
      }
    }

    // Damage all nearby enemies, boulder pushers & bosses inside the Nova blast radius
    for (let i = 0; i < this.level.enemies.length; i++) {
      const e = this.level.enemies[i];
      if (!e.alive) continue;
      if (Math.hypot(e.x + e.w * 0.5 - cx, e.y + e.h * 0.5 - cy) <= radius) {
        this.hitEnemy(e, dmg, e.x + e.w * 0.5 >= cx ? 1 : -1, true, p);
      }
    }
    for (let i = 0; i < this.level.boulderPushers.length; i++) {
      const bp = this.level.boulderPushers[i];
      if (!bp.alive) continue;
      if (Math.hypot(bp.x - cx, bp.y - 26 - cy) <= radius) {
        this.hitBoulderPusher(bp, dmg, bp.x >= cx ? 1 : -1, true, p);
      }
    }
    const boss = this.level.boss;
    if (
      boss.active &&
      boss.aiState !== 'defeated' &&
      Math.hypot(boss.x + boss.w * 0.5 - cx, boss.y + boss.h * 0.5 - cy) <= radius + 48
    ) {
      this.hitFalseKnight(dmg, true, p);
    }
    const hornet = this.level.hornet;
    if (
      hornet.active &&
      hornet.aiState !== 'defeated' &&
      Math.hypot(hornet.x + hornet.w * 0.5 - cx, hornet.y + hornet.h * 0.5 - cy) <= radius + 28
    ) {
      this.hitHornet(dmg, true, p);
    }
    const sm = this.level.soulMaster;
    if (
      sm.active &&
      sm.aiState !== 'defeated' &&
      sm.teleportAlpha > 0.35 &&
      Math.hypot(sm.x + sm.w * 0.5 - cx, sm.y + sm.h * 0.5 - cy) <= radius + 36
    ) {
      this.hitSoulMaster(dmg, true, p);
    }
    this.emitHud(true);
  }

  private fireArcherPrimaryShot(p: PlayerState, aimDir: SlashDirection): void {
    p.bowAimDir = aimDir;
    p.bowRecoilTimer = 0.16;
    p.arrowCooldown = 0.24;
    const pureTier = p.nailDamage >= 24;
    const angle =
      aimDir === 'right'
        ? 0
        : aimDir === 'left'
          ? Math.PI
          : aimDir === 'up'
            ? -Math.PI * 0.5
            : Math.PI * 0.5;
    const ox = p.x + p.w * 0.5 + Math.cos(angle) * 20;
    const oy = p.y + p.h * 0.44 + Math.sin(angle) * 18;
    const dmg = Math.max(9, Math.round(p.nailDamage * 0.95));
    this.spawnArrow(p.playerIndex, ox, oy, angle, 980, dmg, false, false, pureTier);
    this.audio.playBowShot(false);
    p.scaleX = aimDir === 'up' || aimDir === 'down' ? 0.92 : 1.1;
    p.scaleY = aimDir === 'up' || aimDir === 'down' ? 1.12 : 0.92;
    this.spawnDirectionalSparks(ox, oy, Math.cos(angle), Math.sin(angle), 6, pureTier ? '#ffe8a8' : '#ffd8e8', 210);

    // Signature Archer Tech: Downward Air-Recoil Vault ("Saut d'Archère")!
    if (aimDir === 'down' && !p.grounded) {
      p.vy = -565;
      p.canAirDash = true;
      p.scaleX = 0.84;
      p.scaleY = 1.22;
      applyCapeWhip(p.capePoints, -p.facing * 2.5, 5.2);
      this.spawnVfx('ring', p.x + p.w * 0.5, p.y + p.h, 0, 0.72, '#ffe8f2', '#c85880', 0.2, p.facing);
    } else if (aimDir === 'right' || aimDir === 'left') {
      p.vx -= Math.cos(angle) * 48;
    }
  }

  private fireArcherFanVolley(p: PlayerState, empowered: boolean): void {
    const baseAngle = p.facing === 1 ? 0 : Math.PI;
    const ox = p.x + p.w * 0.5 + p.facing * 22;
    const oy = p.y + p.h * 0.44;
    const dmg = empowered ? 24 : 20;
    const pureTier = p.nailDamage >= 24;
    const spreads = [-0.24, 0, 0.24];
    for (let i = 0; i < spreads.length; i++) {
      this.spawnArrow(p.playerIndex, ox, oy, baseAngle + spreads[i], 1060, dmg, true, true, pureTier);
    }
    p.bowAimDir = p.facing === 1 ? 'right' : 'left';
    p.bowRecoilTimer = 0.22;
    p.vx = -p.facing * 170;
    p.scaleX = 0.86;
    p.scaleY = 1.15;
    this.audio.playBowShot(true);
    addCameraKick(this.cameraJuice, -p.facing * 6, 0, 0.22, 0.014);
    this.spawnVfx('ring', ox, oy, 0, 1.05, '#ffffff', '#b8dcff', 0.24, p.facing);
    this.spawnDirectionalSparks(ox, oy, p.facing, 0, 14, '#e6f6ff', 280);
    this.emitHud(true);
  }

  private fireArcherArrowRain(p: PlayerState, empowered: boolean): void {
    const ox = p.x + p.w * 0.5;
    const oy = p.y + p.h * 0.65;
    const dmg = empowered ? 22 : 18;
    const pureTier = p.nailDamage >= 24;
    const spreads = [-0.52, -0.26, 0, 0.26, 0.52];
    for (let i = 0; i < spreads.length; i++) {
      this.spawnArrow(p.playerIndex, ox, oy, Math.PI * 0.5 + spreads[i], 1020, dmg, true, true, pureTier);
    }
    p.bowAimDir = 'down';
    p.bowRecoilTimer = 0.26;
    p.vy = -420;
    p.canAirDash = true;
    p.scaleX = 0.84;
    p.scaleY = 1.22;
    this.audio.playBowShot(true);
    addCameraKick(this.cameraJuice, 0, -7, 0.26, 0.018);
    this.spawnVfx('ring', ox, oy, 0, 1.2, '#ffffff', '#c0e4ff', 0.28, p.facing);
    this.spawnDirectionalSparks(ox, oy, 0, 1, 16, '#eef8ff', 290);
    this.emitHud(true);
  }

  private updateArrows(dt: number, platforms: Platform[]): void {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.life -= dt;

      // Homing steering for Mage Astral Soul Orbs
      if (a.homing) {
        let bestX = 0;
        let bestY = 0;
        let bestDist = 480;
        for (let j = 0; j < this.level.enemies.length; j++) {
          const e = this.level.enemies[j];
          if (!e.alive || a.hitIds.has(e.id)) continue;
          const ex = e.x + e.w * 0.5;
          const ey = e.y + e.h * 0.5;
          const dist = Math.hypot(ex - a.x, ey - a.y);
          if (dist < bestDist) {
            bestDist = dist;
            bestX = ex;
            bestY = ey;
          }
        }
        const bosses: Array<{ active: boolean; defeated: boolean; id: string; cx: number; cy: number }> = [
          {
            active: this.level.boss.active,
            defeated: this.level.boss.aiState === 'defeated',
            id: this.level.boss.id,
            cx: this.level.boss.x + this.level.boss.w * 0.5,
            cy: this.level.boss.y + this.level.boss.h * 0.5,
          },
          {
            active: this.level.hornet.active,
            defeated: this.level.hornet.aiState === 'defeated',
            id: this.level.hornet.id,
            cx: this.level.hornet.x + this.level.hornet.w * 0.5,
            cy: this.level.hornet.y + this.level.hornet.h * 0.5,
          },
          {
            active: this.level.soulMaster.active && this.level.soulMaster.teleportAlpha > 0.35,
            defeated: this.level.soulMaster.aiState === 'defeated',
            id: this.level.soulMaster.id,
            cx: this.level.soulMaster.x + this.level.soulMaster.w * 0.5,
            cy: this.level.soulMaster.y + this.level.soulMaster.h * 0.5,
          },
        ];
        for (let b = 0; b < bosses.length; b++) {
          const t = bosses[b];
          if (!t.active || t.defeated || a.hitIds.has(t.id)) continue;
          const dist = Math.hypot(t.cx - a.x, t.cy - a.y);
          if (dist < bestDist) {
            bestDist = dist;
            bestX = t.cx;
            bestY = t.cy;
          }
        }
        for (let j = 0; j < this.boulders.length; j++) {
          const b = this.boulders[j];
          if (!b.active || a.hitIds.has(b.id)) continue;
          const dist = Math.hypot(b.x - a.x, b.y - a.y);
          if (dist < bestDist) {
            bestDist = dist;
            bestX = b.x;
            bestY = b.y;
          }
        }
        for (let j = 0; j < this.level.boulderPushers.length; j++) {
          const bp = this.level.boulderPushers[j];
          if (!bp.alive || a.hitIds.has(bp.id)) continue;
          const dist = Math.hypot(bp.x - a.x, bp.y - 26 - a.y);
          if (dist < bestDist) {
            bestDist = dist;
            bestX = bp.x;
            bestY = bp.y - 26;
          }
        }
        if (bestDist < 480) {
          const dx = bestX - a.x;
          const dy = bestY - a.y;
          const d = Math.hypot(dx, dy) || 1;
          const steer = a.kind === 'arrow' ? 2400 : 1280;
          a.vx += (dx / d) * steer * dt;
          a.vy += (dy / d) * steer * dt;
          const sp = Math.hypot(a.vx, a.vy) || 1;
          const maxSp = a.kind === 'arrow' ? 980 : 540;
          if (sp > maxSp) {
            a.vx = (a.vx / sp) * maxSp;
            a.vy = (a.vy / sp) * maxSp;
          }
          a.angle = Math.atan2(a.vy, a.vx);
        }
      }

      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.trail.push({ x: a.x, y: a.y });
      if (a.trail.length > 7) a.trail.shift();

      const ownerPlayer = a.owner === 2 && this.player2 ? this.player2 : this.player;
      const box = { x: a.x - 10, y: a.y - 8, w: 20, h: 16 };
      const knockDir = (a.vx >= 0 ? 1 : -1) as 1 | -1;
      let consumed = false;

      // Cut grass blades along arrow flight path
      for (let j = 0; j < this.level.grass.length; j++) {
        const g = this.level.grass[j];
        if (!g.cut && rectsOverlap(box, { x: g.x - 4, y: g.y - g.height, w: 8, h: g.height })) {
          g.cut = true;
          this.spawnParticleBurst(g.x, g.y - g.height * 0.5, 3, g.biome === 'greenpath' ? '#62cc9a' : '#5f7a9c', 90, 0.28);
        }
      }

      // Soul Totems
      for (let j = 0; j < this.level.soulTotems.length; j++) {
        const t = this.level.soulTotems[j];
        if (t.charges <= 0 || a.hitIds.has(t.id)) continue;
        if (rectsOverlap(box, t)) {
          a.hitIds.add(t.id);
          t.charges--;
          t.hitFlash = 0.09;
          addSoul(ownerPlayer, 9);
          this.audio.playHit(false);
          this.spawnSoulWisps(t.x + t.w * 0.5, t.y + 26, 5);
          this.emitHud(true);
          if (!a.piercing) {
            consumed = true;
            break;
          }
        }
      }

      // Geo Mineral Crystal Deposits
      if (!consumed) {
        for (let j = 0; j < this.level.geoDeposits.length; j++) {
          const d = this.level.geoDeposits[j];
          if (d.broken || a.hitIds.has(d.id)) continue;
          if (rectsOverlap(box, d)) {
            a.hitIds.add(d.id);
            d.hp--;
            d.hitFlash = 0.09;
            this.audio.playArmorClang();
            this.spawnGeoCoins(d.x + d.w * 0.5, d.y + 12, d.hp <= 0 ? Math.ceil(d.geoReward * 0.6) : Math.ceil(d.geoReward * 0.25));
            this.spawnShards(d.x + d.w * 0.5, d.y + 18, d.hp <= 0 ? 12 : 6, '#bfd3e8', 220);
            if (d.hp <= 0) d.broken = true;
            if (!a.piercing) {
              consumed = true;
              break;
            }
          }
        }
      }

      // Deflect False Knight Ceiling Debris
      if (!consumed) {
        for (let j = 0; j < this.debris.length; j++) {
          const d = this.debris[j];
          if (d.deflected || a.hitIds.has(d.id)) continue;
          if (rectsOverlap(box, { x: d.x - d.radius, y: d.y - d.radius, w: d.radius * 2, h: d.radius * 2 })) {
            a.hitIds.add(d.id);
            d.deflected = true;
            const boss = this.level.boss;
            const dx = boss.x + boss.w * 0.5 - d.x;
            const dy = boss.y + boss.h * 0.4 - d.y;
            const dist = Math.hypot(dx, dy) || 1;
            d.vx = (dx / dist) * 680;
            d.vy = (dy / dist) * 680 - 80;
            this.audio.playPogoTink();
            if (!a.piercing) {
              consumed = true;
              break;
            }
          }
        }
      }

      // Chip & Shatter Rolling Boulders with Arrows / Mage Arcane Bolts
      if (!consumed) {
        for (let j = this.boulders.length - 1; j >= 0; j--) {
          const b = this.boulders[j];
          if (!b.active || a.hitIds.has(b.id)) continue;
          const bRect = { x: b.x - b.radius, y: b.y - b.radius, w: b.radius * 2, h: b.radius * 2 };
          if (rectsOverlap(box, bRect)) {
            a.hitIds.add(b.id);
            const broke = this.hitBoulder(b, a.damage);
            if (broke) this.grantUltimateCharge(ownerPlayer, 'boulder_break');
            if (!a.piercing) {
              consumed = true;
              break;
            }
          }
        }
      }

      const projChargeEvt: UltimateChargeEvent =
        a.kind === 'arrow' ? (a.soulEmpowered ? 'arrow_empowered_hit' : 'arrow_hit') : 'arcane_hit';

      // Strike Shade
      if (!consumed && this.shade.active && !a.hitIds.has('player_shade') && rectsOverlap(box, this.shade)) {
        a.hitIds.add('player_shade');
        this.hitShade(a.damage);
        this.grantUltimateCharge(ownerPlayer, projChargeEvt);
        if (!a.piercing) consumed = true;
      }

      // Strike Enemies
      if (!consumed) {
        for (let j = 0; j < this.level.enemies.length; j++) {
          const e = this.level.enemies[j];
          if (!e.alive || a.hitIds.has(e.id)) continue;
          if (rectsOverlap(box, e)) {
            a.hitIds.add(e.id);
            this.hitEnemy(e, a.damage, knockDir, a.soulEmpowered, ownerPlayer);
            this.grantUltimateCharge(ownerPlayer, projChargeEvt);
            if (!a.piercing) {
              consumed = true;
              break;
            }
          }
        }
      }

      // Strike Quarry-Hauler Boulder Pushers
      if (!consumed) {
        for (let j = 0; j < this.level.boulderPushers.length; j++) {
          const bp = this.level.boulderPushers[j];
          if (!bp.alive || a.hitIds.has(bp.id)) continue;
          if (rectsOverlap(box, getBoulderPusherRect(bp))) {
            a.hitIds.add(bp.id);
            this.hitBoulderPusher(bp, a.damage, knockDir, a.soulEmpowered, ownerPlayer);
            this.grantUltimateCharge(ownerPlayer, projChargeEvt);
            if (!a.piercing) {
              consumed = true;
              break;
            }
          }
        }
      }

      // Strike Bosses
      if (!consumed) {
        const boss = this.level.boss;
        if (boss.active && boss.aiState !== 'defeated' && !a.hitIds.has(boss.id) && rectsOverlap(box, boss)) {
          a.hitIds.add(boss.id);
          this.hitFalseKnight(a.damage, a.soulEmpowered, ownerPlayer);
          this.grantUltimateCharge(ownerPlayer, projChargeEvt);
          if (!a.piercing) consumed = true;
        }
      }
      if (!consumed) {
        const hornet = this.level.hornet;
        if (hornet.active && hornet.aiState !== 'defeated' && !a.hitIds.has(hornet.id) && rectsOverlap(box, hornet)) {
          a.hitIds.add(hornet.id);
          this.hitHornet(a.damage, a.soulEmpowered, ownerPlayer);
          this.grantUltimateCharge(ownerPlayer, projChargeEvt);
          if (!a.piercing) consumed = true;
        }
      }
      if (!consumed) {
        const sm = this.level.soulMaster;
        if (
          sm.active &&
          sm.aiState !== 'defeated' &&
          sm.teleportAlpha > 0.35 &&
          !a.hitIds.has(sm.id) &&
          rectsOverlap(box, sm)
        ) {
          a.hitIds.add(sm.id);
          this.hitSoulMaster(a.damage, a.soulEmpowered, ownerPlayer);
          this.grantUltimateCharge(ownerPlayer, projChargeEvt);
          if (!a.piercing) consumed = true;
        }
      }

      // Platform collision (+ shatter breakable floors on downward Soul-empowered Arrow Rain!)
      if (!consumed) {
        for (let j = 0; j < platforms.length; j++) {
          const pl = platforms[j];
          if (pl.oneWay || pl.broken) continue;
          if (rectsOverlap(box, pl)) {
            if (pl.kind === 'breakable' && a.soulEmpowered && a.vy > 240) {
              pl.broken = true;
              this.audio.playDiveShatter();
              this.spawnParticleBurst(pl.x + pl.w * 0.5, pl.y + 10, 24, '#84d8b2', 260, 0.65);
              this.showToast('Passage Secret Ouvert', 'La Pluie de Flèches brise le sol fissuré !');
            } else {
              consumed = true;
              this.spawnDirectionalSparks(a.x, a.y, -Math.cos(a.angle), -Math.sin(a.angle), 6, a.soulEmpowered ? '#d8f4ff' : '#ffd8e8', 180);
            }
            break;
          }
        }
      }

      if (consumed || a.life <= 0) {
        this.arrows.splice(i, 1);
      }
    }
  }

  private updateRemotePlayer2(dt: number): void {
    const p2 = this.player2;
    if (!p2) return;
    if (this.remoteTarget) {
      p2.x = damp(p2.x, this.remoteTarget.x, 18, dt);
      p2.y = damp(p2.y, this.remoteTarget.y, 18, dt);
    }
    p2.bowRecoilTimer = Math.max(0, p2.bowRecoilTimer - dt);
    if (p2.activeSlash) {
      p2.activeSlash.timer -= dt;
      if (p2.activeSlash.timer <= 0) p2.activeSlash = null;
    }
    this.updateCapeAndAfterimages(p2, dt);
  }

  private applyRemotePlayerSync(pkt: RemotePlayerSyncPacket): void {
    if (!this.player2) {
      this.player2 = this.createPlayerState(2, pkt.characterClass, pkt.x, pkt.y, null);
    }
    const p2 = this.player2;
    this.remoteTarget = { x: pkt.x, y: pkt.y };
    if (Math.hypot(pkt.x - p2.x, pkt.y - p2.y) > 260) {
      p2.x = pkt.x;
      p2.y = pkt.y;
      p2.capePoints = createCapeNodes(p2.x + 14, p2.y + 20, 8, pkt.facing);
    }
    p2.vx = pkt.vx;
    p2.vy = pkt.vy;
    p2.facing = pkt.facing;
    p2.grounded = pkt.grounded;
    p2.wallSlideDir = pkt.wallSlideDir;
    p2.dashTimer = pkt.dashing ? 0.1 : 0;
    p2.focusing = pkt.focusing;
    p2.diving = pkt.diving;
    p2.downed = pkt.downed;
    p2.masks = pkt.masks;
    p2.maxMasks = pkt.maxMasks;
    p2.soul = pkt.soul;
    p2.maxSoul = pkt.maxSoul;
    p2.characterClass = pkt.characterClass;
    p2.bowAimDir = pkt.bowAimDir;
    p2.bowRecoilTimer = pkt.bowRecoilTimer;
    p2.nailDamage = pkt.nailDamage;
    p2.runDist = pkt.runDist;
    if (pkt.slashDir && !p2.activeSlash) {
      p2.activeSlash = createActiveSlash(p2, pkt.slashDir);
    }
  }

  private applyRemoteWorldEvent(evt: CoopWorldEventPacket): void {
    const d = evt.payload;
    if (evt.event === 'arrow') {
      const kind =
        d.kind === 'arcane_bolt' || d.kind === 'astral_orb' ? d.kind : 'arrow';
      this.spawnArrow(
        2,
        Number(d.x || 0),
        Number(d.y || 0),
        Number(d.angle || 0),
        Number(d.speed || 980),
        Number(d.damage || 10),
        Boolean(d.piercing),
        Boolean(d.soulEmpowered),
        Boolean(d.pureTier),
        false,
        kind,
        Boolean(d.homing)
      );
      if (kind === 'arrow') this.audio.playBowShot(Boolean(d.soulEmpowered));
      else if (kind === 'astral_orb') this.audio.playMageAstralOrbs(Boolean(d.soulEmpowered));
      else this.audio.playMageBolt({ pureTier: Boolean(d.pureTier) });
    } else if (evt.event === 'spell') {
      this.spells.push({
        id: `rspell_${Math.round(this.time * 1000)}_${Math.random()}`,
        active: true,
        x: Number(d.x || 0),
        y: Number(d.y || 0),
        vx: Number(d.vx || 600),
        vy: 0,
        w: Number(d.w || 54),
        h: Number(d.h || 34),
        facing: (Number(d.facing) === -1 ? -1 : 1) as 1 | -1,
        damage: Number(d.damage || 18),
        life: 1.05,
        maxLife: 1.05,
        hitIds: new Set<string>(),
        empowered: Boolean(d.empowered),
        owner: 2,
      });
      this.audio.playSpellCast();
    } else if (evt.event === 'enemy_hit') {
      const target = this.level.enemies.find((e) => e.id === String(d.enemyId || ''));
      if (target && target.alive) {
        this.hitEnemy(target, Number(d.damage || 10), (Number(d.knockDir) === -1 ? -1 : 1) as 1 | -1, Boolean(d.isSpell), this.player2 ?? this.player, false);
      }
    } else if (evt.event === 'pusher_hit') {
      const target = this.level.boulderPushers.find((bp) => bp.id === String(d.pusherId || ''));
      if (target && target.alive) {
        this.hitBoulderPusher(target, Number(d.damage || 10), (Number(d.knockDir) === -1 ? -1 : 1) as 1 | -1, Boolean(d.isSpell), this.player2 ?? this.player, false);
      }
    } else if (evt.event === 'boss_hit') {
      const kind = String(d.boss || '');
      const dmg = Number(d.damage || 10);
      const sp = Boolean(d.isSpell);
      if (kind === 'false_knight') this.hitFalseKnight(dmg, sp, this.player2 ?? this.player, false);
      else if (kind === 'hornet') this.hitHornet(dmg, sp, this.player2 ?? this.player, false);
      else if (kind === 'soul_master') this.hitSoulMaster(dmg, sp, this.player2 ?? this.player, false);
    }
  }

  private updateCoopReviveAndTether(dt: number): void {
    const p1 = this.player;
    const p2 = this.player2;
    if (!p2) return;

    // Gentle local co-op tether: if P2 falls far behind (>820px), silk-warp beside P1!
    if (this.coopMode === 'local_coop') {
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (dist > 820) {
        p2.x = p1.x - p1.facing * 36;
        p2.y = p1.y - 6;
        p2.vx = 0;
        p2.vy = 0;
        p2.capePoints = createCapeNodes(p2.x + 14, p2.y + 20, 8, p2.facing);
        this.spawnVfx('ring', p2.x + 14, p2.y + 22, 0, 0.9, '#ffffff', '#f5b2cc', 0.25, p2.facing);
      }
    }

    // Revive logic for either downed player
    const pairs: Array<[PlayerState, PlayerState]> = [
      [p1, p2],
      [p2, p1],
    ];
    for (const [downedPlayer, ally] of pairs) {
      if (!downedPlayer.downed || ally.downed) continue;
      downedPlayer.downedTimer = Math.max(0, downedPlayer.downedTimer - dt);
      const dist = Math.hypot(downedPlayer.x - ally.x, downedPlayer.y - ally.y);
      if (dist < 64) {
        downedPlayer.reviveProgress = Math.min(1, downedPlayer.reviveProgress + dt / 1.2);
      } else {
        downedPlayer.reviveProgress = Math.max(0, downedPlayer.reviveProgress - dt * 0.4);
      }
      if (downedPlayer.reviveProgress >= 1 || downedPlayer.downedTimer <= 0) {
        downedPlayer.downed = false;
        downedPlayer.downedTimer = 0;
        downedPlayer.reviveProgress = 0;
        downedPlayer.masks = Math.min(downedPlayer.maxMasks, 3);
        downedPlayer.invulnTimer = 1.6;
        if (dist > 140) {
          downedPlayer.x = ally.x - ally.facing * 32;
          downedPlayer.y = ally.y - 6;
        }
        this.audio.playFocusHeal();
        this.spawnVfx('heal_pillar', downedPlayer.x + 14, downedPlayer.y + 44, 0, 1.2, '#ffffff', '#ffe4a8', 0.36, downedPlayer.facing);
        this.showToast(
          `J${downedPlayer.playerIndex} Relevé !`,
          'Un lien d’âme vous ramène au combat.'
        );
        this.emitHud(true);
      }
    }
  }

  private triggerDesolateDiveImpact(p: PlayerState, damage: number): void {
    p.diving = false;
    p.vy = 0;
    p.scaleX = 1.3;
    p.scaleY = 0.72;
    this.audio.playDiveShatter();
    this.gamepad.rumble(210, 0.55, 0.9);
    addCameraKick(this.cameraJuice, 0, 16, 0.78, 0.042);
    triggerCameraFlash(this.cameraJuice, '#eef7ff', 0.36);
    this.hitstopTimer = 0.072;

    const cx = p.x + p.w * 0.5;
    const by = p.y + p.h;
    this.spawnVfx('ring', cx, by - 6, 0, 1.8, '#ffffff', '#9bc6f0', 0.34, p.facing);
    this.spawnVfx('heal_pillar', cx, by, 0, 1.45, '#ffffff', '#b8dcff', 0.32, p.facing);
    this.spawnLandingDust(cx, by, true);
    this.spawnShards(cx, by - 4, 16, '#cadcf0', 300);
    this.spawnDirectionalSparks(cx, by - 6, 0, -1, 18, '#ffffff', 320);

    // Twin friendly shockwaves left & right
    this.shockwaves.push(
      { id: `dive_l_${this.time}`, x: cx - 44, y: by - 48, vx: -420, w: 54, h: 48, life: 0.42, maxLife: 0.42, friendly: true },
      { id: `dive_r_${this.time}`, x: cx - 10, y: by - 48, vx: 420, w: 54, h: 48, life: 0.42, maxLife: 0.42, friendly: true }
    );

    // Shatter any cracked breakable floors beneath the Knight!
    const probe = { x: p.x - 18, y: p.y + p.h - 4, w: p.w + 36, h: 24 };
    for (let i = 0; i < this.level.platforms.length; i++) {
      const pl = this.level.platforms[i];
      if (pl.kind === 'breakable' && !pl.broken && rectsOverlap(probe, pl)) {
        pl.broken = true;
        this.spawnParticleBurst(pl.x + pl.w * 0.5, pl.y + 10, 26, '#84d8b2', 260, 0.65);
        this.showToast('Passage Secret Ouvert', 'Le sol fissuré cède sous le Plongeon Désolateur !');
      }
    }

    // AoE dive blast against nearby enemies, boulder pushers & bosses
    const blastBox = { x: cx - 110, y: by - 95, w: 220, h: 110 };
    for (let i = 0; i < this.level.enemies.length; i++) {
      const e = this.level.enemies[i];
      if (e.alive && rectsOverlap(blastBox, e)) {
        this.hitEnemy(e, damage, e.x > cx ? 1 : -1, true, p);
      }
    }
    for (let i = 0; i < this.level.boulderPushers.length; i++) {
      const bp = this.level.boulderPushers[i];
      if (bp.alive && rectsOverlap(blastBox, getBoulderPusherRect(bp))) {
        this.hitBoulderPusher(bp, damage, bp.x > cx ? 1 : -1, true, p);
      }
    }
    if (this.level.boss.active && this.level.boss.aiState !== 'defeated' && rectsOverlap(blastBox, this.level.boss)) {
      this.hitFalseKnight(damage, true, p);
    }
    if (this.level.hornet.active && this.level.hornet.aiState !== 'defeated' && rectsOverlap(blastBox, this.level.hornet)) {
      this.hitHornet(damage, true, p);
    }
    if (
      this.level.soulMaster.active &&
      this.level.soulMaster.aiState !== 'defeated' &&
      this.level.soulMaster.teleportAlpha > 0.35 &&
      rectsOverlap(blastBox, this.level.soulMaster)
    ) {
      this.hitSoulMaster(damage, true, p);
    }
    if (this.shade.active && rectsOverlap(blastBox, this.shade)) {
      this.hitShade(damage);
    }
  }

  private updateCapeAndAfterimages(p: PlayerState, dt: number): void {
    const walkBob =
      p.grounded && p.dashTimer <= 0 && Math.abs(p.vx) > 45
        ? -Math.abs(Math.sin(p.runDist * 0.15)) * 2.2
        : 0;
    const anchorX = p.x + p.w * 0.5 - p.facing * 3.5;
    const anchorY = p.y + 19 + walkBob + (p.focusing ? 3.5 : 0);

    stepCapeCloth(p.capePoints, {
      anchorX,
      anchorY,
      facing: p.facing,
      vx: p.vx,
      vy: p.vy,
      grounded: p.grounded,
      floorY: p.grounded ? p.y + p.h : null,
      wallSlideDir: p.wallSlideDir,
      isDashing: p.dashTimer > 0,
      isFocusing: p.focusing,
      runDist: p.runDist,
      time: this.time,
      dt,
    });

    // Subtle trailing wind/moth-dust wisps peeling off the cape hem when running briskly or dashing
    const speed = Math.hypot(p.vx, p.vy);
    this.capeTrailTimer -= dt;
    if (p.restingBenchId === null && (p.dashTimer > 0 || speed > 220) && this.capeTrailTimer <= 0) {
      this.capeTrailTimer = p.dashTimer > 0 ? 0.025 : 0.075;
      const tail = p.capePoints[p.capePoints.length - 1];
      const isArcher = p.characterClass === 'archer';
      if (tail) {
        this.spawnParticle(
          tail.x + (Math.random() - 0.5) * 4,
          tail.y + (Math.random() - 0.5) * 6,
          -p.vx * 0.18 + (Math.random() - 0.5) * 24,
          -14 - Math.random() * 20,
          p.dashTimer > 0 ? 2.8 : 2.1,
          p.dashTimer > 0 ? (isArcher ? '#ffd0e2' : '#cfe8ff') : isArcher ? '#c6688a' : '#85a6cc',
          p.dashTimer > 0 ? 0.24 : 0.28,
          -18,
          p.dashTimer > 0 ? 'spark' : 'smoke'
        );
      }
    }

    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= dt * 4.5;
      if (p.afterimages[i].alpha <= 0) {
        p.afterimages.splice(i, 1);
      }
    }
  }

  private updateGrass(dt: number): void {
    const activePlayers = this.player2 ? [this.player, this.player2] : [this.player];

    for (let i = 0; i < this.level.grass.length; i++) {
      const g = this.level.grass[i];
      if (g.cut) continue;

      let cutNow = false;
      for (let k = 0; k < activePlayers.length; k++) {
        const pl = activePlayers[k];
        if (pl.activeSlash && rectsOverlap(pl.activeSlash, { x: g.x - 4, y: g.y - g.height, w: 8, h: g.height })) {
          cutNow = true;
          break;
        }
        const pcx = pl.x + pl.w * 0.5;
        const pby = pl.y + pl.h;
        if (Math.abs(pcx - g.x) < 22 && Math.abs(pby - g.y) < 18 && Math.abs(pl.vx) > 25) {
          g.leanVel += Math.sign(pl.vx) * 58 * dt;
        }
      }
      if (cutNow) {
        g.cut = true;
        this.audio.playGrassSlice();
        this.spawnParticleBurst(
          g.x,
          g.y - g.height * 0.5,
          4,
          g.biome === 'greenpath' ? '#62cc9a' : '#5f7a9c',
          110,
          0.35
        );
        continue;
      }

      const breeze = Math.sin(this.time * 1.8 + g.x * 0.02) * 1.6;
      const force = (breeze - g.lean) * 32;
      g.leanVel = (g.leanVel + force * dt) * Math.pow(0.12, dt);
      g.lean = clamp(g.lean + g.leanVel * dt, -14, 14);
    }
  }

  private updateActiveSlash(p: PlayerState, platforms: Platform[]): void {
    const slash = p.activeSlash;
    if (!slash) return;
    const mods = computeCharmModifiers(p.equippedCharms);

    // 1. Nail Pogo off Spikes
    if (slash.dir === 'down' && !slash.pogoTriggered) {
      for (let i = 0; i < this.level.spikes.length; i++) {
        const s = this.level.spikes[i];
        if (s.hazardKind === 'acid') continue;
        if (rectsOverlap(slash, s)) {
          slash.pogoTriggered = true;
          applyPogoBounce(p);
          this.audio.playPogoTink();
          this.gamepad.rumble(55, 0.2, 0.3);
          this.hitstopTimer = 0.028;
          addCameraKick(this.cameraJuice, 0, -6, 0.16, 0.01);
          this.spawnVfx('pogo_spark', p.x + p.w * 0.5, s.y + 2, 0, 1.0, '#ffffff', '#9ecbf7', 0.22, p.facing);
          this.spawnDirectionalSparks(p.x + p.w * 0.5, s.y, 0, -1, 11, '#eef7ff', 240);
          this.grantUltimateCharge(p, 'pogo_hit');
          break;
        }
      }
    }

    // 2. Soul Totems
    for (let i = 0; i < this.level.soulTotems.length; i++) {
      const t = this.level.soulTotems[i];
      if (t.charges <= 0 || slash.hitIds.has(t.id)) continue;
      if (rectsOverlap(slash, t)) {
        slash.hitIds.add(t.id);
        t.charges--;
        t.hitFlash = 0.09;
        addSoul(p, mods.soulPerHit);
        this.audio.playHit(false);
        this.hitstopTimer = 0.032;
        addCameraKick(this.cameraJuice, p.facing * 5, 0, 0.12, 0.008);
        this.spawnVfx('hit_slash', t.x + t.w * 0.5, t.y + 26, (Math.random() - 0.5) * 0.9, 0.95, '#ffffff', '#a8d1f5', 0.18, p.facing);
        this.spawnSoulWisps(t.x + t.w * 0.5, t.y + 26, 6);
        this.spawnDirectionalSparks(t.x + t.w * 0.5, t.y + 26, -p.facing, -0.3, 10, '#f2f9ff', 220);
        this.applySlashRecoil(p, slash);
        this.emitHud(true);
      }
    }

    // 3. Geo Deposits
    for (let i = 0; i < this.level.geoDeposits.length; i++) {
      const d = this.level.geoDeposits[i];
      if (d.broken || slash.hitIds.has(d.id)) continue;
      if (rectsOverlap(slash, d)) {
        slash.hitIds.add(d.id);
        d.hp--;
        d.hitFlash = 0.09;
        this.audio.playArmorClang();
        this.gamepad.rumble(65, 0.25, 0.4);
        this.hitstopTimer = d.hp <= 0 ? 0.048 : 0.032;
        addCameraKick(this.cameraJuice, p.facing * 6, 0, d.hp <= 0 ? 0.26 : 0.16, d.hp <= 0 ? 0.015 : 0.006);
        this.applySlashRecoil(p, slash);
        this.spawnGeoCoins(d.x + d.w * 0.5, d.y + 12, d.hp <= 0 ? Math.ceil(d.geoReward * 0.6) : Math.ceil(d.geoReward * 0.25));
        this.spawnVfx('pogo_spark', d.x + d.w * 0.5, d.y + 18, 0, d.hp <= 0 ? 1.25 : 0.9, '#ffffff', '#b8d0e8', 0.2, p.facing);
        this.spawnShards(d.x + d.w * 0.5, d.y + 18, d.hp <= 0 ? 14 : 7, '#bfd3e8', 240);
        this.spawnDirectionalSparks(d.x + d.w * 0.5, d.y + 18, -p.facing, -0.4, 9, '#f0f7ff', 260);
        if (d.hp <= 0) d.broken = true;
      }
    }

    // 3b. Metallic Stone Wall Deflection Sparks
    if ((slash.dir === 'left' || slash.dir === 'right') && !slash.hitIds.has('wall_clang')) {
      const wallProbe =
        slash.dir === 'right'
          ? { x: p.x + p.w + 4, y: p.y + 6, w: Math.max(22, slash.w - 18), h: p.h - 14 }
          : { x: slash.x + 14, y: p.y + 6, w: Math.max(22, slash.w - 18), h: p.h - 14 };
      for (let i = 0; i < platforms.length; i++) {
        const pl = platforms[i];
        if (pl.oneWay || pl.broken || pl.h < 36) continue;
        if (rectsOverlap(wallProbe, pl)) {
          slash.hitIds.add('wall_clang');
          const hitX = slash.dir === 'right' ? pl.x : pl.x + pl.w;
          const hitY = p.y + p.h * 0.48;
          const normalX = slash.dir === 'right' ? -1 : 1;
          this.audio.playWallClang();
          this.gamepad.rumble(35, 0.12, 0.2);
          addCameraKick(this.cameraJuice, normalX * 3.5, 0, 0.08, 0);
          this.spawnVfx('pogo_spark', hitX, hitY, 0, 0.72, '#fff5e0', '#ffb86c', 0.16, normalX as 1 | -1);
          this.spawnDirectionalSparks(hitX, hitY, normalX, -0.25, 8, '#ffe3b3', 240);
          this.applySlashRecoil(p, slash);
          break;
        }
      }
    }

    // 4. Deflect False Knight Ceiling Debris
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      if (d.deflected || slash.hitIds.has(d.id)) continue;
      const dRect = { x: d.x - d.radius, y: d.y - d.radius, w: d.radius * 2, h: d.radius * 2 };
      if (rectsOverlap(slash, dRect)) {
        slash.hitIds.add(d.id);
        d.deflected = true;
        const boss = this.level.boss;
        const dx = boss.x + boss.w * 0.5 - d.x;
        const dy = boss.y + boss.h * 0.4 - d.y;
        const dist = Math.hypot(dx, dy) || 1;
        d.vx = (dx / dist) * 680;
        d.vy = (dy / dist) * 680 - 80;
        this.audio.playPogoTink();
        this.hitstopTimer = 0.04;
        this.spawnParticleBurst(d.x, d.y, 12, '#eef6ff', 220, 0.35);
        this.applySlashRecoil(p, slash);
      }
    }

    // 4b. Nail-Pogo & Chip Rolling Basalt Boulders!
    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      if (!b.active || slash.hitIds.has(b.id)) continue;
      const bRect = { x: b.x - b.radius, y: b.y - b.radius, w: b.radius * 2, h: b.radius * 2 };
      if (rectsOverlap(slash, bRect)) {
        slash.hitIds.add(b.id);
        const broke = this.hitBoulder(b, p.nailDamage);
        if (broke) this.grantUltimateCharge(p, 'boulder_break');
        if (slash.dir === 'down' && !slash.pogoTriggered) {
          slash.pogoTriggered = true;
          applyPogoBounce(p);
          this.audio.playPogoTink();
          this.spawnVfx('pogo_spark', b.x, b.y - b.radius * 0.7, 0, 1.05, '#ffffff', '#b8dcff', 0.19, p.facing);
          this.grantUltimateCharge(p, 'pogo_hit');
        } else {
          this.applySlashRecoil(p, slash);
        }
      }
    }

    const meleeChargeEvt: UltimateChargeEvent = slash.dir === 'down' ? 'pogo_hit' : 'nail_hit';

    // 5. Strike Shade
    if (this.shade.active && !slash.hitIds.has('player_shade') && rectsOverlap(slash, this.shade)) {
      slash.hitIds.add('player_shade');
      this.hitShade(p.nailDamage);
      this.grantUltimateCharge(p, meleeChargeEvt);
      this.applySlashRecoil(p, slash);
    }

    // 6. Strike Enemies
    for (let i = 0; i < this.level.enemies.length; i++) {
      const e = this.level.enemies[i];
      if (!e.alive || slash.hitIds.has(e.id)) continue;
      if (rectsOverlap(slash, e)) {
        slash.hitIds.add(e.id);
        this.hitEnemy(e, p.nailDamage, slash.dir === 'left' ? -1 : slash.dir === 'right' ? 1 : p.facing, false, p);
        this.grantUltimateCharge(p, meleeChargeEvt);
        this.applySlashRecoil(p, slash);
      }
    }

    // 6b. Strike Quarry-Hauler Boulder Pushers (including downward Nail Pogo!)
    for (let i = 0; i < this.level.boulderPushers.length; i++) {
      const bp = this.level.boulderPushers[i];
      if (!bp.alive || slash.hitIds.has(bp.id)) continue;
      if (rectsOverlap(slash, getBoulderPusherRect(bp))) {
        slash.hitIds.add(bp.id);
        this.hitBoulderPusher(bp, p.nailDamage, slash.dir === 'left' ? -1 : slash.dir === 'right' ? 1 : p.facing, false, p);
        this.grantUltimateCharge(p, meleeChargeEvt);
        if (slash.dir === 'down' && !slash.pogoTriggered) {
          slash.pogoTriggered = true;
          applyPogoBounce(p);
          this.audio.playPogoTink();
          this.spawnVfx('pogo_spark', bp.x, bp.y - 48, 0, 1.0, '#ffffff', '#ffd096', 0.19, p.facing);
        } else {
          this.applySlashRecoil(p, slash);
        }
      }
    }

    // 7. Strike False Knight
    const boss = this.level.boss;
    if (boss.active && boss.aiState !== 'defeated' && !slash.hitIds.has(boss.id)) {
      if (rectsOverlap(slash, boss)) {
        slash.hitIds.add(boss.id);
        this.hitFalseKnight(p.nailDamage, false, p);
        this.grantUltimateCharge(p, meleeChargeEvt);
        this.applySlashRecoil(p, slash);
      }
    }

    // 8. Strike Hornet
    const hornet = this.level.hornet;
    if (hornet.active && hornet.aiState !== 'defeated' && !slash.hitIds.has(hornet.id)) {
      if (rectsOverlap(slash, hornet)) {
        slash.hitIds.add(hornet.id);
        this.hitHornet(p.nailDamage, false, p);
        this.grantUltimateCharge(p, meleeChargeEvt);
        this.applySlashRecoil(p, slash);
      }
    }

    // 9. Strike Soul Master
    const sm = this.level.soulMaster;
    if (sm.active && sm.aiState !== 'defeated' && sm.teleportAlpha > 0.35 && !slash.hitIds.has(sm.id)) {
      if (rectsOverlap(slash, sm)) {
        slash.hitIds.add(sm.id);
        this.hitSoulMaster(p.nailDamage, false, p);
        this.grantUltimateCharge(p, meleeChargeEvt);
        this.applySlashRecoil(p, slash);
      }
    }
  }

  private applySlashRecoil(p: PlayerState, slash: NonNullable<PlayerState['activeSlash']>): void {
    if (slash.dir === 'down' && !slash.pogoTriggered) {
      slash.pogoTriggered = true;
      applyPogoBounce(p);
    } else if (slash.dir === 'right') {
      p.vx = Math.min(p.vx, -PHYSICS.NAIL_RECOIL_VX);
    } else if (slash.dir === 'left') {
      p.vx = Math.max(p.vx, PHYSICS.NAIL_RECOIL_VX);
    }
  }

  private castVengefulSpirit(p: PlayerState, damage: number, empowered: boolean): void {
    this.audio.playSpellCast();
    this.gamepad.rumble(100, 0.35, 0.45);
    this.trauma = Math.min(1, this.trauma + 0.22);
    p.vx = -p.facing * 165;
    p.scaleX = 0.86;
    p.scaleY = 1.16;

    const w = empowered ? 68 : 54;
    const h = empowered ? 44 : 34;
    const sx = p.facing === 1 ? p.x + p.w : p.x - w;
    const sy = p.y + 4 - (h - 34) * 0.5;
    const vx = p.facing * PHYSICS.VENGEFUL_SPIRIT_SPEED;
    this.spells.push({
      id: `spell_${Math.round(this.time * 1000)}_${Math.random()}`,
      active: true,
      x: sx,
      y: sy,
      vx,
      vy: 0,
      w,
      h,
      facing: p.facing,
      damage,
      life: 1.05,
      maxLife: 1.05,
      hitIds: new Set<string>(),
      empowered,
      owner: p.playerIndex,
    });
    if (p.playerIndex === 1 && this.netCoop.isConnected()) {
      this.netCoop.sendWorldEvent('spell', { x: sx, y: sy, vx, w, h, facing: p.facing, damage, empowered });
    }

    this.spawnParticleBurst(p.x + p.w * 0.5 + p.facing * 20, p.y + 20, 16, '#f4f9ff', 220, 0.38);
    this.emitHud(true);
  }

  private grantUltimateCharge(p: PlayerState, event: UltimateChargeEvent, dt = 0): void {
    const becameReady = addUltimateCharge(p, event, dt);
    if (becameReady) {
      const def = ULTIMATE_DEFS[p.characterClass];
      this.audio.playUltimateReady();
      const cx = p.x + p.w * 0.5;
      const cy = p.y + p.h * 0.45;
      this.spawnVfx('ring', cx, cy, 0, 1.55, '#ffffff', def.accent, 0.42, p.facing);
      this.spawnParticleBurst(cx, cy, 18, def.accent, 210, 0.5);
      this.emitHud(true);
    }
  }

  private triggerUltimate(p: PlayerState, kind: UltimateKind): void {
    const def = ULTIMATE_DEFS[p.characterClass];
    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.48;
    const pad = p.playerIndex === 1 ? this.gamepad : this.gamepad2;

    p.focusing = false;
    p.focusTimer = 0;

    if (kind === 'void_shriek') {
      p.invulnTimer = Math.max(p.invulnTimer, 1.05);
      p.vy = -115;
      p.vx *= 0.25;
      p.scaleX = 1.24;
      p.scaleY = 0.84;
      this.audio.playUltimateVoidShriek();
      pad.rumble(280, 0.75, 1.0);
      addCameraKick(this.cameraJuice, 0, -14, 0.85, 0.045);
      triggerCameraFlash(this.cameraJuice, '#080c18', 0.42);
      this.hitstopTimer = 0.065;
      this.spawnVfx('void_crack', cx, cy, 0, 1.85, '#050810', '#eef6ff', 0.45, p.facing);
      this.spawnVfx('ring', cx, cy, 0, 2.35, '#ffffff', '#7ba4d4', 0.42, p.facing);
      this.spawnParticleBurst(cx, cy, 32, '#070b14', 340, 0.65);
      this.spawnParticleBurst(cx, cy, 20, '#eef7ff', 310, 0.52);

      this.ultimates.push({
        id: `ult_${++this.ultimateSeq}`,
        kind,
        owner: p.playerIndex,
        x: cx,
        y: cy,
        facing: p.facing,
        timer: def.duration,
        duration: def.duration,
        pulseTimer: 0.02,
        waveCount: 0,
        boltTargets: [],
      });
    } else if (kind === 'crimson_barrage') {
      p.invulnTimer = Math.max(p.invulnTimer, 0.9);
      p.vy = -85;
      p.vx *= 0.35;
      p.canAirDash = true;
      p.canDoubleJump = true;
      p.bowAimDir = 'down';
      p.bowRecoilTimer = 0.35;
      p.scaleX = 0.84;
      p.scaleY = 1.24;
      this.audio.playUltimateSilkBarrage();
      pad.rumble(190, 0.45, 0.7);
      addCameraKick(this.cameraJuice, 0, -10, 0.52, 0.032);
      triggerCameraFlash(this.cameraJuice, '#ffd8e8', 0.24);
      this.hitstopTimer = 0.055;
      this.spawnVfx('wing_burst', cx, cy, 0, 1.65, '#fff0f6', '#e0648b', 0.46, p.facing);
      this.spawnVfx('ring', cx, cy, 0, 1.85, '#ffffff', '#f089aa', 0.36, p.facing);
      this.spawnParticleBurst(cx, cy, 26, '#ffd2e4', 280, 0.55);

      this.ultimates.push({
        id: `ult_${++this.ultimateSeq}`,
        kind,
        owner: p.playerIndex,
        x: cx,
        y: cy,
        facing: p.facing,
        timer: def.duration,
        duration: def.duration,
        pulseTimer: 0.04,
        waveCount: 0,
        boltTargets: [],
      });
    } else {
      // astral_singularity
      p.invulnTimer = Math.max(p.invulnTimer, 0.72);
      p.bowAimDir = p.facing === 1 ? 'right' : 'left';
      p.bowRecoilTimer = 0.42;
      p.vx = -p.facing * 135;
      p.scaleX = 0.88;
      p.scaleY = 1.16;
      const sx = clamp(cx + p.facing * 155, 80, this.level.worldWidth - 80);
      const sy = cy - 26;
      this.audio.playUltimateAstralCast();
      pad.rumble(180, 0.42, 0.68);
      addCameraKick(this.cameraJuice, -p.facing * 9, -4, 0.46, 0.026);
      triggerCameraFlash(this.cameraJuice, '#c8f2ff', 0.28);
      this.hitstopTimer = 0.05;
      this.spawnVfx('ring', sx, sy, 0, 2.2, '#ffffff', '#64cbff', 0.44, p.facing);
      this.spawnParticleBurst(sx, sy, 28, '#9ce8ff', 260, 0.58);

      this.ultimates.push({
        id: `ult_${++this.ultimateSeq}`,
        kind,
        owner: p.playerIndex,
        x: sx,
        y: sy,
        facing: p.facing,
        timer: def.duration,
        duration: def.duration,
        pulseTimer: 0.22,
        waveCount: 0,
        boltTargets: [],
      });
    }

    this.emitHud(true);
  }

  private damageTargetsInRadius(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    owner: PlayerState,
    boulderDamage = 40
  ): Array<{ x: number; y: number }> {
    const hitPoints: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < this.level.enemies.length; i++) {
      const e = this.level.enemies[i];
      if (!e.alive) continue;
      const ex = e.x + e.w * 0.5;
      const ey = e.y + e.h * 0.5;
      if (Math.hypot(ex - cx, ey - cy) <= radius) {
        this.hitEnemy(e, damage, ex >= cx ? 1 : -1, true, owner);
        hitPoints.push({ x: ex, y: ey });
      }
    }

    for (let i = 0; i < this.level.boulderPushers.length; i++) {
      const bp = this.level.boulderPushers[i];
      if (!bp.alive) continue;
      const px = bp.x;
      const py = bp.y - 26;
      if (Math.hypot(px - cx, py - cy) <= radius) {
        this.hitBoulderPusher(bp, damage, px >= cx ? 1 : -1, true, owner);
        hitPoints.push({ x: px, y: py });
      }
    }

    if (this.shade.active) {
      const sx = this.shade.x + this.shade.w * 0.5;
      const sy = this.shade.y + this.shade.h * 0.5;
      if (Math.hypot(sx - cx, sy - cy) <= radius) {
        this.hitShade(damage);
        hitPoints.push({ x: sx, y: sy });
      }
    }

    const boss = this.level.boss;
    if (boss.active && boss.aiState !== 'defeated') {
      const bx = boss.x + boss.w * 0.5;
      const by = boss.y + boss.h * 0.5;
      if (Math.hypot(bx - cx, by - cy) <= radius + 48) {
        this.hitFalseKnight(damage, true, owner);
        hitPoints.push({ x: bx, y: by });
      }
    }

    const hornet = this.level.hornet;
    if (hornet.active && hornet.aiState !== 'defeated') {
      const hx = hornet.x + hornet.w * 0.5;
      const hy = hornet.y + hornet.h * 0.5;
      if (Math.hypot(hx - cx, hy - cy) <= radius + 28) {
        this.hitHornet(damage, true, owner);
        hitPoints.push({ x: hx, y: hy });
      }
    }

    const sm = this.level.soulMaster;
    if (sm.active && sm.aiState !== 'defeated' && sm.teleportAlpha > 0.35) {
      const smx = sm.x + sm.w * 0.5;
      const smy = sm.y + sm.h * 0.5;
      if (Math.hypot(smx - cx, smy - cy) <= radius + 36) {
        this.hitSoulMaster(damage, true, owner);
        hitPoints.push({ x: smx, y: smy });
      }
    }

    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      if (!b.active) continue;
      if (Math.hypot(b.x - cx, b.y - cy) <= radius + b.radius) {
        this.hitBoulder(b, boulderDamage);
        hitPoints.push({ x: b.x, y: b.y });
      }
    }

    return hitPoints;
  }

  private findUltimateTarget(ox: number, oy: number, maxRange: number): { x: number; y: number } | null {
    let bestX = 0;
    let bestY = 0;
    let bestDist = maxRange;

    for (let i = 0; i < this.level.enemies.length; i++) {
      const e = this.level.enemies[i];
      if (!e.alive) continue;
      const ex = e.x + e.w * 0.5;
      const ey = e.y + e.h * 0.5;
      const d = Math.hypot(ex - ox, ey - oy);
      if (d < bestDist) {
        bestDist = d;
        bestX = ex;
        bestY = ey;
      }
    }

    const bosses = [
      { active: this.level.boss.active && this.level.boss.aiState !== 'defeated', x: this.level.boss.x + this.level.boss.w * 0.5, y: this.level.boss.y + this.level.boss.h * 0.5 },
      { active: this.level.hornet.active && this.level.hornet.aiState !== 'defeated', x: this.level.hornet.x + this.level.hornet.w * 0.5, y: this.level.hornet.y + this.level.hornet.h * 0.5 },
      { active: this.level.soulMaster.active && this.level.soulMaster.aiState !== 'defeated' && this.level.soulMaster.teleportAlpha > 0.35, x: this.level.soulMaster.x + this.level.soulMaster.w * 0.5, y: this.level.soulMaster.y + this.level.soulMaster.h * 0.5 },
    ];
    for (let i = 0; i < bosses.length; i++) {
      if (!bosses[i].active) continue;
      const d = Math.hypot(bosses[i].x - ox, bosses[i].y - oy);
      if (d < bestDist) {
        bestDist = d;
        bestX = bosses[i].x;
        bestY = bosses[i].y;
      }
    }

    for (let i = 0; i < this.boulders.length; i++) {
      const b = this.boulders[i];
      if (!b.active) continue;
      const d = Math.hypot(b.x - ox, b.y - oy);
      if (d < bestDist) {
        bestDist = d;
        bestX = b.x;
        bestY = b.y;
      }
    }

    for (let i = 0; i < this.level.boulderPushers.length; i++) {
      const bp = this.level.boulderPushers[i];
      if (!bp.alive) continue;
      const d = Math.hypot(bp.x - ox, bp.y - 26 - oy);
      if (d < bestDist) {
        bestDist = d;
        bestX = bp.x;
        bestY = bp.y - 26;
      }
    }

    return bestDist < maxRange ? { x: bestX, y: bestY } : null;
  }

  private updateUltimates(dt: number): void {
    for (let i = this.ultimates.length - 1; i >= 0; i--) {
      const u = this.ultimates[i];
      const owner = u.owner === 2 && this.player2 ? this.player2 : this.player;
      u.timer -= dt;
      u.pulseTimer -= dt;

      if (u.kind === 'void_shriek') {
        u.x = owner.x + owner.w * 0.5;
        u.y = owner.y + owner.h * 0.45;
        u.facing = owner.facing;

        if (Math.random() < 0.72) {
          const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
          const rad = 18 + Math.random() * 58;
          this.spawnParticle(
            u.x + Math.cos(ang) * rad,
            u.y + Math.sin(ang) * rad,
            Math.cos(ang) * (120 + Math.random() * 190),
            Math.sin(ang) * (150 + Math.random() * 210) - 90,
            4.5 + Math.random() * 3.5,
            Math.random() < 0.65 ? '#060a14' : '#e4f2ff',
            0.42,
            -90,
            'smoke'
          );
        }

        if (u.pulseTimer <= 0 && u.waveCount < 4) {
          u.pulseTimer = 0.28;
          u.waveCount++;
          this.damageTargetsInRadius(u.x, u.y - 42, 265, 26, owner, 50);
          addCameraKick(this.cameraJuice, 0, -6, 0.32, 0.016);
          this.spawnVfx('ring', u.x, u.y - 24, 0, 2.55, '#eef7ff', '#16243d', 0.3, u.facing);
          this.spawnDirectionalSparks(u.x, u.y - 20, 0, -1, 14, '#ffffff', 340);
        }
      } else if (u.kind === 'crimson_barrage') {
        u.x = owner.x + owner.w * 0.5;
        u.y = owner.y + owner.h * 0.46;
        u.facing = owner.facing;

        if (u.pulseTimer <= 0 && u.waveCount < 14) {
          u.pulseTimer = 0.095;
          u.waveCount++;
          const target = this.findUltimateTarget(u.x, u.y, 760);
          const ox = u.x + (Math.random() - 0.5) * 28;
          const oy = u.y - 10 + (Math.random() - 0.5) * 18;
          let angle: number;
          if (target) {
            angle = Math.atan2(target.y - oy, target.x - ox) + (Math.random() - 0.5) * 0.14;
          } else {
            const fanT = (u.waveCount % 7) / 6 - 0.5;
            angle = (owner.facing === 1 ? 0.34 : Math.PI - 0.34) + fanT * 0.72;
          }
          const pureTier = owner.nailDamage >= 24;
          this.spawnArrow(owner.playerIndex, ox, oy, angle, 980, 20, true, true, pureTier, true, 'arrow', true);
          this.audio.playBowShot(true);
          this.spawnDirectionalSparks(ox, oy, Math.cos(angle), Math.sin(angle), 5, '#ffd4e6', 230);
        }
      } else {
        // astral_singularity: gravitational pull + crackling celestial lightning + Supernova Detonation
        for (let j = 0; j < this.level.enemies.length; j++) {
          const e = this.level.enemies[j];
          if (!e.alive) continue;
          const dx = u.x - (e.x + e.w * 0.5);
          const dy = u.y - (e.y + e.h * 0.5);
          const dist = Math.hypot(dx, dy);
          if (dist > 18 && dist < 245) {
            const pull = (1 - dist / 245) * 380;
            e.vx += (dx / dist) * pull * dt;
            e.vy += (dy / dist) * pull * 0.45 * dt;
          }
        }
        for (let j = 0; j < this.boulders.length; j++) {
          const b = this.boulders[j];
          if (!b.active) continue;
          const dx = u.x - b.x;
          const dy = u.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 22 && dist < 225) {
            b.vx += (dx / dist) * 320 * dt;
            b.vy += (dy / dist) * 180 * dt;
          }
        }

        if (Math.random() < 0.65) {
          const a = Math.random() * Math.PI * 2;
          const rad = 110 + Math.random() * 60;
          this.spawnParticle(
            u.x + Math.cos(a) * rad,
            u.y + Math.sin(a) * rad,
            -Math.cos(a) * 160,
            -Math.sin(a) * 160,
            2.6 + Math.random() * 1.8,
            Math.random() < 0.35 ? '#f5dca2' : '#94e6ff',
            0.42,
            0,
            'spark'
          );
        }

        if (u.pulseTimer <= 0 && u.waveCount < 5 && u.timer > 0.16) {
          u.pulseTimer = 0.34;
          u.waveCount++;
          const hits = this.damageTargetsInRadius(u.x, u.y, 215, 16, owner, 24);
          if (hits.length > 0) {
            u.boltTargets = hits.slice(0, 4);
          } else {
            u.boltTargets = [0, 1, 2].map((k) => {
              const a = this.time * 2.1 + k * ((Math.PI * 2) / 3) + u.waveCount * 0.4;
              return { x: u.x + Math.cos(a) * 145, y: u.y + Math.sin(a) * 115 };
            });
          }
          addCameraKick(this.cameraJuice, 0, -3, 0.2, 0.01);
          this.spawnVfx('ring', u.x, u.y, 0, 1.95, '#e8fbff', '#62c8ff', 0.28, u.facing);
        }

        if (u.timer <= 0) {
          // SUPERNOVA SHATTER DETONATION!
          this.audio.playUltimateAstralDetonate();
          this.damageTargetsInRadius(u.x, u.y, 235, 48, owner, 90);
          addCameraKick(this.cameraJuice, 0, 12, 0.88, 0.048);
          triggerCameraFlash(this.cameraJuice, '#dcf6ff', 0.45);
          this.hitstopTimer = 0.068;
          this.spawnVfx('ring', u.x, u.y, 0, 3.1, '#ffffff', '#6acaff', 0.44, u.facing);
          this.spawnVfx('heal_pillar', u.x, u.y + 90, 0, 1.65, '#ffffff', '#f5dca2', 0.38, u.facing);
          this.spawnParticleBurst(u.x, u.y, 38, '#a6ecff', 380, 0.65);
          this.spawnParticleBurst(u.x, u.y, 20, '#ffefc2', 320, 0.55);
        }
      }

      if (u.timer <= 0) {
        this.ultimates.splice(i, 1);
      }
    }
  }

  private updateSpells(dt: number, platforms: Platform[]): void {
    for (let i = this.spells.length - 1; i >= 0; i--) {
      const s = this.spells[i];
      s.x += s.vx * dt;
      s.life -= dt;
      const ownerPlayer = s.owner === 2 && this.player2 ? this.player2 : this.player;

      if (Math.random() < 0.7) {
        this.spawnParticle(
          s.x + s.w * 0.5 - s.facing * 16,
          s.y + s.h * 0.5 + (Math.random() - 0.5) * 18,
          -s.facing * 60,
          (Math.random() - 0.5) * 35,
          3.2,
          '#e8f4ff',
          0.24,
          0
        );
      }

      for (let j = 0; j < this.level.enemies.length; j++) {
        const e = this.level.enemies[j];
        if (!e.alive || s.hitIds.has(e.id)) continue;
        if (rectsOverlap(s, e)) {
          s.hitIds.add(e.id);
          this.hitEnemy(e, s.damage, s.facing, true, ownerPlayer);
        }
      }

      for (let j = 0; j < this.level.boulderPushers.length; j++) {
        const bp = this.level.boulderPushers[j];
        if (!bp.alive || s.hitIds.has(bp.id)) continue;
        if (rectsOverlap(s, getBoulderPusherRect(bp))) {
          s.hitIds.add(bp.id);
          this.hitBoulderPusher(bp, s.damage, s.facing, true, ownerPlayer);
        }
      }

      for (let j = this.boulders.length - 1; j >= 0; j--) {
        const b = this.boulders[j];
        if (!b.active || s.hitIds.has(b.id)) continue;
        const bRect = { x: b.x - b.radius, y: b.y - b.radius, w: b.radius * 2, h: b.radius * 2 };
        if (rectsOverlap(s, bRect)) {
          s.hitIds.add(b.id);
          this.hitBoulder(b, s.damage * 1.4);
        }
      }

      if (this.shade.active && !s.hitIds.has('player_shade') && rectsOverlap(s, this.shade)) {
        s.hitIds.add('player_shade');
        this.hitShade(s.damage);
      }

      const boss = this.level.boss;
      if (boss.active && boss.aiState !== 'defeated' && !s.hitIds.has(boss.id) && rectsOverlap(s, boss)) {
        s.hitIds.add(boss.id);
        this.hitFalseKnight(s.damage, true, ownerPlayer);
      }

      const hornet = this.level.hornet;
      if (hornet.active && hornet.aiState !== 'defeated' && !s.hitIds.has(hornet.id) && rectsOverlap(s, hornet)) {
        s.hitIds.add(hornet.id);
        this.hitHornet(s.damage, true, ownerPlayer);
      }

      const sm = this.level.soulMaster;
      if (
        sm.active &&
        sm.aiState !== 'defeated' &&
        sm.teleportAlpha > 0.35 &&
        !s.hitIds.has(sm.id) &&
        rectsOverlap(s, sm)
      ) {
        s.hitIds.add(sm.id);
        this.hitSoulMaster(s.damage, true, ownerPlayer);
      }

      let hitWall = false;
      for (let j = 0; j < platforms.length; j++) {
        const pl = platforms[j];
        if (pl.oneWay || pl.broken) continue;
        if (rectsOverlap(s, pl)) {
          hitWall = true;
          break;
        }
      }

      if (hitWall || s.life <= 0) {
        this.spawnParticleBurst(s.x + s.w * 0.5, s.y + s.h * 0.5, 14, '#e6f3ff', 180, 0.32);
        this.spells.splice(i, 1);
      }
    }
  }

  private addSplatter(x: number, y: number, color: string): void {
    // Strictly snap splatter marks to a real stone floor below — never float ovals in mid-air!
    let bestY: number | null = null;
    for (let i = 0; i < this.level.platforms.length; i++) {
      const pl = this.level.platforms[i];
      if (pl.broken || pl.kind === 'gate') continue;
      if (x < pl.x + 8 || x > pl.x + pl.w - 8) continue;
      const dy = pl.y - y;
      if (dy >= -18 && dy <= 140) {
        if (bestY === null || pl.y < bestY) bestY = pl.y;
      }
    }
    if (bestY === null) return;
    this.splatters.push({ x, y: bestY + 1, radius: 5.5 + Math.random() * 6.5, color, alpha: 0.42 });
    if (this.splatters.length > MAX_SPLATTERS) {
      this.splatters.shift();
    }
  }

  private hitShade(damage: number): void {
    const sh = this.shade;
    sh.hp -= damage;
    sh.hitFlash = 0.1;
    this.audio.playHit(sh.hp <= 0);
    this.hitstopTimer = sh.hp <= 0 ? 0.08 : 0.035;
    this.spawnParticleBurst(sh.x + 16, sh.y + 22, sh.hp <= 0 ? 28 : 12, '#0a0f18', 220, 0.5);
    this.spawnParticleBurst(sh.x + 16, sh.y + 22, 10, '#eef5ff', 170, 0.4);

    if (sh.hp <= 0) {
      const reclaimed = reclaimShade(this.player, sh);
      this.audio.playFocusHeal();
      this.showToast(
        'Ombre Apaisée',
        reclaimed > 0
          ? `Âme restaurée et ${reclaimed} Geo récupérés !`
          : "Votre réceptacle d'Âme est entièrement réparé."
      );
      this.emitHud(true);
    }
  }

  private updateShade(dt: number): void {
    const sh = this.shade;
    if (!sh.active) return;
    sh.bobPhase += dt;
    const p = this.player;
    const dx = p.x - sh.x;
    const dy = p.y - sh.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 380) {
      sh.vx = damp(sh.vx, (dx / (dist || 1)) * 115, 3, dt);
      sh.vy = damp(sh.vy, (dy / (dist || 1)) * 115, 3, dt);
    } else {
      sh.vx = damp(sh.vx, 0, 3, dt);
      sh.vy = damp(sh.vy, Math.sin(sh.bobPhase * 2.2) * 20, 3, dt);
    }
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;

    if (rectsOverlap(p, sh)) {
      this.damagePlayer(1, p.x < sh.x ? -1 : 1, false);
    }
  }

  private hitEnemy(
    e: EnemyEntity,
    damage: number,
    knockDir: 1 | -1,
    isSpell: boolean,
    attacker: PlayerState = this.player,
    broadcast = true
  ): void {
    const mods = computeCharmModifiers(attacker.equippedCharms);
    e.hp -= damage;
    e.hitFlash = 0.09;
    e.vx = knockDir * (e.kind === 'husk_guard' ? 95 : e.kind === 'sentry' ? 140 : 220);
    if (e.kind !== 'vengefly' && e.kind !== 'squit' && e.kind !== 'winged_sentry') {
      e.vy = -120;
    }

    if (!isSpell) {
      addSoul(attacker, mods.soulPerHit);
    }
    if (broadcast && attacker.playerIndex === 1 && this.netCoop.isConnected()) {
      this.netCoop.sendWorldEvent('enemy_hit', { enemyId: e.id, damage, knockDir, isSpell });
    }

    const killed = e.hp <= 0;
    const hitX = e.x + e.w * 0.5;
    const hitY = e.y + e.h * 0.5;
    const pan = computeStereoPan(hitX, this.player.x + this.player.w * 0.5);
    this.audio.playHit(killed, pan);
    this.audio.playEnemyCry(e.kind, killed ? 'death' : 'hurt', pan);
    this.gamepad.rumble(killed ? 130 : 60, killed ? 0.35 : 0.22, killed ? 0.65 : 0.28);
    this.hitstopTimer = killed ? 0.072 : 0.042;
    addCameraKick(
      this.cameraJuice,
      knockDir * (killed ? 11 : 6.5),
      killed ? -3.5 : 0,
      killed ? 0.38 : 0.18,
      killed ? 0.022 : 0.008
    );

    const splashColor =
      e.kind === 'mosskin' || e.kind === 'squit'
        ? '#6be3a6'
        : e.kind === 'sentry' || e.kind === 'winged_sentry'
          ? '#8cc5f5'
          : e.kind === 'crawlid'
            ? '#c8daee'
            : '#ff9438';
    const slashAngle = (Math.random() - 0.5) * 0.75 + (knockDir < 0 ? Math.PI : 0);
    this.spawnVfx('hit_slash', hitX, hitY, slashAngle, killed ? 1.35 : 1.0, '#ffffff', splashColor, killed ? 0.24 : 0.18, knockDir);
    if (killed) {
      this.spawnVfx('ring', hitX, hitY, 0, 1.15, '#ffffff', splashColor, 0.28, knockDir);
      triggerCameraFlash(this.cameraJuice, '#ffffff', 0.12);
    }
    this.spawnDirectionalSparks(hitX, hitY, knockDir, -0.25, killed ? 16 : 9, '#fff5e6', killed ? 320 : 240);
    this.spawnShards(hitX, hitY, killed ? 12 : 5, splashColor, killed ? 280 : 190);
    if (!isSpell) {
      this.spawnSoulWisps(hitX, hitY, killed ? 5 : 3);
    }

    if (killed) {
      e.alive = false;
      e.aiState = 'ko';
      e.koTimer = 0.35;
      this.player.enemiesDefeated++;
      this.addSplatter(hitX, e.y + e.h, splashColor);
      this.spawnGeoCoins(hitX, e.y + e.h * 0.3, e.geoDrop);
    }

    this.emitHud(true);
  }

  private hitBoulderPusher(
    pusher: BoulderPusherNpc,
    damage: number,
    knockDir: 1 | -1,
    isSpell: boolean,
    attacker: PlayerState = this.player,
    broadcast = true
  ): void {
    const res = damageBoulderPusher(pusher, damage, knockDir);
    if (!res.hit) return;

    const mods = computeCharmModifiers(attacker.equippedCharms);
    if (!isSpell) {
      addSoul(attacker, mods.soulPerHit);
    }
    if (broadcast && attacker.playerIndex === 1 && this.netCoop.isConnected()) {
      this.netCoop.sendWorldEvent('pusher_hit', { pusherId: pusher.id, damage, knockDir, isSpell });
    }

    const hitX = pusher.x;
    const hitY = pusher.y - 28;
    const pan = computeStereoPan(hitX, this.player.x + this.player.w * 0.5);
    this.audio.playHit(res.killed, pan);
    this.audio.playEnemyCry('husk_guard', res.killed ? 'death' : 'hurt', pan);
    this.gamepad.rumble(res.killed ? 140 : 65, res.killed ? 0.38 : 0.24, res.killed ? 0.68 : 0.3);
    this.hitstopTimer = res.killed ? 0.075 : 0.044;
    addCameraKick(
      this.cameraJuice,
      knockDir * (res.killed ? 12 : 6.5),
      res.killed ? -4 : 0,
      res.killed ? 0.4 : 0.19,
      res.killed ? 0.024 : 0.009
    );

    const splashColor = '#ff9c42';
    const slashAngle = (Math.random() - 0.5) * 0.7 + (knockDir < 0 ? Math.PI : 0);
    this.spawnVfx('hit_slash', hitX, hitY, slashAngle, res.killed ? 1.4 : 1.05, '#ffffff', splashColor, res.killed ? 0.26 : 0.18, knockDir);
    this.spawnDirectionalSparks(hitX, hitY, knockDir, -0.25, res.killed ? 18 : 10, '#fff4df', res.killed ? 330 : 240);
    this.spawnShards(hitX, hitY, res.killed ? 14 : 6, splashColor, res.killed ? 290 : 195);
    if (!isSpell) {
      this.spawnSoulWisps(hitX, hitY, res.killed ? 6 : 3);
    }

    if (res.killed) {
      this.player.enemiesDefeated++;
      this.spawnVfx('ring', hitX, hitY, 0, 1.28, '#ffffff', splashColor, 0.3, knockDir);
      triggerCameraFlash(this.cameraJuice, '#ffffff', 0.14);
      this.addSplatter(hitX, pusher.y, splashColor);
      this.spawnGeoCoins(hitX, pusher.y - 22, pusher.geoDrop);
      // Crumble any waiting perched rock right beside the fallen quarry worker
      const rockX = pusher.x + pusher.facing * (pusher.boulderRadius + 20);
      const rockY = pusher.y - pusher.boulderRadius * 0.7;
      this.spawnParticleBurst(rockX, rockY, 12, '#8fa6c2', 175, 0.42);
    }

    this.emitHud(true);
  }

  private hitFalseKnight(
    damage: number,
    isSpell: boolean,
    attacker: PlayerState = this.player,
    broadcast = true
  ): void {
    const boss = this.level.boss;
    const res = applyFalseKnightHit(boss, damage, isSpell);
    const hitX = boss.x + boss.w * 0.5;
    const hitY = boss.y + boss.h * 0.46;
    const dir = (hitX >= attacker.x ? 1 : -1) as 1 | -1;

    if (broadcast && attacker.playerIndex === 1 && this.netCoop.isConnected()) {
      this.netCoop.sendWorldEvent('boss_hit', { boss: 'false_knight', damage, isSpell });
    }
    if (res.soulGranted > 0) {
      addSoul(attacker, res.soulGranted);
      this.spawnSoulWisps(hitX, hitY, 5);
    }

    if (res.defeated) {
      boss.active = true;
      boss.vx = 0;
      boss.vy = 0;
      boss.y = boss.floorY - boss.h;
      this.falseKnightDefeated = true;
      this.player.hasDesolateDive = true;
      this.syncP2Progression();
      this.audio.playBossSlam();
      this.audio.playBossCry('false_knight', 'defeat');
      this.audio.playVictory();
      this.gamepad.rumble(320, 0.7, 0.95);
      this.audio.setTheme('crossroads');
      this.hitstopTimer = 0.14;
      addCameraKick(this.cameraJuice, dir * 16, -8, 0.95, 0.05);
      triggerCameraFlash(this.cameraJuice, '#ffffff', 0.55);
      this.bossGateClosed = false;
      this.eastSealClosed = false;
      this.shockwaves = [];
      this.debris = [];
      this.spawnVfx('ring', hitX, hitY, 0, 2.4, '#ffffff', '#ffaa55', 0.5, dir);
      this.spawnVfx('hit_slash', hitX, hitY, -0.5, 2.0, '#ffffff', '#ff9838', 0.34, dir);
      this.spawnGeoCoins(hitX, boss.y + 40, 120);
      this.spawnShards(hitX, hitY, 26, '#ff9838', 360);
      this.spawnDirectionalSparks(hitX, hitY, 0, -0.5, 30, '#f4f8ff', 380);
      this.showToast(
        'Faux Chevalier Vaincu · Sceau de Vertchemin Ouvert !',
        'Plongeon Désolateur (↓ + E) obtenu — Poursuivez vers l’est !'
      );
      this.emitHud(true);
      return;
    }

    if (res.triggeredStagger) {
      this.audio.playBossSlam();
      this.gamepad.rumble(210, 0.55, 0.85);
      this.hitstopTimer = 0.095;
      addCameraKick(this.cameraJuice, dir * 14, -5, 0.72, 0.038);
      triggerCameraFlash(this.cameraJuice, '#eef6ff', 0.34);
      this.spawnVfx('ring', hitX, hitY, 0, 1.85, '#ffffff', '#b8d5f2', 0.36, dir);
      this.spawnVfx('hit_slash', hitX, hitY, -0.35, 1.55, '#ffffff', '#dbe8f7', 0.26, dir);
      this.spawnShards(hitX, boss.y + 42, 18, '#cfddec', 300);
      this.emitHud(true);
      return;
    }

    if (res.hitMaggot) {
      this.audio.playHit(true);
      this.hitstopTimer = 0.062;
      addCameraKick(this.cameraJuice, dir * 9, 0, 0.32, 0.02);
      this.spawnVfx('hit_slash', hitX, boss.y + 45, (Math.random() - 0.5) * 0.8, 1.25, '#ffffff', '#ffce80', 0.2, dir);
      this.spawnDirectionalSparks(hitX, boss.y + 45, dir, -0.3, 12, '#fff3db', 260);
      this.emitHud(true);
      return;
    }

    this.audio.playArmorClang();
    this.hitstopTimer = 0.036;
    addCameraKick(this.cameraJuice, dir * 5.5, 0, 0.16, 0.008);
    this.spawnVfx('pogo_spark', hitX - dir * 18, boss.y + 52, 0, 0.95, '#ffffff', '#a9c7e6', 0.17, dir);
    this.spawnDirectionalSparks(hitX - dir * 18, boss.y + 52, -dir, -0.3, 10, '#dcebfa', 260);
    this.emitHud(false);
  }

  private hitHornet(
    damage: number,
    isSpell: boolean,
    attacker: PlayerState = this.player,
    broadcast = true
  ): void {
    const h = this.level.hornet;
    const mods = computeCharmModifiers(attacker.equippedCharms);
    if (!h.active || h.aiState === 'defeated') return;
    const hitX = h.x + h.w * 0.5;
    const hitY = h.y + h.h * 0.5;
    const dir = (hitX >= attacker.x ? 1 : -1) as 1 | -1;

    if (broadcast && attacker.playerIndex === 1 && this.netCoop.isConnected()) {
      this.netCoop.sendWorldEvent('boss_hit', { boss: 'hornet', damage, isSpell });
    }
    h.hp = Math.max(0, h.hp - damage);
    h.hitFlash = 0.095;
    if (!isSpell) {
      addSoul(attacker, mods.soulPerHit);
      this.spawnSoulWisps(hitX, hitY, 4);
    }

    if (h.hp <= h.maxHp * 0.55 && h.phase === 1) {
      h.phase = 2;
      h.aiState = 'stagger';
      h.stateTimer = 0.7;
      this.hitstopTimer = 0.09;
      addCameraKick(this.cameraJuice, dir * 12, -5, 0.55, 0.032);
      triggerCameraFlash(this.cameraJuice, '#ffe6ec', 0.3);
      this.spawnVfx('ring', hitX, hitY, 0, 1.6, '#ffffff', '#e04e62', 0.34, dir);
      this.spawnDirectionalSparks(hitX, hitY, 0, -0.4, 22, '#f8e6ec', 300);
    }

    if (h.hp <= 0) {
      h.active = true;
      h.aiState = 'defeated';
      h.vx = 0;
      h.vy = 0;
      h.y = h.floorY - h.h;
      h.needleOut = false;
      h.gossamerRadius = 0;
      this.hornetDefeated = true;
      this.hornetGateClosed = false;
      this.citySealClosed = false;
      this.player.hasDoubleJump = true;
      this.player.canDoubleJump = true;
      this.player.nailDamage = Math.max(this.player.nailDamage, PHYSICS.UPGRADED_NAIL_DAMAGE);
      this.syncP2Progression();
      this.saveProgress();
      this.audio.playVictory();
      this.gamepad.rumble(320, 0.65, 0.95);
      this.audio.setTheme('greenpath');
      this.hitstopTimer = 0.14;
      addCameraKick(this.cameraJuice, dir * 14, -8, 0.9, 0.05);
      triggerCameraFlash(this.cameraJuice, '#ffffff', 0.55);
      this.spawnVfx('ring', hitX, hitY, 0, 2.3, '#ffffff', '#e04e62', 0.48, dir);
      this.spawnVfx('hit_slash', hitX, hitY, -0.4, 2.0, '#ffffff', '#e04e62', 0.34, dir);
      this.spawnGeoCoins(hitX, h.y + 20, 150);
      this.spawnShards(hitX, hitY, 22, '#e04e62', 320);
      this.spawnDirectionalSparks(hitX, hitY, 0, -0.4, 30, '#f8fbff', 360);
      this.showToast(
        'Hornet Vaincue · Sceau de la Cité Ouvert !',
        'Ailes de Monarque (Double Saut) obtenues — Explorez la Cité des Larmes à l’est !'
      );
      this.emitHud(true);
      return;
    }

    this.audio.playHit(false);
    this.gamepad.rumble(65, 0.25, 0.35);
    this.hitstopTimer = 0.042;
    addCameraKick(this.cameraJuice, dir * 7, 0, 0.18, 0.01);
    this.spawnVfx('hit_slash', hitX, hitY, (Math.random() - 0.5) * 0.85, 1.15, '#ffffff', '#e66376', 0.19, dir);
    this.spawnDirectionalSparks(hitX, hitY, dir, -0.25, 11, '#f7dce2', 250);
    this.emitHud(false);
  }

  private updateEnemies(dt: number, platforms: Platform[]): void {
    const p = this.player;
    const p2 = this.player2 && this.coopMode === 'local_coop' && !this.player2.downed ? this.player2 : null;
    let activeAttackers = 0;

    for (let i = 0; i < this.level.enemies.length; i++) {
      const e = this.level.enemies[i];
      if (e.alive && (e.aiState === 'telegraph' || e.aiState === 'attack')) activeAttackers++;
    }

    const checkLedgeTurn = (e: EnemyEntity, grounded: boolean): void => {
      if (!grounded) return;
      const probeX = e.facing > 0 ? e.x + e.w + 8 : e.x - 8;
      const probeY = e.y + e.h + 10;
      if (!hasGroundSupport(probeX, probeY, platforms)) {
        e.facing = (-e.facing) as 1 | -1;
        e.vx = e.facing * 42;
      }
    };

    for (let i = 0; i < this.level.enemies.length; i++) {
      const e = this.level.enemies[i];
      if (!e.alive) {
        if (e.koTimer > 0) {
          e.koTimer -= dt;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.vy += 900 * dt;
        }
        continue;
      }

      e.animPhase += dt;
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      e.hazardCooldown = Math.max(0, (e.hazardCooldown ?? 0) - dt);
      const ecx = e.x + e.w * 0.5;
      const ecy = e.y + e.h * 0.5;

      // Target nearest alive player (supports local 2P co-op cleanly)
      let target = p;
      if (p.downed && p2) {
        target = p2;
      } else if (!p.downed && p2) {
        const d1 = Math.hypot(p.x + p.w * 0.5 - ecx, p.y + p.h * 0.5 - ecy);
        const d2 = Math.hypot(p2.x + p2.w * 0.5 - ecx, p2.y + p2.h * 0.5 - ecy);
        if (d2 < d1) target = p2;
      }
      const pcx = target.x + target.w * 0.5;
      const pcy = target.y + target.h * 0.5;
      const dx = pcx - ecx;
      const dy = pcy - ecy;
      const dist = Math.hypot(dx, dy);

      // Soft separation between alive flying enemies so Winged Sentries / Vengeflies never stack
      const isFlyer = e.kind === 'winged_sentry' || e.kind === 'vengefly' || e.kind === 'squit';
      if (isFlyer && e.aiState !== 'attack') {
        let sepX = 0;
        let sepY = 0;
        for (let j = 0; j < this.level.enemies.length; j++) {
          if (i === j) continue;
          const other = this.level.enemies[j];
          if (!other.alive) continue;
          if (other.kind !== 'winged_sentry' && other.kind !== 'vengefly' && other.kind !== 'squit') continue;
          const ox = ecx - (other.x + other.w * 0.5);
          const oy = ecy - (other.y + other.h * 0.5);
          const od = Math.hypot(ox, oy);
          if (od > 0.1 && od < 74) {
            const push = (74 - od) / 74;
            sepX += (ox / od) * push * 260;
            sepY += (oy / od) * push * 200;
          }
        }
        e.vx += sepX * dt;
        e.vy += sepY * dt;
      }

      if (e.kind === 'crawlid') {
        e.vx = damp(e.vx, e.facing * 78, 8, dt);
        e.vy = Math.min(PHYSICS.MAX_FALL_SPEED, e.vy + PHYSICS.GRAVITY * dt);
        const col = moveAndCollide(e, platforms, dt);
        if (col.wallDir !== 0) e.facing = (-col.wallDir) as 1 | -1;
        else if (e.x <= e.patrolMinX) e.facing = 1;
        else if (e.x + e.w >= e.patrolMaxX) e.facing = -1;
        else checkLedgeTurn(e, col.grounded);
      } else if (e.kind === 'vengefly' || e.kind === 'squit') {
        const isSquit = e.kind === 'squit';
        if (e.aiState === 'idle' || e.aiState === 'patrol') {
          const homeDx = e.spawnX - e.x;
          const homeDy = e.spawnY + Math.sin(this.time * 2.4 + e.animPhase) * 14 - e.y;
          e.vx = damp(e.vx, clamp(homeDx * 1.5, -80, 80), 4, dt);
          e.vy = damp(e.vy, clamp(homeDy * 1.8, -60, 60), 4, dt);
          e.facing = dx >= 0 ? 1 : -1;

          if (dist < 330 && e.attackCooldown <= 0 && activeAttackers < this.attackTokenBudget) {
            e.aiState = 'telegraph';
            e.stateTimer = isSquit ? 0.36 : 0.42;
            e.vx = 0;
            e.vy = -25;
            activeAttackers++;
            this.audio.playEnemyCry(e.kind, 'aggro', computeStereoPan(ecx, pcx));
          }
        } else if (e.aiState === 'telegraph') {
          e.facing = dx >= 0 ? 1 : -1;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'attack';
            e.stateTimer = isSquit ? 0.52 : 0.68;
            const d = Math.hypot(dx, dy) || 1;
            e.vx = isSquit ? Math.sign(dx || 1) * 440 : (dx / d) * 285;
            e.vy = isSquit ? (dy / d) * 110 : (dy / d) * 260;
          }
        } else if (e.aiState === 'attack') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'idle';
            e.attackCooldown = 1.15;
          }
        }
        moveAndCollide(e, platforms, dt);
      } else if (e.kind === 'wandering_husk' || e.kind === 'mosskin') {
        const isMosskin = e.kind === 'mosskin';
        e.vy = Math.min(PHYSICS.MAX_FALL_SPEED, e.vy + PHYSICS.GRAVITY * dt);
        if (e.aiState === 'patrol') {
          e.vx = damp(e.vx, e.facing * (isMosskin ? 84 : 68), 7, dt);
          if (e.x <= e.patrolMinX) e.facing = 1;
          if (e.x + e.w >= e.patrolMaxX) e.facing = -1;

          if (Math.abs(dx) < 260 && Math.abs(dy) < 75 && e.attackCooldown <= 0 && activeAttackers < this.attackTokenBudget) {
            e.facing = dx >= 0 ? 1 : -1;
            e.aiState = 'telegraph';
            e.stateTimer = isMosskin ? 0.4 : 0.48;
            e.vx = 0;
            activeAttackers++;
            this.audio.playEnemyCry(e.kind, 'aggro', computeStereoPan(ecx, pcx));
          }
        } else if (e.aiState === 'telegraph') {
          e.vx = damp(e.vx, 0, 14, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'attack';
            e.stateTimer = 0.48;
            e.vx = e.facing * (isMosskin ? 360 : 310);
          }
        } else if (e.aiState === 'attack') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.45;
            e.attackCooldown = 1.3;
          }
        } else if (e.aiState === 'recover') {
          e.vx = damp(e.vx, 0, 10, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) e.aiState = 'patrol';
        }
        const col = moveAndCollide(e, platforms, dt);
        if (e.aiState === 'patrol') {
          if (col.wallDir !== 0) e.facing = (-col.wallDir) as 1 | -1;
          else checkLedgeTurn(e, col.grounded);
        }
      } else if (e.kind === 'husk_guard') {
        e.vy = Math.min(PHYSICS.MAX_FALL_SPEED, e.vy + PHYSICS.GRAVITY * dt);
        if (e.aiState === 'patrol') {
          e.vx = damp(e.vx, e.facing * 48, 6, dt);
          if (e.x <= e.patrolMinX) e.facing = 1;
          if (e.x + e.w >= e.patrolMaxX) e.facing = -1;

          if (Math.abs(dx) < 260 && Math.abs(dy) < 110 && e.attackCooldown <= 0) {
            e.facing = dx >= 0 ? 1 : -1;
            e.aiState = 'telegraph';
            e.stateTimer = 0.62;
            e.vx = 0;
            this.audio.playEnemyCry(e.kind, 'aggro', computeStereoPan(ecx, pcx));
          }
        } else if (e.aiState === 'telegraph') {
          e.vx = damp(e.vx, 0, 12, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'attack';
            e.stateTimer = 0.25;
            this.audio.playBossSlam();
            this.trauma = Math.min(1, this.trauma + 0.38);
            this.spawnShockwave(e.x + e.w * 0.5 + e.facing * 26, e.y + e.h, e.facing * 350);
            this.spawnParticleBurst(e.x + e.w * 0.5 + e.facing * 34, e.y + e.h, 14, '#c4d4e6', 180, 0.4);
          }
        } else if (e.aiState === 'attack') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.72;
            e.attackCooldown = 1.65;
          }
        } else if (e.aiState === 'recover') {
          e.vx = damp(e.vx, 0, 10, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) e.aiState = 'patrol';
        }
        const col = moveAndCollide(e, platforms, dt);
        if (e.aiState === 'patrol') {
          if (col.wallDir !== 0) e.facing = (-col.wallDir) as 1 | -1;
          else checkLedgeTurn(e, col.grounded);
        }
      } else if (e.kind === 'sentry') {
        // City of Tears Royal Husk Sentry: disciplined patrol + lunging halberd thrust
        e.vy = Math.min(PHYSICS.MAX_FALL_SPEED, e.vy + PHYSICS.GRAVITY * dt);
        if (e.aiState === 'patrol') {
          e.vx = damp(e.vx, e.facing * 72, 7, dt);
          if (e.x <= e.patrolMinX) e.facing = 1;
          if (e.x + e.w >= e.patrolMaxX) e.facing = -1;
          if (Math.abs(dx) < 280 && Math.abs(dy) < 90 && e.attackCooldown <= 0 && activeAttackers < this.attackTokenBudget) {
            e.facing = dx >= 0 ? 1 : -1;
            e.aiState = 'telegraph';
            e.stateTimer = 0.44;
            e.vx = -e.facing * 32;
            activeAttackers++;
            this.audio.playEnemyCry(e.kind, 'aggro', computeStereoPan(ecx, pcx));
          }
        } else if (e.aiState === 'telegraph') {
          e.vx = damp(e.vx, 0, 12, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'attack';
            e.stateTimer = 0.42;
            e.vx = e.facing * 430;
            this.audio.playSlash();
          }
        } else if (e.aiState === 'attack') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.48;
            e.attackCooldown = 1.25;
          }
        } else if (e.aiState === 'recover') {
          e.vx = damp(e.vx, 0, 10, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) e.aiState = 'patrol';
        }
        const col = moveAndCollide(e, platforms, dt);
        if (e.aiState === 'patrol') {
          if (col.wallDir !== 0) e.facing = (-col.wallDir) as 1 | -1;
          else checkLedgeTurn(e, col.grounded);
        }
      } else if (e.kind === 'winged_sentry') {
        // Aerial City of Tears Lance Sentry:
        // Active aerial patrol, tactical flanking hover, 2 telegraphed lance strikes (Diagonal Dive & Horizontal Joust), & smooth recovery
        if (e.aiState === 'idle' || e.aiState === 'patrol') {
          e.aiState = 'idle';
          if (dist < 480) {
            // Actively track & hover at tactical flanking vantage above player (softly leashed to district)
            e.facing = dx >= 0 ? 1 : -1;
            const flankSide = ecx < pcx ? -1 : 1;
            const leashMin = e.patrolMinX - 240;
            const leashMax = e.patrolMaxX + 240;
            const desiredX = clamp(pcx + flankSide * 170, leashMin, leashMax);
            const desiredY = clamp(pcy - 92 + Math.sin(this.time * 3.1 + e.animPhase) * 16, 215, 535);
            e.vx = damp(e.vx, clamp((desiredX - ecx) * 2.1, -155, 155), 5, dt);
            e.vy = damp(e.vy, clamp((desiredY - ecy) * 2.4, -120, 120), 5, dt);

            if (dist < 410 && e.attackCooldown <= 0 && activeAttackers < this.attackTokenBudget) {
              const nextVariant = Math.abs(dy) < 75 ? 1 : ((e.attackVariant ?? 0) + 1) % 2;
              e.attackVariant = nextVariant;
              e.aiState = 'telegraph';
              e.stateTimer = nextVariant === 1 ? 0.36 : 0.42;
              e.vx = -e.facing * (nextVariant === 1 ? 75 : 58);
              e.vy = nextVariant === 1 ? -18 : -68;
              activeAttackers++;
              this.audio.playEnemyCry(e.kind, 'aggro', computeStereoPan(ecx, pcx));
            }
          } else {
            // Active back-and-forth aerial patrol within [patrolMinX, patrolMaxX]
            if (e.x <= e.patrolMinX) e.facing = 1;
            else if (e.x + e.w >= e.patrolMaxX) e.facing = -1;
            const patrolY = e.spawnY + Math.sin(this.time * 2.4 + e.animPhase) * 18;
            e.vx = damp(e.vx, e.facing * 86, 4.5, dt);
            e.vy = damp(e.vy, clamp((patrolY - e.y) * 2.2, -70, 70), 4.5, dt);
          }
        } else if (e.aiState === 'telegraph') {
          e.facing = dx >= 0 ? 1 : -1;
          e.vx = damp(e.vx, -e.facing * 24, 6, dt);
          e.vy = damp(e.vy, (e.attackVariant ?? 0) === 1 ? 0 : -24, 6, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            const isJoust = (e.attackVariant ?? 0) === 1;
            e.aiState = 'attack';
            e.stateTimer = isJoust ? 0.46 : 0.54;
            if (isJoust) {
              // Fast horizontal royal lance joust sweep
              e.vx = e.facing * 515;
              e.vy = clamp(dy * 0.75, -75, 75);
            } else {
              // Steep high-speed diagonal lance dive
              const d = Math.hypot(dx, dy) || 1;
              e.vx = (dx / d) * 465;
              e.vy = (dy / d) * 395;
            }
            this.audio.playSlash();
            this.spawnDirectionalSparks(ecx + e.facing * 16, ecy, e.facing, 0, 6, '#d8eeff', 180);
          }
        } else if (e.aiState === 'attack') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.52;
            e.attackCooldown = 1.05;
          }
        } else if (e.aiState === 'recover') {
          e.vx = damp(e.vx, -e.facing * 35, 6, dt);
          e.vy = damp(e.vy, -82, 5, dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'idle';
          }
        }

        const col = moveAndCollide(e, platforms, dt);
        if (e.aiState === 'attack' && (col.grounded || col.wallDir !== 0 || col.hitCeiling)) {
          // Cleanly rebound off floor/wall into aerial recovery instead of grinding against surfaces
          e.aiState = 'recover';
          e.stateTimer = 0.52;
          e.attackCooldown = 1.1;
          e.vx = col.wallDir !== 0 ? -col.wallDir * 145 : e.vx * 0.25;
          e.vy = col.grounded ? -175 : 55;
          this.spawnParticleBurst(ecx, ecy + e.h * 0.35, 6, '#cfe6ff', 140, 0.28);
        } else if (e.aiState === 'idle' && col.wallDir !== 0) {
          e.facing = (-col.wallDir) as 1 | -1;
          e.vx = e.facing * 75;
        }
      }

      // === ENEMY PIT / SPIKE / ACID HAZARD DAMAGE ===
      if (e.y > 860) {
        e.alive = false;
        e.aiState = 'ko';
        e.koTimer = 0.2;
        continue;
      }

      for (let sIdx = 0; sIdx < this.level.spikes.length; sIdx++) {
        const hazard = this.level.spikes[sIdx];
        const res = applyEnemyHazardDamage(e, hazard, 18);
        if (res.damaged) {
          const fxColor = res.isAcid ? '#70f2b4' : '#d8e8f8';
          this.spawnParticleBurst(ecx, e.y + e.h - 4, res.killed ? 16 : 9, fxColor, 200, 0.35);
          this.spawnVfx('hit_slash', ecx, ecy, (Math.random() - 0.5) * 0.7, 0.85, '#ffffff', fxColor, 0.16, 1);
          if (Math.abs(ecx - p.x) < 760) {
            const pan = computeStereoPan(ecx, p.x);
            this.audio.playHit(res.killed, pan);
            this.audio.playEnemyCry(e.kind, res.killed ? 'death' : 'hurt', pan);
          }
          if (res.killed) {
            this.player.enemiesDefeated++;
            this.spawnGeoCoins(ecx, e.y, e.geoDrop);
            this.emitHud(true);
          }
          break;
        }
      }
      if (!e.alive) continue;

      const hurtBox = { x: e.x + 4, y: e.y + 4, w: e.w - 8, h: e.h - 8 };
      if (!p.downed && rectsOverlap(p, hurtBox)) {
        this.damagePlayer(1, p.x + p.w * 0.5 < ecx ? -1 : 1, false, p);
      }
      if (
        this.player2 &&
        this.coopMode === 'local_coop' &&
        !this.player2.downed &&
        rectsOverlap(this.player2, hurtBox)
      ) {
        this.damagePlayer(1, this.player2.x + this.player2.w * 0.5 < ecx ? -1 : 1, false, this.player2);
      }
    }
  }

  private engageFalseKnight(): void {
    const boss = this.level.boss;
    boss.active = true;
    boss.engaged = true;
    boss.aiState = 'intro';
    boss.stateTimer = 0.75;
    boss.x = 4320;
    boss.y = 220;
    boss.vy = 0;
    this.bossGateClosed = true;
    this.audio.setTheme('boss_knight');
    this.audio.playBossSlam();
    this.audio.playBossCry('false_knight', 'intro');
    this.trauma = 0.55;
    this.zoneSeq++;
    this.zoneName = 'Faux Chevalier';
    this.zoneSubtitle = 'Garde Usurpateur des Croisées';
    this.emitHud(true);
  }

  private engageHornet(): void {
    const h = this.level.hornet;
    h.active = true;
    h.engaged = true;
    h.aiState = 'intro';
    h.stateTimer = 0.75;
    h.x = 6560;
    h.y = h.floorY - h.h;
    this.hornetGateClosed = true;
    this.audio.setTheme('boss_hornet');
    this.audio.playHornetNeedle();
    this.audio.playBossCry('hornet', 'intro');
    this.trauma = 0.4;
    this.zoneSeq++;
    this.zoneName = 'Hornet';
    this.zoneSubtitle = 'Protectrice de Hallownest';
    this.emitHud(true);
  }

  private engageSoulMaster(): void {
    const sm = this.level.soulMaster;
    sm.active = true;
    sm.engaged = true;
    sm.aiState = 'intro';
    sm.stateTimer = 0.85;
    sm.x = 9920;
    sm.y = 330;
    sm.vx = 0;
    sm.vy = 0;
    sm.orbs = [];
    sm.teleportAlpha = 1;
    this.soulMasterGateClosed = true;
    this.audio.setTheme('boss_soul');
    this.audio.playSpellCast();
    this.audio.playBossCry('soul_master', 'intro');
    this.trauma = 0.45;
    this.zoneSeq++;
    this.zoneName = "Le Maître de l'Âme";
    this.zoneSubtitle = 'Souverain du Sanctuaire';
    this.emitHud(true);
  }

  private hitSoulMaster(
    damage: number,
    isSpell: boolean,
    attacker: PlayerState = this.player,
    broadcast = true
  ): void {
    const sm = this.level.soulMaster;
    const mods = computeCharmModifiers(attacker.equippedCharms);
    if (!sm.active || sm.aiState === 'defeated') return;
    const hitX = sm.x + sm.w * 0.5;
    const hitY = sm.y + sm.h * 0.5;
    const dir = (hitX >= attacker.x ? 1 : -1) as 1 | -1;

    if (broadcast && attacker.playerIndex === 1 && this.netCoop.isConnected()) {
      this.netCoop.sendWorldEvent('boss_hit', { boss: 'soulMaster', damage, isSpell });
    }
    sm.hp = Math.max(0, sm.hp - damage);
    sm.hitFlash = 0.1;
    if (!isSpell) {
      addSoul(attacker, mods.soulPerHit);
      this.spawnSoulWisps(hitX, hitY, 5);
    }

    if (sm.hp <= sm.maxHp * 0.5 && sm.phase === 1) {
      sm.phase = 2;
      sm.aiState = 'stagger';
      sm.stateTimer = 0.95;
      sm.vx = 0;
      sm.vy = 0;
      sm.orbs = [];
      this.hitstopTimer = 0.1;
      addCameraKick(this.cameraJuice, dir * 13, -6, 0.65, 0.036);
      triggerCameraFlash(this.cameraJuice, '#c8e8ff', 0.38);
      this.spawnVfx('ring', hitX, hitY, 0, 1.8, '#ffffff', '#6ec6ff', 0.38, dir);
      this.spawnDirectionalSparks(hitX, hitY, 0, -0.4, 24, '#e6f6ff', 320);
    }

    if (sm.hp <= 0) {
      sm.active = true;
      sm.aiState = 'defeated';
      sm.orbs = [];
      sm.vx = 0;
      sm.vy = 0;
      sm.y = sm.floorY - sm.h;
      sm.teleportAlpha = 1;
      this.soulMasterDefeated = true;
      this.soulMasterGateClosed = false;
      this.saveProgress();
      this.audio.playVictory();
      this.gamepad.rumble(360, 0.75, 1.0);
      this.audio.setTheme('city_of_tears');
      this.hitstopTimer = 0.16;
      addCameraKick(this.cameraJuice, dir * 16, -9, 1.0, 0.055);
      triggerCameraFlash(this.cameraJuice, '#e8f6ff', 0.65);
      this.spawnVfx('ring', hitX, hitY, 0, 2.6, '#ffffff', '#6ec6ff', 0.55, dir);
      this.spawnVfx('heal_pillar', hitX, sm.floorY, 0, 1.9, '#ffffff', '#7bcaff', 0.55, dir);
      this.spawnGeoCoins(hitX, sm.y + 30, 250);
      this.spawnShards(hitX, hitY, 28, '#8ad2ff', 380);
      this.spawnDirectionalSparks(hitX, hitY, 0, -0.4, 36, '#ffffff', 420);
      this.showToast(
        "Le Maître de l'Âme Vaincu !",
        'Le Sanctuaire est purifié — Hallownest reconnaît son Souverain.'
      );
      this.victoryBeatTimer = 1.35;
      this.emitHud(true);
      return;
    }

    this.audio.playHit(false);
    this.gamepad.rumble(65, 0.25, 0.35);
    this.hitstopTimer = 0.045;
    addCameraKick(this.cameraJuice, dir * 7, 0, 0.2, 0.012);
    this.spawnVfx('hit_slash', hitX, hitY, (Math.random() - 0.5) * 0.85, 1.2, '#ffffff', '#7cc8ff', 0.2, dir);
    this.spawnDirectionalSparks(hitX, hitY, dir, -0.25, 12, '#e4f5ff', 260);
    this.emitHud(false);
  }

  private updateSoulMaster(dt: number): void {
    const sm = this.level.soulMaster;
    if (!sm.active || sm.aiState === 'defeated') return;

    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    sm.hoverPhase += dt;
    sm.scaleX = damp(sm.scaleX, 1, 10, dt);
    sm.scaleY = damp(sm.scaleY, 1, 10, dt);

    // Update homing arcane Soul Orbs
    for (let i = sm.orbs.length - 1; i >= 0; i--) {
      const orb = sm.orbs[i];
      orb.life -= dt;
      const dx = pcx - orb.x;
      const dy = pcy - orb.y;
      const dist = Math.hypot(dx, dy) || 1;
      const steer = sm.phase === 2 ? 410 : 320;
      orb.vx += (dx / dist) * steer * dt;
      orb.vy += (dy / dist) * steer * dt;
      const sp = Math.hypot(orb.vx, orb.vy);
      const maxSp = sm.phase === 2 ? 330 : 275;
      if (sp > maxSp) {
        orb.vx = (orb.vx / sp) * maxSp;
        orb.vy = (orb.vy / sp) * maxSp;
      }
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;

      if (!p.downed && Math.hypot(pcx - orb.x, pcy - orb.y) < orb.radius + 16) {
        this.damagePlayer(1, pcx < orb.x ? -1 : 1, false, p);
        this.spawnParticleBurst(orb.x, orb.y, 12, '#8fd8ff', 200, 0.32);
        sm.orbs.splice(i, 1);
        continue;
      }
      if (this.player2 && this.coopMode === 'local_coop' && !this.player2.downed) {
        const p2cx = this.player2.x + this.player2.w * 0.5;
        const p2cy = this.player2.y + this.player2.h * 0.5;
        if (Math.hypot(p2cx - orb.x, p2cy - orb.y) < orb.radius + 16) {
          this.damagePlayer(1, p2cx < orb.x ? -1 : 1, false, this.player2);
          this.spawnParticleBurst(orb.x, orb.y, 12, '#8fd8ff', 200, 0.32);
          sm.orbs.splice(i, 1);
          continue;
        }
      }

      if (
        orb.life <= 0 ||
        orb.y >= sm.floorY - 8 ||
        orb.x < sm.arenaMinX - 40 ||
        orb.x > sm.arenaMaxX + 40
      ) {
        this.spawnParticleBurst(orb.x, orb.y, 8, '#8fd8ff', 150, 0.25);
        sm.orbs.splice(i, 1);
      }
    }

    const smcx = sm.x + sm.w * 0.5;
    sm.stateTimer -= dt;
    const speedMult = sm.phase === 2 ? 1.24 : 1.0;

    if (sm.aiState === 'intro') {
      sm.facing = pcx >= smcx ? 1 : -1;
      sm.y = 330 + Math.sin(sm.hoverPhase * 3) * 10;
      if (sm.stateTimer <= 0) {
        sm.aiState = 'hover';
        sm.stateTimer = 0.7;
      }
    } else if (sm.aiState === 'hover') {
      sm.facing = pcx >= smcx ? 1 : -1;
      sm.y = damp(sm.y, 320 + Math.sin(sm.hoverPhase * 3.2) * 16, 4, dt);
      sm.x = damp(sm.x, clamp(sm.x + (pcx > smcx ? -40 : 40) * dt, sm.arenaMinX + 40, sm.arenaMaxX - sm.w - 40), 2, dt);
      if (sm.stateTimer <= 0) {
        sm.aiState = 'teleport_out';
        sm.stateTimer = 0.28;
        const r = Math.random();
        sm.nextAction = r < 0.38 ? 'orb' : r < 0.72 ? 'dive' : 'charge';
        this.audio.playSpellCast();
        this.spawnVfx('ring', smcx, sm.y + sm.h * 0.5, 0, 1.25, '#ffffff', '#6ec6ff', 0.28, sm.facing);
      }
    } else if (sm.aiState === 'teleport_out') {
      sm.teleportAlpha = clamp(sm.stateTimer / 0.28, 0, 1);
      if (sm.stateTimer <= 0) {
        sm.teleportAlpha = 1;
        if (sm.nextAction === 'orb') {
          const farLeft = pcx > (sm.arenaMinX + sm.arenaMaxX) * 0.5;
          sm.x = farLeft ? sm.arenaMinX + 95 : sm.arenaMaxX - sm.w - 95;
          sm.y = 265 + Math.random() * 80;
          sm.facing = pcx >= sm.x + sm.w * 0.5 ? 1 : -1;
          sm.aiState = 'orb_cast';
          sm.stateTimer = 0.95 / speedMult;
          const orbCount = sm.phase === 2 ? 3 : 2;
          for (let k = 0; k < orbCount; k++) {
            const angle = (k - (orbCount - 1) * 0.5) * 0.55;
            sm.orbs.push({
              x: sm.x + sm.w * 0.5 + sm.facing * 26,
              y: sm.y + 34 + (k - 1) * 18,
              vx: Math.cos(angle) * sm.facing * 210,
              vy: Math.sin(angle) * 180 - 40,
              life: 3.1,
              radius: 13,
            });
          }
          this.audio.playSpellCast();
          this.audio.playBossCry('soul_master', 'attack', computeStereoPan(sm.x, pcx));
        } else if (sm.nextAction === 'dive') {
          sm.x = clamp(pcx - sm.w * 0.5, sm.arenaMinX + 55, sm.arenaMaxX - sm.w - 55);
          sm.y = 215;
          sm.vx = 0;
          sm.vy = 0;
          sm.aiState = 'dive_windup';
          sm.stateTimer = 0.44 / speedMult;
          sm.scaleX = 0.85;
          sm.scaleY = 1.2;
          this.audio.playBossCry('soul_master', 'attack', computeStereoPan(sm.x, pcx));
        } else {
          const spawnLeft = pcx > (sm.arenaMinX + sm.arenaMaxX) * 0.5;
          sm.x = spawnLeft ? sm.arenaMinX + 44 : sm.arenaMaxX - sm.w - 44;
          sm.y = sm.floorY - sm.h - 14;
          sm.facing = spawnLeft ? 1 : -1;
          sm.vx = 0;
          sm.vy = 0;
          sm.aiState = 'charge_windup';
          sm.stateTimer = 0.46 / speedMult;
        }
        this.spawnVfx('ring', sm.x + sm.w * 0.5, sm.y + sm.h * 0.5, 0, 1.3, '#ffffff', '#6ec6ff', 0.28, sm.facing);
      }
    } else if (sm.aiState === 'orb_cast') {
      sm.y += Math.sin(sm.hoverPhase * 5) * 28 * dt;
      if (sm.stateTimer <= 0) {
        sm.aiState = 'hover';
        sm.stateTimer = 0.55 / speedMult;
      }
    } else if (sm.aiState === 'dive_windup') {
      sm.x = damp(sm.x, clamp(pcx - sm.w * 0.5, sm.arenaMinX + 45, sm.arenaMaxX - sm.w - 45), 6.5, dt);
      if (sm.stateTimer <= 0) {
        sm.aiState = 'dive_slam';
        sm.vy = 1120 * speedMult;
        this.audio.playDiveShatter();
      }
    } else if (sm.aiState === 'dive_slam') {
      sm.y += sm.vy * dt;
      if (sm.y + sm.h >= sm.floorY) {
        sm.y = sm.floorY - sm.h;
        sm.vy = 0;
        sm.scaleX = 1.32;
        sm.scaleY = 0.72;
        sm.aiState = 'dive_recover';
        sm.stateTimer = 0.65 / speedMult;
        this.audio.playBossSlam();
        addCameraKick(this.cameraJuice, 0, 14, 0.75, 0.04);
        this.spawnVfx('heal_pillar', sm.x + sm.w * 0.5, sm.floorY, 0, 1.5, '#ffffff', '#7bcaff', 0.34, sm.facing);
        const waveSpd = sm.phase === 2 ? 430 : 350;
        this.spawnShockwave(sm.x + sm.w * 0.5 - 24, sm.floorY, -waveSpd, '#86d6ff');
        this.spawnShockwave(sm.x + sm.w * 0.5 + 24, sm.floorY, waveSpd, '#86d6ff');
      }
    } else if (sm.aiState === 'dive_recover') {
      if (sm.stateTimer <= 0) {
        sm.aiState = 'hover';
        sm.stateTimer = 0.48 / speedMult;
      }
    } else if (sm.aiState === 'charge_windup') {
      sm.facing = pcx >= smcx ? 1 : -1;
      if (sm.stateTimer <= 0) {
        sm.aiState = 'charge_dash';
        sm.stateTimer = 1.05 / speedMult;
        sm.vx = sm.facing * 560 * speedMult;
        this.audio.playDash();
      }
    } else if (sm.aiState === 'charge_dash') {
      sm.x += sm.vx * dt;
      if (
        sm.stateTimer <= 0 ||
        sm.x <= sm.arenaMinX + 20 ||
        sm.x + sm.w >= sm.arenaMaxX - 20
      ) {
        sm.vx = 0;
        sm.aiState = 'hover';
        sm.stateTimer = 0.52 / speedMult;
      }
    } else if (sm.aiState === 'stagger') {
      sm.y = damp(sm.y, sm.floorY - sm.h - 8, 6, dt);
      if (sm.stateTimer <= 0) {
        sm.aiState = 'hover';
        sm.stateTimer = 0.45;
      }
    }

    sm.x = clamp(sm.x, sm.arenaMinX + 16, sm.arenaMaxX - sm.w - 16);

    if (sm.teleportAlpha > 0.5 && sm.aiState !== 'stagger') {
      const hurtBox = { x: sm.x + 10, y: sm.y + 10, w: sm.w - 20, h: sm.h - 16 };
      if (!p.downed && rectsOverlap(p, hurtBox)) {
        this.damagePlayer(1, pcx < sm.x + sm.w * 0.5 ? -1 : 1, false, p);
      }
      if (
        this.player2 &&
        this.coopMode === 'local_coop' &&
        !this.player2.downed &&
        rectsOverlap(this.player2, hurtBox)
      ) {
        this.damagePlayer(1, this.player2.x + this.player2.w * 0.5 < sm.x + sm.w * 0.5 ? -1 : 1, false, this.player2);
      }
    }
  }

  private updateHornet(dt: number, platforms: Platform[]): void {
    const h = this.level.hornet;
    if (!h.active || h.aiState === 'defeated') return;

    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    const hcx = h.x + h.w * 0.5;
    const hcy = h.y + h.h * 0.5;

    h.scaleX = damp(h.scaleX, 1, 12, dt);
    h.scaleY = damp(h.scaleY, 1, 12, dt);

    if (h.aiState === 'intro') {
      h.facing = -1;
      h.stateTimer -= dt;
      if (h.stateTimer <= 0) {
        h.aiState = 'idle';
        h.stateTimer = 0.55;
      }
      return;
    }

    if (h.aiState === 'idle') {
      h.vx = damp(h.vx, 0, 12, dt);
      h.vy += PHYSICS.GRAVITY * dt;
      moveAndCollide(h, platforms, dt);
      h.facing = pcx < hcx ? -1 : 1;
      h.stateTimer -= dt;
      if (h.stateTimer <= 0) {
        const dist = Math.abs(pcx - hcx);
        const roll = Math.random();
        if (h.phase === 2 && dist < 210 && roll < 0.35) {
          h.aiState = 'gossamer_windup';
          h.vy = -520;
          h.stateTimer = 0.45;
        } else if (dist > 280 && roll < 0.5) {
          h.aiState = 'needle_windup';
          h.stateTimer = 0.42;
        } else if (roll < 0.72) {
          h.aiState = 'lunge_windup';
          h.stateTimer = 0.36;
        } else {
          h.aiState = 'air_jump';
          h.vx = h.facing * 220;
          h.vy = -720;
          h.stateTimer = 0.34;
          this.audio.playJump(true);
        }
      }
    } else if (h.aiState === 'lunge_windup') {
      h.facing = pcx < hcx ? -1 : 1;
      h.scaleX = 1.2;
      h.scaleY = 0.8;
      h.stateTimer -= dt;
      if (h.stateTimer <= 0) {
        h.aiState = 'lunge_dash';
        h.stateTimer = 0.36;
        h.vx = h.facing * (h.phase === 2 ? 780 : 680);
        this.audio.playDash();
        this.spawnParticleBurst(hcx, hcy, 12, '#f5d2dc', 180, 0.32);
      }
    } else if (h.aiState === 'lunge_dash') {
      h.vy = 0;
      moveAndCollide(h, platforms, dt);
      h.stateTimer -= dt;
      if (h.stateTimer <= 0) {
        h.vx = 0;
        h.aiState = 'idle';
        h.stateTimer = h.phase === 2 ? 0.46 : 0.62;
      }
    } else if (h.aiState === 'needle_windup') {
      h.facing = pcx < hcx ? -1 : 1;
      h.stateTimer -= dt;
      if (h.stateTimer <= 0) {
        h.aiState = 'needle_throw';
        h.needleOut = true;
        h.needleReturning = false;
        h.needleX = hcx + h.facing * 26;
        h.needleY = hcy - 6;
        h.stateTimer = 0.45;
        this.audio.playHornetNeedle();
      }
    } else if (h.aiState === 'needle_throw') {
      const speed = h.phase === 2 ? 760 : 650;
      if (!h.needleReturning) {
        h.needleX += h.facing * speed * dt;
        h.stateTimer -= dt;
        if (h.stateTimer <= 0 || h.needleX < h.arenaMinX + 20 || h.needleX > h.arenaMaxX - 20) {
          h.needleReturning = true;
        }
      } else {
        const dirToHornet = Math.sign(hcx - h.needleX) || -h.facing;
        h.needleX += dirToHornet * speed * 1.15 * dt;
        if (Math.abs(h.needleX - hcx) < 28) {
          h.needleOut = false;
          h.aiState = 'idle';
          h.stateTimer = h.phase === 2 ? 0.45 : 0.6;
        }
      }
      // Check thrown needle hit against players
      const needleBox = { x: h.needleX - 20, y: h.needleY - 10, w: 40, h: 20 };
      if (h.needleOut && !p.downed && rectsOverlap(p, needleBox)) {
        this.damagePlayer(1, p.x < h.needleX ? -1 : 1, false, p);
      }
      if (
        h.needleOut &&
        this.player2 &&
        this.coopMode === 'local_coop' &&
        !this.player2.downed &&
        rectsOverlap(this.player2, needleBox)
      ) {
        this.damagePlayer(1, this.player2.x < h.needleX ? -1 : 1, false, this.player2);
      }
    } else if (h.aiState === 'air_jump') {
      h.vy += PHYSICS.GRAVITY * 0.85 * dt;
      moveAndCollide(h, platforms, dt);
      h.stateTimer -= dt;
      if (h.stateTimer <= 0) {
        h.aiState = 'air_dive_windup';
        h.vx = 0;
        h.vy = 0;
        h.facing = pcx < hcx ? -1 : 1;
        const dx = pcx - hcx;
        const dy = pcy - hcy;
        const d = Math.hypot(dx, dy) || 1;
        const diveSpeed = h.phase === 2 ? 820 : 720;
        h.diveTargetVx = (dx / d) * diveSpeed;
        h.diveTargetVy = Math.max(240, (dy / d) * diveSpeed);
        h.stateTimer = 0.38;
      }
    } else if (h.aiState === 'air_dive_windup') {
      h.stateTimer -= dt;
      if (h.stateTimer <= 0) {
        h.aiState = 'air_dive';
        h.vx = h.diveTargetVx;
        h.vy = h.diveTargetVy;
        this.audio.playDash();
      }
    } else if (h.aiState === 'air_dive') {
      const col = moveAndCollide(h, platforms, dt);
      if (col.grounded || h.y + h.h >= h.floorY - 2) {
        h.vx = 0;
        h.vy = 0;
        h.scaleX = 1.24;
        h.scaleY = 0.78;
        this.audio.playLand();
        this.trauma = Math.min(1, this.trauma + 0.32);
        this.spawnParticleBurst(hcx, h.y + h.h, 14, '#e6f5ee', 200, 0.38);
        h.aiState = 'idle';
        h.stateTimer = h.phase === 2 ? 0.45 : 0.62;
      }
    } else if (h.aiState === 'gossamer_windup') {
      h.vy = damp(h.vy, 0, 8, dt);
      moveAndCollide(h, platforms, dt);
      h.stateTimer -= dt;
      if (h.stateTimer <= 0) {
        h.aiState = 'gossamer_storm';
        h.stateTimer = 0.95;
        h.gossamerRadius = 96;
        this.audio.playHornetNeedle();
        this.trauma = 0.4;
      }
    } else if (h.aiState === 'gossamer_storm') {
      h.vx = 0;
      h.vy = 0;
      h.stateTimer -= dt;
      if (!p.downed && Math.hypot(pcx - hcx, pcy - hcy) < h.gossamerRadius + 10) {
        this.damagePlayer(1, pcx < hcx ? -1 : 1, false, p);
      }
      if (this.player2 && this.coopMode === 'local_coop' && !this.player2.downed) {
        const p2cx = this.player2.x + this.player2.w * 0.5;
        const p2cy = this.player2.y + this.player2.h * 0.5;
        if (Math.hypot(p2cx - hcx, p2cy - hcy) < h.gossamerRadius + 10) {
          this.damagePlayer(1, p2cx < hcx ? -1 : 1, false, this.player2);
        }
      }
      if (h.stateTimer <= 0) {
        h.gossamerRadius = 0;
        h.aiState = 'idle';
        h.stateTimer = 0.55;
      }
    } else if (h.aiState === 'stagger') {
      h.vx = damp(h.vx, 0, 10, dt);
      h.vy += PHYSICS.GRAVITY * dt;
      moveAndCollide(h, platforms, dt);
      h.stateTimer -= dt;
      if (h.stateTimer <= 0) {
        h.aiState = 'idle';
        h.stateTimer = 0.4;
      }
    }

    h.x = clamp(h.x, h.arenaMinX, h.arenaMaxX - h.w);

    if (h.aiState !== 'stagger') {
      const hHurt = { x: h.x + 6, y: h.y + 8, w: h.w - 12, h: h.h - 10 };
      if (!p.downed && rectsOverlap(p, hHurt)) {
        this.damagePlayer(1, pcx < hcx ? -1 : 1, false, p);
      }
      if (
        this.player2 &&
        this.coopMode === 'local_coop' &&
        !this.player2.downed &&
        rectsOverlap(this.player2, hHurt)
      ) {
        this.damagePlayer(1, this.player2.x + this.player2.w * 0.5 < hcx ? -1 : 1, false, this.player2);
      }
    }
  }

  private updateBoss(dt: number, platforms: Platform[]): void {
    const b = this.level.boss;
    if (!b.active || b.aiState === 'defeated') return;

    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const bcx = b.x + b.w * 0.5;
    b.scaleX = damp(b.scaleX, 1, 10, dt);
    b.scaleY = damp(b.scaleY, 1, 10, dt);

    if (b.aiState === 'intro') {
      b.vy += PHYSICS.GRAVITY * dt;
      const col = moveAndCollide(b, platforms, dt);
      if (col.grounded) {
        this.audio.playBossSlam();
        this.gamepad.rumble(200, 0.5, 0.8);
        this.trauma = 0.72;
        b.scaleX = 1.22;
        b.scaleY = 0.78;
        this.spawnParticleBurst(bcx, b.y + b.h, 24, '#cad8e8', 250, 0.55);
        b.aiState = 'idle';
        b.stateTimer = 0.85;
      }
      return;
    }

    if (b.aiState === 'idle') {
      b.vx = damp(b.vx, 0, 10, dt);
      b.vy += PHYSICS.GRAVITY * dt;
      moveAndCollide(b, platforms, dt);
      b.facing = pcx < bcx ? -1 : 1;
      b.maceAngle = damp(b.maceAngle, -0.4, 8, dt);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        const dist = Math.abs(pcx - bcx);
        const roll = Math.random();
        if (b.phase >= 2 && roll < 0.34) {
          b.aiState = 'fury_windup';
          b.stateTimer = 0.52;
          b.furyCount = b.phase === 3 ? 5 : 4;
          this.audio.playBossCry('false_knight', 'attack', computeStereoPan(bcx, pcx));
        } else if (dist > 250 || roll < 0.55) {
          b.aiState = 'leap_windup';
          b.stateTimer = b.phase === 3 ? 0.38 : 0.46;
        } else {
          b.aiState = 'slam_windup';
          b.stateTimer = b.phase === 3 ? 0.44 : 0.56;
          this.audio.playBossCry('false_knight', 'attack', computeStereoPan(bcx, pcx));
        }
      }
    } else if (b.aiState === 'leap_windup') {
      b.facing = pcx < bcx ? -1 : 1;
      b.scaleX = 1.16;
      b.scaleY = 0.84;
      b.maceAngle = damp(b.maceAngle, -1.25, 10, dt);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.aiState = 'leap_air';
        const targetX = clamp(pcx - b.w * 0.5, b.arenaMinX, b.arenaMaxX - b.w);
        const flightTime = 0.76;
        b.vx = (targetX - b.x) / flightTime;
        b.vy = -740;
        b.scaleX = 0.86;
        b.scaleY = 1.18;
        this.audio.playJump(false);
      }
    } else if (b.aiState === 'leap_air') {
      b.vy += PHYSICS.GRAVITY * 0.92 * dt;
      b.maceAngle = damp(b.maceAngle, 0.3, 6, dt);
      const col = moveAndCollide(b, platforms, dt);
      if (col.grounded) {
        this.audio.playBossSlam();
        this.gamepad.rumble(180, 0.45, 0.75);
        this.trauma = 0.62;
        b.vx = 0;
        b.scaleX = 1.24;
        b.scaleY = 0.76;
        this.spawnParticleBurst(bcx, b.y + b.h, 20, '#c6d6e8', 240, 0.48);
        this.spawnCeilingDebris(b.phase >= 2 ? 2 : 1);
        b.aiState = 'idle';
        b.stateTimer = b.phase === 3 ? 0.62 : 0.85;
      }
    } else if (b.aiState === 'slam_windup') {
      b.facing = pcx < bcx ? -1 : 1;
      b.maceAngle = damp(b.maceAngle, -1.55, 10, dt);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.aiState = 'slam_impact';
        b.stateTimer = 0.36;
        b.maceAngle = 0.92;
        this.audio.playBossSlam();
        this.gamepad.rumble(195, 0.5, 0.82);
        addCameraKick(this.cameraJuice, b.facing * 8, 12, 0.72, 0.028);
        b.scaleX = 1.18;
        b.scaleY = 0.84;
        const speed = b.phase === 3 ? 470 : b.phase === 2 ? 420 : 370;
        this.spawnShockwave(bcx + b.facing * 52, b.y + b.h, b.facing * speed);
        this.spawnVfx('ring', bcx + b.facing * 64, b.y + b.h - 4, 0, 1.5, '#e6f2ff', '#8eaed1', 0.3, b.facing);
        this.spawnLandingDust(bcx + b.facing * 64, b.y + b.h, true);
        this.spawnShards(bcx + b.facing * 64, b.y + b.h - 8, 10, '#a9bfd6', 260);
        this.spawnCeilingDebris(1);
      }
    } else if (b.aiState === 'slam_impact') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.aiState = 'idle';
        b.stateTimer = b.phase === 3 ? 0.58 : 0.82;
      }
    } else if (b.aiState === 'fury_windup') {
      b.scaleX = 1.14;
      b.scaleY = 0.86;
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.aiState = 'fury_slams';
        b.stateTimer = 0.05;
      }
    } else if (b.aiState === 'fury_slams') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.facing = (b.furyCount % 2 === 0 ? 1 : -1) as 1 | -1;
        b.maceAngle = 0.95;
        this.audio.playBossSlam();
        this.trauma = 0.52;
        this.spawnCeilingDebris(2);
        this.spawnParticleBurst(bcx + b.facing * 60, b.y + b.h, 14, '#d8e6f5', 210, 0.4);
        b.furyCount--;
        if (b.furyCount <= 0) {
          b.aiState = 'idle';
          b.stateTimer = 0.95;
        } else {
          b.stateTimer = 0.38;
        }
      }
    } else if (b.aiState === 'stagger_fall') {
      b.vy += PHYSICS.GRAVITY * dt;
      const col = moveAndCollide(b, platforms, dt);
      b.stateTimer -= dt;
      if (col.grounded && b.stateTimer <= 0) {
        b.vx = 0;
        b.aiState = 'stagger_exposed';
        b.stateTimer = 5.4;
        this.audio.playArmorClang();
        this.emitHud(true);
      }
    } else if (b.aiState === 'stagger_exposed') {
      b.vx = 0;
      b.vy += PHYSICS.GRAVITY * dt;
      moveAndCollide(b, platforms, dt);
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.armorHp = Math.round(b.maxArmorHp * 0.55);
        b.aiState = 'stagger_recover';
        b.stateTimer = 0.55;
        this.emitHud(true);
      }
    } else if (b.aiState === 'stagger_recover') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.aiState = 'fury_windup';
        b.furyCount = 3;
        b.stateTimer = 0.45;
        this.emitHud(true);
      }
    }

    b.x = clamp(b.x, b.arenaMinX, b.arenaMaxX - b.w);

    if (
      b.aiState !== 'stagger_fall' &&
      b.aiState !== 'stagger_exposed' &&
      b.aiState !== 'stagger_recover'
    ) {
      const bossHurt = { x: b.x + 12, y: b.y + 12, w: b.w - 24, h: b.h - 14 };
      if (!p.downed && rectsOverlap(p, bossHurt)) {
        this.damagePlayer(1, pcx < bcx ? -1 : 1, false, p);
      }
      if (
        this.player2 &&
        this.coopMode === 'local_coop' &&
        !this.player2.downed &&
        rectsOverlap(this.player2, bossHurt)
      ) {
        this.damagePlayer(1, this.player2.x + this.player2.w * 0.5 < bcx ? -1 : 1, false, this.player2);
      }
    }
  }

  private spawnShockwave(x: number, floorY: number, vx: number, color?: string): void {
    this.shockwaves.push({
      id: `sw_${Math.round(this.time * 1000)}_${Math.random()}`,
      x: x - 26,
      y: floorY - 46,
      vx,
      w: 52,
      h: 46,
      life: 1.55,
      maxLife: 1.55,
      friendly: false,
      color,
    });
  }

  private updateShockwaves(dt: number): void {
    const p = this.player;
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const w = this.shockwaves[i];
      w.x += w.vx * dt;
      w.life -= dt;

      if (w.friendly) {
        for (let j = 0; j < this.level.enemies.length; j++) {
          const e = this.level.enemies[j];
          if (e.alive && rectsOverlap(w, e)) {
            this.hitEnemy(e, 16, w.vx >= 0 ? 1 : -1, true);
            w.life = 0;
            break;
          }
        }
        if (w.life > 0) {
          for (let j = 0; j < this.level.boulderPushers.length; j++) {
            const bp = this.level.boulderPushers[j];
            if (bp.alive && rectsOverlap(w, getBoulderPusherRect(bp))) {
              this.hitBoulderPusher(bp, 16, w.vx >= 0 ? 1 : -1, true);
              w.life = 0;
              break;
            }
          }
        }
        if (w.life > 0 && this.level.boss.active && this.level.boss.aiState !== 'defeated' && rectsOverlap(w, this.level.boss)) {
          this.hitFalseKnight(16, true);
          w.life = 0;
        }
        if (w.life > 0 && this.level.hornet.active && this.level.hornet.aiState !== 'defeated' && rectsOverlap(w, this.level.hornet)) {
          this.hitHornet(16, true);
          w.life = 0;
        }
        if (
          w.life > 0 &&
          this.level.soulMaster.active &&
          this.level.soulMaster.aiState !== 'defeated' &&
          this.level.soulMaster.teleportAlpha > 0.35 &&
          rectsOverlap(w, this.level.soulMaster)
        ) {
          this.hitSoulMaster(16, true);
          w.life = 0;
        }
      } else {
        const waveBox = { x: w.x + 8, y: w.y + 8, w: w.w - 16, h: w.h - 8 };
        if (!p.downed && rectsOverlap(p, waveBox)) {
          this.damagePlayer(1, w.vx >= 0 ? 1 : -1, false, p);
        }
        if (
          this.player2 &&
          this.coopMode === 'local_coop' &&
          !this.player2.downed &&
          rectsOverlap(this.player2, waveBox)
        ) {
          this.damagePlayer(1, w.vx >= 0 ? 1 : -1, false, this.player2);
        }
      }

      if (w.life <= 0 || w.x < 60 || w.x > this.level.worldWidth - 60) {
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private spawnCeilingDebris(count: number): void {
    const b = this.level.boss;
    for (let i = 0; i < count; i++) {
      this.debris.push({
        id: `deb_${Math.round(this.time * 1000)}_${i}_${Math.random()}`,
        x: b.arenaMinX + 60 + Math.random() * (b.arenaMaxX - b.arenaMinX - 120),
        y: 120 - i * 45,
        vx: (Math.random() - 0.5) * 40,
        vy: 140 + Math.random() * 80,
        radius: 14,
        deflected: false,
        life: 3.2,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 6,
      });
    }
  }

  private updateDebris(dt: number, platforms: Platform[]): void {
    const p = this.player;
    const boss = this.level.boss;

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      d.vy += (d.deflected ? 220 : 620) * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rotation += d.rotSpeed * dt;

      const dRect = { x: d.x - d.radius, y: d.y - d.radius, w: d.radius * 2, h: d.radius * 2 };

      if (d.deflected && boss.active && boss.aiState !== 'defeated' && rectsOverlap(dRect, boss)) {
        this.hitFalseKnight(18, false);
        this.spawnParticleBurst(d.x, d.y, 14, '#e6f3ff', 220, 0.35);
        this.debris.splice(i, 1);
        continue;
      }

      if (!d.deflected && !p.downed && rectsOverlap(dRect, p)) {
        this.damagePlayer(1, p.x < d.x ? -1 : 1, false, p);
        this.spawnParticleBurst(d.x, d.y, 10, '#c6d6e8', 180, 0.3);
        this.debris.splice(i, 1);
        continue;
      }
      if (
        !d.deflected &&
        this.player2 &&
        this.coopMode === 'local_coop' &&
        !this.player2.downed &&
        rectsOverlap(dRect, this.player2)
      ) {
        this.damagePlayer(1, this.player2.x < d.x ? -1 : 1, false, this.player2);
        this.spawnParticleBurst(d.x, d.y, 10, '#c6d6e8', 180, 0.3);
        this.debris.splice(i, 1);
        continue;
      }

      let hitFloor = d.y + d.radius >= boss.floorY;
      if (!hitFloor) {
        for (let j = 0; j < platforms.length; j++) {
          const pl = platforms[j];
          if (!pl.oneWay && !pl.broken && rectsOverlap(dRect, pl) && pl.y > 100) {
            hitFloor = true;
            break;
          }
        }
      }

      if (hitFloor || d.life <= 0) {
        this.spawnParticleBurst(d.x, d.y, 8, '#90a6bf', 140, 0.28);
        this.debris.splice(i, 1);
      }
    }
  }

  private seedInitialBoulders(): void {
    this.boulders.push(
      {
        id: `boulder_${++this.boulderSeq}`,
        x: 1840,
        y: -206,
        vx: -235,
        vy: 50,
        radius: 23,
        rotation: 1.2,
        hp: 34,
        maxHp: 34,
        hitFlash: 0,
        grounded: true,
        onRamp: true,
        life: 1.1,
        active: true,
      },
      {
        id: `boulder_${++this.boulderSeq}`,
        x: 1620,
        y: -582,
        vx: 225,
        vy: 50,
        radius: 25,
        rotation: 2.6,
        hp: 36,
        maxHp: 36,
        hitFlash: 0,
        grounded: true,
        onRamp: true,
        life: 0.9,
        active: true,
      }
    );
  }

  private shatterBoulder(b: RollingBoulder, dropGeo = false): void {
    b.active = false;
    const dist = Math.hypot(b.x - this.player.x, b.y - this.player.y);
    const pan = computeStereoPan(b.x, this.player.x);
    if (dist < 1050) {
      const intensity = clamp(1 - dist / 1050, 0.18, 0.95);
      this.audio.playBoulderShatter(pan, intensity);
      addCameraKick(this.cameraJuice, 0, 3.2 * intensity, 0.18 * intensity, 0);
    }
    this.spawnParticleBurst(b.x, b.y, 16, '#8ea6c4', 250, 0.55);
    this.spawnParticleBurst(b.x, b.y, 10, '#465d7a', 190, 0.48);
    this.spawnVfx('ring', b.x, b.y, 0, 1.05, '#c8dff5', '#58789e', 0.2, 1);
    if (dropGeo) {
      this.spawnGeoCoins(b.x, b.y - 6, 4);
    }
  }

  private hitBoulder(b: RollingBoulder, damage: number): boolean {
    if (!b.active) return false;
    b.hp = Math.max(0, b.hp - damage);
    b.hitFlash = 0.11;
    this.audio.playArmorClang();
    this.spawnParticleBurst(b.x, b.y, 7, '#dceaf8', 180, 0.3);
    if (b.hp <= 0) {
      this.shatterBoulder(b, true);
      return true;
    }
    return false;
  }

  private updateBoulderRoom(dt: number, platforms: Platform[]): void {
    const p1 = this.player;
    const p2 = this.player2 && this.coopMode === 'local_coop' ? this.player2 : null;
    const nearShaft =
      (p1.x >= 940 && p1.x <= 2580 && p1.y < 360) ||
      Boolean(p2 && p2.x >= 940 && p2.x <= 2580 && p2.y < 360);

    if (!nearShaft) return;

    // 1. Step Quarry-Hauler Husk pushers, check contact damage, & launch boulders while alive
    const targets: PlayerState[] = p2 ? [p1, p2] : [p1];
    for (let i = 0; i < this.level.boulderPushers.length; i++) {
      const pusher = this.level.boulderPushers[i];
      const pushed = stepBoulderPusher(pusher, dt);
      if (pusher.alive) {
        const pRect = getBoulderPusherRect(pusher);
        for (let t = 0; t < targets.length; t++) {
          const pl = targets[t];
          if (!pl.downed && pl.invulnTimer <= 0 && rectsOverlap(pl, pRect)) {
            this.damagePlayer(1, pl.x + pl.w * 0.5 < pusher.x ? -1 : 1, false, pl);
          }
        }
      }
      if (pushed) {
        const spawnX = pusher.x + pusher.facing * (pusher.boulderRadius + 24);
        const spawnY = pusher.y - pusher.boulderRadius;
        this.boulders.push({
          id: `boulder_${++this.boulderSeq}`,
          x: spawnX,
          y: spawnY,
          vx: pusher.facing * 155,
          vy: 0,
          radius: pusher.boulderRadius,
          rotation: 0,
          hp: 34,
          maxHp: 34,
          hitFlash: 0,
          grounded: true,
          onRamp: true,
          life: 0,
          active: true,
        });
        this.spawnParticleBurst(spawnX - pusher.facing * 12, pusher.y - 4, 8, '#b6c9df', 130, 0.35);
        const dist = Math.hypot(pusher.x - p1.x, pusher.y - p1.y);
        if (dist < 960) {
          this.audio.playBoulderPush(computeStereoPan(pusher.x, p1.x));
        }
      }
    }

    // 2. Integrate rolling boulder physics, dust trails & player impact
    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      if (!b.active) {
        this.boulders.splice(i, 1);
        continue;
      }

      const res = stepRollingBoulder(b, this.level.boulderRamps, platforms, dt);

      if (res.shattered) {
        this.shatterBoulder(b, false);
        this.boulders.splice(i, 1);
        continue;
      }

      if (res.landedImpact) {
        const dist = Math.hypot(b.x - p1.x, b.y - p1.y);
        if (dist < 920) {
          const intensity = clamp(1 - dist / 920, 0.15, 0.8);
          this.audio.playBoulderRumble(computeStereoPan(b.x, p1.x), intensity);
          addCameraKick(this.cameraJuice, 0, 2.2 * intensity, 0.1 * intensity, 0);
        }
        this.spawnParticleBurst(b.x, b.y + b.radius - 2, 7, '#a8bdd4', 120, 0.32);
      } else if (res.onRamp && Math.abs(b.vx) > 90 && Math.random() < dt * 15) {
        this.spawnParticle(
          b.x - Math.sign(b.vx) * (b.radius * 0.55),
          b.y + b.radius - 2,
          -b.vx * 0.22 + (Math.random() - 0.5) * 40,
          -25 - Math.random() * 45,
          2.6 + Math.random() * 2.2,
          '#9eb4cc',
          0.32,
          180,
          'smoke'
        );
      }

      // Check collision with active players
      let hitAny = false;
      for (let t = 0; t < targets.length; t++) {
        const pl = targets[t];
        if (pl.downed || pl.invulnTimer > 0) continue;
        const pcx = pl.x + pl.w * 0.5;
        const pcy = pl.y + pl.h * 0.5;
        const dx = pcx - b.x;
        const dy = pcy - b.y;
        const hitDist = b.radius + 11;
        if (dx * dx + dy * dy < hitDist * hitDist) {
          this.damagePlayer(1, pcx < b.x ? -1 : 1, false, pl);
          this.shatterBoulder(b, false);
          this.boulders.splice(i, 1);
          hitAny = true;
          break;
        }
      }
      if (hitAny) continue;
    }

    // Keep boulder array cleanly bounded
    while (this.boulders.length > 12) {
      this.boulders.shift();
    }
  }

  private spawnGeoCoins(x: number, y: number, totalValue: number): void {
    const count = clamp(Math.ceil(totalValue / 3), 2, 16);
    const valEach = Math.max(1, Math.round(totalValue / count));
    for (let i = 0; i < count; i++) {
      const c = this.coins[this.coinCursor];
      this.coinCursor = (this.coinCursor + 1) % MAX_COINS;
      c.active = true;
      c.x = x + (Math.random() - 0.5) * 14;
      c.y = y;
      c.vx = (Math.random() - 0.5) * 260;
      c.vy = -190 - Math.random() * 190;
      c.value = valEach;
      c.life = 14;
      c.grounded = false;
    }
  }

  private updateGeoCoins(dt: number, platforms: Platform[]): void {
    const p = this.player;
    const p2 = this.player2;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    const p2cx = p2 ? p2.x + p2.w * 0.5 : 0;
    const p2cy = p2 ? p2.y + p2.h * 0.5 : 0;

    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        continue;
      }

      let dx = pcx - c.x;
      let dy = pcy - c.y;
      let dist = Math.hypot(dx, dy);
      if (p2 && !p2.downed) {
        const dx2 = p2cx - c.x;
        const dy2 = p2cy - c.y;
        const dist2 = Math.hypot(dx2, dy2);
        if (dist2 < dist) {
          dx = dx2;
          dy = dy2;
          dist = dist2;
        }
      }
      if (dist < 82) {
        c.vx += (dx / (dist || 1)) * 950 * dt;
        c.vy += (dy / (dist || 1)) * 950 * dt;
      } else {
        c.vy = Math.min(720, c.vy + 1150 * dt);
        if (c.grounded) c.vx *= Math.pow(0.08, dt);
      }

      const body = { x: c.x - 5, y: c.y - 5, w: 10, h: 10, vx: c.vx, vy: c.vy };
      const col = moveAndCollide(body, platforms, dt);
      c.x = body.x + 5;
      c.y = body.y + 5;
      if (col.grounded && Math.abs(c.vy) > 90) {
        c.vy = -c.vy * 0.35;
        c.vx *= 0.65;
        c.grounded = false;
      } else {
        c.vx = body.vx;
        c.vy = body.vy;
        c.grounded = col.grounded;
      }

      if (dist < 28) {
        c.active = false;
        p.geo += c.value;
        this.audio.playGeoPickup();
        this.spawnParticleBurst(c.x, c.y, 4, '#dcecf8', 90, 0.22);
        this.emitHud(false);
      }
    }
  }

  private updateRelics(): void {
    const p = this.player;
    const p2 = this.player2;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    const p2cx = p2 ? p2.x + p2.w * 0.5 : -99999;
    const p2cy = p2 ? p2.y + p2.h * 0.5 : -99999;

    for (let i = 0; i < this.level.relics.length; i++) {
      const r = this.level.relics[i];
      if (r.collected) continue;
      const nearP1 = Math.hypot(pcx - r.x, pcy - r.y) < 38;
      const nearP2 = p2 !== null && !p2.downed && Math.hypot(p2cx - r.x, p2cy - r.y) < 38;
      if (nearP1 || nearP2) {
        r.collected = true;
        p.relicsFound++;
        if (r.kind === 'mark_of_pride') {
          if (!p.unlockedCharms.includes('mark_of_pride')) {
            p.unlockedCharms.push('mark_of_pride');
          }
          toggleCharmOnPlayer(p, 'mark_of_pride');
          p.longNail = true;
        } else if (r.kind === 'sharpened_nail') {
          p.nailDamage = Math.max(p.nailDamage, PHYSICS.UPGRADED_NAIL_DAMAGE);
        } else if (r.kind === 'pure_nail') {
          p.nailDamage = Math.max(p.nailDamage, 26);
          this.spawnVfx('ring', r.x, r.y, 0, 1.9, '#fff7dc', '#f0cf7b', 0.42, p.facing);
        } else if (r.kind === 'mask_shard') {
          p.baseMaxMasks = Math.min(7, p.baseMaxMasks + 1);
          const mods = computeCharmModifiers(p.equippedCharms);
          p.maxMasks = p.baseMaxMasks + mods.bonusMasks;
          p.masks = p.maxMasks;
          this.lastMaskEvent = 'heal';
          this.maskEventSeq++;
        }
        this.syncP2Progression();
        this.audio.playFocusHeal();
        this.hitstopTimer = 0.06;
        this.spawnParticleBurst(r.x, r.y, 26, '#eef7ff', 230, 0.65);
        this.showToast(r.name, r.description);
        this.emitHud(true);
      }
    }
  }

  private damagePlayer(
    amount: number,
    knockDir: 1 | -1,
    isSpike: boolean,
    target: PlayerState = this.player
  ): void {
    const p = target;
    if (p.invulnTimer > 0 || p.downed || this.shadeRespawnBeatTimer > 0 || this.victoryBeatTimer > 0) return;

    const mods = computeCharmModifiers(p.equippedCharms);
    p.masks = Math.max(0, p.masks - amount);
    p.damageTaken += amount;
    p.invulnTimer = PHYSICS.INVULN_DURATION;
    p.hurtKnockTimer = 0.22;
    p.dashTimer = 0;
    p.diving = false;
    p.focusing = false;
    p.focusTimer = 0;
    p.vx = knockDir * PHYSICS.HURT_KNOCK_VX;
    p.vy = isSpike ? -470 : PHYSICS.HURT_KNOCK_VY;
    if (p.playerIndex === 1) {
      this.lastMaskEvent = 'damage';
      this.maskEventSeq++;
    }

    this.audio.playHurt();
    (p.playerIndex === 1 ? this.gamepad : this.gamepad2).rumble(240, 0.65, 0.9);
    this.hitstopTimer = 0.085;
    addCameraKick(this.cameraJuice, knockDir * 14, -6, 0.78, 0.032);
    triggerCameraFlash(this.cameraJuice, '#04070f', 0.55);
    const px = p.x + p.w * 0.5;
    const py = p.y + p.h * 0.5;
    this.spawnVfx('void_crack', px, py, 0, 1.35, '#070a12', '#eef5fc', 0.36, knockDir);
    this.spawnVfx('ring', px, py, 0, 1.45, '#eef5fc', '#151e2e', 0.3, knockDir);
    this.spawnShards(px, py, 14, '#eef5fc', 290);
    this.spawnDirectionalSparks(px, py, knockDir, -0.35, 16, '#0a0f1a', 310);
    this.grantUltimateCharge(p, 'damage_taken');

    // Thorns of Agony Charm retaliation!
    if (mods.hasThorns && p.masks > 0) {
      p.thornsTimer = 0.34;
      const cx = p.x + p.w * 0.5;
      const cy = p.y + p.h * 0.5;
      const thornBox = { x: cx - 84, y: cy - 84, w: 168, h: 168 };
      for (let i = 0; i < this.level.enemies.length; i++) {
        const e = this.level.enemies[i];
        if (e.alive && rectsOverlap(thornBox, e)) {
          this.hitEnemy(e, 18, e.x > cx ? 1 : -1, true, p);
        }
      }
      for (let i = 0; i < this.level.boulderPushers.length; i++) {
        const bp = this.level.boulderPushers[i];
        if (bp.alive && rectsOverlap(thornBox, getBoulderPusherRect(bp))) {
          this.hitBoulderPusher(bp, 18, bp.x > cx ? 1 : -1, true, p);
        }
      }
      if (this.level.boss.active && rectsOverlap(thornBox, this.level.boss)) {
        this.hitFalseKnight(16, true, p);
      }
      if (this.level.hornet.active && rectsOverlap(thornBox, this.level.hornet)) {
        this.hitHornet(16, true, p);
      }
      if (this.level.soulMaster.active && this.level.soulMaster.teleportAlpha > 0.35 && rectsOverlap(thornBox, this.level.soulMaster)) {
        this.hitSoulMaster(16, true, p);
      }
    }

    if (p.masks <= 0) {
      const other = this.player2 ? (p.playerIndex === 1 ? this.player2 : this.player) : null;
      if (other && !other.downed && other.masks > 0) {
        p.downed = true;
        p.downedTimer = 7.0;
        p.reviveProgress = 0;
        p.vx = 0;
        this.showToast(
          `J${p.playerIndex} à terre !`,
          'Approchez-vous pour réanimer votre partenaire ou survivez 7s.'
        );
      } else {
        // Trigger authentic Hollow Knight Shade death & Bench respawn!
        this.shadeRespawnBeatTimer = 0.68;
      }
    }

    this.emitHud(true);
  }

  private spawnVfx(
    kind: VfxKind,
    x: number,
    y: number,
    angle: number,
    scale: number,
    color: string,
    secondaryColor: string,
    maxLife: number,
    dir: 1 | -1
  ): void {
    const fx = this.vfxEffects[this.vfxCursor];
    this.vfxCursor = (this.vfxCursor + 1) % MAX_VFX;
    fx.active = true;
    fx.kind = kind;
    fx.x = x;
    fx.y = y;
    fx.angle = angle;
    fx.scale = scale;
    fx.color = color;
    fx.secondaryColor = secondaryColor;
    fx.life = maxLife;
    fx.maxLife = maxLife;
    fx.dir = dir;
  }

  private updateVfx(dt: number): void {
    for (let i = 0; i < this.vfxEffects.length; i++) {
      const fx = this.vfxEffects[i];
      if (!fx.active) continue;
      fx.life -= dt;
      if (fx.life <= 0) {
        fx.active = false;
      }
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    maxLife: number,
    gravity = 240,
    shape: ParticleShape = 'dot',
    homing = false
  ): void {
    const pt = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    pt.active = true;
    pt.x = x;
    pt.y = y;
    pt.vx = vx;
    pt.vy = vy;
    pt.size = size;
    pt.color = color;
    pt.alpha = 1;
    pt.life = maxLife;
    pt.maxLife = maxLife;
    pt.gravity = gravity;
    pt.drag = shape === 'smoke' ? 0.91 : shape === 'spark' ? 0.92 : 0.95;
    pt.shape = shape;
    pt.rotation = Math.random() * Math.PI * 2;
    pt.rotSpeed = (Math.random() - 0.5) * 14;
    pt.homing = homing;
  }

  private spawnParticleBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speed: number,
    maxLife: number
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.75);
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp - 30,
        2 + Math.random() * 3.2,
        color,
        maxLife * (0.6 + Math.random() * 0.5),
        320,
        i % 3 === 0 ? 'spark' : 'dot'
      );
    }
  }

  private spawnDirectionalSparks(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    count: number,
    color: string,
    speed: number
  ): void {
    const baseAngle = Math.atan2(dirY, dirX);
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.45;
      const a = baseAngle + spread;
      const sp = speed * (0.45 + Math.random() * 0.75);
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        2.4 + Math.random() * 2.4,
        color,
        0.18 + Math.random() * 0.18,
        260,
        'spark'
      );
    }
  }

  private spawnShards(x: number, y: number, count: number, color: string, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.7);
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp - 90,
        3.2 + Math.random() * 3.5,
        color,
        0.34 + Math.random() * 0.28,
        520,
        'shard'
      );
    }
  }

  private spawnLandingDust(x: number, y: number, heavy: boolean): void {
    const color = this.currentBiome === 'greenpath' ? '#6eb895' : '#8ea7c4';
    const count = heavy ? 12 : 6;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sp = (heavy ? 120 : 65) * (0.45 + Math.random() * 0.75);
      this.spawnParticle(
        x + side * (4 + Math.random() * 10),
        y - 2,
        side * sp,
        -(18 + Math.random() * (heavy ? 52 : 28)),
        (heavy ? 5.5 : 3.8) + Math.random() * 3,
        color,
        heavy ? 0.42 : 0.28,
        35,
        'smoke'
      );
    }
  }

  private spawnSoulWisps(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 95 + Math.random() * 110;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp - 30,
        3.4 + Math.random() * 1.8,
        '#f6fbff',
        0.55 + Math.random() * 0.2,
        0,
        'soul_wisp',
        true
      );
    }
  }

  private updateParticles(dt: number): void {
    const pcx = this.player.x + this.player.w * 0.5;
    const pcy = this.player.y + this.player.h * 0.45;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      if (pt.homing) {
        const dx = pcx - pt.x;
        const dy = pcy - pt.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 18) {
          pt.active = false;
          continue;
        }
        const pull = 1280;
        pt.vx += (dx / dist) * pull * dt;
        pt.vy += (dy / dist) * pull * dt;
        pt.vx *= Math.pow(0.9, dt * 60);
        pt.vy *= Math.pow(0.9, dt * 60);
      } else {
        pt.vy += pt.gravity * dt;
        pt.vx *= Math.pow(pt.drag, dt * 60);
        pt.vy *= Math.pow(pt.drag, dt * 60);
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.rotSpeed) {
        pt.rotation = (pt.rotation ?? 0) + pt.rotSpeed * dt;
      }
    }
  }

  private updateZone(): void {
    const px = this.player.x + this.player.w * 0.5;
    const py = this.player.y + this.player.h * 0.5;
    for (let i = 0; i < this.level.zones.length; i++) {
      const z = this.level.zones[i];
      if (px >= z.xMin && px < z.xMax && py >= z.yMin && py < z.yMax) {
        this.visitedZones.add(z.id);
        this.currentBiome = z.biome;
        if (z.id !== this.currentZoneId) {
          this.currentZoneId = z.id;
          if (!this.bossGateClosed && !this.hornetGateClosed && !this.soulMasterGateClosed) {
            this.zoneName = z.name;
            this.zoneSubtitle = z.subtitle;
            this.zoneSeq++;
            this.audio.setTheme(z.biome);
            this.emitHud(true);
          }
        }
        break;
      }
    }
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    const p2 = this.player2;
    let targetX = p.x + p.w * 0.5 + p.facing * 72 - this.viewW * 0.5;
    let targetY = p.y + p.h * 0.5 - this.viewH * 0.65;
    let desiredZoom = 1.0;

    const inVerticalShaft =
      (p.x >= 1140 && p.x <= 2380 && p.y < 240) ||
      Boolean(p2 && this.coopMode === 'local_coop' && p2.x >= 1140 && p2.x <= 2380 && p2.y < 240);
    const minCamY = inVerticalShaft ? -1340 : 0;

    if (this.bossGateClosed) {
      const arenaCenter = (this.level.boss.arenaMinX + this.level.boss.arenaMaxX) * 0.5;
      targetX =
        this.viewW >= 920
          ? arenaCenter - this.viewW * 0.5
          : clamp(targetX, this.level.boss.arenaMinX - 40, this.level.boss.arenaMaxX + 40 - this.viewW);
      targetY = clamp(this.level.boss.floorY - this.viewH * 0.78, 40, this.level.worldHeight - this.viewH);
    } else if (this.hornetGateClosed) {
      const arenaCenter = (this.level.hornet.arenaMinX + this.level.hornet.arenaMaxX) * 0.5;
      targetX =
        this.viewW >= 920
          ? arenaCenter - this.viewW * 0.5
          : clamp(targetX, this.level.hornet.arenaMinX - 40, this.level.hornet.arenaMaxX + 40 - this.viewW);
      targetY = clamp(this.level.hornet.floorY - this.viewH * 0.78, 40, this.level.worldHeight - this.viewH);
    } else if (this.soulMasterGateClosed) {
      const sm = this.level.soulMaster;
      const arenaCenter = (sm.arenaMinX + sm.arenaMaxX) * 0.5;
      targetX =
        this.viewW >= 1120
          ? arenaCenter - this.viewW * 0.5
          : clamp(targetX, sm.arenaMinX - 36, sm.arenaMaxX + 36 - this.viewW);
      targetY = clamp(sm.floorY - this.viewH * 0.8, 40, this.level.worldHeight - this.viewH);
    } else if (p2 && this.coopMode === 'local_coop') {
      const midX = (p.x + p.w * 0.5 + p2.x + p2.w * 0.5) * 0.5;
      const midY = (p.y + p.h * 0.5 + p2.y + p2.h * 0.5) * 0.5;
      targetX = clamp(midX - this.viewW * 0.5, 0, Math.max(0, this.level.worldWidth - this.viewW));
      targetY = clamp(
        midY - this.viewH * (inVerticalShaft ? 0.56 : 0.62),
        minCamY,
        Math.max(0, this.level.worldHeight - this.viewH)
      );
      const spanX = Math.abs(p.x - p2.x);
      if (spanX > this.viewW * 0.45) {
        const extra = clamp((spanX - this.viewW * 0.45) / (this.viewW * 0.45), 0, 1);
        desiredZoom = 1.0 - extra * 0.16;
      }
    } else {
      if (inVerticalShaft) {
        // Center the shaft cleanly so both side walls, sloped ramps, and NPC boulder pushers are clearly framed!
        targetX =
          this.viewW >= 1160
            ? 1750 - this.viewW * 0.5
            : clamp(targetX, 1170, Math.max(1170, 2330 - this.viewW));
        targetY = p.y + p.h * 0.5 - this.viewH * 0.56;
      }
      targetX = clamp(targetX, 0, Math.max(0, this.level.worldWidth - this.viewW));
      targetY = clamp(targetY, minCamY, Math.max(0, this.level.worldHeight - this.viewH));
    }

    this.coopZoom = damp(this.coopZoom, desiredZoom, 4.5, dt);
    this.camX = damp(this.camX, targetX, 7.5, dt);
    this.camY = damp(this.camY, targetY, 6.2, dt);
  }

  private showToast(title: string, body: string): void {
    this.toastTitle = title;
    this.toastBody = body;
    this.toastTimer = 3.5;
    this.toastSeq++;
  }

  private renderFrame(): void {
    const t2 = this.cameraJuice.trauma * this.cameraJuice.trauma;
    const shakeMag = t2 * 16;
    const shakeX = (Math.random() * 2 - 1) * shakeMag + this.cameraJuice.kickX;
    const shakeY = (Math.random() * 2 - 1) * shakeMag + this.cameraJuice.kickY;
    const shakeRot = (Math.random() * 2 - 1) * t2 * 0.012;

    this.renderer.render(this.ctx, {
      time: this.time,
      camX: this.camX,
      camY: this.camY,
      shakeX,
      shakeY,
      shakeRot,
      camZoom: this.coopZoom + this.cameraJuice.zoomPulse,
      screenFlashAlpha: this.cameraJuice.flashAlpha,
      screenFlashColor: this.cameraJuice.flashColor,
      viewW: this.viewW,
      viewH: this.viewH,
      worldWidth: this.level.worldWidth,
      worldHeight: this.level.worldHeight,
      isTitle: this.screen === 'title',
      biome: this.currentBiome,
      platforms: this.level.platforms,
      boulderRamps: this.level.boulderRamps,
      boulderPushers: this.level.boulderPushers,
      boulders: this.boulders,
      bossGateClosed: this.bossGateClosed,
      bossGateRect: this.bossGateRect,
      eastSealClosed: this.eastSealClosed,
      eastSealRect: this.eastSealRect,
      hornetGateClosed: this.hornetGateClosed,
      hornetGateRect: this.hornetGateRect,
      citySealClosed: this.citySealClosed,
      citySealRect: this.citySealRect,
      soulMasterGateClosed: this.soulMasterGateClosed,
      soulMasterGateRect: this.soulMasterGateRect,
      spikes: this.level.spikes,
      grass: this.level.grass,
      npcs: this.level.npcs,
      benches: this.level.benches,
      soulTotems: this.level.soulTotems,
      geoDeposits: this.level.geoDeposits,
      relics: this.level.relics,
      lanterns: this.level.lanterns,
      enemies: this.level.enemies,
      boss: this.level.boss,
      hornet: this.level.hornet,
      soulMaster: this.level.soulMaster,
      shade: this.shade,
      player: this.player,
      player2: this.player2,
      coopActive: Boolean(this.player2),
      spells: this.spells,
      arrows: this.arrows,
      ultimates: this.ultimates,
      shockwaves: this.shockwaves,
      debris: this.debris,
      coins: this.coins,
      splatters: this.splatters,
      particles: this.particles,
      vfxEffects: this.vfxEffects,
      ambientSpores: this.ambientSpores,
    });
  }

  private buildHudSnapshot(): HudSnapshot {
    const p = this.player;
    const fk = this.level.boss;
    const hn = this.level.hornet;
    const sm = this.level.soulMaster;
    const fkActive = fk.active && fk.aiState !== 'defeated';
    const hnActive = hn.active && hn.aiState !== 'defeated';
    const smActive = sm.active && sm.aiState !== 'defeated';

    let promptText: string | null = null;
    if (
      this.screen === 'playing' &&
      !this.bossGateClosed &&
      !this.hornetGateClosed &&
      !this.soulMasterGateClosed &&
      !this.isSubOverlayOpen()
    ) {
      const nearNpc = this.getNearbyNpc();
      const nearBench = this.getNearbyBench();
      if (p.restingBenchId !== null) {
        promptText = 'Repos sur le banc · [C] Charmes · Déplacez-vous pour vous lever';
      } else if (nearNpc) {
        promptText =
          nearNpc.role === 'shop'
            ? `[↑ / W] Boutique de ${nearNpc.name}`
            : `[↑ / W] Parler à ${nearNpc.name}`;
      } else if (nearBench) {
        promptText = '[↑ / W] Se reposer sur le banc';
      }
    }

    return {
      screen: this.screen,
      outcome: this.outcome,
      masks: p.masks,
      maxMasks: p.maxMasks,
      lastMaskEvent: this.lastMaskEvent,
      maskEventSeq: this.maskEventSeq,
      soul: Math.round(p.soul),
      maxSoul: p.maxSoul,
      vesselCracked: p.vesselCracked,
      geo: Math.round(p.geo),
      focusing: p.focusing,
      focusProgress: p.focusing ? clamp(p.focusTimer / PHYSICS.FOCUS_DURATION, 0, 1) : 0,
      dashReady: p.dashCooldown <= 0 && (p.grounded || p.canAirDash),
      longNail: p.longNail,
      nailUpgraded: p.nailDamage > PHYSICS.BASE_NAIL_DAMAGE,
      pureNail: p.nailDamage >= 24,
      hasDoubleJump: p.hasDoubleJump,
      hasDesolateDive: p.hasDesolateDive,
      zoneId: this.currentZoneId,
      zoneName: this.zoneName,
      zoneSubtitle: this.zoneSubtitle,
      zoneSeq: this.zoneSeq,
      visitedZones: Array.from(this.visitedZones),
      discoveredBenches: Array.from(this.discoveredBenches),
      falseKnightDefeated: this.falseKnightDefeated,
      hornetDefeated: this.hornetDefeated,
      soulMasterDefeated: this.soulMasterDefeated,
      shadeActive: this.shade.active,
      shadeX: Math.round(this.shade.x),
      shadeZoneId: this.shade.zoneId,
      shadeGeo: this.shade.heldGeo,
      restingOnBench: p.restingBenchId !== null,
      unlockedCharms: [...p.unlockedCharms],
      equippedCharms: [...p.equippedCharms],
      maxNotches: p.maxNotches,
      purchasedShopIds: [...p.purchasedShopIds],
      shopOpen: this.shopOpen,
      charmsOpen: this.charmsOpen,
      mapOpen: this.mapOpen,
      dialogue: this.dialogue,
      gamepadConnected: this.gamepadConnected,
      promptText,
      toastTitle: this.toastTitle,
      toastBody: this.toastBody,
      toastSeq: this.toastSeq,
      bossActive: fkActive || hnActive || smActive,
      bossName: smActive
        ? "Le Maître de l'Âme"
        : hnActive
          ? 'Hornet — Protectrice'
          : 'Faux Chevalier',
      bossHpRatio: smActive
        ? clamp(sm.hp / sm.maxHp, 0, 1)
        : hnActive
          ? clamp(hn.hp / hn.maxHp, 0, 1)
          : clamp(fk.totalHpDisplay / fk.maxHpDisplay, 0, 1),
      bossPhase: smActive ? sm.phase : hnActive ? hn.phase : fk.phase,
      bossStaggered: smActive
        ? sm.aiState === 'stagger'
        : hnActive
          ? hn.aiState === 'stagger'
          : fk.aiState === 'stagger_exposed',
      bossAccent: smActive ? 'soul' : hnActive ? 'crimson' : 'orange',
      muted: this.audio.isMuted(),
      elapsedSec: Math.round(this.elapsedSec),
      bestClearSec: this.bestClearSec,
      damageTaken: p.damageTaken,
      enemiesDefeated: p.enemiesDefeated,
      relicsFound: p.relicsFound,
      totalRelics: this.level.relics.length,
      playerX: Math.round(p.x),
      playerY: Math.round(p.y),
      worldWidth: this.level.worldWidth,
      hasSavedGame: this.hasSavedGame,
      coopMode: this.coopMode,
      p1Class: this.p1Class,
      p2Class: this.p2Class,
      ultimateCharge: Math.round(p.ultimateCharge * 10) / 10,
      ultimateMax: getUltimateMax(p.characterClass),
      ultimateReady: isUltimateReady(p),
      ultimateActive: p.ultimateActiveTimer > 0,
      ultimateChargingRatio:
        p.characterClass === 'knight'
          ? clamp(p.ultimateHoldTimer / KNIGHT_HOLD_THRESHOLD, 0, 1)
          : 0,
      ultimateDoubleTapWindow: p.ultimateDoubleTapTimer > 0,
      roomCode: this.roomCode,
      onlineStatus: this.onlineStatus,
      p2: this.player2
        ? {
            active: true,
            characterClass: this.player2.characterClass,
            masks: this.player2.masks,
            maxMasks: this.player2.maxMasks,
            soul: Math.round(this.player2.soul),
            maxSoul: this.player2.maxSoul,
            focusing: this.player2.focusing,
            dashReady:
              this.player2.dashCooldown <= 0 &&
              (this.player2.grounded || this.player2.canAirDash),
            ultimateReady: isUltimateReady(this.player2),
            downed: this.player2.downed,
            reviveProgress: this.player2.reviveProgress,
            x: Math.round(this.player2.x),
            y: Math.round(this.player2.y),
          }
        : null,
    };
  }

  private emitHud(force: boolean): void {
    const snap = this.buildHudSnapshot();
    const key = `${snap.screen}|${snap.outcome}|${snap.masks}|${snap.maxMasks}|${snap.soul}|${snap.vesselCracked}|${snap.geo}|${snap.focusing}|${Math.round(snap.focusProgress * 20)}|${snap.dashReady}|${snap.ultimateCharge}|${snap.ultimateReady}|${snap.ultimateActive}|${Math.round(snap.ultimateChargingRatio * 12)}|${snap.ultimateDoubleTapWindow}|${snap.zoneSeq}|${snap.promptText}|${snap.toastSeq}|${snap.bossActive}|${Math.round(snap.bossHpRatio * 100)}|${snap.bossPhase}|${snap.bossStaggered}|${snap.muted}|${snap.elapsedSec}|${snap.shopOpen}|${snap.charmsOpen}|${snap.mapOpen}|${snap.dialogue?.text}|${snap.restingOnBench}|${snap.equippedCharms.join(',')}|${snap.coopMode}|${snap.p1Class}|${snap.p2Class}|${snap.roomCode}|${snap.onlineStatus}|${snap.p2?.masks}|${snap.p2?.soul}|${snap.p2?.ultimateReady}|${snap.p2?.downed}|${snap.p2 ? Math.round(snap.p2.reviveProgress * 10) : -1}`;
    if (force || key !== this.lastHudKey) {
      this.lastHudKey = key;
      this.onHudUpdate(snap);
    }
  }
}

import type {
  ActiveSlash,
  BoulderPusherNpc,
  BoulderRamp,
  CapeNode,
  FalseKnightBoss,
  Platform,
  PlayerState,
  Rect,
  RollingBoulder,
  SlashDirection,
} from './types';

// Tuned to Hollow Knight's famously snappy, zero-inertia platformer physics
export const PHYSICS = {
  GRAVITY: 1850,
  MAX_FALL_SPEED: 880,
  WALL_SLIDE_SPEED: 165,
  RUN_SPEED: 335,
  GROUND_ACCEL: 3800,
  GROUND_DECEL: 4200,
  AIR_ACCEL: 2700,
  AIR_DECEL: 2100,
  JUMP_VELOCITY: -675,
  JUMP_CUT_MULTIPLIER: 0.45,
  WALL_JUMP_VX: 390,
  WALL_JUMP_VY: -630,
  COYOTE_TIME: 0.11,
  JUMP_BUFFER: 0.12,
  DASH_BUFFER: 0.11,
  SLASH_BUFFER: 0.1,
  // Mothwing Cloak Dash
  DASH_SPEED: 790,
  DASH_DURATION: 0.175,
  DASH_COOLDOWN: 0.48,
  // Nail Melee
  SLASH_DURATION: 0.135,
  SLASH_COOLDOWN: 0.25,
  BASE_NAIL_DAMAGE: 10,
  UPGRADED_NAIL_DAMAGE: 16,
  POGO_VELOCITY: -610,
  NAIL_RECOIL_VX: 190,
  // Soul & Spells
  MAX_SOUL: 99,
  SOUL_PER_HIT: 11,
  SOUL_PER_MAGGOT_HIT: 18,
  SPELL_COST: 33,
  FOCUS_COST: 33,
  FOCUS_DURATION: 0.92,
  VENGEFUL_SPIRIT_SPEED: 840,
  VENGEFUL_SPIRIT_DAMAGE: 24,
  // Hurt / i-frames
  INVULN_DURATION: 1.15,
  HURT_KNOCK_VX: 280,
  HURT_KNOCK_VY: -360,
} as const;

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return target + (current - target) * Math.exp(-lambda * dt);
}

/**
 * Determine 4-way directional slash direction following Hollow Knight rules:
 * - Holding Up always slashes upward (ground or air)
 * - Holding Down while airborne performs downward Nail Pogo slash
 * - Otherwise slashes horizontally in player's facing direction
 */
export function resolveSlashDirection(
  facing: 1 | -1,
  upHeld: boolean,
  downHeld: boolean,
  grounded: boolean
): SlashDirection {
  if (upHeld) return 'up';
  if (downHeld && !grounded) return 'down';
  return facing === 1 ? 'right' : 'left';
}

/**
 * Compute world-space hitbox for the Nail's crescent slash arc.
 */
export function computeSlashHitbox(
  player: Pick<PlayerState, 'x' | 'y' | 'w' | 'h' | 'longNail'>,
  dir: SlashDirection
): Rect {
  const reachScale = player.longNail ? 1.32 : 1.0;
  const cx = player.x + player.w * 0.5;
  const cy = player.y + player.h * 0.5;

  if (dir === 'right') {
    const w = Math.round(74 * reachScale);
    const h = Math.round(52 * reachScale);
    return { x: cx - 4, y: cy - h * 0.52, w, h };
  }
  if (dir === 'left') {
    const w = Math.round(74 * reachScale);
    const h = Math.round(52 * reachScale);
    return { x: cx + 4 - w, y: cy - h * 0.52, w, h };
  }
  if (dir === 'up') {
    const w = Math.round(62 * reachScale);
    const h = Math.round(70 * reachScale);
    return { x: cx - w * 0.5, y: player.y - h + 14, w, h };
  }
  // down (Nail Pogo)
  const w = Math.round(64 * reachScale);
  const h = Math.round(72 * reachScale);
  return { x: cx - w * 0.5, y: player.y + player.h - 14, w, h };
}

export function createActiveSlash(
  player: Pick<PlayerState, 'x' | 'y' | 'w' | 'h' | 'longNail'>,
  dir: SlashDirection
): ActiveSlash {
  const box = computeSlashHitbox(player, dir);
  return {
    dir,
    timer: PHYSICS.SLASH_DURATION,
    duration: PHYSICS.SLASH_DURATION,
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    hitIds: new Set<string>(),
    pogoTriggered: false,
    longNail: player.longNail,
  };
}

/**
 * Apply variable jump height cut when jump key is released while ascending.
 */
export function applyJumpCut(vy: number): number {
  if (vy < 0) {
    return vy * PHYSICS.JUMP_CUT_MULTIPLIER;
  }
  return vy;
}

/**
 * Check if player can trigger Mothwing Cloak Dash right now.
 */
export function canTriggerDash(player: Pick<PlayerState, 'dashTimer' | 'dashCooldown' | 'grounded' | 'canAirDash' | 'restingBenchId'>): boolean {
  if (player.restingBenchId !== null) return false;
  if (player.dashTimer > 0 || player.dashCooldown > 0) return false;
  return player.grounded || player.canAirDash;
}

/**
 * Start a dash burst; resets vertical velocity and consumes air dash if airborne.
 */
export function startDash(player: PlayerState, inputDir: -1 | 0 | 1, cooldown: number = PHYSICS.DASH_COOLDOWN): void {
  const dir: 1 | -1 = inputDir !== 0 ? inputDir : player.facing;
  player.facing = dir;
  player.dashDir = dir;
  player.dashTimer = PHYSICS.DASH_DURATION;
  player.dashCooldown = cooldown;
  player.vx = dir * PHYSICS.DASH_SPEED;
  player.vy = 0;
  player.focusing = false;
  player.focusTimer = 0;
  if (!player.grounded) {
    player.canAirDash = false;
  }
  player.scaleX = 1.24;
  player.scaleY = 0.78;
}

/**
 * Apply upward Nail Pogo bounce & reset air dash just like Hollow Knight.
 */
export function applyPogoBounce(player: PlayerState): void {
  player.vy = PHYSICS.POGO_VELOCITY;
  player.canAirDash = true;
  player.canDoubleJump = true;
  player.coyoteTimer = 0;
  player.scaleX = 0.84;
  player.scaleY = 1.2;
}

/**
 * Gain Soul capped at maxSoul.
 */
export function addSoul(player: Pick<PlayerState, 'soul' | 'maxSoul'>, amount: number): number {
  player.soul = clamp(player.soul + amount, 0, player.maxSoul);
  return player.soul;
}

/**
 * Attempt to consume Soul for Vengeful Spirit / Desolate Dive spell.
 */
export function tryConsumeSpellSoul(player: Pick<PlayerState, 'soul'>): boolean {
  if (player.soul < PHYSICS.SPELL_COST) return false;
  player.soul -= PHYSICS.SPELL_COST;
  return true;
}

/**
 * Step Focus heal progression; returns true on the exact frame a Mask is restored.
 */
export function stepFocusHeal(
  player: Pick<PlayerState, 'grounded' | 'soul' | 'masks' | 'maxMasks' | 'focusing' | 'focusTimer' | 'vx' | 'dashTimer' | 'activeSlash' | 'restingBenchId'>,
  focusHeld: boolean,
  dt: number
): boolean {
  const canFocus =
    focusHeld &&
    player.grounded &&
    player.restingBenchId === null &&
    player.dashTimer <= 0 &&
    player.activeSlash === null &&
    Math.abs(player.vx) < 25 &&
    player.masks < player.maxMasks &&
    player.soul >= PHYSICS.FOCUS_COST;

  if (!canFocus) {
    player.focusing = false;
    player.focusTimer = 0;
    return false;
  }

  player.focusing = true;
  player.focusTimer += dt;
  if (player.focusTimer >= PHYSICS.FOCUS_DURATION) {
    player.soul = Math.max(0, player.soul - PHYSICS.FOCUS_COST);
    player.masks = Math.min(player.maxMasks, player.masks + 1);
    player.focusTimer = 0;
    if (player.masks >= player.maxMasks || player.soul < PHYSICS.FOCUS_COST) {
      player.focusing = false;
    }
    return true;
  }
  return false;
}

/**
 * Resolve AABB horizontal & vertical movement against solid/one-way platforms.
 * Returns collision flags for grounded and touching wall side (-1 left wall, 1 right wall).
 */
export function sampleRampY(ramp: BoulderRamp, x: number): number | null {
  const minX = Math.min(ramp.x1, ramp.x2);
  const maxX = Math.max(ramp.x1, ramp.x2);
  if (x < minX || x > maxX) return null;
  const span = ramp.x2 - ramp.x1;
  if (Math.abs(span) < 0.001) return Math.min(ramp.y1, ramp.y2);
  const t = (x - ramp.x1) / span;
  return ramp.y1 + (ramp.y2 - ramp.y1) * t;
}

/**
 * Resolve AABB horizontal & vertical movement against solid/one-way platforms and sloped boulder ramps.
 * Returns collision flags for grounded and touching wall side (-1 left wall, 1 right wall).
 */
export function moveAndCollide(
  body: Rect & { vx: number; vy: number },
  platforms: Platform[],
  dt: number,
  dropThroughOneWay = false,
  ramps: BoulderRamp[] = []
): { grounded: boolean; hitCeiling: boolean; wallDir: -1 | 0 | 1 } {
  let grounded = false;
  let hitCeiling = false;
  let wallDir: -1 | 0 | 1 = 0;

  // Horizontal pass
  body.x += body.vx * dt;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.oneWay || p.broken) continue;
    if (rectsOverlap(body, p)) {
      if (body.vx > 0) {
        body.x = p.x - body.w;
        body.vx = 0;
        wallDir = 1;
      } else if (body.vx < 0) {
        body.x = p.x + p.w;
        body.vx = 0;
        wallDir = -1;
      }
    }
  }

  // Vertical pass
  const prevBottom = body.y + body.h;
  body.y += body.vy * dt;
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.broken) continue;
    if (p.oneWay) {
      if (dropThroughOneWay) continue;
      if (body.vy >= 0 && prevBottom <= p.y + 8 && rectsOverlap(body, p)) {
        body.y = p.y - body.h;
        body.vy = 0;
        grounded = true;
      }
      continue;
    }

    if (rectsOverlap(body, p)) {
      if (body.vy > 0) {
        body.y = p.y - body.h;
        body.vy = 0;
        grounded = true;
      } else if (body.vy < 0) {
        body.y = p.y + p.h;
        body.vy = 0;
        hitCeiling = true;
      }
    }
  }

  // One-way sloped stone ramp surface pass (smooth uphill & downhill walking)
  if (!dropThroughOneWay && ramps.length > 0 && body.vy >= 0) {
    const footX = body.x + body.w * 0.5;
    const currBottom = body.y + body.h;
    for (let i = 0; i < ramps.length; i++) {
      const ramp = ramps[i];
      const surfaceY = sampleRampY(ramp, footX);
      if (surfaceY === null) continue;
      // Snap cleanly when descending onto the ramp or walking smoothly up its incline
      if (prevBottom <= surfaceY + 18 && currBottom >= surfaceY - 2) {
        body.y = surfaceY - body.h;
        body.vy = 0;
        grounded = true;
        break;
      }
    }
  }

  // Detect wall contact even when vx == 0 (for smooth wall slide/wall jump)
  if (!grounded && wallDir === 0) {
    const probeLeft: Rect = { x: body.x - 2, y: body.y + 6, w: 2, h: body.h - 12 };
    const probeRight: Rect = { x: body.x + body.w, y: body.y + 6, w: 2, h: body.h - 12 };
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.oneWay || p.broken) continue;
      if (rectsOverlap(probeLeft, p)) {
        wallDir = -1;
        break;
      }
      if (rectsOverlap(probeRight, p)) {
        wallDir = 1;
        break;
      }
    }
  }

  return { grounded, hitCeiling, wallDir };
}

/**
 * Pure damage handler for False Knight's authentic 3-stagger armor/maggot rule:
 * - Armored hits reduce armorHp (grant 0 Soul, clang metallic) until armorHp <= 0 -> Stagger!
 * - Staggered hits strike the exposed Maggot (grant bonus Soul!) until maggotHits >= maggotHitsNeeded:
 *   - Phase 1 -> Phase 2, Phase 2 -> Phase 3, Phase 3 -> Defeated!
 */
export interface BossHitResult {
  hitMaggot: boolean;
  triggeredStagger: boolean;
  advancedPhase: boolean;
  defeated: boolean;
  soulGranted: number;
}

export function applyFalseKnightHit(
  boss: FalseKnightBoss,
  damage: number,
  isSpell = false
): BossHitResult {
  if (!boss.active || boss.aiState === 'defeated' || boss.aiState === 'dormant') {
    return {
      hitMaggot: false,
      triggeredStagger: false,
      advancedPhase: false,
      defeated: false,
      soulGranted: 0,
    };
  }

  if (boss.aiState === 'stagger_exposed') {
    boss.maggotHits += isSpell ? 2 : 1;
    boss.maggotFlash = 0.14;
    boss.totalHpDisplay = Math.max(0, boss.totalHpDisplay - damage);
    const soulGranted = isSpell ? 0 : PHYSICS.SOUL_PER_MAGGOT_HIT;

    if (boss.maggotHits >= boss.maggotHitsNeeded) {
      if (boss.phase >= 3) {
        boss.aiState = 'defeated';
        boss.totalHpDisplay = 0;
        boss.stateTimer = 0;
        return {
          hitMaggot: true,
          triggeredStagger: false,
          advancedPhase: false,
          defeated: true,
          soulGranted,
        };
      }
      boss.phase = (boss.phase + 1) as 2 | 3;
      boss.armorHp = boss.maxArmorHp;
      boss.maggotHits = 0;
      boss.aiState = 'stagger_recover';
      boss.stateTimer = 0.55;
      return {
        hitMaggot: true,
        triggeredStagger: false,
        advancedPhase: true,
        defeated: false,
        soulGranted,
      };
    }

    return {
      hitMaggot: true,
      triggeredStagger: false,
      advancedPhase: false,
      defeated: false,
      soulGranted,
    };
  }

  // Armored state: hitting armor drains armorHp, does not grant Soul (Hollow Knight authentic!)
  if (boss.aiState === 'stagger_fall' || boss.aiState === 'stagger_recover') {
    return {
      hitMaggot: false,
      triggeredStagger: false,
      advancedPhase: false,
      defeated: false,
      soulGranted: 0,
    };
  }

  boss.armorHp = Math.max(0, boss.armorHp - damage);
  boss.totalHpDisplay = Math.max(10, boss.totalHpDisplay - damage * 0.72);
  boss.hitFlash = 0.08;

  if (boss.armorHp <= 0) {
    boss.aiState = 'stagger_fall';
    boss.stateTimer = 0.45;
    boss.maggotHits = 0;
    boss.vx = -boss.facing * 140;
    boss.vy = -210;
    return {
      hitMaggot: false,
      triggeredStagger: true,
      advancedPhase: false,
      defeated: false,
      soulGranted: 0,
    };
  }

  return {
    hitMaggot: false,
    triggeredStagger: false,
    advancedPhase: false,
    defeated: false,
    soulGranted: 0,
  };
}

export interface CameraJuiceState {
  trauma: number;
  kickX: number;
  kickY: number;
  zoomPulse: number;
  flashAlpha: number;
  flashColor: string;
}

export function createCameraJuice(): CameraJuiceState {
  return {
    trauma: 0,
    kickX: 0,
    kickY: 0,
    zoomPulse: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
  };
}

export function addCameraKick(
  juice: CameraJuiceState,
  dx: number,
  dy: number,
  traumaAdd = 0,
  zoomAdd = 0
): void {
  juice.kickX = clamp(juice.kickX + dx, -26, 26);
  juice.kickY = clamp(juice.kickY + dy, -22, 22);
  if (traumaAdd > 0) {
    juice.trauma = clamp(juice.trauma + traumaAdd, 0, 1);
  }
  if (zoomAdd > 0) {
    juice.zoomPulse = clamp(juice.zoomPulse + zoomAdd, 0, 0.055);
  }
}

export function triggerCameraFlash(juice: CameraJuiceState, color: string, alpha: number): void {
  juice.flashColor = color;
  juice.flashAlpha = clamp(Math.max(juice.flashAlpha, alpha), 0, 0.72);
}

export function stepCameraJuice(juice: CameraJuiceState, dt: number): void {
  juice.trauma = Math.max(0, juice.trauma - dt * 1.95);
  juice.kickX = damp(juice.kickX, 0, 18, dt);
  juice.kickY = damp(juice.kickY, 0, 18, dt);
  juice.zoomPulse = damp(juice.zoomPulse, 0, 14, dt);
  juice.flashAlpha = Math.max(0, juice.flashAlpha - dt * 4.4);
  if (Math.abs(juice.kickX) < 0.05) juice.kickX = 0;
  if (Math.abs(juice.kickY) < 0.05) juice.kickY = 0;
  if (Math.abs(juice.zoomPulse) < 0.0004) juice.zoomPulse = 0;
}

export interface CapeClothParams {
  anchorX: number;
  anchorY: number;
  facing: 1 | -1;
  vx: number;
  vy: number;
  grounded: boolean;
  floorY: number | null;
  wallSlideDir: -1 | 0 | 1;
  isDashing: boolean;
  isFocusing: boolean;
  runDist: number;
  time: number;
  dt: number;
}

export function createCapeNodes(anchorX: number, anchorY: number, count = 8, facing: 1 | -1 = 1): CapeNode[] {
  const segLen = 4.6;
  const nodes: CapeNode[] = [];
  for (let i = 0; i < count; i++) {
    const x = anchorX - facing * i * 1.6;
    const y = anchorY + i * segLen * 0.85;
    nodes.push({ x, y, prevX: x, prevY: y });
  }
  return nodes;
}

export function applyCapeWhip(nodes: CapeNode[], impulseX: number, impulseY: number): void {
  const n = nodes.length;
  if (n < 2) return;
  for (let i = 1; i < n; i++) {
    const weight = i / (n - 1);
    nodes[i].prevX -= impulseX * weight;
    nodes[i].prevY -= impulseY * weight;
  }
}

export function stepCapeCloth(nodes: CapeNode[], params: CapeClothParams): void {
  const n = nodes.length;
  if (n === 0) return;

  const dt = clamp(params.dt, 0.001, 0.033);
  const dt2 = dt * dt;
  const speed = Math.hypot(params.vx, params.vy);
  const speedFactor = clamp(speed / 320, 0, 1.5);
  const segLen = params.isDashing ? 6.2 : 4.7;
  const drag = params.isDashing ? 0.8 : 0.87;

  // Pin collar node to the Knight's shoulders
  nodes[0].x = params.anchorX;
  nodes[0].y = params.anchorY;
  nodes[0].prevX = params.anchorX;
  nodes[0].prevY = params.anchorY;

  const waveFreq = 5.2 + speedFactor * 11.5;
  const baseGravity = params.isFocusing ? -240 : params.isDashing ? 40 : 560;
  const horizontalWind =
    -params.vx * 3.1 -
    params.facing * (params.isDashing ? 1050 : params.grounded ? 115 : 155);
  const verticalDraft =
    params.vy > 80
      ? -params.vy * 2.05
      : params.vy < -80
        ? -params.vy * 0.65
        : 0;
  const wallDraftY = params.wallSlideDir !== 0 ? -380 : 0;

  for (let i = 1; i < n; i++) {
    const node = nodes[i];
    const tNorm = i / (n - 1);

    // Clamp excessive per-step displacement (e.g., on respawn/teleport)
    let velX = clamp(node.x - node.prevX, -22, 22) * drag;
    let velY = clamp(node.y - node.prevY, -22, 22) * drag;

    node.prevX = node.x;
    node.prevY = node.y;

    const wavePhase = params.time * waveFreq - i * 0.8 + params.runDist * 0.038;
    const wave = Math.sin(wavePhase);
    const secondaryWave = Math.cos(wavePhase * 1.65 + i * 0.45) * 0.35;
    const flutterY = (wave + secondaryWave) * (28 + speedFactor * 370) * tNorm;
    const idleBreezeX =
      Math.sin(params.time * 2.9 - i * 0.65) * (1 - Math.min(1, speedFactor)) * 75 * tNorm;

    const ax = horizontalWind * (0.65 + 0.55 * tNorm) + idleBreezeX;
    const ay = baseGravity + verticalDraft * tNorm + wallDraftY * tNorm + flutterY;

    node.x += velX + ax * dt2;
    node.y += velY + ay * dt2;
  }

  // Distance constraint solver (4 iterations for crisp, zero-stretch cloth)
  for (let iter = 0; iter < 4; iter++) {
    nodes[0].x = params.anchorX;
    nodes[0].y = params.anchorY;

    for (let i = 1; i < n; i++) {
      const a = nodes[i - 1];
      const b = nodes[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - segLen) / dist;

      if (i === 1) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.35;
        a.y += dy * diff * 0.35;
        b.x -= dx * diff * 0.65;
        b.y -= dy * diff * 0.65;
      }

      if (params.floorY !== null && b.y > params.floorY - 2) {
        b.y = params.floorY - 2;
      }
    }
  }
}

/**
 * Checks whether a solid or one-way unbroken platform supports a probe point
 * (used by grounded enemies to detect pit edges while patrolling).
 */
export function hasGroundSupport(probeX: number, probeY: number, platforms: Platform[]): boolean {
  for (let i = 0; i < platforms.length; i++) {
    const plat = platforms[i];
    if (plat.broken) continue;
    if (
      probeX >= plat.x &&
      probeX <= plat.x + plat.w &&
      probeY >= plat.y &&
      probeY <= plat.y + plat.h
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Applies spike or acid hazard damage to a non-boss enemy with cooldown & upward rebound.
 * Returns whether damage occurred, whether the enemy died, and whether the hazard is acid.
 */
export function applyEnemyHazardDamage(
  enemy: Pick<
    import('./types').EnemyEntity,
    'x' | 'y' | 'w' | 'h' | 'vx' | 'vy' | 'hp' | 'alive' | 'aiState' | 'koTimer' | 'hitFlash' | 'hazardCooldown'
  >,
  hazard: import('./types').SpikeHazard,
  damage = 18
): { damaged: boolean; killed: boolean; isAcid: boolean } {
  const isAcid = hazard.hazardKind === 'acid';
  if (!enemy.alive || (enemy.hazardCooldown ?? 0) > 0) {
    return { damaged: false, killed: false, isAcid };
  }
  if (!rectsOverlap(enemy, hazard)) {
    return { damaged: false, killed: false, isAcid };
  }

  enemy.hp = Math.max(0, enemy.hp - damage);
  enemy.hitFlash = 0.14;
  enemy.hazardCooldown = 0.46;

  const ecx = enemy.x + enemy.w * 0.5;
  const hcx = hazard.x + hazard.w * 0.5;
  const pushDir = ecx < hcx ? -1 : 1;
  enemy.vy = isAcid ? -250 : -295;
  enemy.vx = pushDir * (isAcid ? 85 : 115);

  if (enemy.hp <= 0) {
    enemy.alive = false;
    enemy.aiState = 'ko';
    enemy.koTimer = 0.35;
    return { damaged: true, killed: true, isAcid };
  }
  return { damaged: true, killed: false, isAcid };
}

export interface BoulderStepResult {
  shattered: boolean;
  landedImpact: boolean;
  onRamp: boolean;
}

/**
 * World-space hurtbox for a Quarry-Hauler boulder pusher standing on his stone dais.
 */
export function getBoulderPusherRect(pusher: BoulderPusherNpc): Rect {
  return {
    x: pusher.x - 20,
    y: pusher.y - 54,
    w: 40,
    h: 54,
  };
}

/**
 * Applies damage and recoil to a Quarry-Hauler boulder pusher.
 * Once killed, the pusher stops heaving boulders down the ramp.
 */
export function damageBoulderPusher(
  pusher: BoulderPusherNpc,
  damage: number,
  knockDir: 1 | -1
): { hit: boolean; killed: boolean } {
  if (!pusher.alive) return { hit: false, killed: false };
  pusher.hp = Math.max(0, pusher.hp - Math.max(1, damage));
  pusher.hitFlash = 0.11;
  pusher.hurtRecoil = knockDir * 10;
  if (pusher.hp <= 0) {
    pusher.alive = false;
    pusher.koTimer = 0.45;
    pusher.state = 'idle';
    pusher.stateTimer = 0;
    return { hit: true, killed: true };
  }
  return { hit: true, killed: false };
}

/**
 * Pure state machine for Quarry-Hauler NPCs who heave carved boulders down the descending ramps.
 * Returns true on the exact frame the NPC shoves a boulder into motion.
 */
export function stepBoulderPusher(pusher: BoulderPusherNpc, dt: number): boolean {
  pusher.hitFlash = Math.max(0, pusher.hitFlash - dt);
  pusher.hurtRecoil = damp(pusher.hurtRecoil, 0, 14, dt);

  if (!pusher.alive) {
    pusher.koTimer = Math.max(0, pusher.koTimer - dt);
    return false;
  }

  if (pusher.state === 'idle') {
    pusher.cycleTimer -= dt;
    if (pusher.cycleTimer <= 0) {
      pusher.state = 'windup';
      pusher.stateTimer = 0.68;
    }
    return false;
  }

  if (pusher.state === 'windup') {
    pusher.stateTimer -= dt;
    if (pusher.stateTimer <= 0) {
      pusher.state = 'push';
      pusher.stateTimer = 0.42;
      return true;
    }
    return false;
  }

  // 'push' follow-through pose
  pusher.stateTimer -= dt;
  if (pusher.stateTimer <= 0) {
    pusher.state = 'idle';
    pusher.cycleTimer = pusher.interval;
  }
  return false;
}

/**
 * Pure physics integrator for rolling stone boulders descending sloped ramps & stone terraces.
 * Handles gravity, diagonal ramp acceleration, realistic rotation, small bounce on landing, and wall shatter.
 */
export function stepRollingBoulder(
  boulder: RollingBoulder,
  ramps: BoulderRamp[],
  platforms: Platform[],
  dt: number
): BoulderStepResult {
  if (!boulder.active) {
    return { shattered: false, landedImpact: false, onRamp: false };
  }

  boulder.life += dt;
  boulder.hitFlash = Math.max(0, boulder.hitFlash - dt);

  const prevY = boulder.y;
  const wasGrounded = boulder.grounded;
  boulder.vy = Math.min(820, boulder.vy + 1520 * dt);
  boulder.x += boulder.vx * dt;
  boulder.y += boulder.vy * dt;

  let grounded = false;
  let onRamp = false;
  let landedImpact = false;

  // 1. Check sloped stone ramps
  for (let i = 0; i < ramps.length; i++) {
    const ramp = ramps[i];
    const surfaceY = sampleRampY(ramp, boulder.x);
    if (surfaceY === null) continue;
    const prevBottom = prevY + boulder.radius;
    const currBottom = boulder.y + boulder.radius;
    if (boulder.vy >= -40 && prevBottom <= surfaceY + 26 && currBottom >= surfaceY - 2) {
      if (!wasGrounded && boulder.vy > 190) {
        landedImpact = true;
      }
      boulder.y = surfaceY - boulder.radius;
      const dx = ramp.x2 - ramp.x1;
      const dy = ramp.y2 - ramp.y1;
      const slopeDir = dx >= 0 ? 1 : -1;
      const slopeRatio = Math.abs(dy / (Math.abs(dx) || 1));
      // Accelerate smoothly along the incline up to brisk rolling speed
      const accel = (460 + slopeRatio * 680) * slopeDir;
      boulder.vx = clamp(boulder.vx + accel * dt, -345, 345);
      // Match vertical descent velocity to the ramp incline so it hugs the stone tightly
      boulder.vy = Math.abs(boulder.vx) * slopeRatio;
      grounded = true;
      onRamp = true;
      break;
    }
  }

  // 2. Check solid platforms (floors & enclosing vertical walls)
  const box: Rect = {
    x: boulder.x - boulder.radius,
    y: boulder.y - boulder.radius,
    w: boulder.radius * 2,
    h: boulder.radius * 2,
  };
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.oneWay || p.broken) continue;
    if (!rectsOverlap(box, p)) continue;

    // Landing on top of a flat solid floor/dais
    const prevBottom = prevY + boulder.radius;
    if (prevBottom <= p.y + 16 && boulder.vy >= 0) {
      if (!wasGrounded && boulder.vy > 200) {
        landedImpact = true;
      }
      boulder.y = p.y - boulder.radius;
      boulder.vy = boulder.vy > 260 ? -boulder.vy * 0.22 : 0;
      // Keep rolling inertia along flat stone decks with gentle friction
      boulder.vx *= Math.pow(0.92, dt * 60);
      grounded = true;
      box.y = boulder.y - boulder.radius;
      continue;
    }

    // Side wall impact -> shatter dramatically!
    if (boulder.life > 0.35 && (p.h >= 80 || Math.abs(boulder.vx) > 95)) {
      boulder.active = false;
      return { shattered: true, landedImpact: true, onRamp: false };
    }
  }

  boulder.grounded = grounded;
  boulder.onRamp = onRamp;
  // Realistic rolling angular velocity (v = omega * r)
  boulder.rotation += (boulder.vx * dt) / Math.max(8, boulder.radius);

  // Safety expiration if boulder drops far below shaft or lives too long
  if (boulder.life > 14 || boulder.y > 760) {
    boulder.active = false;
    return { shattered: true, landedImpact: false, onRamp: false };
  }

  return { shattered: false, landedImpact, onRamp };
}





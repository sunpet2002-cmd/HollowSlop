import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PHYSICS,
  addSoul,
  applyFalseKnightHit,
  applyJumpCut,
  applyPogoBounce,
  canTriggerDash,
  computeSlashHitbox,
  moveAndCollide,
  resolveSlashDirection,
  startDash,
  stepFocusHeal,
  tryConsumeSpellSoul,
} from './physics';
import type { FalseKnightBoss, Platform, PlayerState } from './types';

function makePlayer(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    x: 100,
    y: 200,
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
    soul: 0,
    maxSoul: PHYSICS.MAX_SOUL,
    vesselCracked: false,
    geo: 0,
    invulnTimer: 0,
    hurtKnockTimer: 0,
    focusing: false,
    focusTimer: 0,
    unlockedCharms: ['soul_catcher'],
    equippedCharms: [],
    maxNotches: 4,
    purchasedShopIds: [],
    thornsTimer: 0,
    restingBenchId: null,
    respawnX: 100,
    respawnY: 200,
    respawnBenchId: 'bench_dirtmouth',
    scaleX: 1,
    scaleY: 1,
    runDist: 0,
    capePoints: [],
    afterimages: [],
    damageTaken: 0,
    enemiesDefeated: 0,
    relicsFound: 0,
    deaths: 0,
    playerIndex: 1,
    characterClass: 'knight',
    bowAimDir: 'right',
    bowDrawTimer: 0,
    bowRecoilTimer: 0,
    arrowCooldown: 0,
    downed: false,
    downedTimer: 0,
    reviveProgress: 0,
    ultimateCharge: 0,
    ultimateHoldTimer: 0,
    ultimateDoubleTapTimer: 0,
    ultimateActiveTimer: 0,
    ultimateReadyFlash: 0,
    ...overrides,
  };
}

function makeBoss(): FalseKnightBoss {
  return {
    id: 'false_knight',
    active: true,
    engaged: true,
    x: 400,
    y: 200,
    w: 96,
    h: 112,
    vx: 0,
    vy: 0,
    facing: -1,
    phase: 1,
    armorHp: 70,
    maxArmorHp: 70,
    maggotHits: 0,
    maggotHitsNeeded: 3,
    totalHpDisplay: 300,
    maxHpDisplay: 300,
    aiState: 'idle',
    stateTimer: 1,
    furyCount: 0,
    hitFlash: 0,
    maggotFlash: 0,
    maceAngle: 0,
    scaleX: 1,
    scaleY: 1,
    arenaMinX: 100,
    arenaMaxX: 900,
    floorY: 312,
  };
}

test('resolveSlashDirection supports 4-way directional slashing and air-only pogo', () => {
  assert.equal(resolveSlashDirection(1, false, false, true), 'right');
  assert.equal(resolveSlashDirection(-1, false, false, true), 'left');
  assert.equal(resolveSlashDirection(1, true, false, true), 'up');
  assert.equal(resolveSlashDirection(-1, true, false, false), 'up');
  // Downward slash only triggers while airborne; grounded down falls back to facing
  assert.equal(resolveSlashDirection(1, false, true, false), 'down');
  assert.equal(resolveSlashDirection(-1, false, true, true), 'left');
});

test('computeSlashHitbox expands reach with Mark of Pride (longNail)', () => {
  const basePlayer = makePlayer({ longNail: false });
  const longPlayer = makePlayer({ longNail: true });
  const normalRight = computeSlashHitbox(basePlayer, 'right');
  const longRight = computeSlashHitbox(longPlayer, 'right');
  assert.ok(longRight.w > normalRight.w);
  const downSlash = computeSlashHitbox(basePlayer, 'down');
  assert.ok(downSlash.y + downSlash.h > basePlayer.y + basePlayer.h);
});

test('Mothwing Cloak dash consumes air dash, zeros vy, and respects cooldown', () => {
  const p = makePlayer({ grounded: false, vy: 240, canAirDash: true });
  assert.equal(canTriggerDash(p), true);
  startDash(p, -1);
  assert.equal(p.facing, -1);
  assert.equal(p.vx, -PHYSICS.DASH_SPEED);
  assert.equal(p.vy, 0);
  assert.equal(p.canAirDash, false);
  assert.equal(canTriggerDash(p), false);

  // Pogo bounce resets air dash and imparts upward impulse
  applyPogoBounce(p);
  assert.equal(p.vy, PHYSICS.POGO_VELOCITY);
  assert.equal(p.canAirDash, true);
});

test('variable jump height cut reduces ascending velocity without affecting falls', () => {
  assert.equal(applyJumpCut(-600), -600 * PHYSICS.JUMP_CUT_MULTIPLIER);
  assert.equal(applyJumpCut(300), 300);
});

test('Soul accumulation, Vengeful Spirit consumption, and Focus heal timing work accurately', () => {
  const p = makePlayer({ masks: 3, maxMasks: 5, soul: 0 });
  addSoul(p, 50);
  assert.equal(p.soul, 50);
  assert.equal(tryConsumeSpellSoul(p), true);
  assert.equal(p.soul, 50 - PHYSICS.SPELL_COST);
  assert.equal(tryConsumeSpellSoul(p), false);

  // Refill soul and hold Focus
  addSoul(p, 99);
  assert.equal(p.soul, PHYSICS.MAX_SOUL);
  let healed = false;
  for (let i = 0; i < 10; i++) {
    if (stepFocusHeal(p, true, 0.1)) healed = true;
  }
  assert.equal(healed, true);
  assert.equal(p.masks, 4);
  assert.equal(p.soul, PHYSICS.MAX_SOUL - PHYSICS.FOCUS_COST);
});

test('moveAndCollide lands cleanly on solid ground and stops against walls', () => {
  const floor: Platform = { x: 0, y: 300, w: 500, h: 40, kind: 'stone' };
  const wall: Platform = { x: 200, y: 100, w: 40, h: 200, kind: 'stone' };
  const body = { x: 165, y: 250, w: 28, h: 44, vx: 300, vy: 200 };
  const res = moveAndCollide(body, [floor, wall], 0.05);
  assert.equal(res.grounded, true);
  assert.equal(res.wallDir, 1);
  assert.equal(body.x, wall.x - body.w);
  assert.equal(body.y, floor.y - body.h);
});

test('False Knight 3-phase stagger & exposed Maggot defeat progression', () => {
  const boss = makeBoss();
  // Armor hits grant 0 soul until armor breaks into stagger
  for (let i = 0; i < 6; i++) {
    const r = applyFalseKnightHit(boss, 10);
    assert.equal(r.soulGranted, 0);
    assert.equal(r.triggeredStagger, false);
  }
  const staggerHit = applyFalseKnightHit(boss, 10);
  assert.equal(staggerHit.triggeredStagger, true);
  assert.equal(boss.aiState, 'stagger_fall');

  // Expose Maggot and strike 3 times to advance from phase 1 -> 2
  boss.aiState = 'stagger_exposed';
  const m1 = applyFalseKnightHit(boss, 10);
  assert.equal(m1.hitMaggot, true);
  assert.ok(m1.soulGranted > 0);
  applyFalseKnightHit(boss, 10);
  const m3 = applyFalseKnightHit(boss, 10);
  assert.equal(m3.advancedPhase, true);
  assert.equal(boss.phase, 2);

  // Jump to phase 3 exposed Maggot defeat
  boss.phase = 3;
  boss.aiState = 'stagger_exposed';
  boss.maggotHits = 2;
  const finalHit = applyFalseKnightHit(boss, 10);
  assert.equal(finalHit.defeated, true);
  assert.equal(boss.aiState, 'defeated');
});

test('directional camera juice clamps kicks, pulses zoom, and decays smoothly to rest', async () => {
  const { createCameraJuice, addCameraKick, triggerCameraFlash, stepCameraJuice } = await import('./physics');
  const juice = createCameraJuice();
  addCameraKick(juice, 14, -8, 0.45, 0.03);
  triggerCameraFlash(juice, '#ffffff', 0.4);
  assert.equal(juice.kickX, 14);
  assert.equal(juice.kickY, -8);
  assert.equal(juice.trauma, 0.45);
  assert.equal(juice.zoomPulse, 0.03);
  assert.equal(juice.flashAlpha, 0.4);

  // Oversized kicks are bounded so the viewport never violently teleports
  addCameraKick(juice, 100, -100, 2, 0.5);
  assert.equal(juice.kickX, 26);
  assert.equal(juice.kickY, -22);
  assert.equal(juice.trauma, 1);
  assert.equal(juice.zoomPulse, 0.055);

  for (let i = 0; i < 60; i++) {
    stepCameraJuice(juice, 0.03);
  }
  assert.equal(juice.kickX, 0);
  assert.equal(juice.kickY, 0);
  assert.equal(juice.trauma, 0);
  assert.equal(juice.zoomPulse, 0);
  assert.equal(juice.flashAlpha, 0);
});

test('Verlet cape cloth streams behind running movement, billows upward on fall, and respects floor clearance', async () => {
  const { createCapeNodes, stepCapeCloth, applyCapeWhip } = await import('./physics');
  const cape = createCapeNodes(100, 200, 8, 1);
  assert.equal(cape.length, 8);

  // Run briskly to the right along floor y=224
  for (let step = 0; step < 45; step++) {
    stepCapeCloth(cape, {
      anchorX: 100 + step * 5,
      anchorY: 200,
      facing: 1,
      vx: 310,
      vy: 0,
      grounded: true,
      floorY: 224,
      wallSlideDir: 0,
      isDashing: false,
      isFocusing: false,
      runDist: step * 5,
      time: step * 0.016,
      dt: 0.016,
    });
  }

  const tailRun = cape[cape.length - 1];
  const anchorRun = cape[0];
  // Cape must trail behind the running Knight (left of anchor) and stay above floor
  assert.ok(tailRun.x < anchorRun.x - 16, `expected cape tail to stream behind anchor (${tailRun.x} vs ${anchorRun.x})`);
  for (const node of cape) {
    assert.ok(node.y <= 222.01, `expected cape node to stay above floor (${node.y})`);
  }

  // Segment lengths remain well-constrained without exploding
  for (let i = 1; i < cape.length; i++) {
    const dist = Math.hypot(cape[i].x - cape[i - 1].x, cape[i].y - cape[i - 1].y);
    assert.ok(dist > 3.5 && dist < 6.0, `expected stable cloth segment length, got ${dist}`);
  }

  // Fast fall billows cape upward above anchor
  applyCapeWhip(cape, 2, -4);
  for (let step = 0; step < 35; step++) {
    stepCapeCloth(cape, {
      anchorX: anchorRun.x,
      anchorY: 200 + step * 9,
      facing: 1,
      vx: 0,
      vy: 620,
      grounded: false,
      floorY: null,
      wallSlideDir: 0,
      isDashing: false,
      isFocusing: false,
      runDist: 0,
      time: 1 + step * 0.016,
      dt: 0.016,
    });
  }
  assert.ok(cape[cape.length - 1].y < cape[0].y, 'expected falling cape to billow upward above collar');
});

test('hasGroundSupport detects solid ground, pit drops, and ignores broken slabs', async () => {
  const { hasGroundSupport } = await import('./physics');
  const platforms: Platform[] = [
    { x: 100, y: 500, w: 200, h: 40, kind: 'stone' },
    { x: 380, y: 500, w: 120, h: 40, kind: 'breakable', broken: true },
  ];
  assert.equal(hasGroundSupport(150, 510, platforms), true);
  assert.equal(hasGroundSupport(308, 510, platforms), false); // pit edge
  assert.equal(hasGroundSupport(420, 510, platforms), false); // broken slab
});

test('applyEnemyHazardDamage damages enemy on spikes, respects cooldown, and kills at 0 HP', async () => {
  const { applyEnemyHazardDamage } = await import('./physics');
  const enemy = {
    x: 1580,
    y: 660,
    w: 36,
    h: 40,
    vx: 0,
    vy: 120,
    hp: 30,
    alive: true,
    aiState: 'patrol' as const,
    koTimer: 0,
    hitFlash: 0,
    hazardCooldown: 0,
  };
  const spikes = { x: 1568, y: 690, w: 124, h: 24, orientation: 'up' as const, hazardKind: 'spike' as const };

  // First spike impact deals 18 damage, pops enemy upward, and sets cooldown
  const first = applyEnemyHazardDamage(enemy, spikes, 18);
  assert.equal(first.damaged, true);
  assert.equal(first.killed, false);
  assert.equal(enemy.hp, 12);
  assert.ok(enemy.vy < 0);
  assert.ok((enemy.hazardCooldown ?? 0) > 0);

  // During hazardCooldown, enemy cannot be double-hit in the same frame
  const blocked = applyEnemyHazardDamage(enemy, spikes, 18);
  assert.equal(blocked.damaged, false);
  assert.equal(enemy.hp, 12);

  // After cooldown expires, second spike hit kills enemy cleanly
  enemy.hazardCooldown = 0;
  const second = applyEnemyHazardDamage(enemy, spikes, 18);
  assert.equal(second.damaged, true);
  assert.equal(second.killed, true);
  assert.equal(enemy.hp, 0);
  assert.equal(enemy.alive, false);
  assert.equal(enemy.aiState, 'ko');
});

test('City of Tears Winged Sentries spawn in idle state with zero initial drift velocity', async () => {
  const { createLevelBlueprint } = await import('./levelData');
  const level = createLevelBlueprint();
  const winged = level.enemies.filter((e) => e.kind === 'winged_sentry');
  assert.equal(winged.length, 3);
  for (const w of winged) {
    assert.equal(w.aiState, 'idle', `${w.id} must start in idle state`);
    assert.equal(w.vx, 0, `${w.id} must not spawn with horizontal drift`);
    assert.ok(w.patrolMinX < w.patrolMaxX, `${w.id} must have a valid aerial patrol corridor`);
  }
});

test('sampleRampY interpolates diagonal slope accurately and returns null outside ramp X bounds', async () => {
  const { sampleRampY } = await import('./physics');
  const ramp = { id: 'r1', x1: 2000, y1: -250, x2: 1400, y2: -70, thickness: 30 };
  assert.equal(sampleRampY(ramp, 2000), -250);
  assert.equal(sampleRampY(ramp, 1400), -70);
  assert.equal(sampleRampY(ramp, 1700), -160);
  assert.equal(sampleRampY(ramp, 1390), null);
  assert.equal(sampleRampY(ramp, 2010), null);
});

test('moveAndCollide lets player walk smoothly uphill along a sloped boulder ramp', async () => {
  const ramp = { id: 'r1', x1: 2000, y1: -250, x2: 1400, y2: -70, thickness: 30 };
  const body = { x: 1686, y: -206, w: 28, h: 44, vx: 260, vy: 20 };
  const col = moveAndCollide(body, [], 0.05, false, [ramp]);
  assert.equal(col.grounded, true);
  assert.equal(body.vy, 0);
  // Foot center moved right by 13px -> uphill by ~3.9px
  assert.ok(body.y + body.h < -160, 'expected uphill progression along ramp surface');
});

test('stepBoulderPusher cycles idle -> windup -> push and emits exactly once per cycle', async () => {
  const { stepBoulderPusher } = await import('./physics');
  const pusher = {
    id: 'p1',
    x: 2180,
    y: -250,
    facing: -1 as const,
    cycleTimer: 0.2,
    interval: 3.0,
    state: 'idle' as const,
    stateTimer: 0,
    boulderRadius: 24,
    rampId: 'ramp_tier_1',
    hp: 45,
    maxHp: 45,
    alive: true,
    hitFlash: 0,
    koTimer: 0,
    hurtRecoil: 0,
    geoDrop: 24,
  };

  assert.equal(stepBoulderPusher(pusher, 0.25), false);
  assert.equal(pusher.state, 'windup');

  let emitCount = 0;
  for (let i = 0; i < 12; i++) {
    if (stepBoulderPusher(pusher, 0.1)) emitCount++;
  }
  assert.equal(emitCount, 1);
  assert.equal(pusher.state, 'idle');
  assert.ok(pusher.cycleTimer > 2.5);
});

test('damageBoulderPusher wounds, kills, and permanently halts boulder pushing', async () => {
  const { damageBoulderPusher, getBoulderPusherRect, stepBoulderPusher } = await import('./physics');
  const pusher = {
    id: 'p_kill',
    x: 2188,
    y: -250,
    facing: -1 as const,
    cycleTimer: 0.05,
    interval: 2.0,
    state: 'windup' as const,
    stateTimer: 0.05,
    boulderRadius: 23,
    rampId: 'ramp_tier_1',
    hp: 30,
    maxHp: 30,
    alive: true,
    hitFlash: 0,
    koTimer: 0,
    hurtRecoil: 0,
    geoDrop: 24,
  };

  const rect = getBoulderPusherRect(pusher);
  assert.equal(rect.w, 40);
  assert.equal(rect.h, 54);

  const first = damageBoulderPusher(pusher, 15, 1);
  assert.deepEqual(first, { hit: true, killed: false });
  assert.equal(pusher.hp, 15);
  assert.equal(pusher.alive, true);
  assert.ok(pusher.hitFlash > 0);
  assert.equal(pusher.hurtRecoil, 10);

  const second = damageBoulderPusher(pusher, 20, -1);
  assert.deepEqual(second, { hit: true, killed: true });
  assert.equal(pusher.hp, 0);
  assert.equal(pusher.alive, false);
  assert.ok(pusher.koTimer > 0.3);

  // Dead pusher ignores further hits and never pushes another boulder
  assert.deepEqual(damageBoulderPusher(pusher, 10, 1), { hit: false, killed: false });
  for (let i = 0; i < 40; i++) {
    assert.equal(stepBoulderPusher(pusher, 0.1), false);
  }
  assert.equal(pusher.koTimer, 0);
});

test('stepRollingBoulder accelerates down slope, rotates realistically, and shatters against a solid wall', async () => {
  const { stepRollingBoulder } = await import('./physics');
  const ramp = { id: 'r1', x1: 2132, y1: -250, x2: 1435, y2: -72, thickness: 30 };
  const leftWall: Platform = { x: 1180, y: -1280, w: 60, h: 1280, kind: 'stone' };
  const floor: Platform = { x: 1240, y: 0, w: 270, h: 90, kind: 'stone' };
  const boulder = {
    id: 'b1',
    x: 2050,
    y: -252,
    vx: -140,
    vy: 0,
    radius: 23,
    rotation: 0,
    hp: 34,
    maxHp: 34,
    hitFlash: 0,
    grounded: true,
    onRamp: true,
    life: 0,
    active: true,
  };

  // Step down the slope for 0.6s -> must accelerate leftward and spin counter-clockwise
  for (let i = 0; i < 36; i++) {
    const res = stepRollingBoulder(boulder, [ramp], [leftWall, floor], 1 / 60);
    assert.equal(res.shattered, false);
  }
  assert.ok(boulder.vx < -240, `expected leftward acceleration down slope, got ${boulder.vx}`);
  assert.ok(boulder.rotation < -3, `expected negative rotation rolling left, got ${boulder.rotation}`);
  assert.ok(boulder.y > -220, 'expected boulder to descend slope');

  // Continue until boulder tumbles off ramp & shatters cleanly on the left stone wall
  let shattered = false;
  for (let i = 0; i < 240; i++) {
    const res = stepRollingBoulder(boulder, [ramp], [leftWall, floor], 1 / 60);
    if (res.shattered) {
      shattered = true;
      break;
    }
  }
  assert.equal(shattered, true);
  assert.equal(boulder.active, false);
});

test('Montée des Éboulis vertical boulder ascent room & hanging pillar spikes are wired cleanly into LevelBlueprint', async () => {
  const { createLevelBlueprint } = await import('./levelData');
  const level = createLevelBlueprint();
  const zone = level.zones.find((z) => z.id === 'boulder_ascent');
  assert.ok(zone, 'expected boulder_ascent zone');
  assert.ok(zone.yMin < -1000 && zone.yMax === 90);
  assert.equal(level.boulderRamps.length, 3);
  assert.equal(level.boulderPushers.length, 3);
  for (const bp of level.boulderPushers) {
    assert.equal(bp.alive, true);
    assert.ok(bp.hp >= 40 && bp.maxHp === bp.hp);
  }

  // Verify the world ceiling has a clear open archway at x=1640, y=45
  const blockingCeiling = level.platforms.some(
    (p) => !p.oneWay && p.x <= 1640 && p.x + p.w >= 1640 && p.y <= 45 && p.y + p.h >= 45
  );
  assert.equal(blockingCeiling, false, 'ceiling archway at x=1640 must be open for vertical ascent');

  // Verify the hanging Crossroads pillar has real damaging downward spikes mounted underneath
  const hangingSpike = level.spikes.find(
    (s) => s.orientation === 'down' && s.x >= 2140 && s.x <= 2145 && s.y === 550
  );
  assert.ok(hangingSpike, 'expected real downward wrought-iron spikes under hanging Crossroads pillar');

  // Verify summit reward relic exists high up in the shaft
  const summitRelic = level.relics.find((r) => r.id === 'relic_mask_shard_quarry');
  assert.ok(summitRelic && summitRelic.y < -1050);
});




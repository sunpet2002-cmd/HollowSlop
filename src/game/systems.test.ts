import test from 'node:test';
import assert from 'node:assert/strict';
import { PHYSICS } from './physics';
import {
  computeCharmModifiers,
  getUsedNotches,
  parseBenchSave,
  purchaseShopItem,
  reclaimShade,
  serializeBenchSave,
  toggleCharmOnPlayer,
  triggerShadeDeath,
  type BenchSaveData,
} from './systems';
import type { ShadeEntity } from './types';

function makeShade(): ShadeEntity {
  return {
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
}

test('Charm notch budget prevents over-equipping and applies real stat modifiers', () => {
  const p = {
    unlockedCharms: ['soul_catcher', 'mark_of_pride', 'shaman_stone'] as const,
    equippedCharms: [] as ('soul_catcher' | 'mark_of_pride' | 'shaman_stone')[],
    maxNotches: 3,
    baseMaxMasks: 5,
    maxMasks: 5,
    masks: 5,
    longNail: false,
  };
  const mutable = { ...p, unlockedCharms: [...p.unlockedCharms], equippedCharms: [...p.equippedCharms] };

  assert.equal(toggleCharmOnPlayer(mutable, 'soul_catcher').equipped, true);
  assert.equal(toggleCharmOnPlayer(mutable, 'mark_of_pride').equipped, true);
  assert.equal(getUsedNotches(mutable.equippedCharms), 3);
  assert.equal(mutable.longNail, true);

  // Adding a 2-notch charm exceeds 3-notch budget
  const blocked = toggleCharmOnPlayer(mutable, 'shaman_stone');
  assert.equal(blocked.changed, false);
  assert.equal(blocked.reason, 'not_enough_notches');

  const mods = computeCharmModifiers(mutable.equippedCharms);
  assert.equal(mods.longNail, true);
  assert.equal(mods.soulPerHit, PHYSICS.SOUL_PER_HIT + 5);
});

test('Sly shop deducts Geo, unlocks charm, and expands notches', () => {
  const p = {
    geo: 80,
    unlockedCharms: ['soul_catcher'] as ('soul_catcher' | 'sprintmaster')[],
    maxNotches: 4,
    purchasedShopIds: [] as string[],
  };

  const buyCharm = purchaseShopItem(p, 'shop_sprintmaster');
  assert.equal(buyCharm.ok, true);
  assert.equal(p.geo, 55);
  assert.ok(p.unlockedCharms.includes('sprintmaster'));

  const buyNotch = purchaseShopItem(p, 'shop_notch_plus');
  assert.equal(buyNotch.ok, true);
  assert.equal(p.geo, 5);
  assert.equal(p.maxNotches, 6);

  // Insufficient geo for another purchase
  const tooPoor = purchaseShopItem(p, 'shop_shaman_stone');
  assert.equal(tooPoor.ok, false);
  assert.equal(tooPoor.reason, 'insufficient_geo');
});

test('Shade death cracks Soul Vessel, holds lost Geo, and respawns at Bench; reclaiming repairs all', () => {
  const p = {
    x: 1920,
    y: 620,
    geo: 74,
    soul: 90,
    maxSoul: PHYSICS.MAX_SOUL,
    vesselCracked: false,
    masks: 0,
    maxMasks: 5,
    respawnX: 270,
    respawnY: 496,
    deaths: 0,
  };
  const shade = makeShade();

  triggerShadeDeath(p, shade, 'forgotten_crossroads');
  assert.equal(shade.active, true);
  assert.equal(shade.heldGeo, 74);
  assert.equal(p.geo, 0);
  assert.equal(p.vesselCracked, true);
  assert.equal(p.maxSoul, 66);
  assert.equal(p.masks, 5);
  assert.equal(p.x, 270);

  const reclaimed = reclaimShade(p, shade);
  assert.equal(reclaimed, 74);
  assert.equal(p.geo, 74);
  assert.equal(p.vesselCracked, false);
  assert.equal(p.maxSoul, PHYSICS.MAX_SOUL);
  assert.equal(shade.active, false);
});

test('Bench save serialization round-trips valid state and rejects corrupted payloads', () => {
  const sample: BenchSaveData = {
    version: 1,
    benchId: 'bench_sanctum',
    respawnX: 3560,
    respawnY: 576,
    geo: 145,
    baseMaxMasks: 6,
    nailDamage: 14,
    hasDoubleJump: true,
    hasDesolateDive: true,
    unlockedCharms: ['soul_catcher', 'sprintmaster'],
    equippedCharms: ['soul_catcher', 'sprintmaster'],
    maxNotches: 6,
    purchasedShopIds: ['shop_sprintmaster', 'shop_notch_plus'],
    collectedRelicIds: ['relic_mask_shard'],
    visitedZones: ['dirtmouth_pass', 'forgotten_crossroads', 'pilgrim_sanctum'],
    discoveredBenches: ['bench_dirtmouth', 'bench_sanctum'],
    falseKnightDefeated: true,
    hornetDefeated: false,
    elapsedSec: 184,
    enemiesDefeated: 12,
    damageTaken: 4,
    deaths: 1,
  };
  const raw = serializeBenchSave(sample);
  const loaded = parseBenchSave(raw);
  assert.ok(loaded);
  assert.equal(loaded.benchId, 'bench_sanctum');
  assert.equal(loaded.geo, 145);
  assert.equal(loaded.falseKnightDefeated, true);
  assert.deepEqual(loaded.equippedCharms, ['soul_catcher', 'sprintmaster']);

  // Reject malformed or outdated save strings
  assert.equal(parseBenchSave(null), null);
  assert.equal(parseBenchSave('{broken json'), null);
  assert.equal(parseBenchSave(JSON.stringify({ version: 99 })), null);
});

test('Keybind config parses custom overrides, handles corrupted JSON, and formats AZERTY labels', async () => {
  const { DEFAULT_KEYBINDS, formatKeyCode, parseKeybinds } = await import('./keybinds');

  const custom = parseKeybinds(
    JSON.stringify({
      p1: { jump: 'KeyB', spell: 'KeyR' },
      p2: { attack: 'KeyK' },
      map: 'KeyM',
    })
  );
  assert.equal(custom.p1.jump, 'KeyB');
  assert.equal(custom.p1.spell, 'KeyR');
  assert.equal(custom.p1.left, DEFAULT_KEYBINDS.p1.left);
  assert.equal(custom.p2.attack, 'KeyK');
  assert.equal(custom.map, 'KeyM');
  assert.equal(custom.charms, DEFAULT_KEYBINDS.charms);

  // Corrupted payload falls back cleanly to defaults
  const fallback = parseKeybinds('{invalid');
  assert.deepEqual(fallback, DEFAULT_KEYBINDS);

  // AZERTY-friendly display labels
  assert.equal(formatKeyCode('KeyA'), 'Q');
  assert.equal(formatKeyCode('KeyW'), 'Z');
  assert.equal(formatKeyCode('Space'), 'Espace');
  assert.equal(formatKeyCode('ShiftLeft'), 'Shift G');
  assert.equal(formatKeyCode('KeyB'), 'B');
});


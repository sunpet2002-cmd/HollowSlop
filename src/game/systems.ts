import { PHYSICS } from './physics';
import type { CharmDef, CharmId, PlayerState, ShadeEntity, ShopItemDef } from './types';

export const CHARM_CATALOG: Record<CharmId, CharmDef> = {
  soul_catcher: {
    id: 'soul_catcher',
    name: "Capteur d'Âme",
    cost: 1,
    description: "Augmente l'Âme récoltée à chaque coup d'Aiguillon (+5 Âme).",
    accent: '#dceeff',
  },
  mark_of_pride: {
    id: 'mark_of_pride',
    name: 'Marque de Fierté',
    cost: 2,
    description: "Allonge sensiblement la portée des frappes d'Aiguillon (+32%).",
    accent: '#9ad0ff',
  },
  shaman_stone: {
    id: 'shaman_stone',
    name: 'Pierre du Chaman',
    cost: 2,
    description: "Renforce la puissance et la taille d'Esprit Vengeur et Plongeon (+50%).",
    accent: '#b8dcff',
  },
  fragile_heart: {
    id: 'fragile_heart',
    name: 'Cœur Fragile',
    cost: 2,
    description: 'Confère +2 Masques de vie maximum supplémentaires.',
    accent: '#f0b27a',
  },
  sprintmaster: {
    id: 'sprintmaster',
    name: 'Maître de la Célérité',
    cost: 1,
    description: 'Course plus vive (+22%) et temps de recharge de Ruée réduit.',
    accent: '#98e2c6',
  },
  thorns_of_agony: {
    id: 'thorns_of_agony',
    name: "Épines d'Agonie",
    cost: 1,
    description: 'Subir un coup libère des ronces qui blessent les ennemis proches.',
    accent: '#7cd19f',
  },
};

export const CHARM_ORDER: CharmId[] = [
  'soul_catcher',
  'mark_of_pride',
  'shaman_stone',
  'fragile_heart',
  'sprintmaster',
  'thorns_of_agony',
];

export const SLY_SHOP_ITEMS: ShopItemDef[] = [
  {
    id: 'shop_sprintmaster',
    name: 'Maître de la Célérité',
    description: 'Charme (1 encoche) · Course +22% et Ruée plus rapide.',
    price: 25,
    kind: 'charm',
    charmId: 'sprintmaster',
  },
  {
    id: 'shop_thorns',
    name: "Épines d'Agonie",
    description: 'Charme (1 encoche) · Riposte de ronces quand vous êtes touché.',
    price: 30,
    kind: 'charm',
    charmId: 'thorns_of_agony',
  },
  {
    id: 'shop_fragile_heart',
    name: 'Cœur Fragile',
    description: 'Charme (2 encoches) · Ajoute +2 Masques de vie maximum.',
    price: 35,
    kind: 'charm',
    charmId: 'fragile_heart',
  },
  {
    id: 'shop_shaman_stone',
    name: 'Pierre du Chaman',
    description: 'Charme (2 encoches) · Sorts Esprit & Plongeon +50% de dégâts.',
    price: 45,
    kind: 'charm',
    charmId: 'shaman_stone',
  },
  {
    id: 'shop_notch_plus',
    name: 'Encoche de Charme',
    description: 'Ajoute +2 emplacements pour équiper davantage de Charmes.',
    price: 50,
    kind: 'notch_upgrade',
  },
];

export interface PlayerCharmModifiers {
  usedNotches: number;
  longNail: boolean;
  soulPerHit: number;
  runSpeed: number;
  dashCooldown: number;
  spellDamage: number;
  diveDamage: number;
  bonusMasks: number;
  hasThorns: boolean;
  shamanEmpowered: boolean;
}

export function getUsedNotches(equipped: CharmId[]): number {
  let sum = 0;
  for (let i = 0; i < equipped.length; i++) {
    sum += CHARM_CATALOG[equipped[i]].cost;
  }
  return sum;
}

export function computeCharmModifiers(equipped: CharmId[]): PlayerCharmModifiers {
  const has = (id: CharmId) => equipped.includes(id);
  const shaman = has('shaman_stone');
  const sprint = has('sprintmaster');
  return {
    usedNotches: getUsedNotches(equipped),
    longNail: has('mark_of_pride'),
    soulPerHit: PHYSICS.SOUL_PER_HIT + (has('soul_catcher') ? 5 : 0),
    runSpeed: sprint ? Math.round(PHYSICS.RUN_SPEED * 1.22) : PHYSICS.RUN_SPEED,
    dashCooldown: sprint ? 0.34 : PHYSICS.DASH_COOLDOWN,
    spellDamage: shaman ? Math.round(PHYSICS.VENGEFUL_SPIRIT_DAMAGE * 1.5) : PHYSICS.VENGEFUL_SPIRIT_DAMAGE,
    diveDamage: shaman ? 42 : 28,
    bonusMasks: has('fragile_heart') ? 2 : 0,
    hasThorns: has('thorns_of_agony'),
    shamanEmpowered: shaman,
  };
}

export function toggleCharmOnPlayer(
  player: Pick<PlayerState, 'unlockedCharms' | 'equippedCharms' | 'maxNotches' | 'baseMaxMasks' | 'maxMasks' | 'masks' | 'longNail'>,
  charmId: CharmId
): { changed: boolean; equipped: boolean; reason?: string } {
  if (!player.unlockedCharms.includes(charmId)) {
    return { changed: false, equipped: false, reason: 'locked' };
  }

  const idx = player.equippedCharms.indexOf(charmId);
  if (idx >= 0) {
    player.equippedCharms.splice(idx, 1);
  } else {
    const used = getUsedNotches(player.equippedCharms);
    const needed = CHARM_CATALOG[charmId].cost;
    if (used + needed > player.maxNotches) {
      return { changed: false, equipped: false, reason: 'not_enough_notches' };
    }
    player.equippedCharms.push(charmId);
  }

  // Re-sync derived stats immediately
  const mods = computeCharmModifiers(player.equippedCharms);
  player.longNail = mods.longNail;
  player.maxMasks = player.baseMaxMasks + mods.bonusMasks;
  player.masks = Math.min(player.maxMasks, Math.max(player.masks, player.maxMasks));
  return { changed: true, equipped: idx < 0 };
}

export function purchaseShopItem(
  player: Pick<PlayerState, 'geo' | 'unlockedCharms' | 'maxNotches' | 'purchasedShopIds'>,
  itemId: string
): { ok: boolean; reason?: 'not_found' | 'already_owned' | 'insufficient_geo'; item?: ShopItemDef } {
  const item = SLY_SHOP_ITEMS.find((it) => it.id === itemId);
  if (!item) return { ok: false, reason: 'not_found' };
  if (player.purchasedShopIds.includes(item.id)) {
    return { ok: false, reason: 'already_owned', item };
  }
  if (player.geo < item.price) {
    return { ok: false, reason: 'insufficient_geo', item };
  }

  player.geo -= item.price;
  player.purchasedShopIds.push(item.id);
  if (item.kind === 'charm' && item.charmId) {
    if (!player.unlockedCharms.includes(item.charmId)) {
      player.unlockedCharms.push(item.charmId);
    }
  } else if (item.kind === 'notch_upgrade') {
    player.maxNotches = Math.min(8, player.maxNotches + 2);
  }
  return { ok: true, item };
}

/**
 * Spawn the Knight's Shade at their death site, transferring their Geo and cracking the Soul Vessel.
 */
export function triggerShadeDeath(
  player: Pick<PlayerState, 'x' | 'y' | 'geo' | 'soul' | 'maxSoul' | 'vesselCracked' | 'masks' | 'maxMasks' | 'respawnX' | 'respawnY' | 'deaths'>,
  shade: ShadeEntity,
  zoneId: string
): void {
  const lostGeo = player.geo;
  player.geo = 0;
  player.deaths += 1;
  player.vesselCracked = true;
  player.maxSoul = 66;
  player.soul = Math.min(player.soul, player.maxSoul);
  player.masks = player.maxMasks;

  shade.active = true;
  shade.x = player.x;
  shade.y = Math.max(140, player.y - 24);
  shade.vx = 0;
  shade.vy = 0;
  shade.hp = 30;
  shade.maxHp = 30;
  shade.heldGeo = lostGeo;
  shade.hitFlash = 0;
  shade.zoneId = zoneId;
  shade.bobPhase = 0;

  player.x = player.respawnX;
  player.y = player.respawnY;
}

/**
 * Reclaim the Shade on defeat: repairs the cracked Soul Vessel and restores all held Geo.
 */
export function reclaimShade(
  player: Pick<PlayerState, 'geo' | 'soul' | 'maxSoul' | 'vesselCracked'>,
  shade: ShadeEntity
): number {
  const reclaimed = shade.heldGeo;
  player.geo += reclaimed;
  player.vesselCracked = false;
  player.maxSoul = PHYSICS.MAX_SOUL;
  player.soul = PHYSICS.MAX_SOUL;
  shade.active = false;
  shade.heldGeo = 0;
  return reclaimed;
}

export interface BenchSaveData {
  version: 1;
  benchId: string;
  respawnX: number;
  respawnY: number;
  geo: number;
  baseMaxMasks: number;
  nailDamage: number;
  hasDoubleJump: boolean;
  hasDesolateDive: boolean;
  unlockedCharms: CharmId[];
  equippedCharms: CharmId[];
  maxNotches: number;
  purchasedShopIds: string[];
  collectedRelicIds: string[];
  visitedZones: string[];
  discoveredBenches: string[];
  falseKnightDefeated: boolean;
  hornetDefeated: boolean;
  soulMasterDefeated?: boolean;
  elapsedSec: number;
  enemiesDefeated: number;
  damageTaken: number;
  deaths: number;
}

const VALID_CHARMS = new Set<string>(CHARM_ORDER);

export function serializeBenchSave(data: BenchSaveData): string {
  return JSON.stringify(data);
}

export function parseBenchSave(raw: string | null): BenchSaveData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<BenchSaveData>;
    if (!parsed || parsed.version !== 1) return null;
    if (typeof parsed.benchId !== 'string' || !parsed.benchId) return null;
    if (!Number.isFinite(parsed.respawnX) || !Number.isFinite(parsed.respawnY)) return null;
    if (!Number.isFinite(parsed.geo) || (parsed.geo as number) < 0) return null;
    const unlocked = Array.isArray(parsed.unlockedCharms)
      ? (parsed.unlockedCharms.filter((c): c is CharmId => typeof c === 'string' && VALID_CHARMS.has(c)))
      : ['soul_catcher' as CharmId];
    const equipped = Array.isArray(parsed.equippedCharms)
      ? (parsed.equippedCharms.filter(
          (c): c is CharmId => typeof c === 'string' && VALID_CHARMS.has(c) && unlocked.includes(c as CharmId)
        ))
      : [];
    return {
      version: 1,
      benchId: parsed.benchId,
      respawnX: Number(parsed.respawnX),
      respawnY: Number(parsed.respawnY),
      geo: Math.max(0, Math.round(Number(parsed.geo))),
      baseMaxMasks: Math.max(5, Math.min(9, Math.round(Number(parsed.baseMaxMasks || 5)))),
      nailDamage: Math.max(PHYSICS.BASE_NAIL_DAMAGE, Math.round(Number(parsed.nailDamage || PHYSICS.BASE_NAIL_DAMAGE))),
      hasDoubleJump: parsed.hasDoubleJump !== false,
      hasDesolateDive: Boolean(parsed.hasDesolateDive),
      unlockedCharms: unlocked.length > 0 ? unlocked : ['soul_catcher'],
      equippedCharms: equipped,
      maxNotches: Math.max(4, Math.min(8, Math.round(Number(parsed.maxNotches || 4)))),
      purchasedShopIds: Array.isArray(parsed.purchasedShopIds)
        ? parsed.purchasedShopIds.filter((s): s is string => typeof s === 'string')
        : [],
      collectedRelicIds: Array.isArray(parsed.collectedRelicIds)
        ? parsed.collectedRelicIds.filter((s): s is string => typeof s === 'string')
        : [],
      visitedZones: Array.isArray(parsed.visitedZones)
        ? parsed.visitedZones.filter((s): s is string => typeof s === 'string')
        : ['dirtmouth_pass'],
      discoveredBenches: Array.isArray(parsed.discoveredBenches)
        ? parsed.discoveredBenches.filter((s): s is string => typeof s === 'string')
        : ['bench_dirtmouth'],
      falseKnightDefeated: Boolean(parsed.falseKnightDefeated),
      hornetDefeated: Boolean(parsed.hornetDefeated),
      soulMasterDefeated: Boolean(parsed.soulMasterDefeated),
      elapsedSec: Math.max(0, Number(parsed.elapsedSec || 0)),
      enemiesDefeated: Math.max(0, Math.round(Number(parsed.enemiesDefeated || 0))),
      damageTaken: Math.max(0, Math.round(Number(parsed.damageTaken || 0))),
      deaths: Math.max(0, Math.round(Number(parsed.deaths || 0))),
    };
  } catch {
    return null;
  }
}


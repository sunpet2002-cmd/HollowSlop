import { clamp } from './physics';
import type { CharacterClass, PlayerState, UltimateKind } from './types';

export interface UltimateDefinition {
  kind: UltimateKind;
  name: string;
  meterName: string;
  maxCharge: number;
  duration: number;
  accent: string;
  chargeSummary: string;
  formatTrigger: (attackKey: string, spellKey: string) => string;
}

export const KNIGHT_HOLD_THRESHOLD = 0.42;
export const MAGE_DOUBLE_TAP_WINDOW = 0.55;

export const ULTIMATE_DEFS: Record<CharacterClass, UltimateDefinition> = {
  knight: {
    kind: 'void_shriek',
    name: 'Cri des Abysses',
    meterName: 'Fureur du Vide',
    maxCharge: 100,
    duration: 1.45,
    accent: '#dceeff',
    chargeSummary: "Coups d'Aiguillon, Pogo & dégâts subis",
    formatTrigger: (attackKey) => `Maintenir [${attackKey}] puis relâcher`,
  },
  archer: {
    kind: 'crimson_barrage',
    name: 'Pluie de Soie Écarlate',
    meterName: 'Sceaux de Chasse',
    maxCharge: 5,
    duration: 1.65,
    accent: '#f3a2ba',
    chargeSummary: '5 flèches au but (Sceaux écarlates)',
    formatTrigger: (_attackKey, spellKey) => `En l'air : ↑ + [${spellKey}]`,
  },
  mage: {
    kind: 'astral_singularity',
    name: 'Singularité Astrale',
    meterName: 'Runes Lunaires',
    maxCharge: 3,
    duration: 2.2,
    accent: '#8be6ff',
    chargeSummary: 'Sorts, éclairs arcaniques & Soin',
    formatTrigger: (_attackKey, spellKey) => `Double-tap rapide [${spellKey}] ×2`,
  },
};

export type UltimateChargeEvent =
  | 'nail_hit'
  | 'pogo_hit'
  | 'boulder_break'
  | 'damage_taken'
  | 'arrow_hit'
  | 'arrow_empowered_hit'
  | 'spell_cast'
  | 'arcane_hit'
  | 'focus_tick';

type UltimatePlayerSlice = Pick<
  PlayerState,
  | 'characterClass'
  | 'grounded'
  | 'restingBenchId'
  | 'downed'
  | 'ultimateCharge'
  | 'ultimateHoldTimer'
  | 'ultimateDoubleTapTimer'
  | 'ultimateActiveTimer'
  | 'ultimateReadyFlash'
>;

export function getUltimateMax(cls: CharacterClass): number {
  return ULTIMATE_DEFS[cls].maxCharge;
}

export function isUltimateReady(player: Pick<PlayerState, 'characterClass' | 'ultimateCharge' | 'ultimateActiveTimer'>): boolean {
  const max = ULTIMATE_DEFS[player.characterClass].maxCharge;
  return player.ultimateActiveTimer <= 0 && player.ultimateCharge >= max - 0.001;
}

/**
 * Grants class-specific Ultimate charge based on combat style.
 * Returns true on the exact frame the Ultimate transitions from unready -> ready.
 */
export function addUltimateCharge(
  player: Pick<PlayerState, 'characterClass' | 'ultimateCharge' | 'ultimateActiveTimer' | 'ultimateReadyFlash'>,
  event: UltimateChargeEvent,
  dt = 0
): boolean {
  if (player.ultimateActiveTimer > 0) return false;
  const max = ULTIMATE_DEFS[player.characterClass].maxCharge;
  const wasReady = player.ultimateCharge >= max - 0.001;
  let gain = 0;

  if (player.characterClass === 'knight') {
    if (event === 'nail_hit') gain = 14;
    else if (event === 'pogo_hit') gain = 22;
    else if (event === 'boulder_break') gain = 18;
    else if (event === 'damage_taken') gain = 20;
    else if (event === 'spell_cast') gain = 10;
  } else if (player.characterClass === 'archer') {
    if (event === 'arrow_hit') gain = 1;
    else if (event === 'arrow_empowered_hit') gain = 2;
    else if (event === 'boulder_break') gain = 1;
  } else if (player.characterClass === 'mage') {
    if (event === 'spell_cast') gain = 1;
    else if (event === 'arcane_hit') gain = 0.42;
    else if (event === 'focus_tick') gain = 0.9 * dt;
    else if (event === 'boulder_break') gain = 0.5;
  }

  if (gain <= 0) return false;
  player.ultimateCharge = clamp(player.ultimateCharge + gain, 0, max);
  const nowReady = player.ultimateCharge >= max - 0.001;
  if (!wasReady && nowReady) {
    player.ultimateReadyFlash = 1.0;
    return true;
  }
  return false;
}

export interface UltimateActivationInput {
  attackHeld: boolean;
  attackReleased: boolean;
  upHeld: boolean;
  spellPressed: boolean;
  spellTapCount?: number;
}

export interface UltimateActivationStep {
  triggered: boolean;
  kind: UltimateKind | null;
  consumeSpellInput: boolean;
  chargingRatio: number;
  openedDoubleTapWindow: boolean;
}

/**
 * Pure per-frame bespoke Ultimate activation ritual evaluator:
 * - Knight: Hold Attack [J] >= 0.52s to gather Void, then release to unleash Cri des Abysses.
 * - Archer: While airborne, press Up + Spell (↑ + [E]) to vault into Pluie de Soie Écarlate.
 * - Mage: Rapidly double-tap Spell ([E] x2 within 0.42s) to conjure Singularité Astrale.
 */
export function stepUltimateActivation(
  player: UltimatePlayerSlice,
  input: UltimateActivationInput,
  dt: number
): UltimateActivationStep {
  player.ultimateActiveTimer = Math.max(0, player.ultimateActiveTimer - dt);
  player.ultimateReadyFlash = Math.max(0, player.ultimateReadyFlash - dt * 1.4);
  player.ultimateDoubleTapTimer = Math.max(0, player.ultimateDoubleTapTimer - dt);

  const def = ULTIMATE_DEFS[player.characterClass];
  const ready =
    !player.downed &&
    player.restingBenchId === null &&
    player.ultimateActiveTimer <= 0 &&
    player.ultimateCharge >= def.maxCharge - 0.001;

  if (!ready) {
    player.ultimateHoldTimer = 0;
    return {
      triggered: false,
      kind: null,
      consumeSpellInput: false,
      chargingRatio: 0,
      openedDoubleTapWindow: false,
    };
  }

  // 1. KNIGHT — Nail-Art style Hold & Release on Attack [J]
  if (player.characterClass === 'knight') {
    if (input.attackHeld) {
      player.ultimateHoldTimer = Math.min(0.9, player.ultimateHoldTimer + dt);
    }
    const chargingRatio = clamp(player.ultimateHoldTimer / KNIGHT_HOLD_THRESHOLD, 0, 1);

    if (input.attackReleased) {
      const primed = player.ultimateHoldTimer >= KNIGHT_HOLD_THRESHOLD;
      player.ultimateHoldTimer = 0;
      if (primed) {
        player.ultimateCharge = 0;
        player.ultimateActiveTimer = def.duration;
        return {
          triggered: true,
          kind: def.kind,
          consumeSpellInput: false,
          chargingRatio: 0,
          openedDoubleTapWindow: false,
        };
      }
    } else if (!input.attackHeld) {
      player.ultimateHoldTimer = 0;
    }

    return {
      triggered: false,
      kind: null,
      consumeSpellInput: false,
      chargingRatio,
      openedDoubleTapWindow: false,
    };
  }

  // 2. ARCHER — Airborne Acrobatic Up + Spell (↑ + [E] while mid-air)
  if (player.characterClass === 'archer') {
    player.ultimateHoldTimer = 0;
    if (!player.grounded && input.upHeld && input.spellPressed) {
      player.ultimateCharge = 0;
      player.ultimateActiveTimer = def.duration;
      return {
        triggered: true,
        kind: def.kind,
        consumeSpellInput: true,
        chargingRatio: 0,
        openedDoubleTapWindow: false,
      };
    }
    return {
      triggered: false,
      kind: null,
      consumeSpellInput: false,
      chargingRatio: 0,
      openedDoubleTapWindow: false,
    };
  }

  // 3. MAGE — Rapid Arcane Double-Tap Incantation ([E] x2 within 0.55s)
  player.ultimateHoldTimer = 0;
  const tapCount = input.spellTapCount ?? (input.spellPressed ? 1 : 0);
  if (tapCount >= 1) {
    if (player.ultimateDoubleTapTimer > 0 || tapCount >= 2) {
      player.ultimateCharge = 0;
      player.ultimateDoubleTapTimer = 0;
      player.ultimateActiveTimer = def.duration;
      return {
        triggered: true,
        kind: def.kind,
        consumeSpellInput: true,
        chargingRatio: 0,
        openedDoubleTapWindow: false,
      };
    }
    player.ultimateDoubleTapTimer = MAGE_DOUBLE_TAP_WINDOW;
    return {
      triggered: false,
      kind: null,
      consumeSpellInput: false,
      chargingRatio: 0,
      openedDoubleTapWindow: true,
    };
  }

  return {
    triggered: false,
    kind: null,
    consumeSpellInput: false,
    chargingRatio: 0,
    openedDoubleTapWindow: false,
  };
}

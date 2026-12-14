import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KNIGHT_HOLD_THRESHOLD,
  MAGE_DOUBLE_TAP_WINDOW,
  addUltimateCharge,
  getUltimateMax,
  isUltimateReady,
  stepUltimateActivation,
} from './ultimates';
import type { CharacterClass } from './types';

function makePlayerSlice(characterClass: CharacterClass, charge = 0) {
  return {
    characterClass,
    grounded: true,
    restingBenchId: null as string | null,
    downed: false,
    ultimateCharge: charge,
    ultimateHoldTimer: 0,
    ultimateDoubleTapTimer: 0,
    ultimateActiveTimer: 0,
    ultimateReadyFlash: 0,
  };
}

test('Knight charges Void Fury from nail hits, pogo, and damage taken up to 100', () => {
  const p = makePlayerSlice('knight', 0);
  assert.equal(getUltimateMax('knight'), 100);
  assert.equal(addUltimateCharge(p, 'nail_hit'), false);
  assert.equal(p.ultimateCharge, 14);
  assert.equal(addUltimateCharge(p, 'pogo_hit'), false);
  assert.equal(p.ultimateCharge, 36);
  assert.equal(addUltimateCharge(p, 'damage_taken'), false);
  assert.equal(p.ultimateCharge, 56);
  addUltimateCharge(p, 'pogo_hit');
  addUltimateCharge(p, 'nail_hit');
  const readyNow = addUltimateCharge(p, 'nail_hit');
  assert.equal(readyNow, true);
  assert.equal(p.ultimateCharge, 100);
  assert.equal(isUltimateReady(p), true);
});

test('Knight activates Cri des Abysses ONLY after holding Attack >= 0.52s and releasing', () => {
  const p = makePlayerSlice('knight', 100);

  // Too-short hold (0.3s) + release must NOT trigger
  stepUltimateActivation(p, { attackHeld: true, attackReleased: false, upHeld: false, spellPressed: false }, 0.3);
  const earlyRelease = stepUltimateActivation(
    p,
    { attackHeld: false, attackReleased: true, upHeld: false, spellPressed: false },
    0.016
  );
  assert.equal(earlyRelease.triggered, false);
  assert.equal(p.ultimateCharge, 100);

  // Full hold >= KNIGHT_HOLD_THRESHOLD + release MUST trigger void_shriek
  const mid = stepUltimateActivation(
    p,
    { attackHeld: true, attackReleased: false, upHeld: false, spellPressed: false },
    KNIGHT_HOLD_THRESHOLD + 0.05
  );
  assert.equal(mid.triggered, false);
  assert.equal(mid.chargingRatio, 1);

  const fire = stepUltimateActivation(
    p,
    { attackHeld: false, attackReleased: true, upHeld: false, spellPressed: false },
    0.016
  );
  assert.equal(fire.triggered, true);
  assert.equal(fire.kind, 'void_shriek');
  assert.equal(p.ultimateCharge, 0);
  assert.ok(p.ultimateActiveTimer > 1.0);
});

test('Archer builds 5 Crimson Seals from arrows and triggers Pluie de Soie ONLY while airborne with Up + Spell', () => {
  const p = makePlayerSlice('archer', 0);
  assert.equal(getUltimateMax('archer'), 5);
  assert.equal(addUltimateCharge(p, 'arrow_hit'), false);
  assert.equal(addUltimateCharge(p, 'arrow_empowered_hit'), false);
  assert.equal(addUltimateCharge(p, 'arrow_hit'), false);
  assert.equal(p.ultimateCharge, 4);
  assert.equal(addUltimateCharge(p, 'arrow_hit'), true);
  assert.equal(isUltimateReady(p), true);

  // Grounded Up + Spell must NOT trigger
  p.grounded = true;
  const groundedTry = stepUltimateActivation(
    p,
    { attackHeld: false, attackReleased: false, upHeld: true, spellPressed: true },
    0.016
  );
  assert.equal(groundedTry.triggered, false);
  assert.equal(groundedTry.consumeSpellInput, false);

  // Airborne Up + Spell MUST trigger crimson_barrage and consume normal spell input
  p.grounded = false;
  const airTrigger = stepUltimateActivation(
    p,
    { attackHeld: false, attackReleased: false, upHeld: true, spellPressed: true },
    0.016
  );
  assert.equal(airTrigger.triggered, true);
  assert.equal(airTrigger.kind, 'crimson_barrage');
  assert.equal(airTrigger.consumeSpellInput, true);
  assert.equal(p.ultimateCharge, 0);
});

test('Mage builds 3 Lunar Runes and triggers Singularité Astrale via rapid Spell double-tap within 0.42s', () => {
  const p = makePlayerSlice('mage', 0);
  assert.equal(getUltimateMax('mage'), 3);
  addUltimateCharge(p, 'spell_cast');
  addUltimateCharge(p, 'arcane_hit');
  addUltimateCharge(p, 'focus_tick', 1.0);
  assert.ok(p.ultimateCharge > 2.3 && p.ultimateCharge < 2.5);
  assert.equal(addUltimateCharge(p, 'spell_cast'), true);
  assert.equal(isUltimateReady(p), true);

  // First tap opens double-tap window
  const firstTap = stepUltimateActivation(
    p,
    { attackHeld: false, attackReleased: false, upHeld: false, spellPressed: true },
    0.016
  );
  assert.equal(firstTap.triggered, false);
  assert.equal(firstTap.openedDoubleTapWindow, true);
  assert.ok(p.ultimateDoubleTapTimer > 0);

  // Waiting longer than MAGE_DOUBLE_TAP_WINDOW closes the window so next tap just reopens it
  stepUltimateActivation(
    p,
    { attackHeld: false, attackReleased: false, upHeld: false, spellPressed: false },
    MAGE_DOUBLE_TAP_WINDOW + 0.05
  );
  const lateTap = stepUltimateActivation(
    p,
    { attackHeld: false, attackReleased: false, upHeld: false, spellPressed: true },
    0.016
  );
  assert.equal(lateTap.triggered, false);
  assert.equal(lateTap.openedDoubleTapWindow, true);

  // Quick second tap within window triggers astral_singularity!
  const quickSecondTap = stepUltimateActivation(
    p,
    { attackHeld: false, attackReleased: false, upHeld: false, spellPressed: true },
    0.12
  );
  assert.equal(quickSecondTap.triggered, true);
  assert.equal(quickSecondTap.kind, 'astral_singularity');
  assert.equal(quickSecondTap.consumeSpellInput, true);
  assert.equal(p.ultimateCharge, 0);
  assert.ok(p.ultimateActiveTimer > 2.0);

  // Same-frame rapid double-tap (spellTapCount >= 2) also triggers reliably
  const p2 = makePlayerSlice('mage', 3);
  const sameFrame = stepUltimateActivation(
    p2,
    { attackHeld: false, attackReleased: false, upHeld: false, spellPressed: true, spellTapCount: 2 },
    0.05
  );
  assert.equal(sameFrame.triggered, true);
  assert.equal(sameFrame.kind, 'astral_singularity');
});

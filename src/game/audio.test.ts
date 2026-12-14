import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStereoPan,
  getEnemyCryProfile,
  getMageSpellProfile,
  getNailSlashProfile,
  resolveFootstepSurface,
} from './audioProfiles';
import type { EnemyKind, Platform } from './types';

test('resolveFootstepSurface distinguishes stone, moss, wet City flagstones, and bridges', () => {
  const platforms: Platform[] = [
    { x: 0, y: 600, w: 400, h: 40, kind: 'stone' },
    { x: 450, y: 520, w: 200, h: 24, kind: 'bridge' },
    { x: 700, y: 600, w: 300, h: 40, kind: 'moss' },
    { x: 1100, y: 600, w: 300, h: 40, kind: 'city' },
  ];

  assert.equal(resolveFootstepSurface('crossroads', 120, 600, platforms), 'stone');
  assert.equal(resolveFootstepSurface('crossroads', 520, 520, platforms), 'bridge');
  assert.equal(resolveFootstepSurface('greenpath', 820, 600, platforms), 'moss');
  assert.equal(resolveFootstepSurface('city_of_tears', 1200, 600, platforms), 'wet');
  // Fallback to biome when standing slightly off matched platform edge
  assert.equal(resolveFootstepSurface('city_of_tears', 9999, 600, platforms), 'wet');
  assert.equal(resolveFootstepSurface('greenpath', 9999, 600, platforms), 'moss');
});

test('computeStereoPan clamps smoothly within [-0.85, 0.85]', () => {
  assert.equal(computeStereoPan(500, 500), 0);
  assert.equal(computeStereoPan(5000, 500), 0.85);
  assert.equal(computeStereoPan(-5000, 500), -0.85);
  assert.ok(computeStereoPan(820, 500) > 0 && computeStereoPan(820, 500) < 0.85);
});

test('getNailSlashProfile scales pitch by parity/direction and unlocks Pure Nail harmonic', () => {
  const baseA = getNailSlashProfile({ dir: 'right', parity: 1, pureTier: false, longNail: false });
  const baseB = getNailSlashProfile({ dir: 'right', parity: -1, pureTier: false, longNail: false });
  const pure = getNailSlashProfile({ dir: 'up', parity: 1, pureTier: true, longNail: true });

  assert.notEqual(baseA.ringFreq1, baseB.ringFreq1);
  assert.equal(baseA.pureHarmonicHz, null);
  assert.ok(pure.pureHarmonicHz !== null && pure.pureHarmonicHz > pure.ringFreq2);
  assert.ok(pure.noiseDur > baseA.noiseDur);
  assert.ok(pure.reverbSend > baseA.reverbSend);
});

test('getMageSpellProfile returns distinct harmonic chords & sub profiles for all 4 Mage spells', () => {
  const bolt = getMageSpellProfile('bolt', false);
  const orbs = getMageSpellProfile('orbs', true);
  const nova = getMageSpellProfile('nova', true);
  const blink = getMageSpellProfile('blink', false);

  assert.ok(bolt.chordHz.length >= 2);
  assert.ok(orbs.chordHz.length > bolt.chordHz.length);
  assert.ok(nova.subEndHz < bolt.subEndHz);
  assert.ok(nova.reverbSend > bolt.reverbSend);
  assert.ok(blink.duration > 0 && blink.chordHz.length === 2);
});

test('getEnemyCryProfile produces valid distinct formant cries for every enemy species and event', () => {
  const kinds: EnemyKind[] = [
    'crawlid',
    'vengefly',
    'wandering_husk',
    'husk_guard',
    'mosskin',
    'squit',
    'sentry',
    'winged_sentry',
  ];

  for (const kind of kinds) {
    const aggro = getEnemyCryProfile(kind, 'aggro');
    const hurt = getEnemyCryProfile(kind, 'hurt');
    const death = getEnemyCryProfile(kind, 'death');

    assert.ok(aggro.startFreq > 40 && aggro.formant1 > 100 && aggro.formant2 > aggro.formant1);
    assert.ok(hurt.duration < death.duration, `${kind} death cry should linger longer than hurt chirp`);
    assert.ok(death.endFreq < death.startFreq, `${kind} death cry should descend in pitch`);
  }

  // Heavy Husk Guard sounds significantly deeper than agile Vengefly
  assert.ok(getEnemyCryProfile('husk_guard', 'aggro').startFreq < getEnemyCryProfile('vengefly', 'aggro').startFreq * 0.3);
});

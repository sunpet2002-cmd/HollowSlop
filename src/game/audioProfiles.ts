import type { EnemyKind, Platform, SlashDirection } from './types';

export type FootstepSurface = 'stone' | 'moss' | 'wet' | 'bridge';
export type EnemyCryEvent = 'aggro' | 'hurt' | 'death';
export type BossCryKind = 'false_knight' | 'hornet' | 'soul_master';

export interface EnemyCryProfile {
  wave: OscillatorType;
  startFreq: number;
  peakFreq: number;
  endFreq: number;
  formant1: number;
  formant2: number;
  formantQ: number;
  vibratoHz: number;
  vibratoDepth: number;
  duration: number;
  volume: number;
  reverbSend: number;
  metallicRing?: boolean;
}

export interface NailSlashProfile {
  noiseStartHz: number;
  noiseEndHz: number;
  noiseDur: number;
  noiseVol: number;
  ringFreq1: number;
  ringFreq2: number;
  pureHarmonicHz: number | null;
  snapStartHz: number;
  snapEndHz: number;
  reverbSend: number;
}

export interface MageSpellProfile {
  chordHz: number[];
  sweepRatio: number;
  noiseHz: number;
  noiseDur: number;
  subStartHz: number;
  subEndHz: number;
  duration: number;
  reverbSend: number;
}

/**
 * Resolves the acoustic footstep surface from the biome and the platform directly beneath the feet.
 */
export function resolveFootstepSurface(
  biome: 'dirtmouth' | 'crossroads' | 'greenpath' | 'city_of_tears',
  footX: number,
  footY: number,
  platforms: Platform[]
): FootstepSurface {
  for (let i = 0; i < platforms.length; i++) {
    const plat = platforms[i];
    if (plat.broken) continue;
    if (
      footX >= plat.x - 4 &&
      footX <= plat.x + plat.w + 4 &&
      Math.abs(footY - plat.y) <= 10
    ) {
      if (plat.kind === 'bridge') return 'bridge';
      if (plat.kind === 'moss') return 'moss';
      if (plat.kind === 'city') return 'wet';
    }
  }
  if (biome === 'greenpath') return 'moss';
  if (biome === 'city_of_tears') return 'wet';
  return 'stone';
}

/**
 * Computes a gentle stereo pan [-0.85, 0.85] for an off-center world sound source.
 */
export function computeStereoPan(sourceX: number, listenerX: number, maxRange = 640): number {
  if (maxRange <= 0) return 0;
  const raw = (sourceX - listenerX) / maxRange;
  return Math.max(-0.85, Math.min(0.85, raw));
}

/**
 * Returns layered acoustic parameters for a Knight Nail swing (direction, reach, Pure Nail tier, combo parity).
 */
export function getNailSlashProfile(opts: {
  dir?: SlashDirection;
  pureTier?: boolean;
  longNail?: boolean;
  parity?: 1 | -1;
}): NailSlashProfile {
  const dir = opts.dir ?? 'right';
  const pure = Boolean(opts.pureTier);
  const longNail = Boolean(opts.longNail);
  const parityShift = opts.parity === -1 ? 0.94 : 1.05;
  const dirShift = dir === 'up' ? 1.1 : dir === 'down' ? 0.9 : 1.0;
  const reachScale = longNail ? 0.9 : 1.0;

  return {
    noiseStartHz: Math.round(2550 * dirShift * parityShift * reachScale),
    noiseEndHz: Math.round(860 * dirShift * reachScale),
    noiseDur: longNail ? 0.135 : 0.11,
    noiseVol: pure ? 0.36 : 0.31,
    ringFreq1: Math.round((pure ? 2180 : 1780) * dirShift * parityShift),
    ringFreq2: Math.round((pure ? 3420 : 2760) * dirShift * parityShift),
    pureHarmonicHz: pure ? Math.round(4180 * dirShift) : null,
    snapStartHz: Math.round(540 * parityShift),
    snapEndHz: 155,
    reverbSend: pure ? 0.32 : 0.2,
  };
}

/**
 * Returns layered harmonic parameters for Maelis the Mage's 4 arcane spell types.
 */
export function getMageSpellProfile(
  kind: 'bolt' | 'orbs' | 'nova' | 'blink',
  empowered = false
): MageSpellProfile {
  if (kind === 'bolt') {
    return {
      chordHz: empowered ? [659.25, 987.77, 1318.5] : [587.33, 880],
      sweepRatio: empowered ? 1.32 : 1.24,
      noiseHz: empowered ? 2850 : 2350,
      noiseDur: 0.095,
      subStartHz: 240,
      subEndHz: 110,
      duration: 0.15,
      reverbSend: 0.26,
    };
  }
  if (kind === 'orbs') {
    return {
      chordHz: empowered ? [523.25, 659.25, 783.99, 1046.5] : [493.88, 659.25, 880],
      sweepRatio: 1.36,
      noiseHz: 2150,
      noiseDur: 0.2,
      subStartHz: 210,
      subEndHz: 95,
      duration: 0.3,
      reverbSend: 0.42,
    };
  }
  if (kind === 'nova') {
    return {
      chordHz: empowered ? [293.66, 440, 587.33, 880, 1174.66] : [261.63, 392, 523.25, 783.99],
      sweepRatio: 1.52,
      noiseHz: 1650,
      noiseDur: 0.32,
      subStartHz: 145,
      subEndHz: 34,
      duration: 0.42,
      reverbSend: 0.55,
    };
  }
  return {
    chordHz: [740, 1108.73],
    sweepRatio: 1.45,
    noiseHz: 2600,
    noiseDur: 0.14,
    subStartHz: 320,
    subEndHz: 140,
    duration: 0.18,
    reverbSend: 0.34,
  };
}

/**
 * Returns species-specific formant vocalization parameters for Hallownest enemies.
 */
export function getEnemyCryProfile(kind: EnemyKind, event: EnemyCryEvent): EnemyCryProfile {
  const isDeath = event === 'death';
  const isHurt = event === 'hurt';

  switch (kind) {
    case 'crawlid':
      return {
        wave: 'triangle',
        startFreq: isDeath ? 620 : isHurt ? 740 : 540,
        peakFreq: isDeath ? 490 : isHurt ? 860 : 660,
        endFreq: isDeath ? 210 : isHurt ? 440 : 420,
        formant1: 980,
        formant2: 2100,
        formantQ: 3.4,
        vibratoHz: 36,
        vibratoDepth: 34,
        duration: isDeath ? 0.26 : isHurt ? 0.11 : 0.16,
        volume: isDeath ? 0.17 : 0.12,
        reverbSend: 0.22,
      };
    case 'vengefly':
    case 'squit': {
      const high = kind === 'squit' ? 1.12 : 1.0;
      return {
        wave: 'sawtooth',
        startFreq: Math.round((isDeath ? 1120 : isHurt ? 1050 : 880) * high),
        peakFreq: Math.round((isDeath ? 1240 : isHurt ? 1280 : 1240) * high),
        endFreq: Math.round((isDeath ? 360 : isHurt ? 690 : 720) * high),
        formant1: Math.round(1450 * high),
        formant2: Math.round(2850 * high),
        formantQ: 4.2,
        vibratoHz: 42,
        vibratoDepth: 55,
        duration: isDeath ? 0.31 : isHurt ? 0.12 : 0.22,
        volume: isDeath ? 0.16 : 0.13,
        reverbSend: 0.28,
      };
    }
    case 'mosskin':
      return {
        wave: 'triangle',
        startFreq: isDeath ? 460 : isHurt ? 510 : 390,
        peakFreq: isDeath ? 420 : isHurt ? 620 : 520,
        endFreq: isDeath ? 175 : isHurt ? 330 : 300,
        formant1: 760,
        formant2: 1620,
        formantQ: 3.0,
        vibratoHz: 24,
        vibratoDepth: 28,
        duration: isDeath ? 0.3 : isHurt ? 0.13 : 0.2,
        volume: isDeath ? 0.18 : 0.13,
        reverbSend: 0.25,
      };
    case 'husk_guard':
      return {
        wave: 'sawtooth',
        startFreq: isDeath ? 148 : isHurt ? 168 : 132,
        peakFreq: isDeath ? 125 : isHurt ? 195 : 156,
        endFreq: isDeath ? 58 : isHurt ? 110 : 82,
        formant1: 390,
        formant2: 880,
        formantQ: 3.6,
        vibratoHz: 16,
        vibratoDepth: 14,
        duration: isDeath ? 0.48 : isHurt ? 0.16 : 0.34,
        volume: isDeath ? 0.24 : 0.2,
        reverbSend: 0.42,
        metallicRing: true,
      };
    case 'sentry':
    case 'winged_sentry': {
      const winged = kind === 'winged_sentry';
      return {
        wave: 'sawtooth',
        startFreq: isDeath ? (winged ? 590 : 470) : isHurt ? (winged ? 640 : 520) : winged ? 540 : 410,
        peakFreq: isDeath ? (winged ? 520 : 430) : isHurt ? (winged ? 760 : 610) : winged ? 740 : 560,
        endFreq: isDeath ? (winged ? 220 : 165) : isHurt ? (winged ? 420 : 340) : winged ? 440 : 320,
        formant1: winged ? 1180 : 920,
        formant2: winged ? 2340 : 1860,
        formantQ: 3.8,
        vibratoHz: winged ? 28 : 20,
        vibratoDepth: winged ? 30 : 20,
        duration: isDeath ? 0.36 : isHurt ? 0.13 : 0.23,
        volume: isDeath ? 0.18 : 0.15,
        reverbSend: 0.44,
        metallicRing: true,
      };
    }
    case 'wandering_husk':
    default:
      return {
        wave: 'sawtooth',
        startFreq: isDeath ? 245 : isHurt ? 285 : 225,
        peakFreq: isDeath ? 215 : isHurt ? 330 : 265,
        endFreq: isDeath ? 105 : isHurt ? 185 : 158,
        formant1: 560,
        formant2: 1220,
        formantQ: 3.2,
        vibratoHz: 18,
        vibratoDepth: 18,
        duration: isDeath ? 0.34 : isHurt ? 0.14 : 0.24,
        volume: isDeath ? 0.19 : 0.14,
        reverbSend: 0.32,
      };
  }
}

import {
  getEnemyCryProfile,
  getMageSpellProfile,
  getNailSlashProfile,
  type BossCryKind,
  type EnemyCryEvent,
  type FootstepSurface,
} from './audioProfiles';
import type { EnemyKind, SlashDirection } from './types';

export type MusicTheme =
  | 'dirtmouth'
  | 'crossroads'
  | 'greenpath'
  | 'city_of_tears'
  | 'boss_knight'
  | 'boss_hornet'
  | 'boss_soul';

export type { BossCryKind, EnemyCryEvent, FootstepSurface };

/**
 * Procedural Web Audio API synthesizer evocative of Hollow Knight:
 * - Master dynamics compressor + synthesized dark cavern ConvolverNode reverb bus
 * - Distinct minor/Dorian musical motifs for Dirtmouth, Crossroads, Greenpath, City of Tears & Bosses
 * - Multi-layered Nail swings (whoosh, forged steel ring, Pure Nail Pale Ore overtone, combo parity)
 * - Dedicated Mage arcane spells (Arcane Bolt + mid-air levitation, 3-Orb Astral Volley, Arcane Nova, Astral Blink)
 * - Biome-aware alternating footsteps & landings (stone, moss, rain-slick City puddles, iron bridges)
 * - Species-specific formant insect/hollow enemy cries & Boss vocalizations with stereo panning
 */
export class HallownestAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private ambientTimer: number | null = null;
  private noteIndex = 0;
  private stepAlt = 0;
  private lastCryAt = 0;
  private theme: MusicTheme = 'dirtmouth';

  private readonly themes: Record<MusicTheme, { notes: number[]; wave: OscillatorType; dur: number; vol: number }> = {
    dirtmouth: {
      notes: [293.66, 349.23, 440.0, 523.25, 440.0, 329.63, 293.66, 220.0],
      wave: 'sine',
      dur: 1.55,
      vol: 0.1,
    },
    crossroads: {
      notes: [220.0, 261.63, 329.63, 293.66, 246.94, 220.0, 196.0, 220.0],
      wave: 'triangle',
      dur: 1.3,
      vol: 0.085,
    },
    greenpath: {
      notes: [329.63, 392.0, 493.88, 587.33, 493.88, 440.0, 392.0, 329.63],
      wave: 'sine',
      dur: 1.15,
      vol: 0.105,
    },
    city_of_tears: {
      notes: [246.94, 293.66, 369.99, 440.0, 369.99, 329.63, 293.66, 246.94],
      wave: 'sine',
      dur: 1.45,
      vol: 0.11,
    },
    boss_knight: {
      notes: [146.83, 174.61, 220.0, 233.08, 220.0, 174.61, 164.81, 146.83],
      wave: 'triangle',
      dur: 0.55,
      vol: 0.14,
    },
    boss_hornet: {
      notes: [329.63, 392.0, 493.88, 466.16, 392.0, 329.63, 293.66, 329.63],
      wave: 'sawtooth',
      dur: 0.42,
      vol: 0.075,
    },
    boss_soul: {
      notes: [196.0, 233.08, 293.66, 349.23, 311.13, 293.66, 233.08, 185.0],
      wave: 'sawtooth',
      dur: 0.52,
      vol: 0.09,
    },
  };

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Master compressor prevents clipping when multiple SFX & spells overlap
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.46;
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      // Synthesized underground Hallownest cavern impulse response
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createCavernImpulse(this.ctx, 1.35, 2.8);
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.28;
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(this.masterGain);

      // Shared 2-second white noise buffer (zero per-SFX heap churn)
      this.noiseBuffer = this.createWhiteNoiseBuffer(this.ctx, 2.0);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.22;
      this.ambientGain.connect(this.masterGain);
      this.ambientGain.connect(this.reverbNode);

      this.startAmbientLoop();
    } catch {
      // Headless or blocked audio context
    }
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createCavernImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay);
        // Gentle lowpass smoothing so cavern tail feels warm, dark, and stony
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.72 + raw * 0.28;
        channel[i] = lp;
      }
    }
    return impulse;
  }

  /**
   * Routes a sound node into dry master + optional cavern reverb send with optional stereo panning.
   */
  private connectOut(node: AudioNode, pan = 0, reverbSend = 0): void {
    if (!this.ctx || !this.masterGain) return;
    let target: AudioNode = node;
    if (Math.abs(pan) > 0.02 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      node.connect(panner);
      target = panner;
    }
    target.connect(this.masterGain);
    if (reverbSend > 0.01 && this.reverbNode) {
      const wet = this.ctx.createGain();
      wet.gain.value = Math.min(0.85, reverbSend);
      target.connect(wet);
      wet.connect(this.reverbNode);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.46, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setTheme(theme: MusicTheme): void {
    this.theme = theme;
  }

  public setPaused(paused: boolean): void {
    if (!this.ambientGain || !this.ctx) return;
    this.ambientGain.gain.setTargetAtTime(paused ? 0.04 : 0.22, this.ctx.currentTime, 0.08);
  }

  private startAmbientLoop(): void {
    if (this.ambientTimer !== null) return;
    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || !this.ambientGain || this.muted || this.ctx.state !== 'running') return;
      const cfg = this.themes[this.theme];
      const freq = cfg.notes[this.noteIndex % cfg.notes.length];
      this.noteIndex++;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = this.theme === 'boss_hornet' ? 1400 : 2200;

      const gain = this.ctx.createGain();
      osc.type = cfg.wave;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(cfg.vol, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + cfg.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ambientGain);
      osc.start(now);
      osc.stop(now + cfg.dur + 0.05);
    }, 840);
  }

  public dispose(): void {
    if (this.ambientTimer !== null) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.compressor = null;
    this.reverbNode = null;
    this.reverbGain = null;
    this.ambientGain = null;
    this.noiseBuffer = null;
  }

  private jitter(base: number, pct = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * pct);
  }

  private playNoiseBurst(
    duration: number,
    filterFreq: number,
    q: number,
    volume: number,
    type: BiquadFilterType = 'bandpass',
    endFreq?: number,
    pan = 0,
    reverbSend = 0,
    delay = 0
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer ?? this.createWhiteNoiseBuffer(this.ctx, Math.max(0.4, duration));
    const maxOffset = Math.max(0, src.buffer.duration - duration - 0.02);
    const offset = maxOffset > 0 ? Math.random() * maxOffset : 0;

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(Math.max(40, filterFreq), now);
    if (endFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, volume), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(gain);
    this.connectOut(gain, pan, reverbSend);
    src.start(now, offset, duration + 0.01);
  }

  /**
   * Layered forged-steel Nail swing:
   * 1) Sweeping aerodynamic blade cut (bandpass noise sweep)
   * 2) Dual inharmonic metallic steel overtones (+ Pale Ore harmonic on Pure Nail)
   * 3) Crisp chitin-grip transient snap with combo parity variation
   */
  public playSlash(opts?: {
    dir?: SlashDirection;
    pureTier?: boolean;
    longNail?: boolean;
    parity?: 1 | -1;
    pan?: number;
  }): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const p = getNailSlashProfile(opts ?? {});
    const pan = opts?.pan ?? 0;
    const now = this.ctx.currentTime;

    // 1. High-velocity blade whoosh sweeping downward through air
    this.playNoiseBurst(
      p.noiseDur,
      this.jitter(p.noiseStartHz, 0.07),
      1.9,
      p.noiseVol,
      'bandpass',
      this.jitter(p.noiseEndHz, 0.07),
      pan,
      p.reverbSend
    );

    // 2. Crisp hilt/wrist snap body
    const snap = this.ctx.createOscillator();
    const snapGain = this.ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(this.jitter(p.snapStartHz, 0.06), now);
    snap.frequency.exponentialRampToValueAtTime(p.snapEndHz, now + 0.085);
    snapGain.gain.setValueAtTime(0.15, now);
    snapGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    snap.connect(snapGain);
    this.connectOut(snapGain, pan, p.reverbSend * 0.5);
    snap.start(now);
    snap.stop(now + 0.095);

    // 3. Forged steel edge shimmer harmonics
    const steelFreqs = p.pureHarmonicHz
      ? [p.ringFreq1, p.ringFreq2, p.pureHarmonicHz]
      : [p.ringFreq1, p.ringFreq2];
    for (let i = 0; i < steelFreqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 2 ? 'sine' : 'triangle';
      const f = this.jitter(steelFreqs[i], 0.04);
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (i === 2 ? 1.08 : 0.82), now + 0.075);
      const amp = i === 0 ? 0.058 : i === 1 ? 0.036 : 0.048;
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + (i === 2 ? 0.14 : 0.08));
      osc.connect(gain);
      this.connectOut(gain, pan, p.reverbSend);
      osc.start(now);
      osc.stop(now + (i === 2 ? 0.15 : 0.09));
    }
  }

  /**
   * Mage Primary Spell: 4-Way Arcane Crystal Bolt (+ ethereal updraft pulse on mid-air down-levitation)
   */
  public playMageBolt(opts?: { pureTier?: boolean; levitate?: boolean; pan?: number }): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const pure = Boolean(opts?.pureTier);
    const levitate = Boolean(opts?.levitate);
    const pan = opts?.pan ?? 0;
    const prof = getMageSpellProfile('bolt', pure);
    const now = this.ctx.currentTime;

    // Arcane air crackle
    this.playNoiseBurst(
      prof.noiseDur,
      this.jitter(prof.noiseHz, 0.08),
      2.8,
      0.17,
      'bandpass',
      prof.noiseHz * 0.52,
      pan,
      prof.reverbSend
    );

    // Resonant crystal snap + shimmering harmonic fifth
    for (let i = 0; i < prof.chordHz.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      const base = this.jitter(prof.chordHz[i], 0.03);
      const t0 = now + i * 0.01;
      osc.frequency.setValueAtTime(base, t0);
      osc.frequency.exponentialRampToValueAtTime(base * prof.sweepRatio, t0 + prof.duration);
      gain.gain.setValueAtTime(i === 0 ? 0.13 : 0.09, t0);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + prof.duration + 0.02);
      osc.connect(gain);
      this.connectOut(gain, pan, prof.reverbSend);
      osc.start(t0);
      osc.stop(t0 + prof.duration + 0.03);
    }

    // Subtle magical recoil punch
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(prof.subStartHz, now);
    sub.frequency.exponentialRampToValueAtTime(prof.subEndHz, now + 0.09);
    subGain.gain.setValueAtTime(0.11, now);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);
    sub.connect(subGain);
    this.connectOut(subGain, pan, 0.14);
    sub.start(now);
    sub.stop(now + 0.11);

    // Mid-air Arcane Levitation updraft chime!
    if (levitate) {
      const lift = this.ctx.createOscillator();
      const liftGain = this.ctx.createGain();
      lift.type = 'sine';
      lift.frequency.setValueAtTime(360, now);
      lift.frequency.exponentialRampToValueAtTime(940, now + 0.19);
      liftGain.gain.setValueAtTime(0.09, now);
      liftGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.21);
      lift.connect(liftGain);
      this.connectOut(liftGain, pan, 0.4);
      lift.start(now);
      lift.stop(now + 0.22);
    }
  }

  /**
   * Mage Spell [E]: 3 Homing Astral Orbs cascading cosmic bell volley with vibrato.
   */
  public playMageAstralOrbs(empowered = false, pan = 0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const prof = getMageSpellProfile('orbs', empowered);
    const now = this.ctx.currentTime;

    this.playNoiseBurst(
      prof.noiseDur,
      this.jitter(prof.noiseHz, 0.07),
      2.4,
      0.24,
      'bandpass',
      3100,
      pan,
      prof.reverbSend
    );

    prof.chordHz.forEach((hz, idx) => {
      if (!this.ctx) return;
      const t0 = now + idx * 0.042;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      const base = this.jitter(hz, 0.025);
      osc.frequency.setValueAtTime(base, t0);
      osc.frequency.exponentialRampToValueAtTime(base * prof.sweepRatio, t0 + prof.duration);

      lfo.type = 'sine';
      lfo.frequency.value = 12 + idx * 3;
      lfoGain.gain.value = 18;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(empowered ? 0.13 : 0.11, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + prof.duration);

      osc.connect(gain);
      this.connectOut(gain, pan + (idx - 1) * 0.15, prof.reverbSend);
      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + prof.duration + 0.02);
      lfo.stop(t0 + prof.duration + 0.02);
    });
  }

  /**
   * Mage Spell [↓ + E]: Arcane Soul Nova — gravity sub-bass drop + shattering astral crystal chord.
   */
  public playMageNova(empowered = false, pan = 0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const prof = getMageSpellProfile('nova', empowered);
    const now = this.ctx.currentTime;

    // Deep sub-bass gravity shockwave
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(prof.subStartHz, now);
    sub.frequency.exponentialRampToValueAtTime(prof.subEndHz, now + 0.36);
    subGain.gain.setValueAtTime(0.38, now);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);
    sub.connect(subGain);
    this.connectOut(subGain, pan, 0.3);
    sub.start(now);
    sub.stop(now + 0.4);

    // Wide astral roar + crystalline burst
    this.playNoiseBurst(prof.noiseDur, 1450, 1.0, 0.38, 'bandpass', 420, pan, prof.reverbSend);
    this.playNoiseBurst(0.18, 3600, 1.8, 0.2, 'highpass', 1800, pan, prof.reverbSend, 0.02);

    // Radiant shimmering cathedral Soul chord
    prof.chordHz.forEach((hz, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const t0 = now + idx * 0.015;
      osc.frequency.setValueAtTime(hz, t0);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.18, t0 + prof.duration);
      gain.gain.setValueAtTime(empowered ? 0.11 : 0.09, t0);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + prof.duration);
      osc.connect(gain);
      this.connectOut(gain, pan, prof.reverbSend);
      osc.start(t0);
      osc.stop(t0 + prof.duration + 0.03);
    });
  }

  /**
   * Mage Dash: Ethereal Astral Phase-Blink warp.
   */
  public playMageBlink(pan = 0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const prof = getMageSpellProfile('blink', false);
    const now = this.ctx.currentTime;

    this.playNoiseBurst(prof.noiseDur, 2800, 2.2, 0.22, 'bandpass', 950, pan, prof.reverbSend);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(780, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(1140, now + 0.17);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
    osc.connect(gain);
    this.connectOut(gain, pan, prof.reverbSend);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playBowShot(empowered = false): void {
    this.playNoiseBurst(
      empowered ? 0.16 : 0.095,
      this.jitter(empowered ? 2450 : 3100, 0.08),
      2.2,
      empowered ? 0.34 : 0.24,
      'bandpass',
      empowered ? 1400 : 1850,
      0,
      0.18
    );
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.jitter(empowered ? 310 : 250, 0.06), now);
    osc.frequency.exponentialRampToValueAtTime(empowered ? 680 : 125, now + (empowered ? 0.14 : 0.085));
    gain.gain.setValueAtTime(empowered ? 0.22 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (empowered ? 0.16 : 0.095));
    osc.connect(gain);
    this.connectOut(gain, 0, 0.16);
    osc.start(now);
    osc.stop(now + (empowered ? 0.17 : 0.1));

    if (empowered) {
      const shimmer = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(880, now);
      shimmer.frequency.exponentialRampToValueAtTime(1480, now + 0.14);
      sGain.gain.setValueAtTime(0.11, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      shimmer.connect(sGain);
      this.connectOut(sGain, 0, 0.3);
      shimmer.start(now);
      shimmer.stop(now + 0.16);
    }
  }

  public playArcaneCast(heavy = false): void {
    if (heavy) this.playMageAstralOrbs(true);
    else this.playMageBolt({ pureTier: false });
  }

  public playGrassSlice(): void {
    this.playNoiseBurst(0.06, this.jitter(2800, 0.12), 2.2, 0.12, 'highpass', 1900, 0, 0.08);
  }

  public playHit(heavy = false, pan = 0): void {
    this.playNoiseBurst(
      heavy ? 0.16 : 0.095,
      heavy ? 620 : 1220,
      1.3,
      heavy ? 0.5 : 0.34,
      'lowpass',
      heavy ? 240 : 480,
      pan,
      heavy ? 0.25 : 0.14
    );
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.jitter(heavy ? 185 : 265), now);
    osc.frequency.exponentialRampToValueAtTime(52, now + (heavy ? 0.16 : 0.09));
    gain.gain.setValueAtTime(heavy ? 0.28 : 0.21, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.16 : 0.095));
    osc.connect(gain);
    this.connectOut(gain, pan, heavy ? 0.22 : 0.1);
    osc.start(now);
    osc.stop(now + 0.17);

    if (heavy) {
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(125, now);
      sub.frequency.exponentialRampToValueAtTime(38, now + 0.19);
      subGain.gain.setValueAtTime(0.34, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      sub.connect(subGain);
      this.connectOut(subGain, pan, 0.2);
      sub.start(now);
      sub.stop(now + 0.21);
    }
  }

  /**
   * Procedural formant insect/hollow creature cries (aggro telegraph, hurt chirp, death cry).
   */
  public playEnemyCry(kind: EnemyKind, event: EnemyCryEvent, pan = 0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Gentle anti-spam throttle for rapid multi-enemy hurt chirps (never throttle deaths)
    if (event !== 'death' && now - this.lastCryAt < 0.065) return;
    this.lastCryAt = now;

    const p = getEnemyCryProfile(kind, event);
    const dur = p.duration;

    // Glottal carrier oscillator with vocal pitch inflection
    const osc = this.ctx.createOscillator();
    osc.type = p.wave;
    const startF = this.jitter(p.startFreq, 0.07);
    const peakF = this.jitter(p.peakFreq, 0.07);
    const endF = this.jitter(p.endFreq, 0.07);
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, peakF), now + dur * 0.34);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endF), now + dur);

    // Chittering insect FM vibrato
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = this.jitter(p.vibratoHz, 0.1);
    lfoGain.gain.value = p.vibratoDepth;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    // Dual parallel resonant vocal formant filters (vowel-like insect timbre)
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(this.jitter(p.formant1, 0.06), now);
    f1.frequency.exponentialRampToValueAtTime(Math.max(120, p.formant1 * (event === 'death' ? 0.68 : 1.15)), now + dur);
    f1.Q.value = p.formantQ;

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(this.jitter(p.formant2, 0.06), now);
    f2.Q.value = p.formantQ * 1.15;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0008, now);
    env.gain.linearRampToValueAtTime(p.volume, now + Math.min(0.025, dur * 0.16));
    env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(env);
    f2.connect(env);
    this.connectOut(env, pan, p.reverbSend);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.02);
    lfo.stop(now + dur + 0.02);

    // Breathy chitter hiss on aggro/death + armored visor resonance for Guards/Sentries
    if (event === 'aggro' || event === 'death') {
      this.playNoiseBurst(
        dur * 0.65,
        p.formant2,
        3.2,
        p.volume * 0.35,
        'bandpass',
        p.formant1,
        pan,
        p.reverbSend * 0.8
      );
    }
    if (p.metallicRing && event === 'aggro') {
      const ring = this.ctx.createOscillator();
      const rGain = this.ctx.createGain();
      ring.type = 'triangle';
      ring.frequency.setValueAtTime(this.jitter(1120, 0.05), now);
      ring.frequency.exponentialRampToValueAtTime(760, now + 0.12);
      rGain.gain.setValueAtTime(0.045, now);
      rGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
      ring.connect(rGain);
      this.connectOut(rGain, pan, 0.35);
      ring.start(now);
      ring.stop(now + 0.14);
    }
  }

  /**
   * Iconic Hallownest Boss vocal cries (False Knight bellow, Hornet fierce cry, Soul Master echoing chant).
   */
  public playBossCry(boss: BossCryKind, event: 'intro' | 'attack' | 'stagger' | 'defeat', pan = 0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    if (boss === 'hornet') {
      // Crisp nimble high-formant warrior shout ("Shaw!"-inspired)
      const dur = event === 'intro' ? 0.34 : event === 'defeat' ? 0.42 : 0.22;
      const osc = this.ctx.createOscillator();
      const f1 = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(event === 'defeat' ? 780 : 690, now);
      osc.frequency.exponentialRampToValueAtTime(event === 'defeat' ? 420 : 1080, now + dur * 0.35);
      osc.frequency.exponentialRampToValueAtTime(event === 'defeat' ? 290 : 590, now + dur);

      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(1650, now);
      f1.frequency.exponentialRampToValueAtTime(2250, now + dur * 0.4);
      f1.Q.value = 3.2;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      osc.connect(f1);
      f1.connect(gain);
      this.connectOut(gain, pan, 0.45);
      osc.start(now);
      osc.stop(now + dur + 0.02);
      this.playNoiseBurst(0.11, 2900, 2.5, 0.14, 'bandpass', 1800, pan, 0.35);
      return;
    }

    if (boss === 'soul_master') {
      // Eerie detuned phantom cathedral groan/chant
      const dur = event === 'intro' ? 0.62 : event === 'defeat' ? 0.72 : 0.34;
      const freqs = event === 'defeat' ? [340, 349] : [255, 263];
      for (const base of freqs) {
        const osc = this.ctx.createOscillator();
        const f = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(
          event === 'defeat' ? base * 0.48 : base * 1.42,
          now + dur * 0.45
        );
        osc.frequency.exponentialRampToValueAtTime(base * 0.78, now + dur);

        f.type = 'bandpass';
        f.frequency.setValueAtTime(720, now);
        f.frequency.exponentialRampToValueAtTime(1180, now + dur * 0.5);
        f.Q.value = 3.6;

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

        osc.connect(f);
        f.connect(gain);
        this.connectOut(gain, pan, 0.65);
        osc.start(now);
        osc.stop(now + dur + 0.04);
      }
      return;
    }

    // False Knight: booming hollow armored bellow (or tiny exposed Maggot squeak on stagger/defeat!)
    if (event === 'stagger' || event === 'defeat') {
      const dur = event === 'defeat' ? 0.45 : 0.28;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(310, now + dur);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(gain);
      this.connectOut(gain, pan, 0.35);
      osc.start(now);
      osc.stop(now + dur + 0.02);
      return;
    }

    const dur = event === 'intro' ? 0.52 : 0.3;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + dur);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(380, now);
    filter.Q.value = 2.8;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(filter);
    filter.connect(gain);
    this.connectOut(gain, pan, 0.48);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  public playArmorClang(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [this.jitter(520, 0.05), this.jitter(1190, 0.06)];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 0.14);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      this.connectOut(gain, 0, 0.25);
      osc.start(now);
      osc.stop(now + 0.16);
    }
  }

  public playPogoTink(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.jitter(1480, 0.06), now);
    osc.frequency.exponentialRampToValueAtTime(2150, now + 0.07);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    this.connectOut(gain, 0, 0.22);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playJump(doubleJump = false): void {
    if (doubleJump) {
      this.playNoiseBurst(0.14, this.jitter(1900, 0.08), 1.4, 0.24, 'bandpass', 1200, 0, 0.24);
    }
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = doubleJump ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(this.jitter(doubleJump ? 390 : 215), now);
    osc.frequency.exponentialRampToValueAtTime(doubleJump ? 780 : 430, now + 0.12);
    gain.gain.setValueAtTime(doubleJump ? 0.17 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    this.connectOut(gain, 0, doubleJump ? 0.24 : 0.1);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playLand(heavy = false, surface: FootstepSurface = 'stone'): void {
    const isWet = surface === 'wet';
    const isMoss = surface === 'moss';
    this.playNoiseBurst(
      heavy ? 0.13 : 0.065,
      isMoss ? 210 : isWet ? 1450 : heavy ? 240 : 340,
      isWet ? 1.8 : 0.9,
      heavy ? 0.34 : 0.18,
      isWet ? 'bandpass' : 'lowpass',
      isWet ? 620 : 120,
      0,
      isMoss ? 0.08 : 0.22
    );
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (heavy || surface === 'bridge') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(surface === 'bridge' ? 165 : 102, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.14 : 0.08));
      gain.gain.setValueAtTime(heavy ? 0.25 : 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.15 : 0.09));
      osc.connect(gain);
      this.connectOut(gain, 0, 0.22);
      osc.start(now);
      osc.stop(now + 0.16);
    }
    if (isWet) {
      // Rain-puddle splash droplets on landing in City of Tears
      const drop = this.ctx.createOscillator();
      const dGain = this.ctx.createGain();
      drop.type = 'sine';
      drop.frequency.setValueAtTime(this.jitter(940, 0.12), now + 0.015);
      drop.frequency.exponentialRampToValueAtTime(1750, now + 0.075);
      dGain.gain.setValueAtTime(heavy ? 0.09 : 0.055, now + 0.015);
      dGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);
      drop.connect(dGain);
      this.connectOut(dGain, 0, 0.34);
      drop.start(now + 0.015);
      drop.stop(now + 0.09);
    }
  }

  /**
   * Biome-aware alternating footsteps:
   * - stone: crisp chitin-heel click + low stone thud + subtle cavern echo
   * - moss: soft cushioned foliage rustle + muffled earth thump
   * - wet (City of Tears): crisp stone tap + sparkling rainwater puddle splash
   * - bridge: hollow resonant wrought-iron/stone deck knock
   */
  public playFootstep(surface: FootstepSurface | boolean = 'stone', pan = 0, scale = 1): void {
    const resolved: FootstepSurface =
      typeof surface === 'boolean' ? (surface ? 'moss' : 'stone') : surface;
    if (!this.ctx || !this.masterGain || this.muted) return;

    const now = this.ctx.currentTime;
    this.stepAlt = 1 - this.stepAlt;
    const altPitch = this.stepAlt === 0 ? 0.94 : 1.07;
    const v = Math.max(0.2, Math.min(1, scale));

    if (resolved === 'moss') {
      // Soft mossy earth cushion + tiny leaf rustle
      this.playNoiseBurst(0.05, this.jitter(520 * altPitch, 0.14), 1.3, 0.085 * v, 'bandpass', 260, pan, 0.08);
      const thud = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(105 * altPitch, now);
      thud.frequency.exponentialRampToValueAtTime(52, now + 0.042);
      g.gain.setValueAtTime(0.055 * v, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.046);
      thud.connect(g);
      this.connectOut(g, pan, 0.05);
      thud.start(now);
      thud.stop(now + 0.05);
      return;
    }

    if (resolved === 'wet') {
      // Wet City of Tears stone tap + splash + micro droplet blip
      this.playNoiseBurst(0.042, this.jitter(1750 * altPitch, 0.14), 2.1, 0.11 * v, 'bandpass', 3200, pan, 0.34);
      const tap = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      tap.type = 'triangle';
      tap.frequency.setValueAtTime(210 * altPitch, now);
      tap.frequency.exponentialRampToValueAtTime(88, now + 0.032);
      tg.gain.setValueAtTime(0.065 * v, now);
      tg.gain.exponentialRampToValueAtTime(0.0008, now + 0.036);
      tap.connect(tg);
      this.connectOut(tg, pan, 0.24);
      tap.start(now);
      tap.stop(now + 0.04);

      const drop = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      drop.type = 'sine';
      drop.frequency.setValueAtTime(this.jitter(1150 * altPitch, 0.12), now + 0.012);
      drop.frequency.exponentialRampToValueAtTime(1920, now + 0.052);
      dg.gain.setValueAtTime(0.038 * v, now + 0.012);
      dg.gain.exponentialRampToValueAtTime(0.0008, now + 0.056);
      drop.connect(dg);
      this.connectOut(dg, pan, 0.36);
      drop.start(now + 0.012);
      drop.stop(now + 0.06);
      return;
    }

    if (resolved === 'bridge') {
      // Hollow resonant iron-truss bridge knock
      this.playNoiseBurst(0.036, this.jitter(1150 * altPitch, 0.12), 2.4, 0.09 * v, 'bandpass', 580, pan, 0.28);
      const knock = this.ctx.createOscillator();
      const kg = this.ctx.createGain();
      knock.type = 'triangle';
      knock.frequency.setValueAtTime(325 * altPitch, now);
      knock.frequency.exponentialRampToValueAtTime(145, now + 0.055);
      kg.gain.setValueAtTime(0.08 * v, now);
      kg.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
      knock.connect(kg);
      this.connectOut(kg, pan, 0.3);
      knock.start(now);
      knock.stop(now + 0.065);
      return;
    }

    // Default: Hallownest chiseled stone footstep (crisp heel click + stone resonance)
    this.playNoiseBurst(0.03, this.jitter(1550 * altPitch, 0.14), 2.2, 0.095 * v, 'bandpass', 720, pan, 0.24);
    const heel = this.ctx.createOscillator();
    const hg = this.ctx.createGain();
    heel.type = 'sine';
    heel.frequency.setValueAtTime(165 * altPitch, now);
    heel.frequency.exponentialRampToValueAtTime(68, now + 0.038);
    hg.gain.setValueAtTime(0.068 * v, now);
    hg.gain.exponentialRampToValueAtTime(0.0008, now + 0.042);
    heel.connect(hg);
    this.connectOut(hg, pan, 0.22);
    heel.start(now);
    heel.stop(now + 0.046);
  }

  public playCapeTurn(): void {
    this.playNoiseBurst(0.085, this.jitter(640, 0.15), 1.2, 0.11, 'bandpass', 420, 0, 0.12);
  }

  public playWallClang(): void {
    this.playNoiseBurst(0.07, this.jitter(2600, 0.1), 2.4, 0.2, 'highpass', 1800, 0, 0.22);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.jitter(1680, 0.07), now);
    osc.frequency.exponentialRampToValueAtTime(960, now + 0.08);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    this.connectOut(gain, 0, 0.28);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playDash(): void {
    this.playNoiseBurst(0.16, 980, 1.1, 0.36, 'bandpass', 460, 0, 0.22);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.14);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    this.connectOut(gain, 0, 0.18);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playSpellCast(): void {
    this.playNoiseBurst(0.22, 1300, 1.5, 0.32, 'bandpass', 580, 0, 0.36);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.25);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    this.connectOut(gain, 0, 0.38);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playDiveShatter(): void {
    this.playBossSlam();
    this.playNoiseBurst(0.28, 1200, 1.0, 0.38, 'bandpass', 420, 0, 0.42);
  }

  public playHornetNeedle(): void {
    this.playNoiseBurst(0.15, 2400, 2.2, 0.28, 'bandpass', 1400, 0, 0.28);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.16);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    this.connectOut(gain, 0, 0.3);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playFocusHeal(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.045 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.35);
      osc.connect(gain);
      this.connectOut(gain, 0, 0.44);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.38);
    });
  }

  public playHurt(): void {
    this.playNoiseBurst(0.22, 420, 0.9, 0.45, 'lowpass', 160, 0, 0.24);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.24);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    this.connectOut(gain, 0, 0.22);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playGeoPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.jitter(1680, 0.1), now);
    osc.frequency.exponentialRampToValueAtTime(2380, now + 0.06);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    this.connectOut(gain, 0, 0.24);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playBossSlam(): void {
    this.playNoiseBurst(0.32, 180, 0.7, 0.6, 'lowpass', 75, 0, 0.36);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    this.connectOut(gain, 0, 0.32);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [293.66, 369.99, 440.0, 587.33, 739.99];
    chord.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.linearRampToValueAtTime(0.16, now + idx * 0.09 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 1.1);
      osc.connect(gain);
      this.connectOut(gain, 0, 0.52);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 1.15);
    });
  }

  /**
   * Quarry-Hauler NPC heave grunt + heavy stone scrape as a boulder is shoved down the ramp.
   */
  public playBoulderPush(pan = 0): void {
    this.playNoiseBurst(0.24, this.jitter(360, 0.1), 1.4, 0.24, 'bandpass', 180, pan, 0.34);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.jitter(148, 0.08), now);
    osc.frequency.exponentialRampToValueAtTime(104, now + 0.19);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.Q.value = 3.1;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.connect(filter);
    filter.connect(gain);
    this.connectOut(gain, pan, 0.32);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  /**
   * Low cavern thud & rolling basalt rumble when a boulder lands on a ramp or ledge.
   */
  public playBoulderRumble(pan = 0, intensity = 0.7): void {
    const vol = Math.max(0.05, Math.min(1, intensity));
    this.playNoiseBurst(0.18, this.jitter(195, 0.12), 0.95, 0.28 * vol, 'lowpass', 90, pan, 0.3);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.jitter(92, 0.08), now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    gain.gain.setValueAtTime(0.24 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    this.connectOut(gain, pan, 0.28);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  /**
   * Dramatic rock fracture crunch + cascading stone shards when a boulder shatters.
   */
  public playBoulderShatter(pan = 0, intensity = 0.85): void {
    const vol = Math.max(0.1, Math.min(1, intensity));
    this.playNoiseBurst(0.28, this.jitter(440, 0.12), 0.85, 0.44 * vol, 'lowpass', 120, pan, 0.4);
    this.playNoiseBurst(0.16, this.jitter(1480, 0.15), 2.2, 0.2 * vol, 'bandpass', 640, pan, 0.32);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.jitter(110, 0.08), now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.25);
    gain.gain.setValueAtTime(0.32 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    osc.connect(gain);
    this.connectOut(gain, pan, 0.36);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  /**
   * Subtle crystalline chime notifying the player their class Ultimate is charged and ready.
   */
  public playUltimateReady(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880.0, 1174.66];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
      osc.connect(gain);
      this.connectOut(gain, 0, 0.42);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  /**
   * Knight Ultimate — Cri des Abysses: deep Void sub-roar + cathedral howling formant choir.
   */
  public playUltimateVoidShriek(pan = 0): void {
    this.playNoiseBurst(0.55, 620, 1.3, 0.36, 'bandpass', 220, pan, 0.58);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Abyssal sub-bass drop
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.65);
    subGain.gain.setValueAtTime(0.36, now);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.68);
    sub.connect(subGain);
    this.connectOut(subGain, pan, 0.45);
    sub.start(now);
    sub.stop(now + 0.7);

    // Detuned wailing shade choir formants
    for (const base of [246, 253, 370]) {
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.22);
      osc.frequency.exponentialRampToValueAtTime(base * 0.64, now + 0.82);
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(920, now);
      filt.frequency.exponentialRampToValueAtTime(1750, now + 0.24);
      filt.frequency.exponentialRampToValueAtTime(640, now + 0.82);
      filt.Q.value = 3.4;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.84);
      osc.connect(filt);
      filt.connect(gain);
      this.connectOut(gain, pan, 0.68);
      osc.start(now);
      osc.stop(now + 0.86);
    }
  }

  /**
   * Archer Ultimate — Pluie de Soie Écarlate: taut silk harp flourish + soaring wing sweep.
   */
  public playUltimateSilkBarrage(pan = 0): void {
    this.playNoiseBurst(0.28, 2200, 1.8, 0.24, 'bandpass', 1100, pan, 0.44);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const arp = [440, 554.37, 659.25, 880, 1108.73];
    arp.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.036;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.03, t + 0.22);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.32);
      osc.connect(gain);
      this.connectOut(gain, pan, 0.48);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  /**
   * Mage Ultimate — Singularité Astrale: resonant celestial chord & gravitational hum.
   */
  public playUltimateAstralCast(pan = 0): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [196, 293.66, 440, 587.33, 880];
    chord.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      const t = now + idx * 0.04;
      osc.frequency.setValueAtTime(f * 0.96, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.04, t + 0.65);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(idx < 2 ? 0.14 : 0.09, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.92);
      osc.connect(gain);
      this.connectOut(gain, pan, 0.65);
      osc.start(t);
      osc.stop(t + 0.96);
    });
  }

  /**
   * Mage Ultimate Finale — Celestial Supernova shatter bell detonation.
   */
  public playUltimateAstralDetonate(pan = 0): void {
    this.playNoiseBurst(0.36, 980, 1.1, 0.36, 'lowpass', 240, pan, 0.56);
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bells = [146.83, 587.33, 1174.66, 1760];
    bells.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 48 : f * 0.985, now + 0.72);
      gain.gain.setValueAtTime(idx === 0 ? 0.34 : 0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.78);
      osc.connect(gain);
      this.connectOut(gain, pan, 0.64);
      osc.start(now);
      osc.stop(now + 0.8);
    });
  }
}

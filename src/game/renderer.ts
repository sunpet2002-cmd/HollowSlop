import {
  drawHandInkedArcherBody,
  drawHandInkedKnightBody,
  drawHandInkedMageBody,
  drawHandInkedNpcs,
} from './characterArt';
import {
  drawEnemyCreature,
  drawFalseKnightBoss,
  drawHornetBoss,
  drawShadeSpirit,
  drawSoulMasterBoss,
} from './enemyArt';
import { PHYSICS } from './physics';
import type {
  ActiveUltimate,
  ArrowProjectile,
  BenchProp,
  BoulderPusherNpc,
  BoulderRamp,
  EnemyEntity,
  FallingDebris,
  FalseKnightBoss,
  GeoCoin,
  GeoDeposit,
  GrassBlade,
  HangingLantern,
  HornetBoss,
  NpcEntity,
  Particle,
  Platform,
  PlayerState,
  RelicPickup,
  RollingBoulder,
  ShadeEntity,
  Shockwave,
  SoulMasterBoss,
  SoulTotem,
  SpellProjectile,
  SpikeHazard,
  SplatterMark,
  VfxEffect,
} from './types';
import {
  drawBoulderPusherNpc,
  drawBoulderRamps,
  drawBoulderShaftBackdrop,
  drawBoulderShaftEntranceTrim,
  drawCityRain,
  drawForegroundFraming,
  drawGothicParallax,
  drawOrnateBench,
  drawOrnateGeoCoin,
  drawOrnateGeoDeposit,
  drawOrnateGrass,
  drawOrnateLantern,
  drawOrnateRelic,
  drawOrnateSoulTotem,
  drawOrnateSpikesAndAcid,
  drawRollingBoulder,
  drawSculptedPlatforms,
} from './worldArt';
import { drawActiveUltimate, drawUltimateChargeAura } from './ultimateArt';

export interface RenderSceneState {
  time: number;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  shakeRot: number;
  camZoom: number;
  screenFlashAlpha: number;
  screenFlashColor: string;
  viewW: number;
  viewH: number;
  worldWidth: number;
  worldHeight: number;
  isTitle: boolean;
  biome: 'dirtmouth' | 'crossroads' | 'greenpath' | 'city_of_tears';
  platforms: Platform[];
  boulderRamps: BoulderRamp[];
  boulderPushers: BoulderPusherNpc[];
  boulders: RollingBoulder[];
  bossGateClosed: boolean;
  bossGateRect: Platform;
  eastSealClosed: boolean;
  eastSealRect: Platform;
  hornetGateClosed: boolean;
  hornetGateRect: Platform;
  citySealClosed: boolean;
  citySealRect: Platform;
  soulMasterGateClosed: boolean;
  soulMasterGateRect: Platform;
  spikes: SpikeHazard[];
  grass: GrassBlade[];
  npcs: NpcEntity[];
  benches: BenchProp[];
  soulTotems: SoulTotem[];
  geoDeposits: GeoDeposit[];
  relics: RelicPickup[];
  lanterns: HangingLantern[];
  enemies: EnemyEntity[];
  boss: FalseKnightBoss;
  hornet: HornetBoss;
  soulMaster: SoulMasterBoss;
  shade: ShadeEntity;
  player: PlayerState;
  player2: PlayerState | null;
  coopActive: boolean;
  arrows: ArrowProjectile[];
  spells: SpellProjectile[];
  ultimates: ActiveUltimate[];
  shockwaves: Shockwave[];
  debris: FallingDebris[];
  coins: GeoCoin[];
  splatters: SplatterMark[];
  particles: Particle[];
  vfxEffects: VfxEffect[];
  ambientSpores: Array<{ x: number; y: number; r: number; speed: number; phase: number; depth: number }>;
}

const BACKDROP_URL = '/src/assets/images/hallownest_cavern_backdrop_1797223142669.jpg';

function createGlowSprite(inner: string, mid: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const g = c.getContext('2d');
  if (!g) return null;
  const grad = g.createRadialGradient(80, 80, 4, 80, 80, 78);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.4, mid);
  grad.addColorStop(1, 'rgba(10, 16, 28, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 160, 160);
  return c;
}

export class HallownestRenderer {
  private backdropImg: HTMLImageElement | null = null;
  private backdropReady = false;

  private backdropCache: HTMLCanvasElement | null = null;
  private backdropCacheKey = '';
  private vignetteCache: HTMLCanvasElement | null = null;
  private vignetteCacheKey = '';
  private paleGlowSprite: HTMLCanvasElement | null = null;
  private amberGlowSprite: HTMLCanvasElement | null = null;
  private emeraldGlowSprite: HTMLCanvasElement | null = null;
  private whiteGlowSprite: HTMLCanvasElement | null = null;

  constructor() {
    this.paleGlowSprite = createGlowSprite('rgba(196, 232, 255, 0.34)', 'rgba(116, 168, 214, 0.12)');
    this.amberGlowSprite = createGlowSprite('rgba(255, 224, 172, 0.36)', 'rgba(218, 172, 114, 0.14)');
    this.emeraldGlowSprite = createGlowSprite('rgba(130, 240, 186, 0.34)', 'rgba(54, 152, 108, 0.14)');
    this.whiteGlowSprite = createGlowSprite('rgba(240, 248, 255, 0.45)', 'rgba(175, 214, 248, 0.16)');

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        this.backdropReady = true;
        this.backdropCacheKey = '';
      };
      img.src = BACKDROP_URL;
      this.backdropImg = img;
    }
  }

  public render(ctx: CanvasRenderingContext2D, state: RenderSceneState): void {
    const { viewW, viewH, time } = state;

    ctx.save();

    // 1. Pre-baked painterly gothic cavern backdrop + biome atmospheric tint
    this.drawCachedBackdrop(ctx, state);

    // 2. Multi-layer gothic parallax architecture (Dirtmouth, Crossroads, Greenpath, City of Tears)
    drawGothicParallax(ctx, viewW, viewH, state.camX, time, state.biome);

    // 3. Far ambient soft-glow spores & City of Tears background rain
    this.drawAmbientSpores(ctx, state, 0);
    if (state.biome === 'city_of_tears') {
      drawCityRain(ctx, viewW, viewH, state.camX, time, 0);
    }

    // === WORLD SPACE TRANSFORM (with micro-zoom & impact rotation) ===
    ctx.save();
    const zoom = Math.max(0.82, Math.min(1.08, state.camZoom));
    if (Math.abs(zoom - 1) > 0.0005 || Math.abs(state.shakeRot) > 0.0002) {
      ctx.translate(viewW * 0.5, viewH * 0.5);
      if (Math.abs(state.shakeRot) > 0.0002) ctx.rotate(state.shakeRot);
      if (Math.abs(zoom - 1) > 0.0005) ctx.scale(zoom, zoom);
      ctx.translate(-viewW * 0.5, -viewH * 0.5);
    }
    ctx.translate(
      Math.round(-state.camX + state.shakeX),
      Math.round(-state.camY + state.shakeY)
    );

    // 4. Hanging wrought-iron Lumafly lanterns
    this.drawLanterns(ctx, state.lanterns, time, state.camX, viewW);

    // 5. Hand-inked benches, NPCs, carved Soul Totem statues, Geo crystal deposits, relics
    this.drawBenches(ctx, state.benches, time, state.player.restingBenchId, state.camX, viewW);
    drawHandInkedNpcs(
      ctx,
      state.npcs,
      time,
      state.camX,
      viewW,
      (x, y, r, a) => this.drawGlowSprite(ctx, this.amberGlowSprite, x, y, r, a),
      (x, y, r, a) => this.drawGlowSprite(ctx, this.whiteGlowSprite, x, y, r, a)
    );
    this.drawSoulTotems(ctx, state.soulTotems, time, state.camX, viewW);
    this.drawGeoDeposits(ctx, state.geoDeposits, time, state.camX, viewW);
    this.drawRelics(ctx, state.relics, time, state.camX, viewW);

    // 6. Quarry Gatehouse monument, sculpted platforms, sloped quarry ramps, mossy ledges, City flagstones & gates
    drawBoulderShaftBackdrop(ctx, state.boulderRamps, state.camX, state.camY, viewW, viewH, time);
    drawSculptedPlatforms(ctx, state.platforms, state.camX, viewW, time);
    drawBoulderRamps(ctx, state.boulderRamps, state.camX, state.camY, viewW, viewH);
    drawBoulderShaftEntranceTrim(ctx, state.camX, state.camY, viewW, viewH, time);
    if (state.bossGateClosed) this.drawBossGate(ctx, state.bossGateRect, false);
    if (state.eastSealClosed) this.drawBossGate(ctx, state.eastSealRect, true);
    if (state.hornetGateClosed) this.drawBossGate(ctx, state.hornetGateRect, false);
    if (state.citySealClosed) this.drawBossGate(ctx, state.citySealRect, true);
    if (state.soulMasterGateClosed) this.drawBossGate(ctx, state.soulMasterGateRect, false);

    // 7. Ground-hugging organic ichor splatters (zero floating ovals)
    this.drawSplatters(ctx, state.splatters, state.camX, viewW);

    // 8. Hand-inked reactive swaying grass & moss tufts
    drawOrnateGrass(ctx, state.grass, state.camX, viewW);

    // 9. Hand-inked 2-layer wrought-iron spikes & luminous Greenpath acid pools
    drawOrnateSpikesAndAcid(ctx, state.spikes, time, state.camX, viewW);

    // 10. Fossilized Geo shards, Quarry-Hauler boulder pushers, rolling basalt boulders & ceiling debris
    this.drawGeoCoins(ctx, state.coins, time, state.camX, viewW);
    for (let i = 0; i < state.boulderPushers.length; i++) {
      const bp = state.boulderPushers[i];
      if (bp.x < state.camX - 180 || bp.x > state.camX + viewW + 180) continue;
      if (bp.y < state.camY - 180 || bp.y > state.camY + viewH + 180) continue;
      drawBoulderPusherNpc(ctx, bp, time);
    }
    for (let i = 0; i < state.boulders.length; i++) {
      const b = state.boulders[i];
      if (!b.active) continue;
      if (b.x + b.radius < state.camX - 80 || b.x - b.radius > state.camX + viewW + 80) continue;
      if (b.y + b.radius < state.camY - 80 || b.y - b.radius > state.camY + viewH + 80) continue;
      drawRollingBoulder(ctx, b, time);
    }
    this.drawDebris(ctx, state.debris);

    // 11. Hand-inked enemies, Shade, False Knight, Hornet, and Soul Master
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (!e.alive && e.koTimer <= 0) continue;
      if (e.x + e.w < state.camX - 140 || e.x > state.camX + viewW + 140) continue;
      drawEnemyCreature(ctx, e, time);
    }

    if (state.shade.active) {
      drawShadeSpirit(ctx, state.shade, time);
    }
    if (state.boss.active) {
      drawFalseKnightBoss(ctx, state.boss, time, (x, y, r, a) =>
        this.drawGlowSprite(ctx, this.amberGlowSprite, x, y, r, a)
      );
    }
    if (state.hornet.active) {
      drawHornetBoss(ctx, state.hornet, time, (x, y, r, a) =>
        this.drawGlowSprite(ctx, this.whiteGlowSprite, x, y, r, a)
      );
    }
    if (state.soulMaster.active) {
      drawSoulMasterBoss(ctx, state.soulMaster, time, (x, y, r, a) =>
        this.drawGlowSprite(ctx, this.paleGlowSprite, x, y, r, a)
      );
    }

    // 12. Shockwaves, Vengeful Spirit spells, Archer silk/arcane arrows & Active Class Ultimates
    this.drawShockwaves(ctx, state.shockwaves, time);
    this.drawSpells(ctx, state.spells, time);
    for (let i = 0; i < state.ultimates.length; i++) {
      drawActiveUltimate(ctx, state.ultimates[i], time);
    }
    this.drawArrows(ctx, state.arrows, time);

    // 13. Heroes: P2 (in co-op) + P1 (Knight, Archer, or Mage) with Ultimate charge auras & Verlet cloaks
    if (state.player2) {
      drawUltimateChargeAura(ctx, state.player2, time);
      this.drawPlayer(ctx, state.player2, time, state.coopActive);
    }
    drawUltimateChargeAura(ctx, state.player, time);
    this.drawPlayer(ctx, state.player, time, state.coopActive);

    // 14. Stylized Vector Impact VFX & Pooled Shaped Particles
    this.drawVfxEffects(ctx, state.vfxEffects);
    this.drawParticles(ctx, state.particles);

    ctx.restore();
    // === END WORLD SPACE ===

    // 15. Near foreground gothic framing, foreground rain, soft spores & vignette
    drawForegroundFraming(ctx, viewW, viewH, state.camX, time, state.biome);
    this.drawAmbientSpores(ctx, state, 1);
    if (state.biome === 'city_of_tears') {
      drawCityRain(ctx, viewW, viewH, state.camX, time, 1);
    }
    this.drawCachedVignette(ctx, viewW, viewH, state.player.masks, state.isTitle, time);

    // 16. Subtle impact screen flash (hit / heal / boss stagger / damage)
    if (state.screenFlashAlpha > 0.004) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.45, state.screenFlashAlpha);
      ctx.fillStyle = state.screenFlashColor;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    ctx.restore();
  }

  private ensureBackdropCache(
    viewW: number,
    viewH: number,
    isTitle: boolean,
    biome: RenderSceneState['biome']
  ): void {
    const key = `${viewW}x${viewH}:${isTitle ? 1 : 0}:${biome}:${this.backdropReady ? 1 : 0}`;
    if (this.backdropCache && this.backdropCacheKey === key) return;
    if (typeof document === 'undefined') return;

    const c = this.backdropCache ?? document.createElement('canvas');
    c.width = viewW;
    c.height = viewH;
    const g = c.getContext('2d');
    if (!g) return;

    const bgGrad = g.createLinearGradient(0, 0, 0, viewH);
    if (biome === 'greenpath') {
      bgGrad.addColorStop(0, '#051210');
      bgGrad.addColorStop(0.55, '#0b221c');
      bgGrad.addColorStop(1, '#06120f');
    } else if (biome === 'city_of_tears') {
      bgGrad.addColorStop(0, '#050b18');
      bgGrad.addColorStop(0.5, '#0c1c36');
      bgGrad.addColorStop(1, '#060e1f');
    } else {
      bgGrad.addColorStop(0, '#050811');
      bgGrad.addColorStop(0.55, '#0b1220');
      bgGrad.addColorStop(1, '#070b14');
    }
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, viewW, viewH);

    if (this.backdropReady && this.backdropImg && this.backdropImg.naturalWidth > 0) {
      const img = this.backdropImg;
      const scale = Math.max(viewW / img.naturalWidth, viewH / img.naturalHeight);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const dx = (viewW - drawW) * 0.5;
      const dy = (viewH - drawH) * 0.5;
      g.save();
      g.globalAlpha = isTitle ? 0.68 : biome === 'city_of_tears' ? 0.34 : 0.44;
      g.drawImage(img, dx, dy, drawW, drawH);
      g.restore();

      const scrim = g.createLinearGradient(0, 0, 0, viewH);
      if (biome === 'greenpath') {
        scrim.addColorStop(0, 'rgba(6, 26, 20, 0.58)');
        scrim.addColorStop(0.55, 'rgba(10, 38, 30, 0.42)');
        scrim.addColorStop(1, 'rgba(5, 16, 13, 0.78)');
      } else if (biome === 'city_of_tears') {
        scrim.addColorStop(0, 'rgba(6, 16, 38, 0.68)');
        scrim.addColorStop(0.55, 'rgba(12, 29, 58, 0.52)');
        scrim.addColorStop(1, 'rgba(5, 11, 24, 0.84)');
      } else {
        scrim.addColorStop(0, isTitle ? 'rgba(5, 9, 18, 0.54)' : 'rgba(6, 10, 19, 0.46)');
        scrim.addColorStop(0.55, isTitle ? 'rgba(8, 14, 26, 0.24)' : 'rgba(9, 15, 28, 0.34)');
        scrim.addColorStop(1, 'rgba(5, 8, 16, 0.72)');
      }
      g.fillStyle = scrim;
      g.fillRect(0, 0, viewW, viewH);
    }

    this.backdropCache = c;
    this.backdropCacheKey = key;
  }

  private drawCachedBackdrop(ctx: CanvasRenderingContext2D, state: RenderSceneState): void {
    const { viewW, viewH, camX, isTitle, biome } = state;
    this.ensureBackdropCache(viewW, viewH, isTitle, biome);
    if (!this.backdropCache) {
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, viewW, viewH);
      return;
    }

    const shift = Math.round((camX * 0.12) % viewW);
    ctx.drawImage(this.backdropCache, -shift, 0);
    if (shift > 0) {
      ctx.drawImage(this.backdropCache, viewW - shift, 0);
    }
  }

  private drawAmbientSpores(
    ctx: CanvasRenderingContext2D,
    state: RenderSceneState,
    layer: 0 | 1
  ): void {
    const { ambientSpores, viewW, viewH, camX, time, biome } = state;
    const isGreen = biome === 'greenpath';
    const isCity = biome === 'city_of_tears';
    const glowSprite = isGreen ? this.emeraldGlowSprite : this.paleGlowSprite;

    ctx.save();
    for (let i = 0; i < ambientSpores.length; i++) {
      const s = ambientSpores[i];
      if ((layer === 0 && s.depth >= 0.7) || (layer === 1 && s.depth < 0.7)) continue;
      const parallax = layer === 0 ? 0.28 : 0.85;
      const sx =
        (((s.x - camX * parallax + Math.sin(time * 0.45 + s.phase) * 24) % (viewW + 80)) + viewW + 80) %
          (viewW + 80) -
        40;
      const sy = (((s.y - time * s.speed) % (viewH + 60)) + viewH + 60) % (viewH + 60) - 30;
      const pulse = 0.55 + 0.45 * Math.sin(time * 2.1 + s.phase * 2.3);
      const glowR = (isCity ? 6.5 : 8.5) + s.r * 3.1;

      // Soft feathered halo (zero flat circles!)
      this.drawGlowSprite(ctx, glowSprite, sx, sy, glowR, (layer === 0 ? 0.34 : 0.48) * pulse);

      // Pinpoint luminous diamond twinkle core
      const core = Math.max(0.85, Math.min(1.5, s.r * 0.52));
      ctx.globalAlpha = (layer === 0 ? 0.48 : 0.72) * pulse;
      ctx.fillStyle = isGreen ? '#dcffec' : isCity ? '#d4ecff' : '#eef6ff';
      ctx.beginPath();
      ctx.moveTo(sx, sy - core * 1.45);
      ctx.lineTo(sx + core, sy);
      ctx.lineTo(sx, sy + core * 1.45);
      ctx.lineTo(sx - core, sy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawGlowSprite(
    ctx: CanvasRenderingContext2D,
    sprite: HTMLCanvasElement | null,
    cx: number,
    cy: number,
    radius: number,
    alpha = 1
  ): void {
    if (!sprite) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.restore();
  }

  private drawLanterns(
    ctx: CanvasRenderingContext2D,
    lanterns: HangingLantern[],
    time: number,
    camX: number,
    viewW: number
  ): void {
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      if (l.x < camX - 240 || l.x > camX + viewW + 240) continue;

      const sway = Math.sin(time * 1.15 + l.phase) * 6;
      const bx = l.x + sway;
      const by = l.y + l.chainLength;
      const flicker = 0.94 + 0.06 * Math.sin(time * 5.2 + l.phase * 3);
      const sprite =
        l.warmth === 'amber'
          ? this.amberGlowSprite
          : l.warmth === 'emerald'
            ? this.emeraldGlowSprite
            : this.paleGlowSprite;

      this.drawGlowSprite(ctx, sprite, bx, by, l.radius * flicker, 0.96);
      drawOrnateLantern(ctx, l, bx, by, sway, time);
    }
  }

  private drawBossGate(ctx: CanvasRenderingContext2D, gate: Platform, isSeal: boolean): void {
    ctx.save();
    ctx.fillStyle = isSeal ? '#121928' : '#0b101a';
    ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
    ctx.strokeStyle = isSeal ? '#89aacf' : '#4e637f';
    ctx.lineWidth = 2;
    ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);

    for (let x = gate.x + 6; x < gate.x + gate.w; x += 10) {
      ctx.fillStyle = isSeal ? '#354c6b' : '#253348';
      ctx.fillRect(x, gate.y, 4, gate.h);
    }
    for (let y = gate.y + 32; y < gate.y + gate.h; y += 54) {
      ctx.fillStyle = isSeal ? '#5c7ea6' : '#334661';
      ctx.fillRect(gate.x - 2, y, gate.w + 4, 8);
    }

    if (isSeal) {
      const cx = gate.x + gate.w * 0.5;
      const cy = gate.y + gate.h * 0.48;
      this.drawGlowSprite(ctx, this.paleGlowSprite, cx, cy, 42, 0.52);
      ctx.strokeStyle = '#d6ebff';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 22);
      ctx.lineTo(cx + 12, cy);
      ctx.lineTo(cx, cy + 22);
      ctx.lineTo(cx - 12, cy);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSplatters(
    ctx: CanvasRenderingContext2D,
    splatters: SplatterMark[],
    camX: number,
    viewW: number
  ): void {
    for (let i = 0; i < splatters.length; i++) {
      const sp = splatters[i];
      if (sp.x < camX - 48 || sp.x > camX + viewW + 48) continue;
      const rx = sp.radius * 1.45;
      const ry = Math.max(1.8, sp.radius * 0.28);
      const seed = Math.abs(Math.sin(sp.x * 12.9898 + sp.y * 78.233));

      ctx.save();
      ctx.globalAlpha = Math.min(0.62, sp.alpha * 0.78);
      ctx.fillStyle = sp.color;
      ctx.strokeStyle = 'rgba(4, 8, 12, 0.55)';
      ctx.lineWidth = 1.1;

      // Ground-hugging tapered organic ichor smear (never a flat oval!)
      ctx.beginPath();
      ctx.moveTo(sp.x - rx, sp.y + 0.6);
      ctx.quadraticCurveTo(sp.x - rx * 0.42, sp.y - ry * (1.2 + seed * 0.5), sp.x, sp.y - ry * 0.6);
      ctx.quadraticCurveTo(sp.x + rx * 0.48, sp.y - ry * (1.4 - seed * 0.4), sp.x + rx, sp.y + 0.6);
      ctx.quadraticCurveTo(sp.x + rx * 0.2, sp.y + ry * 0.55, sp.x - rx * 0.35, sp.y + ry * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tiny companion splash flecks along the stone edge
      const f1x = sp.x + rx * (0.72 + seed * 0.38);
      const f2x = sp.x - rx * (0.78 + seed * 0.3);
      ctx.beginPath();
      ctx.moveTo(f1x - 2.6, sp.y + 0.4);
      ctx.lineTo(f1x, sp.y - 1.4);
      ctx.lineTo(f1x + 2.8, sp.y + 0.6);
      ctx.closePath();
      ctx.moveTo(f2x - 2.2, sp.y + 0.5);
      ctx.lineTo(f2x, sp.y - 1.2);
      ctx.lineTo(f2x + 2.1, sp.y + 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawBenches(
    ctx: CanvasRenderingContext2D,
    benches: BenchProp[],
    time: number,
    restingBenchId: string | null,
    camX: number,
    viewW: number
  ): void {
    for (let i = 0; i < benches.length; i++) {
      const b = benches[i];
      if (b.x < camX - 180 || b.x > camX + viewW + 180) continue;
      const isResting = restingBenchId === b.id;

      this.drawGlowSprite(
        ctx,
        isResting ? this.whiteGlowSprite : this.amberGlowSprite,
        b.x,
        b.y - 26,
        isResting ? 112 : 84,
        isResting ? 0.65 : 0.54
      );
      drawOrnateBench(ctx, b, time, i);
    }
  }

  private drawSoulTotems(
    ctx: CanvasRenderingContext2D,
    totems: SoulTotem[],
    time: number,
    camX: number,
    viewW: number
  ): void {
    for (let i = 0; i < totems.length; i++) {
      const t = totems[i];
      if (t.x + t.w < camX - 120 || t.x > camX + viewW + 120) continue;
      const cx = t.x + t.w * 0.5;
      const cy = t.y + t.h * 0.5;
      const ratio = t.charges / Math.max(1, t.maxCharges);

      if (ratio > 0) {
        this.drawGlowSprite(ctx, this.whiteGlowSprite, cx, cy - 10, 66, 0.6 * ratio);
      }
      drawOrnateSoulTotem(ctx, t, time, i);
    }
  }

  private drawGeoDeposits(
    ctx: CanvasRenderingContext2D,
    deposits: GeoDeposit[],
    time: number,
    camX: number,
    viewW: number
  ): void {
    for (let i = 0; i < deposits.length; i++) {
      const d = deposits[i];
      if (d.broken) continue;
      if (d.x + d.w < camX - 100 || d.x > camX + viewW + 100) continue;
      const cx = d.x + d.w * 0.5;
      const cy = d.y + d.h * 0.45;
      const shimmer = 0.24 + 0.1 * Math.sin(time * 2.4 + i * 1.7);
      this.drawGlowSprite(ctx, this.paleGlowSprite, cx, cy, 46, shimmer);
      drawOrnateGeoDeposit(ctx, d, time, i);
    }
  }

  private drawRelics(
    ctx: CanvasRenderingContext2D,
    relics: RelicPickup[],
    time: number,
    camX: number,
    viewW: number
  ): void {
    for (let i = 0; i < relics.length; i++) {
      const r = relics[i];
      if (r.collected) continue;
      if (r.x < camX - 110 || r.x > camX + viewW + 110) continue;

      const bobY = r.y + Math.sin(time * 2.5 + r.bobPhase) * 5.5;
      const glow = r.kind === 'pure_nail' ? this.amberGlowSprite : this.whiteGlowSprite;
      this.drawGlowSprite(ctx, glow, r.x, bobY, r.kind === 'pure_nail' ? 62 : 48, 0.84);
      drawOrnateRelic(ctx, r, time, i);
    }
  }

  private drawGeoCoins(
    ctx: CanvasRenderingContext2D,
    coins: GeoCoin[],
    time: number,
    camX: number,
    viewW: number
  ): void {
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      if (!c.active) continue;
      if (c.x < camX - 40 || c.x > camX + viewW + 40) continue;
      drawOrnateGeoCoin(ctx, c, time, i);
    }
  }

  private drawDebris(ctx: CanvasRenderingContext2D, debris: FallingDebris[]): void {
    for (let i = 0; i < debris.length; i++) {
      const d = debris[i];
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rotation);
      ctx.fillStyle = '#33455e';
      ctx.strokeStyle = '#05080f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-d.radius, -d.radius * 0.4);
      ctx.lineTo(-d.radius * 0.2, -d.radius);
      ctx.lineTo(d.radius * 0.9, -d.radius * 0.5);
      ctx.lineTo(d.radius, d.radius * 0.6);
      ctx.lineTo(0, d.radius);
      ctx.lineTo(-d.radius * 0.8, d.radius * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawShockwaves(ctx: CanvasRenderingContext2D, waves: Shockwave[], time: number): void {
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i];
      const dir = w.vx >= 0 ? 1 : -1;
      const pulse = 0.9 + 0.1 * Math.sin(time * 32 + i);
      const isPlayerWave = Boolean(w.friendly);
      const isArcane = !isPlayerWave && w.color === '#86d6ff';
      ctx.save();
      ctx.translate(w.x + w.w * 0.5, w.y + w.h);
      ctx.scale(dir, 1);

      this.drawGlowSprite(
        ctx,
        isPlayerWave ? this.whiteGlowSprite : isArcane ? this.paleGlowSprite : this.amberGlowSprite,
        0,
        -w.h * 0.45,
        w.w * 0.95,
        0.72
      );

      ctx.fillStyle = isPlayerWave
        ? 'rgba(232, 245, 255, 0.94)'
        : isArcane
          ? 'rgba(134, 214, 255, 0.92)'
          : 'rgba(255, 168, 72, 0.92)';
      ctx.strokeStyle = '#fff9f0';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-w.w * 0.55, 0);
      ctx.quadraticCurveTo(-w.w * 0.1, -w.h * 1.15 * pulse, w.w * 0.48, -w.h * 0.55 * pulse);
      ctx.quadraticCurveTo(w.w * 0.22, -w.h * 0.15, w.w * 0.4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawSpells(ctx: CanvasRenderingContext2D, spells: SpellProjectile[], time: number): void {
    for (let i = 0; i < spells.length; i++) {
      const s = spells[i];
      if (!s.active) continue;

      const cx = s.x + s.w * 0.5;
      const cy = s.y + s.h * 0.5;
      const facing = s.vx >= 0 ? 1 : -1;
      const pulse = 1 + Math.sin(time * 28 + i) * 0.08;
      this.drawGlowSprite(ctx, this.whiteGlowSprite, cx, cy, 44 * pulse, 0.85);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(facing, 1);

      ctx.fillStyle = 'rgba(205, 234, 255, 0.72)';
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.quadraticCurveTo(-8, -22, -46, -6);
      ctx.quadraticCurveTo(-24, 0, -46, 8);
      ctx.quadraticCurveTo(-8, 22, 24, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.quadraticCurveTo(16, -20, -4, -14);
      ctx.quadraticCurveTo(-18, 0, -4, 14);
      ctx.quadraticCurveTo(16, 20, 28, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0c1322';
      ctx.beginPath();
      ctx.ellipse(8, -4, 3.2, 5.2, 0.15, 0, Math.PI * 2);
      ctx.ellipse(16, -2, 2.6, 4.4, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawArrows(ctx: CanvasRenderingContext2D, arrows: ArrowProjectile[], time: number): void {
    for (let i = 0; i < arrows.length; i++) {
      const a = arrows[i];
      const kind = a.kind ?? 'arrow';

      // Luminous silk / arcane ribbon wake trail
      if (a.trail.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let k = 1; k < a.trail.length; k++) {
          const frac = k / a.trail.length;
          if (kind === 'astral_orb') {
            ctx.strokeStyle = a.pureTier
              ? `rgba(255, 232, 158, ${frac * 0.85})`
              : `rgba(128, 224, 255, ${frac * 0.85})`;
            ctx.lineWidth = 6.2 * frac;
          } else if (kind === 'arcane_bolt') {
            ctx.strokeStyle = a.pureTier
              ? `rgba(255, 228, 148, ${frac * 0.78})`
              : `rgba(116, 208, 255, ${frac * 0.78})`;
            ctx.lineWidth = 3.8 * frac;
          } else {
            ctx.strokeStyle = a.soulEmpowered
              ? `rgba(176, 232, 255, ${frac * 0.78})`
              : a.pureTier
                ? `rgba(255, 226, 152, ${frac * 0.62})`
                : `rgba(242, 186, 206, ${frac * 0.55})`;
            ctx.lineWidth = (a.soulEmpowered ? 3.8 : 2.3) * frac;
          }
          ctx.beginPath();
          ctx.moveTo(a.trail[k - 1].x, a.trail[k - 1].y);
          ctx.lineTo(a.trail[k].x, a.trail[k].y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 1. Mage Homing Astral Soul Orb ("Orbe Astral")
      if (kind === 'astral_orb') {
        this.drawGlowSprite(
          ctx,
          a.pureTier ? this.amberGlowSprite : this.paleGlowSprite,
          a.x,
          a.y,
          34 + Math.sin(time * 24 + i) * 4,
          0.9
        );
        ctx.save();
        ctx.translate(a.x, a.y);
        // Counter-rotating arcane ring
        ctx.strokeStyle = a.pureTier ? 'rgba(255, 236, 174, 0.88)' : 'rgba(178, 236, 255, 0.88)';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(0, 0, 12, time * 7 + i, time * 7 + i + Math.PI * 1.35);
        ctx.stroke();

        // Faceted incandescent Soul crystal core
        ctx.rotate(time * 5 + i);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = a.pureTier ? '#e3b04b' : '#4faef0';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(0, -6.5);
        ctx.lineTo(-9, 0);
        ctx.lineTo(0, 6.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // 2. Mage Primary Arcane Soul Bolt ("Trait d'Âme")
      if (kind === 'arcane_bolt') {
        this.drawGlowSprite(
          ctx,
          a.pureTier ? this.amberGlowSprite : this.paleGlowSprite,
          a.x,
          a.y,
          24 + Math.sin(time * 30 + i) * 2.5,
          0.74
        );
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        ctx.lineJoin = 'round';
        ctx.fillStyle = a.pureTier ? '#fff5cf' : '#e6f8ff';
        ctx.strokeStyle = '#050811';
        ctx.lineWidth = 1.6;
        // Elongated diamond arcane lance-bolt
        ctx.beginPath();
        ctx.moveTo(17, 0);
        ctx.lineTo(2, -5.2);
        ctx.lineTo(-14, 0);
        ctx.lineTo(2, 5.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Inner cyan-sapphire core
        ctx.fillStyle = a.pureTier ? '#f5cd6a' : '#74ceff';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(2, -2.6);
        ctx.lineTo(-7, 0);
        ctx.lineTo(2, 2.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        continue;
      }

      // 3. Archer Feathered Broadhead Arrow
      if (a.soulEmpowered) {
        this.drawGlowSprite(ctx, this.whiteGlowSprite, a.x, a.y, 26 + Math.sin(time * 32 + i) * 3, 0.72);
      } else if (a.pureTier) {
        this.drawGlowSprite(ctx, this.amberGlowSprite, a.x, a.y, 18, 0.44);
      }

      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.angle);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      ctx.fillStyle = a.soulEmpowered ? '#d8f4ff' : '#c6466b';
      ctx.strokeStyle = '#05080f';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-19, 0);
      ctx.lineTo(-24, -4.5);
      ctx.lineTo(-14, -3.2);
      ctx.lineTo(-11, 0);
      ctx.lineTo(-14, 3.2);
      ctx.lineTo(-24, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#05080f';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-17, 0);
      ctx.lineTo(9, 0);
      ctx.stroke();

      ctx.strokeStyle = a.soulEmpowered ? '#ffffff' : a.pureTier ? '#f7dfa0' : '#dce8f4';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();

      ctx.fillStyle = a.soulEmpowered ? '#ffffff' : a.pureTier ? '#ffe9aa' : '#eef6ff';
      ctx.strokeStyle = '#05080f';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(5, -5.2);
      ctx.lineTo(7.8, 0);
      ctx.lineTo(5, 5.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    p: PlayerState,
    time: number,
    showCoopTag = false
  ): void {
    const isArcher = p.characterClass === 'archer';
    const isMage = p.characterClass === 'mage';
    const drawHeroBody = isMage
      ? drawHandInkedMageBody
      : isArcher
        ? drawHandInkedArcherBody
        : drawHandInkedKnightBody;

    // Dash afterimages with trailing silhouettes & speed lines
    for (let i = 0; i < p.afterimages.length; i++) {
      const g = p.afterimages[i];
      ctx.save();
      ctx.globalAlpha = g.alpha * 0.52;
      drawHeroBody(
        ctx,
        g.x + p.w * 0.5,
        g.y + p.h,
        g.facing,
        1.16,
        0.84,
        0,
        0,
        0,
        true,
        0,
        true,
        false,
        false,
        false,
        time,
        true,
        p
      );
      ctx.strokeStyle = isMage
        ? 'rgba(128, 220, 255, 0.78)'
        : isArcher
          ? 'rgba(244, 174, 198, 0.68)'
          : 'rgba(194, 232, 255, 0.65)';
      ctx.lineWidth = 1.6;
      const sx = g.x + p.w * 0.5 - g.facing * 12;
      const sy = g.y + p.h * 0.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 8);
      ctx.lineTo(sx - g.facing * 24, sy - 8);
      ctx.moveTo(sx, sy + 6);
      ctx.lineTo(sx - g.facing * 18, sy + 6);
      ctx.stroke();
      ctx.restore();
    }

    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5;

    // Desolate Dive radiant downward slam aura
    if (p.diving) {
      this.drawGlowSprite(ctx, this.whiteGlowSprite, cx, cy, 66, 0.96);
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy - 38);
      ctx.lineTo(cx, cy + 30);
      ctx.lineTo(cx + 20, cy - 38);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 228, 255, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy - 52);
      ctx.lineTo(cx, cy + 14);
      ctx.lineTo(cx + 28, cy - 52);
      ctx.stroke();
      ctx.restore();
    }

    // Thorns of Agony retaliation burst
    if (p.thornsTimer > 0) {
      const ratio = p.thornsTimer / 0.34;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = `rgba(182, 255, 212, ${ratio})`;
      ctx.lineWidth = 3;
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 5) {
        const len = 76 * (1.15 - ratio * 0.3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(
          Math.cos(a + 0.3) * len * 0.6,
          Math.sin(a + 0.3) * len * 0.6,
          Math.cos(a) * len,
          Math.sin(a) * len
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    if (p.focusing) {
      const prog = Math.min(1, p.focusTimer / 0.92);
      this.drawGlowSprite(ctx, this.whiteGlowSprite, cx, cy, 56 + prog * 14, 0.88);
      ctx.save();
      ctx.strokeStyle = `rgba(244, 250, 255, ${0.55 + prog * 0.45})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 42 * (1 - prog * 0.62), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(196, 232, 255, ${0.35 + prog * 0.5})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 22 + prog * 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Co-op Downed / Revive spectral shrine ring
    if (p.downed) {
      this.drawGlowSprite(ctx, this.paleGlowSprite, cx, cy + 4, 48, 0.55 + Math.sin(time * 5) * 0.12);
      ctx.save();
      ctx.strokeStyle = 'rgba(180, 218, 255, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 28, 0, Math.PI * 2);
      ctx.stroke();
      if (p.reviveProgress > 0.01) {
        ctx.strokeStyle = '#fff3d0';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 28, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, p.reviveProgress));
        ctx.stroke();
      }
      ctx.restore();
    }

    if (p.capePoints.length >= 3 && p.restingBenchId === null && !p.downed) {
      this.drawDynamicCape(ctx, p, time);
    }

    const invulnBlink = p.invulnTimer > 0 && !p.diving && Math.floor(p.invulnTimer * 18) % 2 === 0;
    ctx.save();
    if (p.downed) {
      ctx.globalAlpha = 0.52 + 0.14 * Math.sin(time * 4.5);
    } else if (invulnBlink) {
      ctx.globalAlpha = 0.42;
    }

    const restingOffset = p.restingBenchId !== null ? -7 : p.downed ? 6 : 0;
    const isBlinking = (p.blinkTimer ?? 1) < 0;
    drawHeroBody(
      ctx,
      cx,
      p.y + p.h + restingOffset,
      p.facing,
      p.scaleX,
      p.downed ? p.scaleY * 0.85 : p.scaleY,
      p.runDist,
      p.vx,
      p.vy,
      p.grounded,
      p.wallSlideDir,
      p.dashTimer > 0,
      p.focusing,
      p.restingBenchId !== null || p.downed,
      isBlinking,
      time,
      false,
      p
    );
    ctx.restore();

    if (p.activeSlash && !isArcher && !isMage) {
      this.drawNailSlashArc(ctx, p, p.activeSlash);
    }

    // Subtle engraved diegetic player crest (J1 / J2) ONLY when 2-player co-op is active
    if (showCoopTag) {
      const tagY = p.y - 20 + Math.sin(time * 3.1 + p.playerIndex) * 1.5;
      const isP1 = p.playerIndex === 1;
      ctx.save();
      ctx.translate(cx, tagY);
      ctx.fillStyle = isP1 ? 'rgba(130, 198, 255, 0.9)' : 'rgba(244, 152, 182, 0.92)';
      ctx.strokeStyle = '#05080f';
      ctx.lineWidth = 1.6;
      // Tiny downward gothic diamond chevron
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(4.2, 2);
      ctx.lineTo(0, -1.5);
      ctx.lineTo(-4.2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 10px Cinzel, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = 'rgba(4, 7, 14, 0.92)';
      const label = p.downed ? 'AIDE' : isP1 ? 'J1' : 'J2';
      ctx.strokeText(label, 0, -2.5);
      ctx.fillStyle = p.downed ? '#ffe4a8' : isP1 ? '#dff0ff' : '#ffd8e6';
      ctx.fillText(label, 0, -2.5);
      ctx.restore();
    }
  }

  private drawDynamicCape(ctx: CanvasRenderingContext2D, p: PlayerState, time: number): void {
    const pts = p.capePoints;
    const n = pts.length;
    if (n < 3) return;

    const speed = Math.hypot(p.vx, p.vy);
    const speedRatio = Math.min(1.4, speed / 320);
    const isDashing = p.dashTimer > 0;
    const isFocusing = p.focusing;

    const topX: number[] = new Array(n);
    const topY: number[] = new Array(n);
    const botX: number[] = new Array(n);
    const botY: number[] = new Array(n);
    const midX: number[] = new Array(n);
    const midY: number[] = new Array(n);

    let tailTx = -p.facing;
    let tailTy = 0.25;

    for (let i = 0; i < n; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(n - 1, i + 1)];
      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      const len = Math.hypot(tx, ty);
      if (len < 0.001) {
        tx = -p.facing;
        ty = 0.4;
      } else {
        tx /= len;
        ty /= len;
      }
      if (i === n - 1) {
        tailTx = tx;
        tailTy = ty;
      }

      let nx = -ty;
      let ny = tx;
      if (ny < 0 || (Math.abs(ny) < 0.15 && nx * p.facing < 0)) {
        nx = -nx;
        ny = -ny;
      }

      const u = i / (n - 1);
      const flare = 1 + speedRatio * 0.22 + (isDashing ? 0.15 : 0);
      const topHalf = (3.4 + Math.pow(u, 0.85) * 4.4) * (isDashing ? 0.88 : 1);
      const botHalf = (5.8 + Math.pow(u, 0.9) * 8.4) * flare;

      topX[i] = pts[i].x - nx * topHalf;
      topY[i] = pts[i].y - ny * topHalf;
      botX[i] = pts[i].x + nx * botHalf;
      botY[i] = pts[i].y + ny * botHalf;
      midX[i] = pts[i].x + nx * (botHalf - topHalf) * 0.25;
      midY[i] = pts[i].y + ny * (botHalf - topHalf) * 0.25;
    }

    const tailIdx = n - 1;
    const tTopX = topX[tailIdx];
    const tTopY = topY[tailIdx];
    const tBotX = botX[tailIdx];
    const tBotY = botY[tailIdx];

    const flutterTip = Math.sin(time * (11 + speedRatio * 8)) * (1.2 + speedRatio * 1.8);
    const prong1X = tTopX + tailTx * (5.5 + speedRatio * 2.5);
    const prong1Y = tTopY + tailTy * (5.5 + speedRatio * 2.5) + flutterTip * 0.5;

    const notch1X = tTopX * 0.66 + tBotX * 0.34 - tailTx * 4.2;
    const notch1Y = tTopY * 0.66 + tBotY * 0.34 - tailTy * 4.2;

    const prong2X = tTopX * 0.45 + tBotX * 0.55 + tailTx * (9.5 + speedRatio * 4.2);
    const prong2Y = tTopY * 0.45 + tBotY * 0.55 + tailTy * (9.5 + speedRatio * 4.2) - flutterTip;

    const notch2X = tTopX * 0.28 + tBotX * 0.72 - tailTx * 4.0;
    const notch2Y = tTopY * 0.28 + tBotY * 0.72 - tailTy * 4.0;

    const prong3X = tBotX + tailTx * (5.2 + speedRatio * 2.4);
    const prong3Y = tBotY + tailTy * (5.2 + speedRatio * 2.4) + flutterTip * 0.6;

    const traceMainPath = (offsetX: number, offsetY: number): void => {
      ctx.beginPath();
      ctx.moveTo(topX[0] + offsetX, topY[0] + offsetY);
      for (let i = 1; i < n - 1; i++) {
        const cx = (topX[i] + topX[i + 1]) * 0.5 + offsetX;
        const cy = (topY[i] + topY[i + 1]) * 0.5 + offsetY;
        ctx.quadraticCurveTo(topX[i] + offsetX, topY[i] + offsetY, cx, cy);
      }
      ctx.lineTo(prong1X + offsetX, prong1Y + offsetY);
      ctx.lineTo(notch1X + offsetX, notch1Y + offsetY);
      ctx.lineTo(prong2X + offsetX, prong2Y + offsetY);
      ctx.lineTo(notch2X + offsetX, notch2Y + offsetY);
      ctx.lineTo(prong3X + offsetX, prong3Y + offsetY);

      for (let i = n - 2; i >= 1; i--) {
        const cx = (botX[i] + botX[i - 1]) * 0.5 + offsetX;
        const cy = (botY[i] + botY[i - 1]) * 0.5 + offsetY;
        ctx.quadraticCurveTo(botX[i] + offsetX, botY[i] + offsetY, cx, cy);
      }
      ctx.lineTo(botX[0] + offsetX, botY[0] + offsetY);
      ctx.closePath();
    };

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const isArcherCape = p.characterClass === 'archer';
    const isMageCape = p.characterClass === 'mage';
    traceMainPath(-p.facing * 2.2, 2.8);
    ctx.fillStyle = isMageCape
      ? isDashing
        ? '#1a3a70'
        : '#10183a'
      : isArcherCape
        ? isDashing
          ? '#4c162b'
          : '#2b0d19'
        : isDashing
          ? '#1c3252'
          : '#121b2b';
    ctx.fill();
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    traceMainPath(0, 0);
    const grad = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[tailIdx].x, pts[tailIdx].y);
    if (isMageCape) {
      if (isDashing) {
        grad.addColorStop(0, '#54a6f2');
        grad.addColorStop(0.55, '#2b4fa3');
        grad.addColorStop(1, '#142254');
      } else if (isFocusing) {
        grad.addColorStop(0, '#72c8ff');
        grad.addColorStop(0.6, '#2c4a8f');
        grad.addColorStop(1, '#16214d');
      } else {
        grad.addColorStop(0, '#37509c');
        grad.addColorStop(0.55, '#223169');
        grad.addColorStop(1, '#12193c');
      }
    } else if (isArcherCape) {
      if (isDashing) {
        grad.addColorStop(0, '#d65b80');
        grad.addColorStop(0.55, '#9e2e52');
        grad.addColorStop(1, '#5d1831');
      } else if (isFocusing) {
        grad.addColorStop(0, '#e27b9d');
        grad.addColorStop(0.6, '#8f2c4c');
        grad.addColorStop(1, '#52172c');
      } else {
        grad.addColorStop(0, '#9a3454');
        grad.addColorStop(0.55, '#6b1e39');
        grad.addColorStop(1, '#3f1123');
      }
    } else if (isDashing) {
      grad.addColorStop(0, '#78aad9');
      grad.addColorStop(0.55, '#4b74a6');
      grad.addColorStop(1, '#2d4970');
    } else if (isFocusing) {
      grad.addColorStop(0, '#88b8e6');
      grad.addColorStop(0.6, '#486891');
      grad.addColorStop(1, '#2c4161');
    } else {
      grad.addColorStop(0, '#3e5678');
      grad.addColorStop(0.55, '#2b3d59');
      grad.addColorStop(1, '#1c2940');
    }
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 2.1;
    ctx.stroke();

    ctx.strokeStyle = isArcherCape
      ? isDashing || isFocusing
        ? 'rgba(255, 198, 218, 0.76)'
        : 'rgba(222, 114, 148, 0.5)'
      : isDashing || isFocusing
        ? 'rgba(196, 232, 255, 0.72)'
        : 'rgba(116, 152, 194, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(midX[0], midY[0]);
    for (let i = 1; i < n - 1; i++) {
      const cx = (midX[i] + midX[i + 1]) * 0.5;
      const cy = (midY[i] + midY[i + 1]) * 0.5;
      ctx.quadraticCurveTo(midX[i], midY[i], cx, cy);
    }
    ctx.lineTo(notch1X * 0.5 + prong2X * 0.5, notch1Y * 0.5 + prong2Y * 0.5);
    ctx.stroke();

    ctx.strokeStyle = isDashing ? 'rgba(228, 244, 255, 0.85)' : 'rgba(182, 214, 245, 0.44)';
    ctx.lineWidth = isDashing ? 1.8 : 1.3;
    ctx.beginPath();
    ctx.moveTo(topX[0], topY[0]);
    for (let i = 1; i < n - 1; i++) {
      const cx = (topX[i] + topX[i + 1]) * 0.5;
      const cy = (topY[i] + topY[i + 1]) * 0.5;
      ctx.quadraticCurveTo(topX[i], topY[i], cx, cy);
    }
    ctx.lineTo(prong1X, prong1Y);
    ctx.stroke();

    if (speedRatio > 0.62 || isDashing) {
      const windAlpha = isDashing ? 0.55 : Math.min(0.38, (speedRatio - 0.62) * 0.6);
      const streakLen = isDashing ? 22 : 12 + speedRatio * 7;
      ctx.strokeStyle = `rgba(208, 234, 255, ${windAlpha})`;
      ctx.lineWidth = isDashing ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.moveTo(prong1X, prong1Y);
      ctx.quadraticCurveTo(
        prong1X + tailTx * streakLen * 0.5,
        prong1Y + tailTy * streakLen * 0.5 - 2,
        prong1X + tailTx * streakLen,
        prong1Y + tailTy * streakLen
      );
      ctx.moveTo(prong2X, prong2Y);
      ctx.quadraticCurveTo(
        prong2X + tailTx * streakLen * 0.55,
        prong2Y + tailTy * streakLen * 0.55 + 2,
        prong2X + tailTx * streakLen * 1.15,
        prong2Y + tailTy * streakLen * 1.15
      );
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawNailSlashArc(
    ctx: CanvasRenderingContext2D,
    p: PlayerState,
    slash: NonNullable<PlayerState['activeSlash']>
  ): void {
    const progress = 1 - slash.timer / slash.duration;
    const easeOut = 1 - (1 - progress) * (1 - progress);
    const alpha = Math.max(0, 1 - progress * progress * 0.96);
    const isPureNail = p.nailDamage >= 24;
    const isSharpened = p.nailDamage > PHYSICS.BASE_NAIL_DAMAGE;
    const scale =
      (slash.longNail ? 1.32 : 1.0) *
      (isPureNail ? 1.14 : isSharpened ? 1.06 : 1.0) *
      (0.9 + 0.14 * easeOut);

    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.48;

    ctx.save();
    ctx.translate(cx, cy);

    const parity = slash.parity ?? 1;
    let rot = 0;
    let flipY: number = parity;
    if (slash.dir === 'right') rot = -0.06 * parity;
    else if (slash.dir === 'left') {
      rot = Math.PI + 0.06 * parity;
      flipY = -parity;
    } else if (slash.dir === 'up') rot = -Math.PI * 0.5;
    else if (slash.dir === 'down') rot = Math.PI * 0.5;

    ctx.rotate(rot + (easeOut - 0.35) * 0.16 * flipY);
    ctx.scale(scale, scale * flipY);
    ctx.globalAlpha = alpha;

    // Layer 1: Ethereal outer smear halo (gilded pale-gold for Pure Nail, bright arcane blue for Sharpened)
    ctx.fillStyle = isPureNail
      ? 'rgba(246, 224, 152, 0.48)'
      : isSharpened
        ? 'rgba(148, 214, 255, 0.46)'
        : 'rgba(182, 224, 255, 0.42)';
    ctx.beginPath();
    ctx.moveTo(-2, -40);
    ctx.quadraticCurveTo(84, -28, 78, 4);
    ctx.quadraticCurveTo(68, 34, 4, 38);
    ctx.quadraticCurveTo(44, 16, 48, 0);
    ctx.quadraticCurveTo(42, -20, -2, -40);
    ctx.closePath();
    ctx.fill();

    // Layer 2: Razor-white sweeping crescent core
    ctx.fillStyle = isPureNail ? '#fffdf2' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(8, -32);
    ctx.quadraticCurveTo(74, -20, 70, 3);
    ctx.quadraticCurveTo(62, 25, 10, 29);
    ctx.quadraticCurveTo(49, 13, 53, 1);
    ctx.quadraticCurveTo(49, -15, 8, -32);
    ctx.closePath();
    ctx.fill();

    // Layer 3: Crisp kinetic filament motion-streak arcs
    ctx.strokeStyle = isPureNail ? 'rgba(255, 248, 214, 0.92)' : 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 2.1 * (1 - progress * 0.6);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(16, -24);
    ctx.quadraticCurveTo(62, -10, 56, 12);
    ctx.stroke();

    ctx.strokeStyle = isPureNail
      ? 'rgba(242, 214, 134, 0.82)'
      : isSharpened
        ? 'rgba(160, 222, 255, 0.82)'
        : 'rgba(192, 232, 255, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(4, -34);
    ctx.quadraticCurveTo(78, -14, 62, 24);
    ctx.stroke();

    // Layer 4: Physical Hand-Inked Swinging Nail Sword & Reaching Void Arm!
    const swordSweep = -1.16 + easeOut * 1.98;
    const bladeLen = isPureNail ? 54 : isSharpened ? 48 : slash.longNail ? 46 : 42;
    const bladeHalfW = isPureNail ? 5.6 : isSharpened ? 4.8 : 4.2;

    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha * 1.48);
    ctx.rotate(swordSweep);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Reaching void arm gripping the Nail pommel
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.quadraticCurveTo(9, 1.8, 16, 0.5);
    ctx.stroke();

    // Leather-wrapped hilt & pommel ring
    ctx.fillStyle = isPureNail ? '#3d3020' : '#1b2434';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.6;
    ctx.fillRect(10, -2.2, 8.5, 4.4);
    ctx.strokeRect(10, -2.2, 8.5, 4.4);

    // Ornate carved Nail crossguard
    ctx.fillStyle = isPureNail ? '#f0d284' : isSharpened ? '#99c7ef' : '#738ca8';
    ctx.beginPath();
    ctx.moveTo(18, -7.2);
    ctx.lineTo(22.5, -5.2);
    ctx.lineTo(22.5, 5.2);
    ctx.lineTo(18, 7.2);
    ctx.lineTo(16.2, 3.8);
    ctx.lineTo(16.2, -3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tapered double-edged Nail blade with metallic gradient
    const tipX = 21 + bladeLen;
    const bladeGrad = ctx.createLinearGradient(21, -bladeHalfW, tipX, bladeHalfW);
    if (isPureNail) {
      bladeGrad.addColorStop(0, '#fffef4');
      bladeGrad.addColorStop(0.55, '#f2dfa8');
      bladeGrad.addColorStop(1, '#c3d6ea');
    } else if (isSharpened) {
      bladeGrad.addColorStop(0, '#ffffff');
      bladeGrad.addColorStop(0.55, '#cbe5fb');
      bladeGrad.addColorStop(1, '#79a8d4');
    } else {
      bladeGrad.addColorStop(0, '#eef5fc');
      bladeGrad.addColorStop(0.55, '#b6cadf');
      bladeGrad.addColorStop(1, '#6f859e');
    }

    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(21, -bladeHalfW);
    ctx.lineTo(tipX - 9, -bladeHalfW * 0.56);
    ctx.lineTo(tipX, 0);
    ctx.lineTo(tipX - 9, bladeHalfW * 0.56);
    ctx.lineTo(21, bladeHalfW);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central fuller ridge & etched filigree / nicks depending on Nail tier
    ctx.strokeStyle = isPureNail ? '#ffffff' : 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(23, 0);
    ctx.lineTo(tipX - 6, 0);
    ctx.stroke();

    if (isPureNail || isSharpened) {
      ctx.strokeStyle = isPureNail ? '#b58d3c' : '#5888b5';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(26, -2.1);
      ctx.lineTo(35, 0);
      ctx.lineTo(26, 2.1);
      ctx.stroke();
    } else {
      // Old Nail weathered edge notch
      ctx.strokeStyle = '#0b111c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(39, -bladeHalfW * 0.72);
      ctx.lineTo(41, -1.2);
      ctx.stroke();
    }
    ctx.restore();

    // Brief bright nail-hilt glint on initial swing frames
    if (progress < 0.36) {
      const glint = 1 - progress / 0.36;
      ctx.globalAlpha = alpha * glint;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, -14);
      ctx.lineTo(18, 14);
      ctx.moveTo(6, 0);
      ctx.lineTo(32, 0);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawVfxEffects(ctx: CanvasRenderingContext2D, effects: VfxEffect[]): void {
    for (let i = 0; i < effects.length; i++) {
      const fx = effects[i];
      if (!fx.active) continue;
      const t = 1 - fx.life / fx.maxLife;
      const fade = Math.max(0, 1 - t);
      const easeOut = 1 - (1 - t) * (1 - t);

      ctx.save();
      ctx.translate(fx.x, fx.y);

      if (fx.kind === 'hit_slash') {
        ctx.rotate(fx.angle);
        const len = (52 + easeOut * 56) * fx.scale;
        const thick = Math.max(1.2, (1 - t) * 7.5 * fx.scale);

        ctx.globalAlpha = fade * 0.55;
        ctx.fillStyle = fx.secondaryColor;
        ctx.beginPath();
        ctx.moveTo(-len, 0);
        ctx.lineTo(0, -thick * 1.45);
        ctx.lineTo(len, 0);
        ctx.lineTo(0, thick * 1.45);
        ctx.closePath();
        ctx.fill();

        ctx.globalAlpha = Math.min(1, fade * 1.3);
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.moveTo(-len * 0.88, 0);
        ctx.lineTo(0, -thick * 0.72);
        ctx.lineTo(len * 0.88, 0);
        ctx.lineTo(0, thick * 0.72);
        ctx.closePath();
        ctx.fill();

        if (t < 0.65) {
          const crossLen = (24 + easeOut * 18) * fx.scale;
          ctx.globalAlpha = (1 - t / 0.65) * 0.95;
          ctx.beginPath();
          ctx.moveTo(0, -crossLen);
          ctx.lineTo(thick * 0.55, 0);
          ctx.lineTo(0, crossLen);
          ctx.lineTo(-thick * 0.55, 0);
          ctx.closePath();
          ctx.fill();
        }
      } else if (fx.kind === 'ring') {
        const radius = (10 + easeOut * 66) * fx.scale;
        ctx.globalAlpha = fade * 0.88;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = Math.max(1.2, (1 - t) * 5.2);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = fade * 0.36;
        ctx.strokeStyle = fx.secondaryColor;
        ctx.lineWidth = Math.max(1, (1 - t) * 9);
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'wing_burst') {
        const spread = 0.55 + easeOut * 0.75;
        const lift = -easeOut * 14;
        ctx.translate(0, lift);
        ctx.scale(fx.scale * spread, fx.scale * (0.9 + easeOut * 0.2));
        ctx.globalAlpha = fade * 0.92;

        for (const side of [-1, 1] as const) {
          ctx.save();
          ctx.scale(side, 1);
          ctx.rotate(-0.22 - easeOut * 0.25);

          ctx.fillStyle = fx.secondaryColor;
          ctx.beginPath();
          ctx.moveTo(2, 0);
          ctx.bezierCurveTo(18, -32, 48, -28, 44, -4);
          ctx.bezierCurveTo(38, 12, 16, 10, 2, 4);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = fx.color;
          ctx.beginPath();
          ctx.moveTo(4, -1);
          ctx.bezierCurveTo(16, -24, 38, -20, 35, -3);
          ctx.bezierCurveTo(28, 6, 14, 5, 4, 2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = fx.secondaryColor;
          ctx.beginPath();
          ctx.moveTo(2, 4);
          ctx.bezierCurveTo(14, 18, 28, 22, 24, 8);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (fx.kind === 'dash_burst') {
        ctx.scale(fx.dir * fx.scale, fx.scale);
        ctx.globalAlpha = fade * 0.9;

        const coneLen = 24 + easeOut * 48;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = Math.max(1.4, (1 - t) * 4.2);
        ctx.beginPath();
        ctx.arc(-8 - easeOut * 10, 0, 14 + easeOut * 18, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();

        ctx.strokeStyle = fx.secondaryColor;
        ctx.lineWidth = Math.max(1.2, (1 - t) * 2.8);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-4, -12);
        ctx.lineTo(-coneLen, -16);
        ctx.moveTo(-2, 0);
        ctx.lineTo(-coneLen * 1.18, 0);
        ctx.moveTo(-4, 12);
        ctx.lineTo(-coneLen, 16);
        ctx.stroke();
      } else if (fx.kind === 'pogo_spark') {
        ctx.rotate(fx.angle + t * 0.4);
        const r = (18 + easeOut * 28) * fx.scale;
        ctx.globalAlpha = fade;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = Math.max(1.5, (1 - t) * 3.5);
        ctx.lineCap = 'round';
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, (1 - t) * 6.5 * fx.scale, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'heal_pillar') {
        const w = (36 - easeOut * 16) * fx.scale;
        const h = (90 + easeOut * 110) * fx.scale;
        ctx.globalAlpha = fade * 0.72;
        const grad = ctx.createLinearGradient(0, 20, 0, -h);
        grad.addColorStop(0, fx.color);
        grad.addColorStop(0.55, fx.secondaryColor);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-w * 0.5, -h, w, h + 18);

        ctx.globalAlpha = fade * 0.9;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 14, (22 + easeOut * 28) * fx.scale, 7 * fx.scale, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'void_crack') {
        const r = (18 + easeOut * 72) * fx.scale;
        ctx.globalAlpha = fade * 0.92;
        ctx.strokeStyle = '#060911';
        ctx.lineWidth = Math.max(2, (1 - t) * 7.5);
        for (let k = 0; k < 7; k++) {
          const a = fx.angle + (k * Math.PI * 2) / 7;
          const midA = a + (k % 2 === 0 ? 0.22 : -0.22);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(midA) * r * 0.52, Math.sin(midA) * r * 0.52);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.stroke();
        }
        ctx.strokeStyle = fx.secondaryColor;
        ctx.lineWidth = Math.max(1.2, (1 - t) * 3.2);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      if (!pt.active) continue;
      const lifeRatio = Math.max(0, pt.life / pt.maxLife);
      const shape = pt.shape ?? 'dot';

      ctx.save();
      ctx.globalAlpha = pt.alpha * lifeRatio;

      if (shape === 'spark') {
        const speed = Math.hypot(pt.vx, pt.vy);
        const tailLen = Math.min(28, Math.max(6, speed * 0.042)) * (0.45 + 0.55 * lifeRatio);
        const nx = speed > 1 ? pt.vx / speed : 1;
        const ny = speed > 1 ? pt.vy / speed : 0;

        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.2, pt.size * (0.5 + 0.5 * lifeRatio));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - nx * tailLen, pt.y - ny * tailLen);
        ctx.stroke();
      } else if (shape === 'shard') {
        const s = pt.size * (0.55 + 0.45 * lifeRatio);
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rotation ?? 0);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.4);
        ctx.lineTo(s * 0.85, 0);
        ctx.lineTo(0, s * 1.2);
        ctx.lineTo(-s * 0.75, 0);
        ctx.closePath();
        ctx.fill();
      } else if (shape === 'smoke') {
        // Feathered translucent mist wisp using glow sprite (zero flat solid circles!)
        const r = pt.size * (2.6 - 0.7 * lifeRatio);
        const isGreenTint = pt.color.includes('54') || pt.color.includes('6c') || pt.color.includes('8e') || pt.color.includes('4a');
        const isWarmTint = pt.color.includes('ff') && (pt.color.includes('9') || pt.color.includes('a') || pt.color.includes('b'));
        const sprite = isGreenTint
          ? this.emeraldGlowSprite
          : isWarmTint
            ? this.amberGlowSprite
            : this.paleGlowSprite;
        this.drawGlowSprite(ctx, sprite, pt.x, pt.y, r, pt.alpha * lifeRatio * 0.55);
      } else if (shape === 'soul_wisp') {
        const speed = Math.hypot(pt.vx, pt.vy);
        const nx = speed > 1 ? pt.vx / speed : 0;
        const ny = speed > 1 ? pt.vy / speed : -1;
        const r = pt.size * (0.55 + 0.45 * lifeRatio);

        ctx.strokeStyle = 'rgba(196, 232, 255, 0.72)';
        ctx.lineWidth = Math.max(1.4, r * 0.9);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - nx * 14, pt.y - ny * 14);
        ctx.stroke();

        this.drawGlowSprite(ctx, this.whiteGlowSprite, pt.x, pt.y, r * 3.1, 0.72 * lifeRatio);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - r * 1.15);
        ctx.lineTo(pt.x + r * 0.9, pt.y);
        ctx.lineTo(pt.x, pt.y + r * 1.15);
        ctx.lineTo(pt.x - r * 0.9, pt.y);
        ctx.closePath();
        ctx.fill();
      } else {
        // Tapered diamond fleck (never a flat hard circle!)
        const s = pt.size * (0.48 + 0.52 * lifeRatio);
        ctx.translate(pt.x, pt.y);
        ctx.rotate(Math.atan2(pt.vy, pt.vx));
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.moveTo(s * 1.4, 0);
        ctx.lineTo(0, s * 0.75);
        ctx.lineTo(-s * 1.2, 0);
        ctx.lineTo(0, -s * 0.75);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawCachedVignette(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    masks: number,
    isTitle: boolean,
    time: number
  ): void {
    const key = `${viewW}x${viewH}:${isTitle ? 1 : 0}`;
    if (!this.vignetteCache || this.vignetteCacheKey !== key) {
      if (typeof document !== 'undefined') {
        const c = this.vignetteCache ?? document.createElement('canvas');
        c.width = viewW;
        c.height = viewH;
        const g = c.getContext('2d');
        if (g) {
          const outerRadius = Math.hypot(viewW * 0.55, viewH * 0.55);
          const vig = g.createRadialGradient(
            viewW * 0.5,
            viewH * 0.48,
            outerRadius * 0.45,
            viewW * 0.5,
            viewH * 0.5,
            outerRadius
          );
          vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
          vig.addColorStop(1, isTitle ? 'rgba(3, 5, 11, 0.72)' : 'rgba(3, 5, 11, 0.54)');
          g.fillStyle = vig;
          g.fillRect(0, 0, viewW, viewH);
          this.vignetteCache = c;
          this.vignetteCacheKey = key;
        }
      }
    }

    if (this.vignetteCache) {
      ctx.drawImage(this.vignetteCache, 0, 0);
    }

    if (!isTitle && masks === 1) {
      const pulse = 0.16 + 0.1 * Math.sin(time * 5.5);
      ctx.strokeStyle = `rgba(210, 232, 255, ${pulse})`;
      ctx.lineWidth = 28;
      ctx.strokeRect(0, 0, viewW, viewH);
    }
  }
}

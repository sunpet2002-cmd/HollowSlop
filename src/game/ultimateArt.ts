import type { ActiveUltimate, PlayerState } from './types';
import { isUltimateReady, KNIGHT_HOLD_THRESHOLD } from './ultimates';

/**
 * Draws diegetic hand-inked Ultimate readiness & bespoke charging auras around a hero:
 * - Knight: Swirling Void-ink vortex & pale crown while holding Attack [J]
 * - Archer: Floating crimson silk petals & aerial glint threads when 5 Seals are lit
 * - Mage: 3 orbiting Lunar Runes behind Maelis + bright double-tap astrolabe ring pulse
 */
export function drawUltimateChargeAura(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  time: number
): void {
  if (p.downed) return;
  const cx = p.x + p.w * 0.5;
  const cy = p.y + p.h * 0.48;
  const ready = isUltimateReady(p);

  // 1. KNIGHT: Void-gathering vortex while holding Attack [J]
  if (p.characterClass === 'knight' && ready) {
    const holdRatio = Math.min(1, p.ultimateHoldTimer / KNIGHT_HOLD_THRESHOLD);
    if (holdRatio > 0.08) {
      ctx.save();
      ctx.translate(cx, cy);
      const r = 46 - holdRatio * 20;

      // Contracting abyssal ink ring
      ctx.strokeStyle = holdRatio >= 1 ? '#ffffff' : 'rgba(200, 228, 255, 0.72)';
      ctx.lineWidth = holdRatio >= 1 ? 3.2 : 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // 6 spiraling black-and-ivory Void wisps pulling inward
      for (let i = 0; i < 6; i++) {
        const a = time * (5.5 + holdRatio * 6) + (i * Math.PI) / 3;
        const dist = r + 14 * (1 - holdRatio);
        const wx = Math.cos(a) * dist;
        const wy = Math.sin(a) * dist;
        ctx.strokeStyle = '#050810';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(Math.cos(a + 0.5) * (dist * 0.55), Math.sin(a + 0.5) * (dist * 0.55), 0, 0);
        ctx.stroke();
        ctx.strokeStyle = holdRatio >= 1 ? '#eef7ff' : '#8db8e6';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Primed pale crescent sigil flashing above Knight's horns when release-ready!
      if (holdRatio >= 1) {
        const pulse = 1 + Math.sin(time * 24) * 0.14;
        ctx.save();
        ctx.translate(0, -36);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#050810';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-14, 2);
        ctx.quadraticCurveTo(0, -14, 14, 2);
        ctx.quadraticCurveTo(0, -5, -14, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    } else {
      // Subtle dark Void-smoke halo hinting Ultimate is ready
      ctx.save();
      ctx.translate(cx, cy - 6);
      for (let i = 0; i < 3; i++) {
        const a = time * 2.4 + i * 2.09;
        const px = Math.cos(a) * 24;
        const py = Math.sin(a) * 16 - 4;
        ctx.fillStyle = '#070b14';
        ctx.strokeStyle = 'rgba(220, 238, 255, 0.75)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    return;
  }

  // 2. ARCHER: Orbiting crimson silk diamond seals when 5/5 ready (flaring brighter while mid-air!)
  if (p.characterClass === 'archer' && ready) {
    ctx.save();
    ctx.translate(cx, cy - 4);
    const airborne = !p.grounded;
    const orbitR = airborne ? 30 : 23;
    for (let i = 0; i < 5; i++) {
      const a = time * (airborne ? 4.4 : 2.2) + (i * Math.PI * 2) / 5;
      const sx = Math.cos(a) * orbitR;
      const sy = Math.sin(a) * (orbitR * 0.62);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a);
      ctx.fillStyle = airborne ? '#ffd9e6' : '#e46a8c';
      ctx.strokeStyle = '#08040c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(3.2, 0);
      ctx.lineTo(0, 4.5);
      ctx.lineTo(-3.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // 3. MAGE: 3 orbiting Lunar Runes when ready + bright expanding astrolabe ring during double-tap window
  if (p.characterClass === 'mage' && ready) {
    ctx.save();
    ctx.translate(cx, cy - 6);
    const windowOpen = p.ultimateDoubleTapTimer > 0;
    if (windowOpen) {
      const t = 1 - p.ultimateDoubleTapTimer / 0.42;
      const r = 24 + t * 28;
      ctx.strokeStyle = `rgba(146, 236, 255, ${1 - t * 0.6})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(248, 224, 152, ${0.85 - t * 0.5})`;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 6, time * 4, time * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (let i = 0; i < 3; i++) {
      const a = time * (windowOpen ? 6.5 : 2.3) + (i * Math.PI * 2) / 3;
      const rx = Math.cos(a) * (windowOpen ? 32 : 25);
      const ry = Math.sin(a) * 18 - 6;
      ctx.fillStyle = windowOpen ? '#ffffff' : '#8ce8ff';
      ctx.strokeStyle = '#050914';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(rx, ry, windowOpen ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Hand-inked Hollow Knight Ultimate Setpiece Renderers for all 3 Classes!
 */
export function drawActiveUltimate(
  ctx: CanvasRenderingContext2D,
  ult: ActiveUltimate,
  time: number
): void {
  const progress = 1 - Math.max(0, Math.min(1, ult.timer / Math.max(0.01, ult.duration)));
  const fadeOut = ult.timer < 0.28 ? Math.max(0, ult.timer / 0.28) : 1;
  const fadeIn = Math.min(1, progress * 7);
  const alpha = fadeIn * fadeOut;

  if (ult.kind === 'void_shriek') {
    drawVoidShriekUltimate(ctx, ult, progress, alpha, time);
  } else if (ult.kind === 'crimson_barrage') {
    drawCrimsonBarrageUltimate(ctx, ult, progress, alpha, time);
  } else {
    drawAstralSingularityUltimate(ctx, ult, progress, alpha, time);
  }
}

function drawVoidShriekUltimate(
  ctx: CanvasRenderingContext2D,
  ult: ActiveUltimate,
  progress: number,
  alpha: number,
  time: number
): void {
  ctx.save();
  ctx.translate(ult.x, ult.y - 24);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const burstScale = 0.72 + Math.sin(Math.min(1, progress * 2.2) * Math.PI * 0.5) * 0.34;
  const radius = 215 * burstScale;

  // 1. Deep Abyssal ink aura & cathedral scream column rising upward
  const voidGrad = ctx.createRadialGradient(0, -10, 12, 0, -25, radius * 1.12);
  voidGrad.addColorStop(0, 'rgba(5, 8, 15, 0.94)');
  voidGrad.addColorStop(0.55, 'rgba(8, 12, 22, 0.78)');
  voidGrad.addColorStop(0.85, 'rgba(20, 32, 54, 0.32)');
  voidGrad.addColorStop(1, 'rgba(8, 12, 22, 0)');
  ctx.fillStyle = voidGrad;
  ctx.beginPath();
  ctx.ellipse(0, -34, radius * 1.05, radius * 1.18, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Eight writhing hand-inked black Void tendrils lashing outward with pale soul rims
  for (let i = 0; i < 8; i++) {
    const baseAngle = -Math.PI * 0.92 + (i / 7) * (Math.PI * 1.84) - Math.PI * 0.5;
    const wave = Math.sin(time * 18 + i * 1.7) * 0.28;
    const len = (155 + (i % 3) * 34) * burstScale;
    const midX = Math.cos(baseAngle + wave) * (len * 0.54);
    const midY = Math.sin(baseAngle + wave) * (len * 0.54) - 24;
    const endX = Math.cos(baseAngle - wave * 0.7) * len;
    const endY = Math.sin(baseAngle - wave * 0.7) * len - 38;

    // Pale outer rim glow
    ctx.strokeStyle = 'rgba(225, 242, 255, 0.78)';
    ctx.lineWidth = 11 * (1 - progress * 0.35);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();

    // Thick obsidian Void tendril core
    ctx.strokeStyle = '#04060c';
    ctx.lineWidth = 7.5 * (1 - progress * 0.35);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.stroke();
  }

  // 3. Three ascending howling Shade Mask apparitions inside the shriek dome
  const masks = [
    { ox: -78, oy: -48, scale: 0.82, rot: -0.22 },
    { ox: 0, oy: -102, scale: 1.18, rot: 0 },
    { ox: 78, oy: -48, scale: 0.82, rot: 0.22 },
  ];
  for (let m = 0; m < masks.length; m++) {
    const mk = masks[m];
    const rise = progress * 46;
    const jitterX = Math.sin(time * 44 + m * 3.1) * 3;
    ctx.save();
    ctx.translate(mk.ox + jitterX, mk.oy - rise);
    ctx.rotate(mk.rot);
    ctx.scale(mk.scale * burstScale, mk.scale * burstScale);

    // Jagged howling shade mask silhouette
    ctx.fillStyle = '#050810';
    ctx.strokeStyle = '#eaf5ff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-24, -12);
    ctx.quadraticCurveTo(-30, -34, -12, -26);
    ctx.quadraticCurveTo(0, -18, 12, -26);
    ctx.quadraticCurveTo(30, -34, 24, -12);
    ctx.quadraticCurveTo(28, 14, 0, 26);
    ctx.quadraticCurveTo(-28, 14, -24, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Blazing hollow white shriek eyes & open screaming void maw
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-9, -4, 4.4, 7.2, -0.14, 0, Math.PI * 2);
    ctx.ellipse(9, -4, 4.4, 7.2, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 12, 6.2, 8.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // 4. Expanding pale resonance scream rings
  for (let r = 0; r < 2; r++) {
    const ringPhase = (progress * 3.2 + r * 0.5) % 1;
    const rr = 34 + ringPhase * 215;
    ctx.strokeStyle = `rgba(235, 246, 255, ${(1 - ringPhase) * 0.85})`;
    ctx.lineWidth = 3.2 * (1 - ringPhase) + 0.8;
    ctx.beginPath();
    ctx.ellipse(0, -24, rr, rr * 0.84, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCrimsonBarrageUltimate(
  ctx: CanvasRenderingContext2D,
  ult: ActiveUltimate,
  progress: number,
  alpha: number,
  time: number
): void {
  ctx.save();
  ctx.translate(ult.x, ult.y);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Six taut luminous crimson silk anchor threads suspending Vespera to the cavern ceiling
  for (let i = 0; i < 6; i++) {
    const spread = (i - 2.5) * 44;
    const sway = Math.sin(time * 12 + i * 1.4) * 5;
    ctx.strokeStyle = 'rgba(248, 168, 196, 0.52)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(spread * 0.12, -16);
    ctx.quadraticCurveTo(spread * 0.55 + sway, -150, spread * 1.45, -340);
    ctx.stroke();
  }

  // 2. Sweeping hand-inked Crimson Silk Moth Wings unfurled behind Vespera!
  const flap = Math.sin(time * 14) * 0.08;
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(flap);

    const wingGrad = ctx.createLinearGradient(8, -46, 108, 22);
    wingGrad.addColorStop(0, 'rgba(255, 224, 236, 0.92)');
    wingGrad.addColorStop(0.45, 'rgba(218, 66, 108, 0.82)');
    wingGrad.addColorStop(1, 'rgba(116, 20, 48, 0.42)');

    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = '#09040c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(8, -10);
    ctx.bezierCurveTo(44, -68, 96, -54, 114, -22);
    ctx.bezierCurveTo(96, -4, 84, 8, 98, 24);
    ctx.bezierCurveTo(66, 30, 34, 18, 8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner pale-gold silk filigree veins
    ctx.strokeStyle = 'rgba(255, 232, 240, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(14, -6);
    ctx.quadraticCurveTo(56, -38, 98, -20);
    ctx.moveTo(14, 0);
    ctx.quadraticCurveTo(54, -4, 84, 16);
    ctx.stroke();

    ctx.restore();
  }

  // 3. Gigantic ethereal Pale-Crimson Greatbow Sigil drawn in front of Vespera
  ctx.save();
  ctx.scale(ult.facing, 1);
  const bowPull = 0.5 + Math.sin(time * 28) * 0.5;
  ctx.strokeStyle = '#09040c';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(22, -62);
  ctx.quadraticCurveTo(66, 0, 22, 62);
  ctx.stroke();
  ctx.strokeStyle = '#ffe2ec';
  ctx.lineWidth = 3.1;
  ctx.stroke();

  // Pulsing crimson silk bowstring
  ctx.strokeStyle = '#ff84aa';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(22, -60);
  ctx.lineTo(12 - bowPull * 14, 0);
  ctx.lineTo(22, 60);
  ctx.stroke();

  // Expanding crimson eclipse crest ring behind the bow
  const ringR = 54 + Math.sin(progress * Math.PI) * 28;
  ctx.strokeStyle = 'rgba(255, 190, 212, 0.56)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, ringR, time * 3, time * 3 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
  ctx.restore();
}

function drawAstralSingularityUltimate(
  ctx: CanvasRenderingContext2D,
  ult: ActiveUltimate,
  progress: number,
  alpha: number,
  time: number
): void {
  ctx.save();
  ctx.translate(ult.x, ult.y);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Swell dramatically right before final Supernova detonation
  const finaleBuild = progress > 0.78 ? 1 + ((progress - 0.78) / 0.22) * 0.28 : 1;
  const r = 152 * Math.min(1, progress * 5.5) * finaleBuild;

  // 1. Deep sapphire-indigo gravitational field glow
  const fieldGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, r * 1.18);
  fieldGrad.addColorStop(0, 'rgba(6, 12, 28, 0.96)');
  fieldGrad.addColorStop(0.28, 'rgba(34, 122, 198, 0.42)');
  fieldGrad.addColorStop(0.68, 'rgba(116, 224, 255, 0.16)');
  fieldGrad.addColorStop(1, 'rgba(18, 42, 86, 0)');
  ctx.fillStyle = fieldGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
  ctx.fill();

  // 2. Outer rotating golden-ivory Astrolabe Ring with degree ticks
  ctx.save();
  ctx.rotate(time * 0.85);
  ctx.strokeStyle = '#060c1a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 206, 148, 0.86)';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Carved astrolabe tick notches + 4 cardinal Lunar Crescents
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const inner = i % 3 === 0 ? r - 12 : r - 6;
    ctx.strokeStyle = i % 3 === 0 ? '#9beaff' : 'rgba(232, 206, 148, 0.58)';
    ctx.lineWidth = i % 3 === 0 ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3));
    ctx.stroke();
  }

  for (let m = 0; m < 4; m++) {
    const ma = (m * Math.PI) / 2;
    ctx.save();
    ctx.rotate(ma);
    ctx.translate(r, 0);
    ctx.fillStyle = '#e8fbff';
    ctx.strokeStyle = '#060c1a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0.45, Math.PI * 2 - 0.45);
    ctx.quadraticCurveTo(1, 0, Math.cos(0.45) * 8.5, Math.sin(0.45) * 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 3. Counter-rotating inner Soul-Sanctum Hexagram Geometry
  ctx.save();
  ctx.rotate(-time * 1.45);
  const innerR = r * 0.66;
  ctx.strokeStyle = 'rgba(134, 232, 255, 0.82)';
  ctx.lineWidth = 1.8;
  for (let tri = 0; tri < 2; tri++) {
    ctx.beginPath();
    for (let v = 0; v < 3; v++) {
      const a = (v * Math.PI * 2) / 3 + (tri * Math.PI) / 3;
      const vx = Math.cos(a) * innerR;
      const vy = Math.sin(a) * innerR;
      if (v === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 4. Event Horizon Abyss-Sapphire Core with bright cyan corona
  const coreR = (22 + Math.sin(time * 22) * 3.5) * finaleBuild;
  ctx.fillStyle = '#040814';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#6fe2ff';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, 0, coreR + 6, 0, Math.PI * 2);
  ctx.stroke();

  // 5. Crackling celestial lightning arcs lashing out to targets (or orbiting perimeter)
  const targets =
    ult.boltTargets.length > 0
      ? ult.boltTargets
      : [
          { x: ult.x + Math.cos(time * 5.2) * r * 0.9, y: ult.y + Math.sin(time * 5.2) * r * 0.9 },
          { x: ult.x + Math.cos(time * 5.2 + 2.1) * r * 0.9, y: ult.y + Math.sin(time * 5.2 + 2.1) * r * 0.9 },
          { x: ult.x + Math.cos(time * 5.2 + 4.2) * r * 0.9, y: ult.y + Math.sin(time * 5.2 + 4.2) * r * 0.9 },
        ];

  for (let b = 0; b < targets.length; b++) {
    const tx = targets[b].x - ult.x;
    const ty = targets[b].y - ult.y;
    const segs = 5;
    ctx.strokeStyle = '#6ce2ff';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let s = 1; s < segs; s++) {
      const f = s / segs;
      const jitter = Math.sin(time * 62 + b * 9.3 + s * 4.7) * 14;
      const nx = -ty / (Math.hypot(tx, ty) || 1);
      const ny = tx / (Math.hypot(tx, ty) || 1);
      ctx.lineTo(tx * f + nx * jitter, ty * f + ny * jitter);
    }
    ctx.lineTo(tx, ty);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.7;
    ctx.stroke();
  }

  ctx.restore();
}

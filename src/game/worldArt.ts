import type {
  BenchProp,
  BoulderPusherNpc,
  BoulderRamp,
  GeoCoin,
  GeoDeposit,
  GrassBlade,
  HangingLantern,
  Platform,
  RelicPickup,
  RollingBoulder,
  SoulTotem,
  SpikeHazard,
} from './types';

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Multi-layered atmospheric Hallownest gothic parallax:
 * - Layer 1 (0.18x): Distant cathedral silhouettes, cavern stalactite vaults, and volumetric light shafts.
 * - Layer 2 (0.38x): Fluted carved Hallownest columns, pointed gothic rib-arches, chains, and Greenpath vine curtains.
 */
export function drawGothicParallax(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  camX: number,
  time: number,
  biome: 'dirtmouth' | 'crossroads' | 'greenpath' | 'city_of_tears'
): void {
  const isGreen = biome === 'greenpath';
  const isCity = biome === 'city_of_tears';
  ctx.save();

  // === LAYER 1: FAR CAVERN VAULTS & VOLUMETRIC LIGHT SHAFTS (0.18x) ===
  const farSpacing = 420;
  const farX = camX * 0.18;
  const farFirst = Math.floor(farX / farSpacing) - 1;
  const farCount = Math.ceil(viewW / farSpacing) + 3;

  for (let i = 0; i < farCount; i++) {
    const idx = farFirst + i;
    const sx = idx * farSpacing - farX;
    const h1 = hash1(idx * 3.17);
    const h2 = hash1(idx * 7.91 + 11);

    // Subtle volumetric diagonal cavern light shaft
    if (h1 > 0.34) {
      const rayW = 72 + h2 * 64;
      const rayPulse = 0.78 + 0.22 * Math.sin(time * 0.55 + idx * 1.9);
      const rayX = sx + 90 + h1 * 180;
      const rayGrad = ctx.createLinearGradient(rayX, 0, rayX + 110, viewH * 0.92);
      if (isGreen) {
        rayGrad.addColorStop(0, `rgba(128, 224, 174, ${0.13 * rayPulse})`);
        rayGrad.addColorStop(0.55, `rgba(74, 176, 134, ${0.06 * rayPulse})`);
        rayGrad.addColorStop(1, 'rgba(32, 92, 70, 0)');
      } else if (isCity) {
        rayGrad.addColorStop(0, `rgba(124, 186, 255, ${0.14 * rayPulse})`);
        rayGrad.addColorStop(0.55, `rgba(76, 132, 224, ${0.07 * rayPulse})`);
        rayGrad.addColorStop(1, 'rgba(26, 56, 128, 0)');
      } else {
        rayGrad.addColorStop(0, `rgba(154, 194, 238, ${0.11 * rayPulse})`);
        rayGrad.addColorStop(0.55, `rgba(98, 138, 188, ${0.05 * rayPulse})`);
        rayGrad.addColorStop(1, 'rgba(40, 68, 108, 0)');
      }
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(rayX, 0);
      ctx.lineTo(rayX + rayW, 0);
      ctx.lineTo(rayX + rayW + 140, viewH);
      ctx.lineTo(rayX + 75, viewH);
      ctx.closePath();
      ctx.fill();
    }

    // Distant hazy ruined cathedral silhouette & spire (or City of Tears bell-tower skyline!)
    const spireX = sx + 52 + h2 * 110;
    const spireW = isCity ? 104 + h1 * 64 : 86 + h1 * 54;
    const spireTop = viewH * (isCity ? 0.14 + h1 * 0.14 : 0.26 + h1 * 0.14);
    ctx.fillStyle = isGreen
      ? 'rgba(9, 28, 22, 0.56)'
      : isCity
        ? 'rgba(10, 21, 44, 0.72)'
        : 'rgba(10, 17, 30, 0.58)';
    ctx.beginPath();
    ctx.moveTo(spireX, viewH);
    ctx.lineTo(spireX, spireTop + 48);
    if (isCity) {
      // Pointed City of Tears gothic roof spire with needle finial
      ctx.lineTo(spireX - 10, spireTop + 48);
      ctx.lineTo(spireX + spireW * 0.5, spireTop - 24);
      ctx.lineTo(spireX + spireW + 10, spireTop + 48);
      ctx.lineTo(spireX + spireW, spireTop + 48);
    } else {
      ctx.quadraticCurveTo(spireX + spireW * 0.5, spireTop - 18, spireX + spireW, spireTop + 42);
    }
    ctx.lineTo(spireX + spireW, viewH);
    ctx.closePath();
    ctx.fill();

    // Recessed distant gothic lancet / warm rain-tower windows
    if (isCity) {
      for (let wRow = 0; wRow < 2; wRow++) {
        for (let wCol = 0; wCol < 2; wCol++) {
          const wx = spireX + spireW * (0.32 + wCol * 0.36);
          const wy = spireTop + 72 + wRow * 58;
          const lit = hash1(idx * 17 + wRow * 3 + wCol) > 0.38;
          ctx.fillStyle = lit ? 'rgba(242, 198, 126, 0.28)' : 'rgba(116, 172, 238, 0.24)';
          ctx.beginPath();
          ctx.moveTo(wx - 7, wy + 26);
          ctx.lineTo(wx - 7, wy + 7);
          ctx.quadraticCurveTo(wx, wy - 7, wx + 7, wy + 7);
          ctx.lineTo(wx + 7, wy + 26);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else {
      ctx.fillStyle = isGreen ? 'rgba(56, 128, 98, 0.15)' : 'rgba(72, 108, 152, 0.14)';
      const winX = spireX + spireW * 0.5;
      const winY = spireTop + 64;
      ctx.beginPath();
      ctx.moveTo(winX - 10, winY + 46);
      ctx.lineTo(winX - 10, winY + 12);
      ctx.quadraticCurveTo(winX, winY - 10, winX + 10, winY + 12);
      ctx.lineTo(winX + 10, winY + 46);
      ctx.closePath();
      ctx.fill();
    }

    // Far ceiling cavern stalactite cluster silhouette
    ctx.fillStyle = isGreen
      ? 'rgba(6, 20, 16, 0.62)'
      : isCity
        ? 'rgba(6, 13, 28, 0.68)'
        : 'rgba(6, 11, 21, 0.64)';
    ctx.beginPath();
    ctx.moveTo(sx - 10, 0);
    ctx.lineTo(sx + farSpacing + 10, 0);
    ctx.lineTo(sx + farSpacing, 34 + h1 * 24);
    ctx.quadraticCurveTo(sx + farSpacing * 0.72, 68 + h2 * 38, sx + farSpacing * 0.55, 28 + h1 * 18);
    ctx.quadraticCurveTo(sx + farSpacing * 0.34, 82 + h1 * 32, sx + farSpacing * 0.16, 36 + h2 * 22);
    ctx.lineTo(sx, 26 + h2 * 20);
    ctx.closePath();
    ctx.fill();
  }

  // === LAYER 2: MID-GROUND SCULPTED HALLOWNEST COLUMNS & POINTED ARCHES (0.38x) ===
  const spacing = 360;
  const midX = camX * 0.38;
  const firstIdx = Math.floor(midX / spacing) - 1;
  const count = Math.ceil(viewW / spacing) + 3;

  for (let i = 0; i < count; i++) {
    const idx = firstIdx + i;
    const sx = Math.round(idx * spacing - midX);
    const hA = hash1(idx * 5.13 + 2);
    const hB = hash1(idx * 9.37 + 5);
    const isBroken = hA > 0.76;

    const colX = sx + 22;
    const colW = 46;
    const colGrad = ctx.createLinearGradient(colX, 0, colX + colW, 0);
    if (isGreen) {
      colGrad.addColorStop(0, 'rgba(7, 22, 18, 0.84)');
      colGrad.addColorStop(0.28, 'rgba(18, 48, 38, 0.78)');
      colGrad.addColorStop(0.7, 'rgba(10, 29, 23, 0.82)');
      colGrad.addColorStop(1, 'rgba(5, 16, 13, 0.88)');
    } else {
      colGrad.addColorStop(0, 'rgba(8, 13, 24, 0.86)');
      colGrad.addColorStop(0.26, 'rgba(22, 34, 56, 0.8)');
      colGrad.addColorStop(0.68, 'rgba(13, 21, 36, 0.84)');
      colGrad.addColorStop(1, 'rgba(6, 10, 18, 0.9)');
    }

    // Carved fluted column body (or weathered broken ruin column)
    ctx.fillStyle = colGrad;
    if (isBroken) {
      const breakY = viewH * (0.28 + hB * 0.12);
      ctx.beginPath();
      ctx.moveTo(colX, 0);
      ctx.lineTo(colX + colW, 0);
      ctx.lineTo(colX + colW, breakY);
      ctx.lineTo(colX + colW * 0.68, breakY + 18);
      ctx.lineTo(colX + colW * 0.35, breakY + 6);
      ctx.lineTo(colX, breakY + 22);
      ctx.closePath();
      ctx.fill();

      // Lower broken column stump
      const stumpY = breakY + 130;
      ctx.beginPath();
      ctx.moveTo(colX, viewH);
      ctx.lineTo(colX, stumpY + 14);
      ctx.lineTo(colX + colW * 0.42, stumpY);
      ctx.lineTo(colX + colW * 0.72, stumpY + 16);
      ctx.lineTo(colX + colW, stumpY + 4);
      ctx.lineTo(colX + colW, viewH);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(colX, 0, colW, viewH);

      // Subtle vertical fluting grooves & left moonlight rim
      ctx.fillStyle = isGreen ? 'rgba(68, 146, 114, 0.16)' : 'rgba(92, 130, 174, 0.16)';
      ctx.fillRect(colX + 6, 0, 4, viewH);
      ctx.fillStyle = 'rgba(3, 6, 12, 0.38)';
      ctx.fillRect(colX + 16, 0, 3, viewH);
      ctx.fillRect(colX + 27, 0, 3, viewH);

      // Stepped gothic capital & carved collar bands
      const capY = viewH * 0.31;
      ctx.fillStyle = isGreen ? 'rgba(22, 56, 44, 0.85)' : 'rgba(24, 38, 60, 0.86)';
      ctx.fillRect(colX - 8, capY, colW + 16, 12);
      ctx.fillRect(colX - 4, capY + 12, colW + 8, 9);
      ctx.fillStyle = isGreen ? 'rgba(84, 168, 130, 0.28)' : 'rgba(104, 144, 188, 0.26)';
      ctx.fillRect(colX - 8, capY, colW + 16, 2);

      // Lower carved plinth band
      const baseY = viewH * 0.72;
      ctx.fillStyle = isGreen ? 'rgba(20, 50, 39, 0.84)' : 'rgba(20, 32, 52, 0.84)';
      ctx.fillRect(colX - 6, baseY, colW + 12, 14);
    }

    // Pointed gothic cathedral rib-arch spanning to next column (with dark recessed spandrel)
    const archStartX = colX + colW - 2;
    const archEndX = sx + spacing + 24;
    const archMidX = (archStartX + archEndX) * 0.5;
    const springY = viewH * 0.34;
    const apexY = viewH * 0.08;

    // Dark recessed upper spandrel shadow
    ctx.fillStyle = isGreen ? 'rgba(5, 16, 13, 0.54)' : 'rgba(5, 9, 17, 0.56)';
    ctx.beginPath();
    ctx.moveTo(archStartX, 0);
    ctx.lineTo(archEndX, 0);
    ctx.lineTo(archEndX, springY);
    ctx.quadraticCurveTo(archEndX - 18, apexY + 26, archMidX, apexY);
    ctx.quadraticCurveTo(archStartX + 18, apexY + 26, archStartX, springY);
    ctx.closePath();
    ctx.fill();

    // Sculpted pointed stone arch molding (outer dark rib + inner highlighted bevel)
    ctx.strokeStyle = isGreen ? 'rgba(22, 56, 44, 0.78)' : 'rgba(26, 40, 64, 0.78)';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(archStartX, springY);
    ctx.quadraticCurveTo(archStartX + 18, apexY + 26, archMidX, apexY);
    ctx.quadraticCurveTo(archEndX - 18, apexY + 26, archEndX, springY);
    ctx.stroke();

    ctx.strokeStyle = isGreen ? 'rgba(78, 156, 120, 0.3)' : 'rgba(98, 136, 178, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(archStartX + 4, springY);
    ctx.quadraticCurveTo(archStartX + 22, apexY + 30, archMidX, apexY + 5);
    ctx.quadraticCurveTo(archEndX - 22, apexY + 30, archEndX - 4, springY);
    ctx.stroke();

    // Carved Hallownest rose-crest keystone medallion at apex
    ctx.save();
    ctx.translate(archMidX, apexY + 4);
    ctx.fillStyle = isGreen ? 'rgba(28, 72, 56, 0.85)' : 'rgba(30, 46, 72, 0.85)';
    ctx.strokeStyle = isGreen ? 'rgba(98, 186, 146, 0.36)' : 'rgba(116, 156, 198, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(10, -4, 12, 2);
    ctx.quadraticCurveTo(6, 12, 0, 16);
    ctx.quadraticCurveTo(-6, 12, -12, 2);
    ctx.quadraticCurveTo(-10, -4, 0, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // City of Tears stained-glass rose window medallion & iron balcony railing inside each bay
    if (isCity) {
      const roseY = viewH * 0.44;
      const roseGrad = ctx.createRadialGradient(archMidX, roseY, 4, archMidX, roseY, 48);
      roseGrad.addColorStop(0, 'rgba(144, 210, 255, 0.24)');
      roseGrad.addColorStop(0.55, 'rgba(78, 124, 214, 0.16)');
      roseGrad.addColorStop(1, 'rgba(20, 38, 86, 0)');
      ctx.fillStyle = roseGrad;
      ctx.beginPath();
      ctx.arc(archMidX, roseY, 48, 0, Math.PI * 2);
      ctx.fill();

      // Ornate stained-glass tracery spokes
      ctx.strokeStyle = 'rgba(116, 166, 224, 0.26)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(archMidX, roseY, 34, 0, Math.PI * 2);
      ctx.arc(archMidX, roseY, 15, 0, Math.PI * 2);
      for (let sp = 0; sp < 8; sp++) {
        const ang = (sp * Math.PI) / 4;
        ctx.moveTo(archMidX + Math.cos(ang) * 15, roseY + Math.sin(ang) * 15);
        ctx.lineTo(archMidX + Math.cos(ang) * 34, roseY + Math.sin(ang) * 34);
      }
      ctx.stroke();

      // Distant wrought-iron royal balcony railing across lower bay
      const railY = viewH * 0.72;
      ctx.strokeStyle = 'rgba(72, 110, 162, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(archStartX, railY);
      ctx.lineTo(archEndX, railY);
      ctx.moveTo(archStartX, railY + 18);
      ctx.lineTo(archEndX, railY + 18);
      for (let rx = archStartX + 18; rx < archEndX - 10; rx += 22) {
        ctx.moveTo(rx, railY);
        ctx.lineTo(rx, railY + 18);
      }
      ctx.stroke();
    } else if (isGreen) {
      const sway = Math.sin(time * 1.15 + idx * 1.7) * 8;
      for (let v = 0; v < 2; v++) {
        const vx = archStartX + 68 + v * 142 + hB * 24;
        const vLen = viewH * (0.26 + hash1(idx * 13 + v) * 0.22);
        ctx.strokeStyle = 'rgba(38, 102, 76, 0.62)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(vx, 0);
        ctx.quadraticCurveTo(vx + sway * 0.5, vLen * 0.55, vx + sway, vLen);
        ctx.stroke();

        // Hand-inked vine leaves along each hanging tendril
        ctx.fillStyle = 'rgba(54, 134, 98, 0.56)';
        for (let l = 28; l < vLen - 10; l += 22) {
          const t = l / vLen;
          const lx = vx + sway * t * t;
          const dir = (Math.floor(l / 22) + v) % 2 === 0 ? 1 : -1;
          ctx.beginPath();
          ctx.moveTo(lx, l);
          ctx.quadraticCurveTo(lx + dir * 10, l - 4, lx + dir * 13, l + 5);
          ctx.quadraticCurveTo(lx + dir * 5, l + 7, lx, l + 2);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (hB > 0.45) {
      const chainX = archMidX + (hA - 0.5) * 90;
      const chainLen = 85 + hB * 95;
      const cSway = Math.sin(time * 0.9 + idx * 2.1) * 5;
      ctx.strokeStyle = 'rgba(32, 48, 72, 0.52)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(chainX, apexY + 12);
      ctx.quadraticCurveTo(chainX + cSway * 0.5, apexY + 12 + chainLen * 0.5, chainX + cSway, apexY + 12 + chainLen);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Subtle low cavern atmospheric ground mist band
  const mistGrad = ctx.createLinearGradient(0, viewH * 0.68, 0, viewH);
  if (isGreen) {
    mistGrad.addColorStop(0, 'rgba(18, 56, 44, 0)');
    mistGrad.addColorStop(1, 'rgba(18, 58, 45, 0.24)');
  } else if (isCity) {
    mistGrad.addColorStop(0, 'rgba(32, 64, 118, 0)');
    mistGrad.addColorStop(1, 'rgba(34, 72, 134, 0.3)');
  } else {
    mistGrad.addColorStop(0, 'rgba(22, 36, 58, 0)');
    mistGrad.addColorStop(1, 'rgba(20, 34, 56, 0.22)');
  }
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, viewH * 0.68, viewW, viewH * 0.32);

  ctx.restore();
}

/**
 * Rich organic 2.5D foreground cavern framing (1.22x parallax):
 * Clustered stalactites & hanging roots along the top border, and silhouetted rock/fern tufts along the bottom rim.
 */
export function drawForegroundFraming(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  camX: number,
  time: number,
  biome: 'dirtmouth' | 'crossroads' | 'greenpath' | 'city_of_tears'
): void {
  const isGreen = biome === 'greenpath';
  const isCity = biome === 'city_of_tears';
  const spacing = 480;
  const fgX = camX * 1.22;
  const first = Math.floor(fgX / spacing) - 1;
  const count = Math.ceil(viewW / spacing) + 2;

  ctx.save();
  ctx.fillStyle = isGreen
    ? 'rgba(3, 11, 9, 0.84)'
    : isCity
      ? 'rgba(4, 9, 20, 0.86)'
      : 'rgba(3, 5, 11, 0.84)';

  for (let i = 0; i < count; i++) {
    const idx = first + i;
    const sx = Math.round(idx * spacing - fgX);
    const h = hash1(idx * 11.3);

    // Sculpted multi-tooth cavern stalactite overhang (top rim only — never obstructs HUD or playfield)
    const tipH = 30 + h * 26;
    ctx.beginPath();
    ctx.moveTo(sx - 24, 0);
    ctx.lineTo(sx + 88, 0);
    ctx.quadraticCurveTo(sx + 66, tipH * 0.62, sx + 54, tipH * 0.72);
    ctx.lineTo(sx + 44, tipH * 0.36);
    ctx.quadraticCurveTo(sx + 32, tipH * 0.9, sx + 24, tipH);
    ctx.lineTo(sx + 10, tipH * 0.44);
    ctx.quadraticCurveTo(sx - 6, tipH * 0.6, sx - 16, tipH * 0.22);
    ctx.closePath();
    ctx.fill();

    // Hanging silhouetted Greenpath fern sprig from top overhang
    if (isGreen) {
      const sway = Math.sin(time * 1.6 + idx) * 4;
      ctx.strokeStyle = 'rgba(4, 14, 11, 0.78)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sx + 24, tipH - 4);
      ctx.quadraticCurveTo(sx + 28 + sway * 0.5, tipH + 22, sx + 22 + sway, tipH + 42);
      ctx.stroke();
    }

    // Subtle dark foreground rock / fern silhouette skimming the bottom 20px edge
    const bx = sx + 210;
    const bh = 18 + hash1(idx * 4.7) * 16;
    ctx.beginPath();
    ctx.moveTo(bx - 48, viewH);
    ctx.quadraticCurveTo(bx - 24, viewH - bh * 0.9, bx - 6, viewH - bh * 0.55);
    ctx.quadraticCurveTo(bx + 14, viewH - bh * 1.15, bx + 36, viewH - bh * 0.45);
    ctx.lineTo(bx + 58, viewH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Hand-chiseled Hallownest stone platforms, mossy Greenpath ledges, gothic bridges, and crumbling ceilings.
 */
export function drawSculptedPlatforms(
  ctx: CanvasRenderingContext2D,
  platforms: Platform[],
  camX: number,
  viewW: number,
  time: number
): void {
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];
    if (p.broken) continue;
    if (p.x + p.w < camX - 96 || p.x > camX + viewW + 96) continue;

    if (p.kind === 'breakable') {
      drawBreakableSlab(ctx, p, time);
      continue;
    }

    if (p.kind === 'bridge') {
      drawGothicBridge(ctx, p);
      continue;
    }

    const isMoss = p.kind === 'moss';
    const isCity = p.kind === 'city';
    const isCeiling = Boolean(p.isCeiling);
    const isThinLedge = p.h <= 56 && !isCeiling;
    const isPillarWall = p.w <= 110 && p.h >= 110;

    // Clip wide world platforms (like the 10,440px cavern ceiling/floor) strictly to the visible viewport slice!
    const drawX = Math.max(p.x, Math.floor(camX - 72));
    const drawEndX = Math.min(p.x + p.w, Math.ceil(camX + viewW + 72));
    const drawW = drawEndX - drawX;
    if (drawW <= 0) continue;

    ctx.save();

    // 1. Deep chiseled subterranean body gradient
    const bodyGrad = ctx.createLinearGradient(drawX, p.y, drawX, p.y + Math.min(p.h, 240));
    if (isMoss) {
      bodyGrad.addColorStop(0, '#132d24');
      bodyGrad.addColorStop(0.22, '#0a1c17');
      bodyGrad.addColorStop(1, '#050d0b');
    } else if (isCity) {
      bodyGrad.addColorStop(0, '#182b4a');
      bodyGrad.addColorStop(0.24, '#0c172e');
      bodyGrad.addColorStop(1, '#050a16');
    } else {
      bodyGrad.addColorStop(0, '#162236');
      bodyGrad.addColorStop(0.22, '#0c1321');
      bodyGrad.addColorStop(1, '#050810');
    }
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(drawX, p.y, drawW, p.h);

    if (p.y >= 840) {
      ctx.restore();
      continue;
    }

    // 2. Pointed gothic carved stone niches inside thick floor blocks
    if (p.h > 92 && p.y > 100 && p.w >= 140) {
      const archStep = 148;
      const archStartIdx = Math.max(0, Math.floor((camX - 160 - (p.x + 26)) / archStep));
      const firstArch = p.x + 26 + archStartIdx * archStep;
      const lastArch = Math.min(p.x + p.w - 58, camX + viewW + 160);

      for (let ax = firstArch; ax < lastArch; ax += archStep) {
        const aw = 74;
        const archTop = p.y + 52;
        const archMid = ax + aw * 0.5;
        const archBottom = p.y + p.h;

        // Recessed pointed ogive gothic alcove
        ctx.fillStyle = isMoss ? '#06110e' : '#060a13';
        ctx.beginPath();
        ctx.moveTo(ax, archBottom);
        ctx.lineTo(ax, archTop + 34);
        ctx.quadraticCurveTo(ax + 4, archTop + 8, archMid, archTop);
        ctx.quadraticCurveTo(ax + aw - 4, archTop + 8, ax + aw, archTop + 34);
        ctx.lineTo(ax + aw, archBottom);
        ctx.closePath();
        ctx.fill();

        // Subtle inner stone bevel molding around pointed niche
        ctx.strokeStyle = isMoss ? 'rgba(56, 118, 92, 0.28)' : 'rgba(66, 94, 130, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ax + 2, archTop + 42);
        ctx.lineTo(ax + 2, archTop + 34);
        ctx.quadraticCurveTo(ax + 6, archTop + 10, archMid, archTop + 2);
        ctx.quadraticCurveTo(ax + aw - 6, archTop + 10, ax + aw - 2, archTop + 34);
        ctx.lineTo(ax + aw - 2, archTop + 42);
        ctx.stroke();

        // Tiny carved horizontal stone block seams between alcoves
        ctx.strokeStyle = 'rgba(3, 6, 12, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(ax - 24, p.y + 66);
        ctx.lineTo(ax - 2, p.y + 66);
        ctx.moveTo(ax - 16, p.y + 102);
        ctx.lineTo(ax - 2, p.y + 102);
        ctx.stroke();
      }
    }

    // 3. Tiered carved stonework bands & bevelled stone cornice trim on vertical walls & hanging undersides
    if (isPillarWall || isCeiling) {
      ctx.strokeStyle = isMoss ? 'rgba(52, 108, 86, 0.28)' : 'rgba(66, 94, 130, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let sy = p.y + 28; sy < p.y + p.h - 14; sy += 38) {
        ctx.moveTo(drawX + 4, sy);
        ctx.lineTo(drawEndX - 4, sy);
      }
      ctx.stroke();

      // Sculpted lower stone cornice molding (clean gothic masonry trim, never crude jagged triangles!)
      const corniceH = Math.min(10, Math.max(5, p.h * 0.12));
      ctx.fillStyle = isMoss ? '#0e241d' : isCity ? '#11223d' : '#111b2c';
      ctx.fillRect(drawX, p.y + p.h - corniceH, drawW, corniceH);
      ctx.strokeStyle = isMoss ? 'rgba(84, 152, 122, 0.26)' : isCity ? 'rgba(124, 168, 218, 0.28)' : 'rgba(110, 146, 186, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(drawX + 2, p.y + p.h - corniceH + 1);
      ctx.lineTo(drawEndX - 2, p.y + p.h - corniceH + 1);
      ctx.stroke();
      ctx.strokeStyle = '#04070d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(drawX, p.y + p.h);
      ctx.lineTo(drawEndX, p.y + p.h);
      ctx.stroke();
    }

    // 4. Floating thin ledges get organic jagged cavern rock undersides (world-locked to p.x!)
    if (isThinLedge) {
      const uStep = 24;
      const uIdx = Math.max(0, Math.floor((camX - 64 - (p.x + 4)) / uStep));
      const uStart = p.x + 4 + uIdx * uStep;
      const uEnd = Math.min(p.x + p.w - 4, camX + viewW + 64);
      if (uStart < uEnd) {
        ctx.fillStyle = isMoss ? '#091914' : '#080e1a';
        ctx.strokeStyle = '#03060c';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(uStart, p.y + p.h - 1);
        for (let ux = uStart; ux < uEnd; ux += uStep) {
          const h = hash1(ux * 0.37 + p.y);
          const drop = 5 + h * 11;
          ctx.lineTo(ux + 12, p.y + p.h + drop);
          ctx.lineTo(Math.min(uEnd, ux + uStep), p.y + p.h + 1 + hash1(ux * 0.71) * 4);
        }
        ctx.lineTo(uEnd, p.y + p.h - 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 5. Hand-chiseled top flagstones with varied widths, mortar joints, weathered cracks & moonlight rim
    if (!isCeiling) {
      const capH = Math.min(p.h, 30);
      const slabGrad = ctx.createLinearGradient(drawX, p.y, drawX, p.y + capH);
      if (isMoss) {
        slabGrad.addColorStop(0, '#2a624c');
        slabGrad.addColorStop(0.28, '#17382d');
        slabGrad.addColorStop(1, '#0c1f19');
      } else if (isCity) {
        slabGrad.addColorStop(0, '#3c6294');
        slabGrad.addColorStop(0.26, '#1f3659');
        slabGrad.addColorStop(1, '#0e1b33');
      } else {
        slabGrad.addColorStop(0, '#364d6d');
        slabGrad.addColorStop(0.24, '#1e2c42');
        slabGrad.addColorStop(1, '#101929');
      }
      ctx.fillStyle = slabGrad;
      ctx.fillRect(drawX, p.y, drawW, capH);

      // Subtle under-lip cornice shadow separating flagstones from wall below
      if (p.h > 34) {
        ctx.fillStyle = 'rgba(2, 4, 9, 0.72)';
        ctx.fillRect(drawX, p.y + capH, drawW, 4);
      }

      // Varied hand-carved flagstone blocks strictly locked to deterministic world-space cells (ZERO camera-scroll jitter!)
      const CELL = 62;
      const totalCells = Math.max(1, Math.ceil(p.w / CELL));
      const seamAt = (idx: number): number => {
        if (idx <= 0) return p.x;
        if (idx >= totalCells) return p.x + p.w;
        const base = p.x + idx * CELL;
        if (base >= p.x + p.w - 18) return p.x + p.w;
        return base + Math.round((hash1(idx * 1.97 + p.x * 0.013 + p.y * 0.17) - 0.5) * 18);
      };
      const startIdx = Math.max(0, Math.floor((camX - 110 - p.x) / CELL));
      const endIdx = Math.min(totalCells, Math.ceil((camX + viewW + 110 - p.x) / CELL));

      for (let idx = startIdx; idx < endIdx; idx++) {
        const bx = seamAt(idx);
        const nextBx = Math.min(p.x + p.w, seamAt(idx + 1));
        const bw = nextBx - bx;
        if (bw <= 4) continue;
        const h = hash1(idx * 3.17 + p.x * 0.019 + p.y * 0.11);

        // Top moonlight / sunlit emerald / glistening wet rain sheen on each stone slab
        ctx.fillStyle = isMoss
          ? h > 0.5
            ? '#74cfa4'
            : '#58b38a'
          : isCity
            ? h > 0.45
              ? '#98ccff'
              : '#6fa4db'
            : h > 0.5
              ? '#8eb0d6'
              : '#6f90b5';
        ctx.fillRect(bx + 2, p.y + 1, Math.max(0, bw - 5), isMoss ? 3 : isCity ? 2.8 : 2.2);

        // Live raindrop splash crowns dancing on City of Tears wet flagstones!
        if (isCity) {
          const splashPhase = (time * 2.8 + h * 7.3) % 1;
          if (splashPhase < 0.32) {
            const sp = splashPhase / 0.32;
            const sx = bx + bw * (0.25 + hash1(bx * 0.91) * 0.5);
            const alpha = (1 - sp) * 0.62;
            ctx.strokeStyle = `rgba(182, 224, 255, ${alpha})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(sx - 2 - sp * 5, p.y - sp * 4.5);
            ctx.lineTo(sx, p.y);
            ctx.lineTo(sx + 2 + sp * 5, p.y - sp * 4.5);
            ctx.stroke();
          }
        }

        // Chiseled mortar joint divider
        if (bx > p.x + 2) {
          ctx.strokeStyle = 'rgba(3, 6, 12, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(bx, p.y + 1);
          ctx.lineTo(bx + (h - 0.5) * 3, p.y + capH - 1);
          ctx.stroke();

          // Tiny vertical edge gleam right of mortar seam
          ctx.strokeStyle = isMoss ? 'rgba(116, 207, 164, 0.22)' : 'rgba(146, 182, 222, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx + 2, p.y + 4);
          ctx.lineTo(bx + 2, p.y + capH - 5);
          ctx.stroke();
        }

        // Occasional weathered hairline fracture inside a stone block
        if (h > 0.72 && bw > 34) {
          ctx.strokeStyle = 'rgba(4, 7, 14, 0.72)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(bx + bw * 0.42, p.y + 4);
          ctx.lineTo(bx + bw * 0.49, p.y + 13);
          ctx.lineTo(bx + bw * 0.44, p.y + 21);
          ctx.stroke();
        }

        // Lush drooping emerald moss drapes & tiny pale cave flora on top edges
        if (isMoss) {
          const drapeH = 7 + h * 11;
          ctx.fillStyle = h > 0.45 ? '#2f7357' : '#235943';
          ctx.beginPath();
          ctx.moveTo(bx + 1, p.y + 3);
          ctx.quadraticCurveTo(bx + bw * 0.3, p.y + drapeH + 4, bx + bw * 0.54, p.y + 6 + h * 4);
          ctx.quadraticCurveTo(bx + bw * 0.78, p.y + drapeH + 2, bx + bw - 2, p.y + 4);
          ctx.lineTo(bx + bw - 2, p.y);
          ctx.lineTo(bx + 1, p.y);
          ctx.closePath();
          ctx.fill();

          // Occasional tiny luminous jade cave sprout
          if (h > 0.8 && bx > p.x + 14 && bx < p.x + p.w - 18) {
            const mx = bx + bw * 0.5;
            ctx.strokeStyle = '#6ad4a4';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(mx, p.y);
            ctx.quadraticCurveTo(mx - 3, p.y - 7, mx - 6, p.y - 9);
            ctx.moveTo(mx, p.y);
            ctx.quadraticCurveTo(mx + 4, p.y - 8, mx + 7, p.y - 6);
            ctx.stroke();
          }
        } else if (h > 0.85 && p.h > 80 && bx > p.x + 20 && bx < p.x + p.w - 24) {
          // Hand-inked pale Hallownest cave mushroom pair on floor stones
          const mx = bx + bw * 0.52;
          ctx.strokeStyle = '#05080f';
          ctx.lineWidth = 1.4;
          ctx.fillStyle = '#384c6b';
          ctx.beginPath();
          ctx.moveTo(mx - 1.5, p.y);
          ctx.quadraticCurveTo(mx - 2.2, p.y - 4, mx - 1.2, p.y - 7.5);
          ctx.lineTo(mx + 1.4, p.y - 7.5);
          ctx.quadraticCurveTo(mx + 0.6, p.y - 4, mx + 1.6, p.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#99c0e6';
          ctx.beginPath();
          ctx.moveTo(mx - 5.8, p.y - 6.5);
          ctx.quadraticCurveTo(mx, p.y - 12.2, mx + 5.8, p.y - 6.5);
          ctx.quadraticCurveTo(mx, p.y - 5.4, mx - 5.8, p.y - 6.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#2d3f59';
          ctx.beginPath();
          ctx.moveTo(mx + 5.8, p.y);
          ctx.quadraticCurveTo(mx + 6.4, p.y - 3, mx + 6.8, p.y - 4.8);
          ctx.lineTo(mx + 8.4, p.y - 4.8);
          ctx.quadraticCurveTo(mx + 8.0, p.y - 2.5, mx + 8.2, p.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#7ba2cc';
          ctx.beginPath();
          ctx.moveTo(mx + 3.8, p.y - 4.2);
          ctx.quadraticCurveTo(mx + 7.5, p.y - 8.2, mx + 11.2, p.y - 4.2);
          ctx.quadraticCurveTo(mx + 7.5, p.y - 3.6, mx + 3.8, p.y - 4.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

      }
    }

    // Crisp hand-inked outer stone silhouette (clipped to viewport slice!)
    ctx.strokeStyle = '#03050a';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(drawX, p.y, drawW, p.h);

    ctx.restore();
  }
}

function drawGothicBridge(ctx: CanvasRenderingContext2D, p: Platform): void {
  ctx.save();
  // Chiseled stone deck with beveled iron trim
  const deckGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
  deckGrad.addColorStop(0, '#3a5273');
  deckGrad.addColorStop(0.35, '#1d2b40');
  deckGrad.addColorStop(1, '#0d1523');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(p.x, p.y, p.w, p.h);

  // Top moonlight rim highlight
  ctx.fillStyle = '#8eb1d6';
  ctx.fillRect(p.x + 2, p.y + 1, Math.max(0, p.w - 4), 2.2);

  // Deck stone seam ticks & iron rivets
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.6;
  for (let bx = p.x + 32; bx < p.x + p.w - 16; bx += 36) {
    ctx.beginPath();
    ctx.moveTo(bx, p.y + 1);
    ctx.lineTo(bx, p.y + p.h);
    ctx.stroke();
  }

  // Ornate wrought-iron gothic arch trusses beneath the bridge
  ctx.strokeStyle = '#2d415c';
  ctx.fillStyle = '#0b111d';
  ctx.lineWidth = 2;
  const span = 48;
  for (let bx = p.x + 6; bx < p.x + p.w - 18; bx += span) {
    const w = Math.min(span, p.x + p.w - 6 - bx);
    ctx.beginPath();
    ctx.moveTo(bx, p.y + p.h);
    ctx.lineTo(bx, p.y + p.h + 13);
    ctx.quadraticCurveTo(bx + w * 0.5, p.y + p.h + 1, bx + w, p.y + p.h + 13);
    ctx.lineTo(bx + w, p.y + p.h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(p.x, p.y, p.w, p.h);
  ctx.restore();
}

function drawBreakableSlab(ctx: CanvasRenderingContext2D, p: Platform, time: number): void {
  ctx.save();
  const pulse = 0.72 + 0.28 * Math.sin(time * 4.2);
  const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
  grad.addColorStop(0, '#2a4a42');
  grad.addColorStop(1, '#0e1d1a');
  ctx.fillStyle = grad;
  ctx.fillRect(p.x, p.y, p.w, p.h);

  ctx.fillStyle = '#6eb59b';
  ctx.fillRect(p.x + 2, p.y + 1, Math.max(0, p.w - 4), 3);

  // Glowing fractured Soul veins signaling Desolate Dive (↓ + E)
  ctx.strokeStyle = `rgba(164, 250, 220, ${0.75 * pulse})`;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x + p.w * 0.22, p.y + 2);
  ctx.lineTo(p.x + p.w * 0.36, p.y + p.h * 0.52);
  ctx.lineTo(p.x + p.w * 0.29, p.y + p.h - 2);
  ctx.moveTo(p.x + p.w * 0.36, p.y + p.h * 0.52);
  ctx.lineTo(p.x + p.w * 0.54, p.y + p.h * 0.38);
  ctx.moveTo(p.x + p.w * 0.7, p.y + 2);
  ctx.lineTo(p.x + p.w * 0.58, p.y + p.h * 0.64);
  ctx.lineTo(p.x + p.w * 0.74, p.y + p.h - 2);
  ctx.stroke();

  ctx.strokeStyle = '#040a08';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(p.x, p.y, p.w, p.h);
  ctx.restore();
}

/**
 * Ornate Hallownest wrought-iron hanging Lumafly lanterns.
 */
export function drawOrnateLantern(
  ctx: CanvasRenderingContext2D,
  l: HangingLantern,
  bx: number,
  by: number,
  sway: number,
  time: number
): void {
  ctx.save();
  // Segmented iron chain links
  ctx.strokeStyle = l.warmth === 'emerald' ? '#254a3c' : '#26354d';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(l.x, l.y);
  ctx.quadraticCurveTo(l.x + sway * 0.4, l.y + l.chainLength * 0.5, bx, by - 16);
  ctx.stroke();

  // Top suspension ring & gothic iron crown spire
  const ironStroke = l.warmth === 'emerald' ? '#5ea688' : '#587294';
  ctx.fillStyle = '#0c121e';
  ctx.strokeStyle = ironStroke;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(bx, by - 17, 3, 0, Math.PI * 2);
  ctx.stroke();

  // Ornate pointed lantern cap
  ctx.beginPath();
  ctx.moveTo(bx, by - 15);
  ctx.quadraticCurveTo(bx + 11, by - 12, bx + 13, by - 6);
  ctx.lineTo(bx - 13, by - 6);
  ctx.quadraticCurveTo(bx - 11, by - 12, bx, by - 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Faceted glass chamber with warm/emerald/pale interior glow
  const glassFill =
    l.warmth === 'amber'
      ? 'rgba(255, 226, 178, 0.25)'
      : l.warmth === 'emerald'
        ? 'rgba(176, 255, 218, 0.24)'
        : 'rgba(206, 236, 255, 0.24)';
  ctx.fillStyle = glassFill;
  ctx.beginPath();
  ctx.moveTo(bx - 9, by - 6);
  ctx.lineTo(bx + 9, by - 6);
  ctx.lineTo(bx + 7, by + 8);
  ctx.lineTo(bx - 7, by + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center iron muntin bar + lower pointed finial drop
  ctx.beginPath();
  ctx.moveTo(bx, by - 6);
  ctx.lineTo(bx, by + 16);
  ctx.moveTo(bx - 7, by + 8);
  ctx.lineTo(bx, by + 15);
  ctx.lineTo(bx + 7, by + 8);
  ctx.stroke();

  // Gently fluttering Lumafly orb inside glass
  const flyX = bx + Math.sin(time * 4.4 + l.phase) * 2.2;
  const flyY = by + 1 + Math.cos(time * 3.7 + l.phase) * 2.0;
  ctx.fillStyle =
    l.warmth === 'amber' ? '#fff2d9' : l.warmth === 'emerald' ? '#dcffef' : '#eff8ff';
  ctx.beginPath();
  ctx.arc(flyX, flyY, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Ornate Hallownest wrought-iron Sanctuary Bench with curled scrollwork & Lumafly glow.
 */
export function drawOrnateBench(
  ctx: CanvasRenderingContext2D,
  b: BenchProp,
  time: number,
  index: number
): void {
  ctx.save();
  // Ground contact shadow
  ctx.fillStyle = 'rgba(2, 4, 9, 0.55)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, 44, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Sculpted gothic backrest arch with dark iron body & filigree bars
  const backGrad = ctx.createLinearGradient(b.x, b.y - 50, b.x, b.y - 14);
  backGrad.addColorStop(0, '#223148');
  backGrad.addColorStop(1, '#101826');
  ctx.fillStyle = backGrad;
  ctx.strokeStyle = '#6884a8';
  ctx.lineWidth = 2.2;

  ctx.beginPath();
  ctx.moveTo(b.x - 36, b.y - 16);
  ctx.lineTo(b.x - 40, b.y - 36);
  ctx.quadraticCurveTo(b.x - 20, b.y - 44, b.x, b.y - 52);
  ctx.quadraticCurveTo(b.x + 20, b.y - 44, b.x + 40, b.y - 36);
  ctx.lineTo(b.x + 36, b.y - 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ornate gothic scrollwork slats inside backrest
  ctx.strokeStyle = '#4e6787';
  ctx.lineWidth = 1.6;
  for (let ox = -24; ox <= 24; ox += 12) {
    ctx.beginPath();
    ctx.moveTo(b.x + ox, b.y - 17);
    ctx.lineTo(b.x + ox * 0.9, b.y - 41 + Math.abs(ox) * 0.14);
    ctx.stroke();
  }
  // Center Hallownest crest diamond on bench crown
  ctx.fillStyle = '#92b2d6';
  ctx.beginPath();
  ctx.moveTo(b.x, b.y - 46);
  ctx.lineTo(b.x + 4.5, b.y - 40);
  ctx.lineTo(b.x, b.y - 34);
  ctx.lineTo(b.x - 4.5, b.y - 40);
  ctx.closePath();
  ctx.fill();

  // Curled wrought-iron armrests
  ctx.strokeStyle = '#7b99bd';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(b.x - 42, b.y - 18);
  ctx.quadraticCurveTo(b.x - 48, b.y - 26, b.x - 40, b.y - 29);
  ctx.moveTo(b.x + 42, b.y - 18);
  ctx.quadraticCurveTo(b.x + 48, b.y - 26, b.x + 40, b.y - 29);
  ctx.stroke();

  // Beveled dark-iron seat plank
  ctx.fillStyle = '#2d3f59';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2;
  ctx.fillRect(b.x - 44, b.y - 18, 88, 7.5);
  ctx.strokeRect(b.x - 44, b.y - 18, 88, 7.5);
  ctx.fillStyle = '#7e9ec4';
  ctx.fillRect(b.x - 42, b.y - 17.5, 84, 1.8);

  // Curved iron bench legs
  ctx.strokeStyle = '#5c7799';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(b.x - 34, b.y - 10);
  ctx.quadraticCurveTo(b.x - 36, b.y - 4, b.x - 40, b.y);
  ctx.moveTo(b.x + 34, b.y - 10);
  ctx.quadraticCurveTo(b.x + 36, b.y - 4, b.x + 40, b.y);
  ctx.stroke();

  // Hovering Sanctuary Lumaflies
  for (let k = 0; k < 2; k++) {
    const fx = b.x + (k === 0 ? -48 : 46) + Math.sin(time * (2.0 + k * 0.5) + index + k * 2) * 5;
    const fy = b.y - (k === 0 ? 44 : 36) + Math.cos(time * 1.7 + index + k) * 5;
    ctx.fillStyle = 'rgba(220, 242, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(fx, fy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eff8ff';
    ctx.beginPath();
    ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Monumental hand-carved Hallownest Soul Totem Statue:
 * Multi-tiered gothic altar plinth, sculpted stone cloak drapery, fluted twin beetle horns with crown prong,
 * chiseled weathered mask, etched glowing Soul crest sigil, and rising spectral motes.
 */
export function drawOrnateSoulTotem(
  ctx: CanvasRenderingContext2D,
  t: SoulTotem,
  time: number,
  index: number
): void {
  const cx = t.x + t.w * 0.5;
  const bottomY = t.y + t.h;
  const ratio = t.charges / t.maxCharges;
  const flash = t.hitFlash > 0;
  const pulse = ratio > 0 ? (0.62 + 0.38 * Math.sin(time * 3.1 + index)) * ratio : 0.08;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Deep grounded contact shadow beneath altar plinth
  ctx.fillStyle = 'rgba(2, 4, 9, 0.62)';
  ctx.beginPath();
  ctx.ellipse(cx, bottomY, t.w * 0.72, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const stoneGrad = ctx.createLinearGradient(t.x - 4, t.y - 12, t.x + t.w + 4, bottomY);
  if (flash) {
    stoneGrad.addColorStop(0, '#ffffff');
    stoneGrad.addColorStop(1, '#ffffff');
  } else {
    stoneGrad.addColorStop(0, '#5a7496');
    stoneGrad.addColorStop(0.32, '#344763');
    stoneGrad.addColorStop(0.72, '#1e2b40');
    stoneGrad.addColorStop(1, '#101724');
  }

  // 1. Two-tier carved gothic altar pedestal with bevel highlights
  ctx.fillStyle = flash ? '#ffffff' : '#1b2638';
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(t.x - 7, bottomY);
  ctx.lineTo(t.x - 5, bottomY - 9);
  ctx.lineTo(t.x + t.w + 5, bottomY - 9);
  ctx.lineTo(t.x + t.w + 7, bottomY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = stoneGrad;
  ctx.fillRect(t.x - 2, bottomY - 17, t.w + 4, 8);
  ctx.strokeRect(t.x - 2, bottomY - 17, t.w + 4, 8);
  if (!flash) {
    ctx.fillStyle = 'rgba(156, 192, 232, 0.38)';
    ctx.fillRect(t.x, bottomY - 16, t.w, 1.8);
  }

  // 2. Sculpted draped stone cloak & flared shoulder mantle
  ctx.fillStyle = stoneGrad;
  ctx.beginPath();
  ctx.moveTo(t.x + 2, bottomY - 17);
  ctx.bezierCurveTo(t.x + 4, t.y + 48, t.x + 3, t.y + 34, t.x + 8, t.y + 29);
  ctx.lineTo(t.x + t.w - 8, t.y + 29);
  ctx.bezierCurveTo(t.x + t.w - 3, t.y + 34, t.x + t.w - 4, t.y + 48, t.x + t.w - 2, bottomY - 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deep carved vertical cloak drapery folds + specular stone ridges
  if (!flash) {
    ctx.strokeStyle = 'rgba(4, 8, 16, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 10, t.y + 34);
    ctx.quadraticCurveTo(cx - 12, t.y + 52, cx - 13, bottomY - 18);
    ctx.moveTo(cx + 10, t.y + 34);
    ctx.quadraticCurveTo(cx + 12, t.y + 52, cx + 13, bottomY - 18);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(150, 188, 228, 0.3)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx - 8, t.y + 35);
    ctx.quadraticCurveTo(cx - 9, t.y + 50, cx - 10, bottomY - 19);
    ctx.stroke();
  }

  // 3. Ornate swept twin fluted beetle horns + ancient central crown spire
  ctx.fillStyle = flash ? '#ffffff' : '#3a4f6e';
  // Left carved horn
  ctx.beginPath();
  ctx.moveTo(cx - 10, t.y + 15);
  ctx.bezierCurveTo(cx - 26, t.y + 6, cx - 29, t.y - 11, cx - 11, t.y - 21);
  ctx.bezierCurveTo(cx - 17, t.y - 8, cx - 12, t.y + 3, cx - 4, t.y + 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right carved horn
  ctx.beginPath();
  ctx.moveTo(cx + 10, t.y + 15);
  ctx.bezierCurveTo(cx + 26, t.y + 6, cx + 29, t.y - 11, cx + 11, t.y - 21);
  ctx.bezierCurveTo(cx + 17, t.y - 8, cx + 12, t.y + 3, cx + 4, t.y + 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle central Pale crown prong between horns
  ctx.beginPath();
  ctx.moveTo(cx - 4, t.y + 6);
  ctx.lineTo(cx, t.y - 10);
  ctx.lineTo(cx + 4, t.y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 4. Sculpted weathered stone mask head with arched brow & jaw taper
  const headGrad = ctx.createRadialGradient(cx - 5, t.y + 14, 3, cx, t.y + 22, 22);
  if (flash) {
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(1, '#ffffff');
  } else {
    headGrad.addColorStop(0, '#6a87ad');
    headGrad.addColorStop(0.55, '#3b506e');
    headGrad.addColorStop(1, '#1c283b');
  }
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 14, t.y + 13);
  ctx.bezierCurveTo(cx - 16, t.y + 1, cx + 16, t.y + 1, cx + 14, t.y + 13);
  ctx.bezierCurveTo(cx + 14, t.y + 29, cx + 7, t.y + 39, cx, t.y + 41);
  ctx.bezierCurveTo(cx - 7, t.y + 39, cx - 14, t.y + 29, cx - 14, t.y + 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Carved stone brow ridge, moonlight rim & ancient weathered fissure crack
  if (!flash) {
    ctx.strokeStyle = 'rgba(176, 212, 248, 0.44)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - 11, t.y + 11);
    ctx.quadraticCurveTo(cx - 4, t.y + 6, cx + 4, t.y + 7);
    ctx.moveTo(cx - 12, t.y + 18);
    ctx.quadraticCurveTo(cx - 10, t.y + 30, cx - 3, t.y + 36);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(4, 7, 14, 0.78)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx + 7, t.y + 5);
    ctx.lineTo(cx + 4, t.y + 12);
    ctx.lineTo(cx + 9, t.y + 16);
    ctx.moveTo(cx - 9, t.y + 52);
    ctx.lineTo(cx - 4, t.y + 56);
    ctx.stroke();
  }

  // 5. Etched glowing Hallownest Soul Seal sigil on chest
  ctx.strokeStyle = `rgba(210, 240, 255, ${pulse * 0.9})`;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(cx, t.y + 44);
  ctx.lineTo(cx, bottomY - 22);
  ctx.moveTo(cx, t.y + 48);
  ctx.lineTo(cx + 5, t.y + 54);
  ctx.lineTo(cx, t.y + 60);
  ctx.lineTo(cx - 5, t.y + 54);
  ctx.closePath();
  ctx.stroke();

  // 6. Deep recessed eye sockets with pulsing Soul luminescence
  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.ellipse(cx - 5.8, t.y + 21, 3.6, 5.8, -0.1, 0, Math.PI * 2);
  ctx.ellipse(cx + 5.8, t.y + 21, 3.6, 5.8, 0.1, 0, Math.PI * 2);
  ctx.fill();

  if (ratio > 0) {
    ctx.fillStyle = `rgba(176, 228, 255, ${pulse * 0.45})`;
    ctx.beginPath();
    ctx.arc(cx - 5.8, t.y + 21, 6.2, 0, Math.PI * 2);
    ctx.arc(cx + 5.8, t.y + 21, 6.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = `rgba(244, 252, 255, ${pulse})`;
  ctx.beginPath();
  ctx.ellipse(cx - 5.8, t.y + 21, 2.3, 4.1, -0.1, 0, Math.PI * 2);
  ctx.ellipse(cx + 5.8, t.y + 21, 2.3, 4.1, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // 7. Gentle rising spectral Soul wisps drifting off charged statues
  if (ratio > 0) {
    for (let w = 0; w < 3; w++) {
      const p = (time * 0.55 + index * 0.4 + w * 0.33) % 1;
      const wx = cx + Math.sin(time * 2.1 + w * 2.4 + index) * 14;
      const wy = t.y + 30 - p * 46;
      const wa = Math.sin(p * Math.PI) * 0.65 * ratio;
      ctx.fillStyle = `rgba(220, 244, 255, ${wa})`;
      ctx.beginPath();
      ctx.arc(wx, wy, 2.2 * (1 - p * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Perpetual slanted City of Tears rainfall (layer 0 = distant misty rain, layer 1 = foreground driving rain).
 */
export function drawCityRain(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  camX: number,
  time: number,
  layer: 0 | 1
): void {
  ctx.save();
  const count = layer === 0 ? 52 : 42;
  const speed = layer === 0 ? 480 : 760;
  const slant = layer === 0 ? -7 : -13;
  const len = layer === 0 ? 18 : 28;
  const parallax = layer === 0 ? 0.35 : 0.92;

  ctx.strokeStyle = layer === 0 ? 'rgba(136, 184, 236, 0.24)' : 'rgba(186, 224, 255, 0.42)';
  ctx.lineWidth = layer === 0 ? 1.0 : 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();

  for (let i = 0; i < count; i++) {
    const seedX = hash1(i * 19.37 + layer * 101) * (viewW + 160);
    const seedY = hash1(i * 43.11 + layer * 73) * (viewH + 120);
    const x = (((seedX - camX * parallax - time * (layer === 0 ? 70 : 140)) % (viewW + 160)) + (viewW + 160)) % (viewW + 160) - 60;
    const y = (((seedY + time * speed) % (viewH + 100)) + (viewH + 100)) % (viewH + 100) - 50;
    ctx.moveTo(x, y);
    ctx.lineTo(x + slant, y + len);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Multi-blade hand-inked grass & Greenpath fern clusters.
 */
export function drawOrnateGrass(
  ctx: CanvasRenderingContext2D,
  grass: GrassBlade[],
  camX: number,
  viewW: number
): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < grass.length; i++) {
    const g = grass[i];
    if (g.x < camX - 30 || g.x > camX + viewW + 30) continue;
    const h = g.cut ? Math.min(4, g.height * 0.28) : g.height;
    const isGreen = g.biome === 'greenpath';

    // Secondary darker companion blade for lush natural tuft silhouette
    if (!g.cut) {
      ctx.strokeStyle = isGreen ? '#1f5440' : '#1b293d';
      ctx.lineWidth = isGreen ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.moveTo(g.x - 2, g.y);
      ctx.quadraticCurveTo(g.x - 3 + g.lean * 0.4, g.y - h * 0.45, g.x - 5 + g.lean * 0.75, g.y - h * 0.76);
      ctx.stroke();
    }

    // Main curved blade with moonlit/emerald sheen
    ctx.strokeStyle = isGreen ? '#4da87f' : '#3d5678';
    ctx.lineWidth = isGreen ? 2.1 : 1.6;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.quadraticCurveTo(g.x + g.lean * 0.5, g.y - h * 0.55, g.x + g.lean, g.y - h);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Hand-inked faceted Hallownest Geo Crystal Deposit:
 * Chiseled dark basalt rock matrix with beveled stone strata, overlapping
 * translucent metallic-blue Geo mineral crystal spires with dual-plane shading,
 * crisp specular ridge highlights, progressive damage fractures, and glinting tips.
 */
export function drawOrnateGeoDeposit(
  ctx: CanvasRenderingContext2D,
  d: GeoDeposit,
  time: number,
  index: number
): void {
  const cx = d.x + d.w * 0.5;
  const baseY = d.y + d.h;
  const flash = d.hitFlash > 0;
  const hpRatio = d.hp / Math.max(1, d.maxHp);
  const seed = hash1(d.x * 0.17 + index * 3.1);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft grounded rock contact shadow
  ctx.fillStyle = 'rgba(3, 6, 12, 0.56)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 1, d.w * 0.56, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Helper: draw one faceted hexagonal/prismatic Geo crystal spire emerging from stone
  const drawCrystalSpire = (
    bx: number,
    by: number,
    angle: number,
    len: number,
    halfW: number,
    hueShift: number
  ) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(angle);

    // Full crystal silhouette + left lit plane
    const litGrad = ctx.createLinearGradient(-halfW, -len, halfW, 0);
    if (flash) {
      litGrad.addColorStop(0, '#ffffff');
      litGrad.addColorStop(1, '#dceeff');
    } else if (hueShift > 0.5) {
      litGrad.addColorStop(0, '#f3fbff');
      litGrad.addColorStop(0.45, '#b9dcf2');
      litGrad.addColorStop(1, '#587ea3');
    } else {
      litGrad.addColorStop(0, '#e8f5ff');
      litGrad.addColorStop(0.5, '#9ec3e2');
      litGrad.addColorStop(1, '#47698c');
    }

    ctx.fillStyle = litGrad;
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.72, 2);
    ctx.lineTo(-halfW, -len * 0.56);
    ctx.lineTo(0, -len);
    ctx.lineTo(halfW, -len * 0.62);
    ctx.lineTo(halfW * 0.76, 2);
    ctx.closePath();
    ctx.fill();

    // Right shaded prism facet for strong 3D mineral volume
    if (!flash) {
      const shadeGrad = ctx.createLinearGradient(0, -len, halfW, 2);
      shadeGrad.addColorStop(0, '#7ba2c7');
      shadeGrad.addColorStop(0.55, '#3b5678');
      shadeGrad.addColorStop(1, '#1d2d45');
      ctx.fillStyle = shadeGrad;
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(halfW, -len * 0.62);
      ctx.lineTo(halfW * 0.76, 2);
      ctx.lineTo(-halfW * 0.08, 2);
      ctx.lineTo(-halfW * 0.14, -len * 0.52);
      ctx.closePath();
      ctx.fill();

      // Inner bevel glint facet near the apex
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.beginPath();
      ctx.moveTo(0, -len + 1.2);
      ctx.lineTo(-halfW * 0.78, -len * 0.58);
      ctx.lineTo(-halfW * 0.14, -len * 0.52);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp hand-inked dark contour
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.72, 2);
    ctx.lineTo(-halfW, -len * 0.56);
    ctx.lineTo(0, -len);
    ctx.lineTo(halfW, -len * 0.62);
    ctx.lineTo(halfW * 0.76, 2);
    ctx.closePath();
    ctx.stroke();

    // Central crystalline ridge highlight
    ctx.strokeStyle = flash ? '#ffffff' : 'rgba(240, 250, 255, 0.82)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(0, -len + 1.5);
    ctx.lineTo(-halfW * 0.14, -len * 0.52);
    ctx.lineTo(-halfW * 0.08, -2);
    ctx.stroke();

    // Subtle transverse mineral cleavage line
    ctx.strokeStyle = 'rgba(15, 27, 45, 0.42)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.6, -len * 0.36);
    ctx.lineTo(halfW * 0.48, -len * 0.46);
    ctx.stroke();

    ctx.restore();
  };

  // Back-layer Geo crystal spires erupting behind the dark rock lip
  if (d.hp >= 2) {
    drawCrystalSpire(cx - 12, baseY - 12, -0.52 + seed * 0.08, 25, 5.2, 0.2);
    drawCrystalSpire(cx + 13, baseY - 11, 0.48 - seed * 0.08, 24, 5.0, 0.8);
  }
  drawCrystalSpire(cx - 2, baseY - 16, -0.1 + seed * 0.06, 33, 6.8, 0.9);
  if (d.hp >= 3) {
    drawCrystalSpire(cx + 8, baseY - 15, 0.24, 29, 5.8, 0.4);
  }

  // Sculpted dark basalt rock cradle gripping the crystals
  const rockGrad = ctx.createLinearGradient(d.x, baseY - 26, d.x + d.w, baseY);
  rockGrad.addColorStop(0, flash ? '#eef6ff' : '#314258');
  rockGrad.addColorStop(0.45, flash ? '#c8ddef' : '#1b2638');
  rockGrad.addColorStop(1, flash ? '#9bb8d4' : '#0c121e');
  ctx.fillStyle = rockGrad;
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 2.1;

  ctx.beginPath();
  ctx.moveTo(d.x - 2, baseY);
  ctx.lineTo(d.x + 2, baseY - 13);
  ctx.lineTo(d.x + 9, baseY - 21);
  ctx.lineTo(d.x + 18, baseY - 17);
  ctx.lineTo(cx + 3, baseY - 23);
  ctx.lineTo(d.x + d.w - 11, baseY - 18);
  ctx.lineTo(d.x + d.w - 2, baseY - 11);
  ctx.lineTo(d.x + d.w + 2, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chiseled stone facet shadow planes & moonlit top bevels
  if (!flash) {
    ctx.fillStyle = 'rgba(7, 11, 20, 0.56)';
    ctx.beginPath();
    ctx.moveTo(cx + 2, baseY - 22);
    ctx.lineTo(d.x + d.w - 11, baseY - 18);
    ctx.lineTo(d.x + d.w + 1, baseY);
    ctx.lineTo(cx - 2, baseY);
    ctx.lineTo(cx + 4, baseY - 11);
    ctx.closePath();
    ctx.fill();

    // Crisp rim light along upper left rock facets
    ctx.strokeStyle = 'rgba(138, 174, 210, 0.45)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(d.x + 2.5, baseY - 13);
    ctx.lineTo(d.x + 9, baseY - 20.5);
    ctx.lineTo(d.x + 17.5, baseY - 16.5);
    ctx.moveTo(cx - 2, baseY - 19);
    ctx.lineTo(cx + 3, baseY - 22.5);
    ctx.stroke();
  }

  // Foreground crystal teeth bursting out through the rock fractures!
  drawCrystalSpire(cx - 9, baseY - 7, -0.32, 18, 4.4, 0.7);
  drawCrystalSpire(cx + 5, baseY - 6, 0.28, 20, 4.6, 0.95);
  if (d.hp >= 2) {
    drawCrystalSpire(cx - 1, baseY - 5, 0.04, 15, 3.8, 0.3);
  }

  // Deep battle fracture fissures when chipped (hp < maxHp)
  if (hpRatio < 0.99) {
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 7, baseY - 16);
    ctx.lineTo(cx - 2, baseY - 9);
    ctx.lineTo(cx - 5, baseY - 2);
    if (hpRatio < 0.6) {
      ctx.moveTo(cx + 6, baseY - 15);
      ctx.lineTo(cx + 2, baseY - 8);
      ctx.lineTo(cx + 8, baseY - 3);
    }
    ctx.stroke();

    // Luminous Geo seam leaking out of the cracks!
    ctx.strokeStyle = 'rgba(218, 242, 255, 0.65)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx - 6.5, baseY - 15.5);
    ctx.lineTo(cx - 2, baseY - 9);
    ctx.stroke();
  }

  // Scattered small mineral rock pebbles at foot of deposit
  ctx.fillStyle = '#1b2638';
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(d.x - 7, baseY);
  ctx.lineTo(d.x - 4, baseY - 4);
  ctx.lineTo(d.x - 1, baseY);
  ctx.closePath();
  ctx.moveTo(d.x + d.w + 2, baseY);
  ctx.lineTo(d.x + d.w + 6, baseY - 5);
  ctx.lineTo(d.x + d.w + 10, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Animated 4-point mineral glint star on apex crystal
  const glintPulse = Math.pow(Math.max(0, Math.sin(time * 2.6 + index * 1.9)), 4);
  if (glintPulse > 0.15) {
    const gx = cx - 4;
    const gy = baseY - 46;
    const gr = 3 + glintPulse * 5.2;
    ctx.strokeStyle = `rgba(244, 251, 255, ${0.4 + glintPulse * 0.6})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(gx - gr, gy);
    ctx.lineTo(gx + gr, gy);
    ctx.moveTo(gx, gy - gr);
    ctx.lineTo(gx, gy + gr);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Hand-inked floating Hallownest Relics & Artifacts (zero flat geometric slop):
 * - mark_of_pride: Ornate Mantis Lords twin-horn obsidian & pale-silver medallion charm with recessed sapphire-pearl core.
 * - mask_shard: Fractured sacred ivory Vessel Mask fragment with pulsing Soul fissure & orbiting bone splinters.
 * - sharpened_nail / pure_nail: Forged fuller-grooved spiral-etched Hallownest Nail with winged Pale Ore crossguard.
 */
export function drawOrnateRelic(
  ctx: CanvasRenderingContext2D,
  r: RelicPickup,
  time: number,
  index: number
): void {
  const bobY = r.y + Math.sin(time * 2.5 + r.bobPhase) * 5.5;
  const tilt = Math.sin(time * 1.65 + r.bobPhase + index) * 0.065;
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.4 + index * 1.3);
  const isPure = r.kind === 'pure_nail';

  ctx.save();
  ctx.translate(r.x, bobY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Delicate rotating ancient arcane filigree halo behind relic
  ctx.save();
  ctx.rotate(time * 0.42 + index);
  const haloR = isPure ? 24 : 20;
  ctx.strokeStyle = isPure
    ? `rgba(246, 214, 146, ${0.28 * pulse})`
    : `rgba(174, 214, 248, ${0.26 * pulse})`;
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, haloR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Tiny orbiting crystalline Soul motes (diamond twinkles, zero flat circles)
  for (let m = 0; m < 3; m++) {
    const ang = time * (1.2 + m * 0.3) + m * ((Math.PI * 2) / 3) + index;
    const rx = isPure ? 25 : 21;
    const ry = isPure ? 13 : 11;
    const mx = Math.cos(ang) * rx;
    const my = Math.sin(ang) * ry;
    const ms = 1.8 + 0.8 * Math.sin(time * 4.5 + m * 2);
    ctx.fillStyle = isPure ? 'rgba(255, 244, 206, 0.85)' : 'rgba(226, 244, 255, 0.82)';
    ctx.beginPath();
    ctx.moveTo(mx, my - ms * 1.4);
    ctx.lineTo(mx + ms, my);
    ctx.lineTo(mx, my + ms * 1.4);
    ctx.lineTo(mx - ms, my);
    ctx.closePath();
    ctx.fill();
  }

  ctx.rotate(tilt);

  if (r.kind === 'mask_shard') {
    // === SACRED FRACTURED IVORY MASK SHARD ===
    // Orbiting tiny chipped ivory splinters
    for (let s = 0; s < 2; s++) {
      const sy = (s === 0 ? -12 : 9) + Math.sin(time * 3.1 + s * 2.4) * 2.4;
      const sx = s === 0 ? 15 : -15;
      ctx.fillStyle = '#dde9f7';
      ctx.strokeStyle = '#060a12';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 3.5);
      ctx.lineTo(sx + 3.2, sy + 1);
      ctx.lineTo(sx - 1.5, sy + 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Back dark porcelain rim depth
    ctx.fillStyle = '#1b2638';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-1, -17);
    ctx.bezierCurveTo(13, -15, 16, -2, 13, 11);
    ctx.quadraticCurveTo(6, 18, -2, 17);
    ctx.lineTo(-10, 12);
    ctx.lineTo(-7, 4);
    ctx.lineTo(-13, -1);
    ctx.lineTo(-8, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sculpted pale bone mask body with directional ivory shading
    const boneGrad = ctx.createLinearGradient(-12, -16, 13, 16);
    boneGrad.addColorStop(0, '#ffffff');
    boneGrad.addColorStop(0.5, '#e5effa');
    boneGrad.addColorStop(0.85, '#b6cbe2');
    boneGrad.addColorStop(1, '#7c96b8');
    ctx.fillStyle = boneGrad;
    ctx.beginPath();
    ctx.moveTo(0, -16.5);
    ctx.bezierCurveTo(12.5, -14, 15, -2, 12, 10.5);
    ctx.quadraticCurveTo(6, 16.5, -1, 15.5);
    ctx.lineTo(-8.5, 11);
    ctx.lineTo(-5.5, 4);
    ctx.lineTo(-11.5, -1);
    ctx.lineTo(-6.5, -8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Carved brow filigree & luminous Soul crack vein
    ctx.strokeStyle = `rgba(186, 232, 255, ${0.85 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(-1, -2);
    ctx.lineTo(-5, 4);
    ctx.stroke();

    // Recessed dark Hollow eye socket + moonlight rim
    ctx.fillStyle = '#05080f';
    ctx.beginPath();
    ctx.ellipse(4.2, 0.5, 3.3, 5.4, 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(2, -13);
    ctx.quadraticCurveTo(9.5, -10, 10.5, -2);
    ctx.stroke();
  } else if (r.kind === 'sharpened_nail' || r.kind === 'pure_nail') {
    // === FORGED HALLOWNEST NAIL (SHARPENED / PURE PALE ORE) ===
    ctx.rotate(-0.58);

    // Ornate forged crossguard with swept Hallownest wing tips
    ctx.fillStyle = isPure ? '#d9b974' : '#587294';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.quadraticCurveTo(9, 6, isPure ? 14 : 11, 2);
    ctx.quadraticCurveTo(10, 11, 4, 12);
    ctx.lineTo(-4, 12);
    ctx.quadraticCurveTo(-10, 11, isPure ? -14 : -11, 2);
    ctx.quadraticCurveTo(-9, 6, 0, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wrapped leather grip + tear-drop pommel cap
    ctx.fillStyle = isPure ? '#283650' : '#1b2638';
    ctx.beginPath();
    ctx.roundRect(-2.6, 11, 5.2, 10, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isPure ? '#f2d99b' : '#89a7cc';
    ctx.beginPath();
    ctx.moveTo(0, 25);
    ctx.lineTo(3.8, 21);
    ctx.lineTo(0, 19);
    ctx.lineTo(-3.8, 21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tapered forged Nail blade with dual-plane steel/Pale-Ore bevel
    const bladeLen = isPure ? 30 : 25;
    const bladeW = isPure ? 6.8 : 5.6;

    // Left sunlit facet
    const leftGrad = ctx.createLinearGradient(-bladeW, -bladeLen, 0, 9);
    if (isPure) {
      leftGrad.addColorStop(0, '#ffffff');
      leftGrad.addColorStop(0.45, '#fff4d4');
      leftGrad.addColorStop(1, '#d8c28c');
    } else {
      leftGrad.addColorStop(0, '#ffffff');
      leftGrad.addColorStop(0.5, '#d8ebff');
      leftGrad.addColorStop(1, '#8fb2d9');
    }
    ctx.fillStyle = leftGrad;
    ctx.beginPath();
    ctx.moveTo(0, -bladeLen);
    ctx.quadraticCurveTo(-bladeW * 0.95, -bladeLen * 0.25, -bladeW, 8);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();

    // Right shaded facet
    const rightGrad = ctx.createLinearGradient(0, -bladeLen, bladeW, 9);
    if (isPure) {
      rightGrad.addColorStop(0, '#f0d8a0');
      rightGrad.addColorStop(0.6, '#b8a072');
      rightGrad.addColorStop(1, '#6e6456');
    } else {
      rightGrad.addColorStop(0, '#bdd8f5');
      rightGrad.addColorStop(0.6, '#6e8db5');
      rightGrad.addColorStop(1, '#394f6e');
    }
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(0, -bladeLen);
    ctx.quadraticCurveTo(bladeW * 0.95, -bladeLen * 0.25, bladeW, 8);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();

    // Crisp outer ink outline around full blade
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, -bladeLen);
    ctx.quadraticCurveTo(bladeW * 0.95, -bladeLen * 0.25, bladeW, 8);
    ctx.lineTo(0, 10);
    ctx.lineTo(-bladeW, 8);
    ctx.quadraticCurveTo(-bladeW * 0.95, -bladeLen * 0.25, 0, -bladeLen);
    ctx.closePath();
    ctx.stroke();

    // Center fuller blood-groove & etched Hallownest spiral scrollwork
    ctx.strokeStyle = isPure ? '#8a7346' : '#324866';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -bladeLen + 6);
    ctx.lineTo(0, 7);
    ctx.stroke();

    if (isPure) {
      ctx.strokeStyle = `rgba(255, 250, 230, ${0.85 * pulse})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2.5, -14);
      ctx.quadraticCurveTo(2.5, -10, -2.5, -6);
      ctx.quadraticCurveTo(2.5, -2, -2, 2);
      ctx.stroke();
    }
  } else {
    // === MARK OF PRIDE: ORNATE MANTIS LORDS TWIN-HORN MEDALLION CHARM ===
    // 1. Twin curved Mantis Lords obsidian-steel horns sweeping upward
    const hornGrad = ctx.createLinearGradient(-18, -20, 18, 8);
    hornGrad.addColorStop(0, '#5a789e');
    hornGrad.addColorStop(0.5, '#25354e');
    hornGrad.addColorStop(1, '#101828');
    ctx.fillStyle = hornGrad;
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 2.0;

    // Left horn
    ctx.beginPath();
    ctx.moveTo(-7, -3);
    ctx.bezierCurveTo(-19, -7, -21, -18, -11, -23);
    ctx.bezierCurveTo(-13, -14, -9, -9, -3, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right horn
    ctx.beginPath();
    ctx.moveTo(7, -3);
    ctx.bezierCurveTo(19, -7, 21, -18, 11, -23);
    ctx.bezierCurveTo(13, -14, 9, -9, 3, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Side decorative Mantis wing-flanges framing the medallion
    ctx.fillStyle = '#2d415c';
    ctx.beginPath();
    ctx.moveTo(-12, -2);
    ctx.lineTo(-19, 3);
    ctx.lineTo(-13, 8);
    ctx.closePath();
    ctx.moveTo(12, -2);
    ctx.lineTo(19, 3);
    ctx.lineTo(13, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3. Sculpted beveled silver-azure shield crest body
    const crestGrad = ctx.createLinearGradient(-12, -14, 12, 18);
    crestGrad.addColorStop(0, '#eaf4ff');
    crestGrad.addColorStop(0.32, '#9ec4e8');
    crestGrad.addColorStop(0.75, '#476891');
    crestGrad.addColorStop(1, '#1d2d47');
    ctx.fillStyle = crestGrad;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.quadraticCurveTo(11, -11, 13.5, -2);
    ctx.quadraticCurveTo(12.5, 10, 0, 19);
    ctx.quadraticCurveTo(-12.5, 10, -13.5, -2);
    ctx.quadraticCurveTo(-11, -11, 0, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner recessed dark cobalt enamel shield plate
    ctx.fillStyle = '#132036';
    ctx.strokeStyle = '#c8e2fc';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.quadraticCurveTo(7.5, -7, 8.8, -1);
    ctx.quadraticCurveTo(8, 7, 0, 13.5);
    ctx.quadraticCurveTo(-8, 7, -8.8, -1);
    ctx.quadraticCurveTo(-7.5, -7, 0, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sculpted Mantis eye-slits & central pearlescent jewel cabochon
    ctx.fillStyle = `rgba(226, 246, 255, ${0.86 + 0.14 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.2, 0.5);
    ctx.lineTo(0, 8.5);
    ctx.lineTo(-4.2, 0.5);
    ctx.closePath();
    ctx.fill();

    // Crisp specular ridge on jewel + moonlight rim on upper-left crest
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(1.8, -0.5);
    ctx.lineTo(-1.2, 1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-9, -8);
    ctx.quadraticCurveTo(-11.5, -2, -9.5, 5);
    ctx.stroke();
  }

  // Animated 4-point star glint across the relic apex
  const starPulse = Math.pow(Math.max(0, Math.sin(time * 2.8 + index * 2.1)), 4);
  if (starPulse > 0.12) {
    const gx = -5;
    const gy = -14;
    const gr = 3 + starPulse * 5.8;
    ctx.strokeStyle = isPure
      ? `rgba(255, 248, 218, ${0.45 + starPulse * 0.55})`
      : `rgba(240, 250, 255, ${0.45 + starPulse * 0.55})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(gx - gr, gy);
    ctx.lineTo(gx + gr, gy);
    ctx.moveTo(gx, gy - gr);
    ctx.lineTo(gx, gy + gr);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Hand-inked 3D fossilized Hallownest Geo shell shard (replaces flat diamonds).
 */
export function drawOrnateGeoCoin(
  ctx: CanvasRenderingContext2D,
  c: GeoCoin,
  time: number,
  index: number
): void {
  const spin = Math.cos(time * 5.4 + index * 1.37);
  const scaleX = 0.42 + Math.abs(spin) * 0.58;
  const glint = 0.78 + 0.22 * Math.sin(time * 8 + index);

  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(scaleX, 1);
  ctx.lineJoin = 'round';

  // Sculpted fossil trilobite shell silhouette with dual-plane shading
  const shellGrad = ctx.createLinearGradient(-6, -8, 6, 8);
  shellGrad.addColorStop(0, '#f5fbff');
  shellGrad.addColorStop(0.45, `rgba(202, 224, 245, ${glint})`);
  shellGrad.addColorStop(1, '#587396');
  ctx.fillStyle = shellGrad;
  ctx.strokeStyle = '#070b14';
  ctx.lineWidth = 1.65;

  ctx.beginPath();
  ctx.moveTo(0, -8.2);
  ctx.quadraticCurveTo(6.2, -4.5, 5.8, 1.5);
  ctx.quadraticCurveTo(4.2, 6.8, 0, 8.2);
  ctx.quadraticCurveTo(-4.2, 6.8, -5.8, 1.5);
  ctx.quadraticCurveTo(-6.2, -4.5, 0, -8.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Etched fossil center spine & shell ribs
  ctx.strokeStyle = 'rgba(20, 34, 56, 0.72)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(0, -5.8);
  ctx.lineTo(0, 5.8);
  ctx.moveTo(-3.4, -1.6);
  ctx.lineTo(3.4, -1.6);
  ctx.moveTo(-3.2, 2.2);
  ctx.lineTo(3.2, 2.2);
  ctx.stroke();

  // Tiny upper-left pearlescent highlight
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-1, -6.2);
  ctx.lineTo(-3.6, -2.8);
  ctx.lineTo(-1, -2.5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Hand-inked 2-layer Hallownest wrought-iron pikes, Greenpath bramble-iron thorns,
 * City of Tears royal halberd-spikes, and undulating luminous Greenpath acid pools.
 */
export function drawOrnateSpikesAndAcid(
  ctx: CanvasRenderingContext2D,
  spikes: SpikeHazard[],
  time: number,
  camX: number,
  viewW: number
): void {
  for (let i = 0; i < spikes.length; i++) {
    const s = spikes[i];
    if (s.x + s.w < camX - 72 || s.x > camX + viewW + 72) continue;

    if (s.hazardKind === 'acid') {
      // Layered luminous Greenpath acid basin with undulating surface & hollow specular bubbles
      ctx.save();
      const poolGrad = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
      poolGrad.addColorStop(0, '#36b57f');
      poolGrad.addColorStop(0.28, '#1a6c4c');
      poolGrad.addColorStop(1, '#09241a');
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y + s.h);
      ctx.lineTo(s.x, s.y + 5);
      for (let wx = s.x; wx <= s.x + s.w; wx += 14) {
        const wy = s.y + 3.5 + Math.sin(time * 3.4 + wx * 0.08) * 1.8;
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(s.x + s.w, s.y + s.h);
      ctx.closePath();
      ctx.fill();

      // Bright caustic surface foam line
      ctx.strokeStyle = '#9cfcd0';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let wx = s.x; wx <= s.x + s.w; wx += 14) {
        const wy = s.y + 3.5 + Math.sin(time * 3.4 + wx * 0.08) * 1.8;
        if (wx === s.x) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // Delicate hollow rising acid bubbles (thin rim + tiny specular highlight, never solid blobs)
      for (let bx = s.x + 14; bx < s.x + s.w - 10; bx += 28) {
        const cycle = (time * 0.85 + bx * 0.037) % 1;
        const r = 1.6 + Math.sin(cycle * Math.PI) * 3.2;
        const by = s.y + 4 - cycle * 11;
        ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.72;
        ctx.strokeStyle = '#b4ffe0';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(bx + Math.sin(time * 2 + bx) * 2.5, by, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ebfff6';
        ctx.fillRect(bx + Math.sin(time * 2 + bx) * 2.5 - r * 0.35, by - r * 0.45, 1.4, 1.4);
      }
      ctx.restore();
      continue;
    }

    // === HAND-INKED 2-LAYER HALLOWNEST WROUGHT-IRON PIKES (UPWARD & HANGING DOWNWARD) ===
    const isGreen = s.x >= 4900 && s.x < 7050;
    const isCity = s.x >= 7050;
    const isDown = s.orientation === 'down';
    const baseY = s.y + s.h;
    const toothSpacing = 17;
    const count = Math.max(2, Math.round(s.w / toothSpacing));
    const step = s.w / count;

    ctx.save();
    if (isDown) {
      // Mirror vertically around the spike box center so downward hanging spikes share identical forged iron craft
      ctx.translate(0, s.y * 2 + s.h);
      ctx.scale(1, -1);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Recessed back shadow row of staggered spikes for rich 2.5D depth
    ctx.fillStyle = isGreen ? '#0b1e18' : isCity ? '#0d192e' : '#0d1422';
    ctx.strokeStyle = '#03050a';
    ctx.lineWidth = 1.6;
    for (let j = 0; j < count - 1; j++) {
      const h = hash1(i * 41.3 + j * 13.7);
      const bx = s.x + (j + 0.5) * step;
      const tipX = bx + step * 0.5 + (h - 0.5) * 4.2;
      const tipY = s.y + 2.5 + h * 5.5;
      const halfW = step * 0.36;

      ctx.beginPath();
      ctx.moveTo(bx + step * 0.5 - halfW, baseY - 2);
      ctx.quadraticCurveTo(bx + step * 0.5 - halfW * 0.35, (tipY + baseY) * 0.5, tipX, tipY);
      ctx.quadraticCurveTo(bx + step * 0.5 + halfW * 0.35, (tipY + baseY) * 0.5, bx + step * 0.5 + halfW, baseY - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 2. Front forged dual-plane steel pikes with curved saber taper, center fuller ridge & specular glint
    const leftLight = isGreen ? '#74baa0' : isCity ? '#a8d0f8' : '#96b4d6';
    const leftMid = isGreen ? '#2d614e' : isCity ? '#3f6496' : '#3a506e';
    const rightDark = isGreen ? '#112921' : isCity ? '#172847' : '#182336';
    const rightDeep = isGreen ? '#071410' : isCity ? '#0a1224' : '#0b101c';

    for (let j = 0; j < count; j++) {
      const h = hash1(i * 19.7 + j * 29.1);
      const h2 = hash1(i * 7.3 + j * 53.9);
      const cx = s.x + (j + 0.5) * step;
      const lean = (h - 0.5) * 4.4;
      const tipX = cx + lean;
      const tipY = s.y - 2.5 + h2 * 3.8;
      const halfW = Math.min(8.4, step * 0.43);
      const midY = tipY + (baseY - tipY) * 0.48;

      // Left sunlit bevel plane
      const lGrad = ctx.createLinearGradient(tipX - halfW, tipY, cx, baseY);
      lGrad.addColorStop(0, leftLight);
      lGrad.addColorStop(0.55, leftMid);
      lGrad.addColorStop(1, rightDark);
      ctx.fillStyle = lGrad;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo(cx - halfW * 0.55 + lean * 0.35, midY, cx - halfW, baseY - 3);
      ctx.lineTo(cx, baseY - 3);
      ctx.closePath();
      ctx.fill();

      // Right deep-shaded bevel plane
      const rGrad = ctx.createLinearGradient(cx, tipY, cx + halfW, baseY);
      rGrad.addColorStop(0, leftMid);
      rGrad.addColorStop(0.45, rightDark);
      rGrad.addColorStop(1, rightDeep);
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(cx, baseY - 3);
      ctx.lineTo(cx + halfW, baseY - 3);
      ctx.quadraticCurveTo(cx + halfW * 0.55 + lean * 0.35, midY, tipX, tipY);
      ctx.closePath();
      ctx.fill();

      // Center forged fuller spine line
      ctx.strokeStyle = isGreen
        ? 'rgba(170, 238, 208, 0.42)'
        : isCity
          ? 'rgba(218, 238, 255, 0.52)'
          : 'rgba(196, 220, 245, 0.42)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY + 1.5);
      ctx.lineTo(cx, baseY - 5);
      ctx.stroke();

      // Razor moonlight edge highlight on left bevel
      ctx.strokeStyle = isGreen ? '#b4f2d8' : isCity ? '#e2f2ff' : '#d2e6fa';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY + 0.5);
      ctx.quadraticCurveTo(cx - halfW * 0.52 + lean * 0.35, midY, cx - halfW + 1.5, baseY - 5);
      ctx.stroke();

      // Crisp dark hand-inked outer silhouette
      ctx.strokeStyle = '#04070d';
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      ctx.moveTo(cx - halfW, baseY - 3);
      ctx.quadraticCurveTo(cx - halfW * 0.55 + lean * 0.35, midY, tipX, tipY);
      ctx.quadraticCurveTo(cx + halfW * 0.55 + lean * 0.35, midY, cx + halfW, baseY - 3);
      ctx.closePath();
      ctx.stroke();

      // City of Tears ornate cross-collar / Greenpath barbed side-thorn detail
      if (isCity && j % 2 === 0) {
        const colY = baseY - 9;
        ctx.fillStyle = '#365682';
        ctx.strokeStyle = '#05080f';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(cx - halfW * 0.85, colY);
        ctx.lineTo(cx, colY - 3);
        ctx.lineTo(cx + halfW * 0.85, colY);
        ctx.lineTo(cx, colY + 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (isGreen && h > 0.48) {
        const thornDir = h2 > 0.5 ? 1 : -1;
        const ty = tipY + (baseY - tipY) * 0.56;
        ctx.fillStyle = '#255241';
        ctx.strokeStyle = '#040a08';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx + thornDir * 2.4, ty - 2);
        ctx.lineTo(cx + thornDir * 7.2, ty - 5);
        ctx.lineTo(cx + thornDir * 3.8, ty + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Subtle traveling specular glint across select razor tips
      const glint = Math.pow(Math.max(0, Math.sin(time * 2.4 + i * 1.7 + j * 0.85)), 8);
      if (glint > 0.35) {
        const gr = 2.2 + glint * 3.2;
        ctx.strokeStyle = `rgba(244, 252, 255, ${glint * 0.9})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(tipX - gr, tipY);
        ctx.lineTo(tipX + gr, tipY);
        ctx.moveTo(tipX, tipY - gr);
        ctx.lineTo(tipX, tipY + gr);
        ctx.stroke();
      }
    }

    // 3. Bolted wrought-iron base collar rail anchoring the spikes cleanly into stone
    const railH = 5.5;
    ctx.fillStyle = isGreen ? '#152e25' : isCity ? '#1d3252' : '#1b2638';
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 1.8;
    ctx.fillRect(s.x - 1, baseY - railH, s.w + 2, railH + 1);
    ctx.strokeRect(s.x - 1, baseY - railH, s.w + 2, railH + 1);

    // Top bevel gleam + iron rivets along base rail
    ctx.fillStyle = isGreen ? 'rgba(116, 200, 166, 0.38)' : 'rgba(154, 194, 236, 0.38)';
    ctx.fillRect(s.x + 1, baseY - railH + 1, Math.max(0, s.w - 2), 1.4);

    ctx.fillStyle = isGreen ? '#5ca386' : '#7a9cc4';
    for (let rx = s.x + 9; rx < s.x + s.w - 6; rx += 22) {
      ctx.fillRect(rx - 1, baseY - railH + 2.2, 2.2, 2.2);
    }

    ctx.restore();
  }
}

/**
 * Hand-inked chiseled Hallownest sloped quarry viaduct ramps for rolling boulders & climbing.
 */
export function drawBoulderRamps(
  ctx: CanvasRenderingContext2D,
  ramps: BoulderRamp[],
  camX: number,
  camY: number,
  viewW: number,
  viewH: number
): void {
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const minX = Math.min(r.x1, r.x2);
    const maxX = Math.max(r.x1, r.x2);
    const minY = Math.min(r.y1, r.y2);
    const maxY = Math.max(r.y1, r.y2) + r.thickness + 36;
    if (maxX < camX - 100 || minX > camX + viewW + 100) continue;
    if (maxY < camY - 100 || minY > camY + viewH + 100) continue;

    const dx = r.x2 - r.x1;
    const dy = r.y2 - r.y1;
    const len = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const dir = dx >= 0 ? 1 : -1;
    const thick = r.thickness;

    ctx.save();
    ctx.translate(r.x1, r.y1);
    ctx.rotate(angle);
    // Keep top surface at local y = 0 and underside extending toward +y (flip when sloping left)
    if (dir < 0) {
      ctx.scale(1, -1);
    }

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Sculpted wrought-iron arched support corbels & jagged rock underside
    ctx.fillStyle = '#070c17';
    ctx.strokeStyle = '#03050a';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(4, thick - 2);
    const jagStep = 28;
    for (let jx = 4; jx < len - 10; jx += jagStep) {
      const h = hash1(jx * 0.27 + i * 19.3);
      const drop = 5 + h * 10;
      ctx.lineTo(jx + jagStep * 0.48, thick + drop);
      ctx.lineTo(Math.min(len - 4, jx + jagStep), thick + 1 + h * 3);
    }
    ctx.lineTo(len - 4, thick - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Heavy iron viaduct support ribs under the chute
    for (let bx = 76; bx < len - 68; bx += 140) {
      ctx.fillStyle = '#182436';
      ctx.strokeStyle = '#04070d';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(bx - 16, thick - 3);
      ctx.lineTo(bx + 16, thick - 3);
      ctx.lineTo(bx + 10, thick + 16);
      ctx.quadraticCurveTo(bx, thick + 22, bx - 10, thick + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Iron rivet detail
      ctx.fillStyle = '#6f8eb5';
      ctx.beginPath();
      ctx.arc(bx, thick + 6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Main chiseled basalt ramp deck body
    const bodyGrad = ctx.createLinearGradient(0, 0, 0, thick);
    bodyGrad.addColorStop(0, '#364d6d');
    bodyGrad.addColorStop(0.28, '#1e2c43');
    bodyGrad.addColorStop(0.7, '#11192a');
    bodyGrad.addColorStop(1, '#090e1a');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#04070e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(len + 2, 0);
    ctx.lineTo(len - 4, thick);
    ctx.lineTo(4, thick);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3. Individual angled stone pavers + carved directional quarry chevrons
    const paverStep = 48;
    for (let px = 0; px < len - 8; px += paverStep) {
      const pw = Math.min(paverStep, len - px);
      const h = hash1(px * 0.13 + i * 7.1);

      // Vertical stone mortar seam
      if (px > 0) {
        ctx.strokeStyle = '#040810';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(px, 1);
        ctx.lineTo(px + (h - 0.5) * 3, thick - 2);
        ctx.stroke();
      }

      // Subtle downward-pointing quarry stone chevron etched into fascia
      if (pw >= 36 && Math.floor(px / paverStep) % 2 === 1) {
        const cx = px + pw * 0.5;
        const cy = thick * 0.55;
        ctx.strokeStyle = 'rgba(138, 178, 224, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - 4.5);
        ctx.lineTo(cx + 3, cy);
        ctx.lineTo(cx - 5, cy + 4.5);
        ctx.stroke();
      }

      // Weathered stone crack on alternating pavers
      if (h > 0.62) {
        ctx.strokeStyle = 'rgba(4, 7, 13, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px + pw * 0.35, 3);
        ctx.lineTo(px + pw * 0.45, 11);
        ctx.lineTo(px + pw * 0.38, 17);
        ctx.stroke();
      }
    }

    // 4. Crisp moonlit top stone rail edge & worn rolling track gleam
    ctx.fillStyle = 'rgba(176, 214, 250, 0.46)';
    ctx.fillRect(1, 1.2, Math.max(0, len - 2), 2.8);
    ctx.fillStyle = 'rgba(232, 245, 255, 0.32)';
    ctx.fillRect(3, 1, Math.max(0, len - 6), 1.2);

    // Chiseled iron bumper cleat at the top lip & bevelled launch nose at the bottom lip
    ctx.fillStyle = '#253650';
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(len - 10, -2, 12, thick + 2, 3);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}

/**
 * Hand-inked carved Hallownest basalt boulder with concentric ancient mason ring,
 * directional shading, rotation, and dynamic fracture cracks.
 */
export function drawRollingBoulder(
  ctx: CanvasRenderingContext2D,
  boulder: RollingBoulder,
  _time: number
): void {
  if (!boulder.active) return;
  const r = boulder.radius;

  ctx.save();
  ctx.translate(boulder.x, boulder.y);

  // Subtle ground contact shadow when rolling along stone
  if (boulder.grounded) {
    ctx.fillStyle = 'rgba(2, 5, 11, 0.56)';
    ctx.beginPath();
    ctx.ellipse(0, r + 1.5, r * 0.88, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rotate boulder body realistically
  ctx.save();
  ctx.rotate(boulder.rotation);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Hand-chiseled multi-faceted basalt sphere silhouette (12 irregular rock facets)
  const facets = 12;
  ctx.beginPath();
  for (let i = 0; i < facets; i++) {
    const a = (i / facets) * Math.PI * 2;
    const radJitter = r * (0.93 + hash1(i * 13.7 + r) * 0.11);
    const px = Math.cos(a) * radJitter;
    const py = Math.sin(a) * radJitter;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const hitFlash = boulder.hitFlash > 0;
  const rockGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.12, 0, 0, r * 1.08);
  if (hitFlash) {
    rockGrad.addColorStop(0, '#ffffff');
    rockGrad.addColorStop(0.55, '#c8dff5');
    rockGrad.addColorStop(1, '#58789e');
  } else {
    rockGrad.addColorStop(0, '#5a7394');
    rockGrad.addColorStop(0.42, '#2d3f59');
    rockGrad.addColorStop(0.8, '#172235');
    rockGrad.addColorStop(1, '#0b111e');
  }
  ctx.fillStyle = rockGrad;
  ctx.fill();
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 2.7;
  ctx.stroke();

  // 2. Carved Hallownest quarry emblem (outer recessed stone ring + 4 cardinal mason notches)
  // Makes angular rotation immediately crisp & unmistakable!
  ctx.strokeStyle = hitFlash ? 'rgba(255,255,255,0.65)' : 'rgba(6, 10, 18, 0.72)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = hitFlash ? 'rgba(255,255,255,0.85)' : 'rgba(156, 194, 232, 0.34)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(-1, -1, r * 0.58, -Math.PI * 0.85, Math.PI * 0.15);
  ctx.stroke();

  // Four carved spokes & central recessed diamond seal
  for (let s = 0; s < 4; s++) {
    const sa = (s * Math.PI) / 2 + 0.35;
    ctx.strokeStyle = 'rgba(5, 9, 16, 0.78)';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(sa) * r * 0.28, Math.sin(sa) * r * 0.28);
    ctx.lineTo(Math.cos(sa) * r * 0.9, Math.sin(sa) * r * 0.9);
    ctx.stroke();

    // Pale chiseled edge next to groove
    ctx.strokeStyle = 'rgba(162, 198, 236, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(sa + 0.08) * r * 0.32, Math.sin(sa + 0.08) * r * 0.32);
    ctx.lineTo(Math.cos(sa + 0.08) * r * 0.82, Math.sin(sa + 0.08) * r * 0.82);
    ctx.stroke();
  }

  // Center chiseled stone boss
  ctx.fillStyle = hitFlash ? '#ffffff' : '#3e5676';
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.26);
  ctx.lineTo(r * 0.24, 0);
  ctx.lineTo(0, r * 0.26);
  ctx.lineTo(-r * 0.24, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3. Dynamic damage fissures when cracked by Nail/Spells
  const hpRatio = boulder.hp / Math.max(1, boulder.maxHp);
  if (hpRatio < 0.95) {
    ctx.strokeStyle = hpRatio < 0.5 ? '#ffe0a6' : '#050810';
    ctx.lineWidth = hpRatio < 0.5 ? 2.2 : 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.25);
    ctx.lineTo(-r * 0.12, -r * 0.04);
    ctx.lineTo(r * 0.36, -r * 0.35);
    ctx.moveTo(-r * 0.12, -r * 0.04);
    ctx.lineTo(r * 0.22, r * 0.52);
    ctx.stroke();
  }

  ctx.restore();

  // 4. Non-rotating top-left moonlight rim sheen so lighting stays coherent in world space!
  ctx.strokeStyle = 'rgba(205, 230, 255, 0.36)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, -Math.PI * 0.82, -Math.PI * 0.22);
  ctx.stroke();

  ctx.restore();
}

/**
 * Hand-inked Quarry-Hauler Husk who strains, heaves, and shoves carved boulders
 * down the descending stone ramps of Montée des Éboulis — and can now be fought & slain!
 */
export function drawBoulderPusherNpc(
  ctx: CanvasRenderingContext2D,
  pusher: BoulderPusherNpc,
  time: number
): void {
  const f = pusher.facing;

  // === DEFEATED FALLEN QUARRY-HAULER CARAPACE ON DAIS ===
  if (!pusher.alive) {
    const fallT = 1 - Math.max(0, Math.min(1, pusher.koTimer / 0.45));
    const easeFall = 1 - Math.pow(1 - fallT, 3);
    ctx.save();
    ctx.translate(pusher.x + pusher.hurtRecoil * 0.5, pusher.y);
    ctx.scale(f, 1);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Grounded shadow beneath slumped quarry husk
    ctx.fillStyle = 'rgba(2, 5, 11, 0.52)';
    ctx.beginPath();
    ctx.ellipse(-4, 1.5, 24, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slumped tattered quarry cloak & armored back shell resting flat on the dais
    ctx.save();
    ctx.translate(-4 * easeFall, -12 * (1 - easeFall));
    ctx.rotate(-1.38 * easeFall);

    const cloakGrad = ctx.createLinearGradient(-16, -24, 14, 10);
    cloakGrad.addColorStop(0, '#2c394f');
    cloakGrad.addColorStop(1, '#121824');
    ctx.fillStyle = pusher.hitFlash > 0 ? '#ffffff' : cloakGrad;
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, -24);
    ctx.quadraticCurveTo(-19, -6, -15, 8);
    ctx.lineTo(-4, 5);
    ctx.lineTo(4, 9);
    ctx.lineTo(13, 4);
    ctx.quadraticCurveTo(14, -10, 10, -23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Leather harness strap
    ctx.strokeStyle = '#5c422c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-7, -21);
    ctx.lineTo(8, -6);
    ctx.stroke();
    ctx.restore();

    // Toppled cracked miner helm & extinguished Lumafly lamp resting beside the fallen cloak
    ctx.save();
    ctx.translate(10 + easeFall * 5, -9 - (1 - easeFall) * 20);
    ctx.rotate(0.55 * easeFall);
    ctx.fillStyle = pusher.hitFlash > 0 ? '#ffffff' : '#b7c6d8';
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 9.5, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Iron brow visor & broken horn
    ctx.fillStyle = '#24344a';
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.quadraticCurveTo(-1, -13, 11, -4);
    ctx.lineTo(8, 0);
    ctx.quadraticCurveTo(-1, -5, -9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Darkened/extinguished headlamp socket
    ctx.fillStyle = '#182230';
    ctx.beginPath();
    ctx.arc(7, -5, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cracked hollow eyes & fracture scar across fallen mask
    ctx.fillStyle = '#05080f';
    ctx.beginPath();
    ctx.ellipse(4.5, 2.5, 2.2, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-3, -4);
    ctx.lineTo(1, 0);
    ctx.lineTo(-2, 5);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  const isWindup = pusher.state === 'windup';
  const isPush = pusher.state === 'push';
  const hitFlash = pusher.hitFlash > 0;
  const hpRatio = pusher.hp / Math.max(1, pusher.maxHp);

  // Compute expressive body lean, tremor, and arm extension per state
  let bodyLean = 0.04;
  let armExtend = 0.35;
  let crouchY = 0;
  let strainShake = 0;

  if (isWindup) {
    const p = 1 - Math.max(0, Math.min(1, pusher.stateTimer / 0.68));
    bodyLean = -0.24 * Math.sin(p * Math.PI * 0.85);
    armExtend = 0.22 + p * 0.25;
    crouchY = 3.5 * p;
    strainShake = Math.sin(time * 58) * (0.8 + p * 1.4);
  } else if (isPush) {
    const p = 1 - Math.max(0, Math.min(1, pusher.stateTimer / 0.42));
    bodyLean = 0.34 * (1 - p * 0.45);
    armExtend = 1.0 - p * 0.3;
    crouchY = 2.5 * (1 - p);
  } else {
    crouchY = Math.sin(time * 2.6 + pusher.x * 0.01) * 1.1;
  }

  // 1. Perched next boulder waiting right beside the pusher during idle & windup!
  if (!isPush) {
    const r = pusher.boulderRadius;
    const readyProgress = isWindup
      ? 1
      : Math.max(0, Math.min(1, 1 - (pusher.cycleTimer - 0.8) / Math.max(0.8, pusher.interval - 0.8)));
    if (readyProgress > 0.05) {
      const wobble = isWindup ? Math.sin(time * 42) * 1.4 : 0;
      const previewBoulder: RollingBoulder = {
        id: `${pusher.id}_ready`,
        x: pusher.x + f * (r + 22) + wobble,
        y: pusher.y - r * readyProgress,
        vx: 0,
        vy: 0,
        radius: r * (0.76 + 0.24 * readyProgress),
        rotation: isWindup ? f * 0.22 : 0,
        hp: 30,
        maxHp: 30,
        hitFlash: 0,
        grounded: true,
        onRamp: false,
        life: 0,
        active: true,
      };
      ctx.save();
      ctx.globalAlpha = Math.min(1, readyProgress * 1.35);
      drawRollingBoulder(ctx, previewBoulder, time);
      ctx.restore();
    }
  }

  // 2. Quarry-Hauler Beetle-Husk Worker character
  ctx.save();
  ctx.translate(pusher.x + strainShake + pusher.hurtRecoil, pusher.y);
  ctx.scale(f, 1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Contact shadow
  ctx.fillStyle = 'rgba(2, 5, 11, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 20, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sturdy insect legs braced on the stone dais
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(-5, -16 + crouchY);
  ctx.lineTo(-12, -7 + crouchY * 0.4);
  ctx.lineTo(-14, 0);
  ctx.moveTo(5, -16 + crouchY);
  ctx.lineTo(11 + armExtend * 4, -7 + crouchY * 0.4);
  ctx.lineTo(13 + armExtend * 5, 0);
  ctx.stroke();

  ctx.strokeStyle = hitFlash ? '#ffffff' : '#253247';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Leaning torso & heavy quarry worker cloak
  ctx.save();
  ctx.translate(0, -14 + crouchY);
  ctx.rotate(bodyLean + (hitFlash ? -0.14 : 0));

  const cloakGrad = ctx.createLinearGradient(-16, -34, 14, 10);
  if (hitFlash) {
    cloakGrad.addColorStop(0, '#ffffff');
    cloakGrad.addColorStop(1, '#dce9f8');
  } else {
    cloakGrad.addColorStop(0, '#3a4b66');
    cloakGrad.addColorStop(0.5, '#253147');
    cloakGrad.addColorStop(1, '#141b29');
  }
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-13, -28);
  ctx.quadraticCurveTo(-21 - (isPush ? 6 : 0), -8, -17 - (isPush ? 8 : 0), 8);
  ctx.lineTo(-6, 4);
  ctx.lineTo(2, 9);
  ctx.lineTo(14, 4);
  ctx.quadraticCurveTo(15, -12, 11, -27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Leather quarry harness strap across chest
  ctx.strokeStyle = hitFlash ? '#ffffff' : '#755336';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-8, -26);
  ctx.lineTo(10, -8);
  ctx.stroke();
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Carved bone/iron Quarry-Worker Mask & horned mining helm
  ctx.save();
  ctx.translate(2, -33);

  const maskGrad = ctx.createLinearGradient(-10, -16, 12, 8);
  if (hitFlash) {
    maskGrad.addColorStop(0, '#ffffff');
    maskGrad.addColorStop(1, '#ffffff');
  } else {
    maskGrad.addColorStop(0, '#eef4fc');
    maskGrad.addColorStop(0.6, '#c7d5e6');
    maskGrad.addColorStop(1, '#8598b2');
  }
  ctx.fillStyle = maskGrad;
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, -2, 12.5, 13.5, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Damage cracks across mask when wounded!
  if (!hitFlash && hpRatio < 0.99) {
    ctx.strokeStyle = '#060a12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(-2, -2);
    ctx.lineTo(-5, 5);
    if (hpRatio < 0.55) {
      ctx.moveTo(-2, -2);
      ctx.lineTo(4, -5);
    }
    ctx.stroke();
  }

  // Iron miner's brow-guard & twin curved quarry horns
  ctx.fillStyle = hitFlash ? '#ffffff' : '#2d3f58';
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-13, -7);
  ctx.quadraticCurveTo(-2, -20, 13, -8);
  ctx.lineTo(10, -3);
  ctx.quadraticCurveTo(0, -10, -11, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Curved beetle horn on helmet
  ctx.beginPath();
  ctx.moveTo(-5, -14);
  ctx.quadraticCurveTo(-13, -24, -4, -27);
  ctx.quadraticCurveTo(-5, -20, 2, -15);
  ctx.closePath();
  ctx.fillStyle = hitFlash ? '#ffffff' : '#3b5170';
  ctx.fill();
  ctx.stroke();

  // Glowing amber Lumafly headlamp gem set in miner helm!
  const lampGlow = isWindup ? 1.0 : 0.72 + Math.sin(time * 5 + pusher.x) * 0.15;
  ctx.fillStyle = `rgba(255, 206, 118, ${lampGlow * 0.38})`;
  ctx.beginPath();
  ctx.arc(9, -9, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(9, -9, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive hollow eyes (amber infection glint when wounded!)
  ctx.fillStyle = hpRatio < 0.65 && !hitFlash ? '#ff9d3b' : '#05080f';
  ctx.beginPath();
  ctx.ellipse(6.5, 0.5, 2.5, isWindup || isPush ? 2.4 : 3.4, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0.5, 1.2, 2.1, isWindup || isPush ? 2.1 : 3.0, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Muscular armored pushing arms thrusting against / shoving the boulder
  const handX = 12 + armExtend * 17;
  const handY = -16 + (isWindup ? 3 : isPush ? -4 : 0);
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(4, -20);
  ctx.quadraticCurveTo(10 + armExtend * 4, -14, handX, handY);
  ctx.stroke();
  ctx.strokeStyle = hitFlash ? '#ffffff' : '#475c7a';
  ctx.lineWidth = 3.0;
  ctx.stroke();

  // Heavy gauntleted palm
  ctx.fillStyle = hitFlash ? '#ffffff' : '#d3e0ef';
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(handX, handY, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Strain effort lines during windup OR shove motion lines during push!
  if (isWindup) {
    ctx.strokeStyle = 'rgba(255, 224, 158, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-14, -46);
    ctx.lineTo(-20, -52);
    ctx.moveTo(-9, -51);
    ctx.lineTo(-11, -58);
    ctx.moveTo(-18, -38);
    ctx.lineTo(-25, -40);
    ctx.stroke();
  } else if (isPush) {
    ctx.strokeStyle = 'rgba(220, 238, 255, 0.72)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(handX + 6, handY - 7);
    ctx.lineTo(handX + 18, handY - 9);
    ctx.moveTo(handX + 8, handY + 2);
    ctx.lineTo(handX + 22, handY + 2);
    ctx.moveTo(handX + 5, handY + 10);
    ctx.lineTo(handX + 16, handY + 12);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();

  // 3. Sleek diegetic carapace health gauge above pusher only once wounded
  if (hpRatio < 0.995) {
    const barW = 38;
    const barH = 4.5;
    const bx = pusher.x - barW * 0.5;
    const by = pusher.y - 78;
    ctx.save();
    ctx.fillStyle = 'rgba(5, 9, 17, 0.88)';
    ctx.strokeStyle = '#4e6787';
    ctx.lineWidth = 1.2;
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    ctx.strokeRect(bx - 1, by - 1, barW + 2, barH + 2);
    const fillGrad = ctx.createLinearGradient(bx, by, bx + barW, by);
    fillGrad.addColorStop(0, '#eb8e3c');
    fillGrad.addColorStop(1, '#ffe4a8');
    ctx.fillStyle = fillGrad;
    ctx.fillRect(bx, by, Math.max(2, barW * hpRatio), barH);
    ctx.restore();
  }
}

/**
 * Helper: Draws a taut vertical wrought-iron chain link strip between (x, yTop) and (x, yBottom).
 */
function drawIronChainVertical(
  ctx: CanvasRenderingContext2D,
  x: number,
  yTop: number,
  yBottom: number,
  linkH = 11,
  alpha = 1
): void {
  if (yBottom <= yTop + 4) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  let toggle = false;
  for (let cy = yTop; cy < yBottom - 2; cy += linkH * 0.78) {
    const h = Math.min(linkH, yBottom - cy);
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    if (toggle) {
      ctx.moveTo(x, cy);
      ctx.lineTo(x, cy + h);
    } else {
      ctx.ellipse(x, cy + h * 0.5, 3.2, h * 0.52, 0, 0, Math.PI * 2);
    }
    ctx.stroke();

    ctx.strokeStyle = toggle ? '#597499' : '#3a506e';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    toggle = !toggle;
  }
  ctx.restore();
}

/**
 * Helper: Draws a taut wrought-iron chain link strip between arbitrary points (x1, y1) and (x2, y2).
 */
function drawIronChainSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  linkH = 11,
  alpha = 1
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;
  const ang = Math.atan2(dy, dx) - Math.PI * 0.5;
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);
  drawIronChainVertical(ctx, 0, 0, dist, linkH, alpha);
  ctx.restore();
}

/**
 * Hand-inked background monument & quarry architecture for Montée des Éboulis:
 * - Deep carved subterranean quarry shaft masonry & volumetric dust light shafts
 * - Monumental Gothic Quarry Gatehouse Portal with radial stone voussoirs, keystone crest & twin Lumafly braziers
 * - Heavy chiseled Stone Viaduct Support Pier under Tier 1's ramp nose (zero floating ramps!)
 * - Wrought-iron suspension chains & recessed quarry crossbeams anchoring all three descending viaduct ramps
 * - Quarry Mason's directional Warning Stele & Iron Hoist Winch
 * - Diagonal iron hoist chains anchoring the entrance lift-bridges cleanly to the portal walls
 */
export function drawBoulderShaftBackdrop(
  ctx: CanvasRenderingContext2D,
  ramps: BoulderRamp[],
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  time: number
): void {
  // Cull when camera is far from Montée des Éboulis shaft (x: 1120..2360, y: -1360..320)
  if (camX + viewW < 1100 || camX > 2380 || camY > 340 || camY + viewH < -1380) return;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // === 1. SUBTERRANEAN QUARRY SHAFT MASONRY BACKDROP & VOLUMETRIC LIGHT RAYS ===
  const shaftTop = Math.max(-1300, camY - 80);
  const shaftBot = Math.min(90, camY + viewH + 80);
  if (shaftBot > shaftTop) {
    // Recessed quarry chamber shadow veil separating shaft from distant Crossroads parallax
    const shaftBg = ctx.createLinearGradient(1240, 0, 2260, 0);
    shaftBg.addColorStop(0, 'rgba(6, 10, 19, 0.72)');
    shaftBg.addColorStop(0.18, 'rgba(10, 16, 29, 0.34)');
    shaftBg.addColorStop(0.5, 'rgba(12, 20, 36, 0.22)');
    shaftBg.addColorStop(0.82, 'rgba(10, 16, 29, 0.34)');
    shaftBg.addColorStop(1, 'rgba(6, 10, 19, 0.72)');
    ctx.fillStyle = shaftBg;
    ctx.fillRect(1240, shaftTop, 1020, shaftBot - shaftTop);

    // Tall recessed fluted stone quarry pilasters running up the vertical chasm
    const pilasterXs = [1355, 1640, 1925, 2145];
    for (let i = 0; i < pilasterXs.length; i++) {
      const px = pilasterXs[i];
      if (px < camX - 90 || px > camX + viewW + 90) continue;
      ctx.fillStyle = 'rgba(14, 22, 37, 0.56)';
      ctx.fillRect(px - 22, shaftTop, 44, shaftBot - shaftTop);
      ctx.strokeStyle = 'rgba(72, 102, 138, 0.16)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px - 14, shaftTop);
      ctx.lineTo(px - 14, shaftBot);
      ctx.moveTo(px + 14, shaftTop);
      ctx.lineTo(px + 14, shaftBot);
      ctx.stroke();

      // Horizontal ashlar stone banding along pilasters
      const firstBand = Math.floor(shaftTop / 74) * 74;
      ctx.strokeStyle = 'rgba(3, 6, 12, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let by = firstBand; by < shaftBot; by += 74) {
        ctx.moveTo(px - 22, by);
        ctx.lineTo(px + 22, by);
      }
      ctx.stroke();
    }

    // Soft slanting volumetric moonlight shafts drifting into the quarry shaft
    ctx.save();
    const rayGrad = ctx.createLinearGradient(1520, -340, 1780, 140);
    rayGrad.addColorStop(0, 'rgba(148, 194, 240, 0.09)');
    rayGrad.addColorStop(0.55, 'rgba(130, 176, 224, 0.05)');
    rayGrad.addColorStop(1, 'rgba(130, 176, 224, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(1545, -360);
    ctx.lineTo(1715, -360);
    ctx.lineTo(1830, 150);
    ctx.lineTo(1480, 150);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // === 2. WROUGHT-IRON SUSPENSION CHAINS & RECESSED QUARRY CROSSBEAMS FOR ALL RAMPS ===
  const beamYs = [-395, -765, -1180];
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const minX = Math.min(r.x1, r.x2);
    const maxX = Math.max(r.x1, r.x2);
    const minY = Math.min(r.y1, r.y2);
    const maxY = Math.max(r.y1, r.y2);
    if (maxX < camX - 140 || minX > camX + viewW + 140) continue;
    if (maxY < camY - 320 || minY > camY + viewH + 260) continue;

    const beamY = beamYs[i] ?? minY - 145;
    // Recessed wall-to-wall forged iron quarry crossbeam supporting the suspension chains
    ctx.fillStyle = '#111a29';
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 2;
    ctx.fillRect(1240, beamY - 7, 1020, 14);
    ctx.strokeRect(1240, beamY - 7, 1020, 14);
    ctx.fillStyle = 'rgba(116, 154, 196, 0.22)';
    ctx.fillRect(1242, beamY - 5, 1016, 2);

    // Two taut suspension chains rising cleanly from each ramp deck up to the iron crossbeam!
    const anchors = [0.28, 0.68];
    for (let k = 0; k < anchors.length; k++) {
      const t = anchors[k];
      const ax = r.x1 + (r.x2 - r.x1) * t;
      const ay = r.y1 + (r.y2 - r.y1) * t + 6;
      drawIronChainVertical(ctx, ax, beamY + 6, ay, 11, 0.85);

      // Forged iron clamp shackle bolted directly onto the crossbeam
      ctx.fillStyle = '#1e2c42';
      ctx.strokeStyle = '#04070d';
      ctx.lineWidth = 1.9;
      ctx.fillRect(ax - 7, beamY - 8, 14, 16);
      ctx.strokeRect(ax - 7, beamY - 8, 14, 16);
      ctx.fillStyle = '#7ba0ca';
      ctx.beginPath();
      ctx.arc(ax, beamY, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Heavy Chiseled Stone & Iron Viaduct Pier anchoring ramp_tier_1's lower nose (x=1435, y=-72) cleanly onto y=0!
  if (camY < 110 && camY + viewH > -180 && camX < 1560 && camX + viewW > 1340) {
    const px = 1438;
    const pierTop = -62;
    const pierBot = 4;

    // Flared stepped stone foundation plinth
    const pierGrad = ctx.createLinearGradient(px - 24, pierTop, px + 24, pierBot);
    pierGrad.addColorStop(0, '#2a3c56');
    pierGrad.addColorStop(0.5, '#192538');
    pierGrad.addColorStop(1, '#0d1422');
    ctx.fillStyle = pierGrad;
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(px - 28, pierBot);
    ctx.lineTo(px - 22, pierBot - 12);
    ctx.lineTo(px - 17, pierTop + 14);
    ctx.lineTo(px - 23, pierTop + 4);
    ctx.lineTo(px + 23, pierTop - 6);
    ctx.lineTo(px + 17, pierTop + 14);
    ctx.lineTo(px + 22, pierBot - 12);
    ctx.lineTo(px + 28, pierBot);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Recessed pointed gothic relief arch carved inside the pier
    ctx.fillStyle = '#070c16';
    ctx.beginPath();
    ctx.moveTo(px - 8, pierBot - 6);
    ctx.lineTo(px - 8, pierTop + 34);
    ctx.quadraticCurveTo(px, pierTop + 18, px + 8, pierTop + 34);
    ctx.lineTo(px + 8, pierBot - 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 170, 214, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Riveted iron saddle collar hugging the ramp underside
    ctx.fillStyle = '#253752';
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px - 24, pierTop + 6);
    ctx.lineTo(px + 24, pierTop - 6);
    ctx.lineTo(px + 22, pierTop + 5);
    ctx.lineTo(px - 22, pierTop + 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Iron rivets
    ctx.fillStyle = '#8ab0d8';
    ctx.beginPath();
    ctx.arc(px - 12, pierTop + 9, 1.8, 0, Math.PI * 2);
    ctx.arc(px + 12, pierTop + 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // === 3. MONUMENTAL GOTHIC QUARRY GATEHOUSE PORTAL (x: 1455..1825, y: -195..228) ===
  if (camY < 280 && camY + viewH > -240 && camX < 2040 && camX + viewW > 1360) {
    const cx = 1640;

    // 3a. Diagonal Iron Hoist Chains anchoring the top lift-bridge cleanly to the portal jamb walls (no floating nubs!)
    drawIronChainSegment(ctx, 1500, 82, 1564, 113, 10, 0.92);
    drawIronChainSegment(ctx, 1780, 82, 1706, 113, 10, 0.92);
    drawIronChainVertical(ctx, 1572, 132, 226, 11, 0.78);
    drawIronChainVertical(ctx, 1694, 132, 226, 11, 0.78);

    // 3b. Warm welcoming amber atmosphere spilling gently through the portal opening
    const portalGlow = ctx.createRadialGradient(cx, -18, 14, cx, 10, 210);
    portalGlow.addColorStop(0, 'rgba(255, 206, 132, 0.13)');
    portalGlow.addColorStop(0.55, 'rgba(130, 176, 224, 0.08)');
    portalGlow.addColorStop(1, 'rgba(130, 176, 224, 0)');
    ctx.fillStyle = portalGlow;
    ctx.beginPath();
    ctx.arc(cx, 10, 210, 0, Math.PI * 2);
    ctx.fill();

    // 3c. Grand Pointed Ogive Stone Archway rising above the entrance threshold
    const archGrad = ctx.createLinearGradient(cx, -185, cx, 10);
    archGrad.addColorStop(0, '#364d6d');
    archGrad.addColorStop(0.45, '#1e2c43');
    archGrad.addColorStop(1, '#101829');

    // Outer carved stone archivolt ring (hollow pointed arch frame!)
    ctx.fillStyle = archGrad;
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    // Outer contour
    ctx.moveTo(1468, 4);
    ctx.lineTo(1468, -46);
    ctx.quadraticCurveTo(1476, -138, cx, -184);
    ctx.quadraticCurveTo(1804, -138, 1812, -46);
    ctx.lineTo(1812, 4);
    // Inner contour (reverse)
    ctx.lineTo(1778, 4);
    ctx.lineTo(1778, -42);
    ctx.quadraticCurveTo(1770, -116, cx, -152);
    ctx.quadraticCurveTo(1510, -116, 1502, -42);
    ctx.lineTo(1502, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner moonlight stone bevel trim along pointed arch curve
    ctx.strokeStyle = 'rgba(168, 208, 246, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(1474, -44);
    ctx.quadraticCurveTo(1482, -133, cx, -178);
    ctx.quadraticCurveTo(1798, -133, 1806, -44);
    ctx.stroke();

    // Hand-chiseled radial voussoir stone joints along both sides of the arch
    ctx.strokeStyle = 'rgba(4, 7, 13, 0.78)';
    ctx.lineWidth = 1.7;
    for (let s = -1; s <= 1; s += 2) {
      for (let k = 1; k <= 5; k++) {
        const t = k / 6;
        const ox = (1 - t) * (1 - t) * (cx + s * 172) + 2 * (1 - t) * t * (cx + s * 164) + t * t * cx;
        const oy = (1 - t) * (1 - t) * -46 + 2 * (1 - t) * t * -138 + t * t * -184;
        const ix = (1 - t) * (1 - t) * (cx + s * 138) + 2 * (1 - t) * t * (cx + s * 130) + t * t * cx;
        const iy = (1 - t) * (1 - t) * -42 + 2 * (1 - t) * t * -116 + t * t * -152;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ix, iy);
        ctx.stroke();
      }
    }

    // 3d. Carved Hallownest Quarry Mason Keystone Crest at arch apex (1640, -168)
    ctx.save();
    ctx.translate(cx, -168);
    ctx.fillStyle = '#2d415f';
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-22, -14);
    ctx.lineTo(0, -28);
    ctx.lineTo(22, -14);
    ctx.lineTo(15, 22);
    ctx.lineTo(0, 30);
    ctx.lineTo(-15, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Etched glowing Quarry Crest (stone wheel + upward ascent chevron)
    const crestPulse = 0.65 + Math.sin(time * 2.4) * 0.2;
    ctx.strokeStyle = `rgba(196, 228, 255, ${crestPulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 4, 8.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, -10);
    ctx.lineTo(0, -17);
    ctx.lineTo(6, -10);
    ctx.moveTo(0, -16);
    ctx.lineTo(0, 12);
    ctx.stroke();
    ctx.restore();

    // 3e. Twin Fluted Basalt Gatehouse Piers & Flickering Wrought-Iron Lumafly Braziers
    const pierPositions = [1484, 1796];
    for (let i = 0; i < pierPositions.length; i++) {
      const px = pierPositions[i];
      const flicker = 0.82 + Math.sin(time * 5.2 + i * 2.7) * 0.14 + Math.sin(time * 11.4 + i) * 0.04;

      // Tapered basalt pedestal pillar sitting flush on y = 0
      const colGrad = ctx.createLinearGradient(px - 18, -96, px + 18, 4);
      colGrad.addColorStop(0, '#384e6e');
      colGrad.addColorStop(0.5, '#1d2b40');
      colGrad.addColorStop(1, '#0e1624');
      ctx.fillStyle = colGrad;
      ctx.strokeStyle = '#04070d';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px - 22, 4);
      ctx.lineTo(px - 19, -10);
      ctx.lineTo(px - 14, -76);
      ctx.lineTo(px - 18, -86);
      ctx.lineTo(px + 18, -86);
      ctx.lineTo(px + 14, -76);
      ctx.lineTo(px + 19, -10);
      ctx.lineTo(px + 22, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Vertical fluted groove lines + rim gleam
      ctx.strokeStyle = 'rgba(164, 204, 242, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px - 7, -76);
      ctx.lineTo(px - 7, -12);
      ctx.moveTo(px + 7, -76);
      ctx.lineTo(px + 7, -12);
      ctx.stroke();

      // Ornate wrought-iron Lumafly Brazier Crown atop each gatehouse pier
      const by = -98;
      // Warm radial amber lantern glow
      const bGlow = ctx.createRadialGradient(px, by - 4, 2, px, by - 4, 58);
      bGlow.addColorStop(0, `rgba(255, 224, 150, ${0.42 * flicker})`);
      bGlow.addColorStop(0.45, `rgba(240, 168, 82, ${0.16 * flicker})`);
      bGlow.addColorStop(1, 'rgba(240, 168, 82, 0)');
      ctx.fillStyle = bGlow;
      ctx.beginPath();
      ctx.arc(px, by - 4, 58, 0, Math.PI * 2);
      ctx.fill();

      // Forged iron brazier chalice & curved cage bars
      ctx.fillStyle = '#182436';
      ctx.strokeStyle = '#04070d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - 14, -86);
      ctx.quadraticCurveTo(px - 16, by - 2, px - 10, by - 12);
      ctx.lineTo(px + 10, by - 12);
      ctx.quadraticCurveTo(px + 16, by - 2, px + 14, -86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Luminous inner Lumafly flame core
      ctx.fillStyle = '#fff3d1';
      ctx.beginPath();
      ctx.ellipse(px, by - 5, 6.2 * flicker, 8.2 * flicker, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb85c';
      ctx.beginPath();
      ctx.ellipse(px, by - 3, 4.2, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iron crown finial spire above flame
      ctx.strokeStyle = '#04070d';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px - 11, by - 12);
      ctx.quadraticCurveTo(px, by - 26, px + 11, by - 12);
      ctx.moveTo(px, by - 21);
      ctx.lineTo(px, by - 30);
      ctx.stroke();
      ctx.strokeStyle = '#5f7da3';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // 3f. Quarry Mason's Directional Warning Stele & Iron Winch Wheel on east threshold (x: 1852..1935, y: 0)
    const sx = 1862;
    ctx.fillStyle = '#25354c';
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sx - 14, 2);
    ctx.lineTo(sx - 11, -54);
    ctx.lineTo(sx, -68);
    ctx.lineTo(sx + 11, -54);
    ctx.lineTo(sx + 14, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Moonlit bevel on stele left edge + glowing upward quarry chevron rune
    ctx.strokeStyle = 'rgba(176, 214, 250, 0.36)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(sx - 9, -52);
    ctx.lineTo(sx, -64);
    ctx.stroke();

    ctx.strokeStyle = `rgba(186, 224, 255, ${0.58 + Math.sin(time * 2.8) * 0.22})`;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(sx - 5.5, -36);
    ctx.lineTo(sx, -44);
    ctx.lineTo(sx + 5.5, -36);
    ctx.moveTo(sx, -43);
    ctx.lineTo(sx, -24);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, -14, 4.5, 0, Math.PI * 2);
    ctx.stroke();

    // Weathered iron hoist winch wheel & rubble mound beside the stele (x: 1910, y: 0)
    const wx = 1912;
    const wy = -20;
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(wx - 12, 2);
    ctx.lineTo(wx, wy);
    ctx.lineTo(wx + 12, 2);
    ctx.stroke();
    ctx.strokeStyle = '#384e6b';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Spoked iron pulley wheel
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.arc(wx, wy, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#5b7699';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    for (let sp = 0; sp < 4; sp++) {
      const a = sp * (Math.PI / 4) + time * 0.22;
      ctx.beginPath();
      ctx.moveTo(wx - Math.cos(a) * 11, wy - Math.sin(a) * 11);
      ctx.lineTo(wx + Math.cos(a) * 11, wy + Math.sin(a) * 11);
      ctx.stroke();
    }
    ctx.fillStyle = '#8db0d6';
    ctx.beginPath();
    ctx.arc(wx, wy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Hand-inked foreground architectural stone trim & stepped gothic corbels drawn OVER the
 * entrance slab edges (x: 1500 & 1780, y: 0..90) and outer shaft corners so there are zero
 * harsh raw rectangular platform cuts!
 */
export function drawBoulderShaftEntranceTrim(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  _time: number
): void {
  if (camX + viewW < 1140 || camX > 2360 || camY > 220 || camY + viewH < -40) return;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // === 1. STEPPED CHISELED STONE ARCH-CORBELS UNDER LEFT & RIGHT ENTRANCE THRESHOLD LIPS ===
  const drawCorbelBracket = (edgeX: number, dir: 1 | -1): void => {
    // dir = -1 extends leftward from x=1500; dir = +1 extends rightward from x=1780
    const grad = ctx.createLinearGradient(edgeX, 0, edgeX + dir * 90, 145);
    grad.addColorStop(0, '#2c405c');
    grad.addColorStop(0.45, '#182438');
    grad.addColorStop(1, '#0b111e');

    // Vertical bevelled stone jamb cap covering the flat cut at x=1500 / x=1780 (y=0..92)
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(edgeX - dir * 5, -2);
    ctx.lineTo(edgeX + dir * 24, -2);
    ctx.lineTo(edgeX + dir * 24, 92);
    ctx.lineTo(edgeX - dir * 3, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horizontal stone block mortar cuts on jamb
    ctx.strokeStyle = 'rgba(4, 7, 13, 0.82)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(edgeX - dir * 4, 30);
    ctx.lineTo(edgeX + dir * 23, 30);
    ctx.moveTo(edgeX - dir * 4, 60);
    ctx.lineTo(edgeX + dir * 23, 60);
    ctx.stroke();

    // Crisp moonlit rim along the portal edge
    ctx.strokeStyle = 'rgba(176, 214, 250, 0.44)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(edgeX - dir * 3, 2);
    ctx.lineTo(edgeX - dir * 3, 89);
    ctx.stroke();

    // Stepped gothic under-ceiling corbel cantilevering smoothly into Croisées Oubliées (y=88..146)
    ctx.fillStyle = '#152033';
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(edgeX + dir * 108, 88);
    ctx.lineTo(edgeX - dir * 2, 88);
    ctx.lineTo(edgeX - dir * 2, 108);
    ctx.lineTo(edgeX + dir * 18, 114);
    ctx.lineTo(edgeX + dir * 24, 132);
    ctx.quadraticCurveTo(edgeX + dir * 56, 134, edgeX + dir * 68, 110);
    ctx.lineTo(edgeX + dir * 108, 104);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Recessed gothic corbel bevel highlight
    ctx.strokeStyle = 'rgba(136, 174, 216, 0.28)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(edgeX + dir * 2, 92);
    ctx.lineTo(edgeX + dir * 102, 92);
    ctx.stroke();

    // Bolted wrought-iron corner bracket plates at top & bottom of threshold
    const boltYs = [8, 80];
    for (let b = 0; b < boltYs.length; b++) {
      const by = boltYs[b];
      ctx.fillStyle = '#253752';
      ctx.strokeStyle = '#04070d';
      ctx.lineWidth = 1.6;
      ctx.fillRect(Math.min(edgeX - dir * 6, edgeX + dir * 14), by - 5, 20, 10);
      ctx.strokeRect(Math.min(edgeX - dir * 6, edgeX + dir * 14), by - 5, 20, 10);
      ctx.fillStyle = '#92b6dc';
      ctx.beginPath();
      ctx.arc(edgeX + dir * 4, by, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawCorbelBracket(1500, -1);
  drawCorbelBracket(1780, 1);

  // === 2. OUTER SHAFT WALL-TO-CEILING STONE CAPITAL BANDS (x: 1180..1244 & 2256..2320) ===
  const wallCaps = [1180, 2260];
  for (let i = 0; i < wallCaps.length; i++) {
    const wx = wallCaps[i];
    ctx.fillStyle = '#1b283d';
    ctx.strokeStyle = '#04070d';
    ctx.lineWidth = 2.2;
    ctx.fillRect(wx - 3, -6, 66, 18);
    ctx.strokeRect(wx - 3, -6, 66, 18);
    ctx.fillStyle = 'rgba(164, 204, 242, 0.34)';
    ctx.fillRect(wx, -4, 60, 2.5);

    ctx.fillStyle = '#141f31';
    ctx.fillRect(wx - 4, 80, 68, 16);
    ctx.strokeRect(wx - 4, 80, 68, 16);
  }

  ctx.restore();
}





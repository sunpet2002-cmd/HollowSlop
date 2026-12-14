import type {
  EnemyEntity,
  FalseKnightBoss,
  HornetBoss,
  ShadeEntity,
  SoulMasterBoss,
} from './types';

function drawInfectionHalo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  time: number,
  intensity = 1
): void {
  const pulse = 0.88 + Math.sin(time * 24) * 0.14;
  const r = radius * pulse;
  ctx.save();
  const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
  grad.addColorStop(0, `rgba(255, 224, 150, ${0.85 * intensity})`);
  grad.addColorStop(0.42, `rgba(255, 134, 38, ${0.52 * intensity})`);
  grad.addColorStop(1, 'rgba(255, 96, 18, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.fillStyle = 'rgba(2, 4, 9, 0.5)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawEnemyCreature(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number): void {
  ctx.save();
  const cx = e.x + e.w * 0.5;
  const cy = e.y + e.h * 0.5;
  ctx.translate(cx, cy);

  if (!e.alive) {
    const t = Math.max(0, e.koTimer / 0.35);
    ctx.globalAlpha = t;
    ctx.rotate((1 - t) * e.facing * 1.45);
    ctx.scale(1 + (1 - t) * 0.15, 0.65 + 0.35 * t);
  }

  const flash = e.hitFlash > 0;
  const telegraph = e.aiState === 'telegraph';
  const attacking = e.aiState === 'attack';

  // Subtle recoil squash on hit
  if (flash && e.alive) {
    ctx.scale(1.12, 0.9);
  }

  switch (e.kind) {
    case 'crawlid':
      drawCrawlid(ctx, e, flash, time);
      break;
    case 'vengefly':
      drawVengefly(ctx, e, flash, telegraph, attacking, time);
      break;
    case 'squit':
      drawSquit(ctx, e, flash, telegraph, attacking, time);
      break;
    case 'wandering_husk':
      drawWanderingHusk(ctx, e, flash, telegraph, attacking, time);
      break;
    case 'mosskin':
      drawMosskin(ctx, e, flash, telegraph, attacking, time);
      break;
    case 'husk_guard':
      drawHuskGuard(ctx, e, flash, telegraph, attacking, time);
      break;
    case 'sentry':
      drawSentry(ctx, e, flash, telegraph, attacking, time);
      break;
    case 'winged_sentry':
      drawWingedSentry(ctx, e, flash, telegraph, attacking, time);
      break;
  }

  ctx.restore();
}

function drawCrawlid(ctx: CanvasRenderingContext2D, e: EnemyEntity, flash: boolean, time: number): void {
  ctx.scale(e.facing, 1);
  const scuttle = Math.sin(e.animPhase * 15);
  const squishX = 1 + scuttle * 0.035;
  const squishY = 1 - scuttle * 0.035;

  // Soft contact shadow on ground
  drawGroundShadow(ctx, 0, 14, 19, 4.2);

  ctx.scale(squishX, squishY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Far-side scuttling chitin legs (darker)
  ctx.strokeStyle = '#070b14';
  ctx.lineWidth = 2.1;
  for (let i = 0; i < 4; i++) {
    const lx = -12 + i * 7.2;
    const step = Math.sin(e.animPhase * 16 + i * 1.65) * 3.4;
    ctx.beginPath();
    ctx.moveTo(lx, 9);
    ctx.lineTo(lx - 1.5 + step * 0.4, 13.5);
    ctx.lineTo(lx + step, 15.5);
    ctx.stroke();
  }

  // Soft dark underbelly
  ctx.fillStyle = flash ? '#ffffff' : '#101724';
  ctx.beginPath();
  ctx.ellipse(-1, 9, 17, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Overlapping 3-plate segmented insect carapace
  const shellGrad = ctx.createLinearGradient(0, -14, 0, 12);
  if (flash) {
    shellGrad.addColorStop(0, '#ffffff');
    shellGrad.addColorStop(1, '#ffffff');
  } else {
    shellGrad.addColorStop(0, '#3a4e6b');
    shellGrad.addColorStop(0.5, '#243247');
    shellGrad.addColorStop(1, '#121b2b');
  }

  // Rear shell segment + curved spine
  ctx.fillStyle = shellGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-20, 8);
  ctx.quadraticCurveTo(-21, -5, -10, -10);
  ctx.quadraticCurveTo(-5, -1, -7, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mid carapace dome
  ctx.beginPath();
  ctx.moveTo(-13, 9);
  ctx.quadraticCurveTo(-12, -13, 2, -13);
  ctx.quadraticCurveTo(8, -4, 5, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front carapace collar
  ctx.beginPath();
  ctx.moveTo(-1, 9);
  ctx.quadraticCurveTo(2, -11, 13, -7);
  ctx.quadraticCurveTo(17, 2, 13, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bristling curved dorsal spines along ridge
  ctx.fillStyle = flash ? '#ffffff' : '#587296';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.6;
  const spines = [
    [-14, -7, -20, -15, -9, -10],
    [-6, -11, -9, -20, -1, -12],
    [3, -11, 2, -19, 8, -9],
  ];
  for (const [x1, y1, tx, ty, x2, y2] of spines) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + tx) * 0.5 - 1, (y1 + ty) * 0.5, tx, ty);
    ctx.quadraticCurveTo((x2 + tx) * 0.5, (y2 + ty) * 0.5, x2, y2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Crisp moonlight chitin specular highlights on plates
  if (!flash) {
    ctx.strokeStyle = 'rgba(155, 190, 224, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-5, -2, 8, Math.PI * 1.15, Math.PI * 1.65);
    ctx.stroke();
  }

  // Pale porcelain face-mask tucked under front shell
  const headBob = Math.sin(time * 5 + e.animPhase) * 0.6;
  ctx.fillStyle = flash ? '#ffffff' : '#e4eef8';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(7, -4 + headBob);
  ctx.quadraticCurveTo(19, -5 + headBob, 20, 4 + headBob);
  ctx.quadraticCurveTo(18, 11 + headBob, 9, 10 + headBob);
  ctx.quadraticCurveTo(5, 4 + headBob, 7, -4 + headBob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tiny curved antennae + snapping under-mandible
  ctx.strokeStyle = flash ? '#ffffff' : '#a9bfd6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(15, -3 + headBob);
  ctx.quadraticCurveTo(21, -9 + headBob, 24, -7 + headBob + scuttle * 1.1);
  ctx.stroke();

  // Hollow bead eye + tiny specular gleam
  ctx.fillStyle = '#060a12';
  ctx.beginPath();
  ctx.ellipse(14.5, 2.5 + headBob, 2.4, 3.1, 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Near-side foreground jointed legs
  ctx.strokeStyle = '#182334';
  ctx.lineWidth = 2.3;
  for (let i = 0; i < 4; i++) {
    const lx = -10 + i * 7.2;
    const step = Math.sin(e.animPhase * 16 + i * 1.65 + Math.PI) * 3.8;
    ctx.beginPath();
    ctx.moveTo(lx, 10);
    ctx.lineTo(lx + step * 0.4, 13.8);
    ctx.lineTo(lx + step, 15.8);
    ctx.stroke();
  }
}

function drawVengefly(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  flash: boolean,
  telegraph: boolean,
  attacking: boolean,
  time: number
): void {
  ctx.scale(e.facing, 1);
  const pitch = Math.max(-0.35, Math.min(0.45, e.vy / 480));
  ctx.rotate(pitch + (telegraph ? -0.22 : 0));

  const flapFreq = telegraph || attacking ? 42 : 28;
  const flap = Math.sin(time * flapFreq + e.animPhase);
  const wingAngle = flap * 0.55;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Far translucent veined wing (behind body)
  ctx.save();
  ctx.translate(-3, -6);
  ctx.rotate(-0.68 - wingAngle * 0.85);
  ctx.fillStyle = flash ? '#ffffff' : 'rgba(164, 198, 228, 0.34)';
  ctx.strokeStyle = 'rgba(42, 62, 88, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-6, -16, -24, -18, -28, -5);
  ctx.bezierCurveTo(-24, 5, -10, 5, 0, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Curled segmented dark beetle abdomen
  const bodyGrad = ctx.createLinearGradient(-16, -10, 4, 16);
  if (flash) {
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(1, '#ffffff');
  } else {
    bodyGrad.addColorStop(0, '#2c3d57');
    bodyGrad.addColorStop(0.55, '#182233');
    bodyGrad.addColorStop(1, '#0b101b');
  }
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(6, -6);
  ctx.bezierCurveTo(-4, -14, -22, -8, -22, 4);
  ctx.bezierCurveTo(-21, 14, -7, 17, 5, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chitin abdominal ridge lines + glowing Infection belly core
  if (!flash) {
    ctx.strokeStyle = 'rgba(92, 122, 158, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(-8, 2, 10, Math.PI * 0.72, Math.PI * 1.4);
    ctx.arc(-13, 3, 7, Math.PI * 0.72, Math.PI * 1.4);
    ctx.stroke();

    if (telegraph || attacking) {
      drawInfectionHalo(ctx, -6, 3, 18, time, 0.85);
    }
  }

  // Tucked insect legs dangling beneath thorax
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.8;
  const legSway = Math.sin(time * 12 + e.animPhase) * 2;
  ctx.beginPath();
  ctx.moveTo(-4, 12);
  ctx.lineTo(-9 + legSway, 18);
  ctx.moveTo(1, 12);
  ctx.lineTo(-2 + legSway, 19);
  ctx.stroke();

  // Fierce articulated scissor mandibles (open wide during telegraph & dive!)
  const jawOpen = telegraph ? 0.45 : attacking ? 0.34 : 0.08 + Math.sin(time * 7 + e.animPhase) * 0.06;
  ctx.fillStyle = flash ? '#ffffff' : '#111826';
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 1.7;
  // Upper fang
  ctx.save();
  ctx.translate(15, 3);
  ctx.rotate(-jawOpen);
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.quadraticCurveTo(11, -5, 14, 1);
  ctx.quadraticCurveTo(8, 2, 0, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Lower fang
  ctx.save();
  ctx.translate(14, 7);
  ctx.rotate(jawOpen);
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.quadraticCurveTo(9, 4, 12, 0);
  ctx.quadraticCurveTo(6, -1, 0, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Iconic horned pale Vengefly skull-mask
  ctx.fillStyle = flash ? '#ffffff' : '#e8f1fa';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(2, -8);
  ctx.quadraticCurveTo(-4, -18, 4, -21); // rear horn tip
  ctx.quadraticCurveTo(8, -14, 11, -11);
  ctx.quadraticCurveTo(21, -9, 21, 2);
  ctx.quadraticCurveTo(20, 11, 10, 11);
  ctx.quadraticCurveTo(1, 10, 0, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hollow fierce eye (glows orange Infection when locking on!)
  if (telegraph || attacking) {
    drawInfectionHalo(ctx, 13, 0, 16, time, 1);
    ctx.fillStyle = '#ff9838';
  } else {
    ctx.fillStyle = '#060a12';
  }
  ctx.beginPath();
  ctx.ellipse(13, 0, 3.4, 4.8, -0.18, 0, Math.PI * 2);
  ctx.fill();
  if (telegraph || attacking) {
    ctx.fillStyle = '#fff2c4';
    ctx.beginPath();
    ctx.arc(13.6, -1, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Near translucent gossamer wing with fine insect veins
  ctx.save();
  ctx.translate(-1, -4);
  ctx.rotate(-0.32 + wingAngle);
  ctx.fillStyle = flash ? '#ffffff' : 'rgba(206, 232, 255, 0.48)';
  ctx.strokeStyle = flash ? '#ffffff' : 'rgba(84, 118, 156, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-4, -19, -25, -21, -30, -6);
  ctx.bezierCurveTo(-25, 6, -9, 6, 0, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.strokeStyle = 'rgba(235, 246, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-2, -1);
    ctx.lineTo(-22, -9);
    ctx.moveTo(-4, 0);
    ctx.lineTo(-20, -2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSquit(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  flash: boolean,
  telegraph: boolean,
  attacking: boolean,
  time: number
): void {
  ctx.scale(e.facing, 1);
  const pitch = attacking ? Math.max(-0.4, Math.min(0.45, e.vy / 560)) : Math.sin(time * 4 + e.animPhase) * 0.08;
  ctx.rotate(pitch + (telegraph ? -0.18 : 0));

  const flap = Math.sin(time * 46 + e.animPhase);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Long trailing spindly mosquito legs streaming behind
  ctx.strokeStyle = '#071410';
  ctx.lineWidth = 1.7;
  const drift = Math.sin(time * 9 + e.animPhase) * 2.5;
  ctx.beginPath();
  ctx.moveTo(-4, 7);
  ctx.lineTo(-14, 16 + drift);
  ctx.lineTo(-26, 18 + drift * 1.4);
  ctx.moveTo(1, 8);
  ctx.lineTo(-7, 18 - drift * 0.6);
  ctx.lineTo(-18, 22 - drift);
  ctx.stroke();

  // Far emerald gossamer wing
  ctx.save();
  ctx.translate(-2, -6);
  ctx.rotate(-0.75 - flap * 0.52);
  ctx.fillStyle = flash ? '#ffffff' : 'rgba(110, 218, 168, 0.34)';
  ctx.strokeStyle = 'rgba(34, 96, 70, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-8, -14, -22, -14, -26, -3);
  ctx.bezierCurveTo(-20, 4, -8, 4, 0, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Tapered striped Greenpath wasp/mosquito abdomen
  const abdGrad = ctx.createLinearGradient(-22, -8, 6, 10);
  if (flash) {
    abdGrad.addColorStop(0, '#ffffff');
    abdGrad.addColorStop(1, '#ffffff');
  } else {
    abdGrad.addColorStop(0, '#307d5f');
    abdGrad.addColorStop(0.55, '#194a38');
    abdGrad.addColorStop(1, '#0b241c');
  }
  ctx.fillStyle = abdGrad;
  ctx.strokeStyle = '#040c09';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, -7);
  ctx.bezierCurveTo(-6, -12, -22, -6, -24, 3);
  ctx.bezierCurveTo(-18, 11, -4, 12, 6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pale emerald abdominal chitin bands
  if (!flash) {
    ctx.strokeStyle = 'rgba(138, 232, 186, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -7);
    ctx.quadraticCurveTo(-9, 1, -6, 8);
    ctx.moveTo(-13, -5);
    ctx.quadraticCurveTo(-16, 1, -13, 6);
    ctx.stroke();
  }

  // Gleaming razor needle stinger / proboscis extending forward!
  ctx.fillStyle = flash ? '#ffffff' : '#dceef2';
  ctx.strokeStyle = '#050c0a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(35, 3.5);
  ctx.lineTo(14, 6.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tapered pale Greenpath mask head
  ctx.fillStyle = flash ? '#ffffff' : '#dcf5e7';
  ctx.strokeStyle = '#050c09';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(2, -8);
  ctx.quadraticCurveTo(15, -10, 18, 0);
  ctx.quadraticCurveTo(17, 9, 7, 9);
  ctx.quadraticCurveTo(0, 7, 2, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Large focused compound eye (glows sharp amber on dart telegraph)
  if (telegraph || attacking) {
    drawInfectionHalo(ctx, 11.5, -1, 17, time, 1);
    ctx.fillStyle = '#ffa03a';
  } else {
    ctx.fillStyle = '#06110d';
  }
  ctx.beginPath();
  ctx.ellipse(11.5, -1, 3.8, 4.6, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = telegraph || attacking ? '#fff5cc' : 'rgba(182, 248, 214, 0.55)';
  ctx.beginPath();
  ctx.arc(12.6, -2.5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Near high-speed translucent emerald wing
  ctx.save();
  ctx.translate(0, -5);
  ctx.rotate(-0.28 + flap * 0.62);
  ctx.fillStyle = flash ? '#ffffff' : 'rgba(148, 244, 198, 0.52)';
  ctx.strokeStyle = flash ? '#ffffff' : 'rgba(54, 140, 104, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-5, -17, -24, -17, -28, -4);
  ctx.bezierCurveTo(-21, 5, -8, 5, 0, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawWanderingHusk(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  flash: boolean,
  telegraph: boolean,
  attacking: boolean,
  time: number
): void {
  ctx.scale(e.facing, 1);
  const stride = Math.sin(e.animPhase * 9.5);
  const bob = Math.abs(stride) * 2.6;
  const hunch = attacking ? 0.24 : telegraph ? -0.14 : 0.09;

  drawGroundShadow(ctx, 0, 22, 16, 4);

  ctx.translate(0, -bob);
  ctx.rotate(hunch);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Shambling dark bug legs
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(-4, 11);
  ctx.lineTo(-5 - stride * 5.2, 22);
  ctx.moveTo(4, 11);
  ctx.lineTo(5 + stride * 5.2, 22);
  ctx.stroke();

  // Inner dark tunic lining
  ctx.fillStyle = flash ? '#ffffff' : '#121926';
  ctx.beginPath();
  ctx.moveTo(-12, -5);
  ctx.lineTo(11, -5);
  ctx.lineTo(14, 19);
  ctx.lineTo(-14, 19);
  ctx.closePath();
  ctx.fill();

  // Tattered Hallownest citizen cloak with notched swaying hem
  const sway = stride * 2.2;
  const cloakGrad = ctx.createLinearGradient(0, -7, 0, 21);
  if (flash) {
    cloakGrad.addColorStop(0, '#ffffff');
    cloakGrad.addColorStop(1, '#ffffff');
  } else {
    cloakGrad.addColorStop(0, '#33455e');
    cloakGrad.addColorStop(0.55, '#212e42');
    cloakGrad.addColorStop(1, '#141d2b');
  }
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-12, -6);
  ctx.quadraticCurveTo(0, -10, 12, -5);
  ctx.lineTo(16 + sway * 0.4, 17);
  ctx.lineTo(9, 13);
  ctx.lineTo(3 + sway * 0.3, 20);
  ctx.lineTo(-4, 14);
  ctx.lineTo(-11 - sway * 0.4, 19);
  ctx.lineTo(-16 - sway * 0.5, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cloak fold creases & tattered shoulder shawl
  if (!flash) {
    ctx.strokeStyle = 'rgba(116, 148, 186, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-7, -4);
    ctx.quadraticCurveTo(-8, 6, -10, 14);
    ctx.moveTo(4, -4);
    ctx.quadraticCurveTo(6, 5, 8, 12);
    ctx.stroke();
  }

  // Lifeless dangling claw arm (reaches out fiercely when lunging!)
  ctx.strokeStyle = '#060a12';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  if (attacking) {
    ctx.moveTo(7, -1);
    ctx.lineTo(18, -3);
    ctx.lineTo(24, 2);
  } else if (telegraph) {
    ctx.moveTo(5, -1);
    ctx.lineTo(12, -9);
    ctx.lineTo(16, -6);
  } else {
    ctx.moveTo(6, -1);
    ctx.lineTo(10 + stride * 2.5, 9);
    ctx.lineTo(12 + stride * 3, 14);
  }
  ctx.stroke();

  // Weathered cracked porcelain citizen mask
  ctx.fillStyle = flash ? '#ffffff' : '#e6eef7';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-9, -15);
  ctx.quadraticCurveTo(-11, -28, 1, -29);
  ctx.quadraticCurveTo(14, -28, 15, -15);
  ctx.quadraticCurveTo(14, -3, 4, -1);
  ctx.quadraticCurveTo(-7, -2, -9, -15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle forehead crack on fallen citizen mask
  if (!flash) {
    ctx.strokeStyle = '#485970';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, -28);
    ctx.lineTo(1, -22);
    ctx.lineTo(-1, -19);
    ctx.stroke();
  }

  // Glowing Infected eye sockets + organic orange Infection mist on telegraph
  if (telegraph || attacking) {
    drawInfectionHalo(ctx, 8, -14, 22, time, telegraph ? 1 : 0.78);
  }
  ctx.fillStyle = '#060a12';
  ctx.beginPath();
  ctx.ellipse(3.5, -14, 2.7, 4.4, 0.08, 0, Math.PI * 2);
  ctx.ellipse(10.5, -14, 2.6, 4.2, -0.06, 0, Math.PI * 2);
  ctx.fill();

  // Glowing orange Infection pupils oozing inside the hollow sockets
  ctx.fillStyle = telegraph || attacking ? '#ffae42' : '#e37722';
  ctx.beginPath();
  ctx.ellipse(3.8, -13.5, 1.8, 2.8, 0, 0, Math.PI * 2);
  ctx.ellipse(10.8, -13.5, 1.8, 2.7, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMosskin(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  flash: boolean,
  telegraph: boolean,
  attacking: boolean,
  time: number
): void {
  ctx.scale(e.facing, 1);
  const stride = Math.sin(e.animPhase * 10);
  const bob = Math.abs(stride) * 2.4;
  const leafSway = Math.sin(time * 5.2 + e.animPhase) * 2.2;

  drawGroundShadow(ctx, 0, 22, 17, 4.2);

  ctx.translate(0, -bob);
  ctx.rotate(attacking ? 0.18 : telegraph ? -0.1 : 0.04);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Nimble dark forest-bug legs
  ctx.strokeStyle = '#06120e';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-4, 12);
  ctx.lineTo(-5 - stride * 5, 22);
  ctx.moveTo(4, 12);
  ctx.lineTo(5 + stride * 5, 22);
  ctx.stroke();

  // Base dark evergreen leaf cloak
  ctx.fillStyle = flash ? '#ffffff' : '#133d2e';
  ctx.strokeStyle = '#040e0a';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.quadraticCurveTo(0, -14, 14, -5);
  ctx.lineTo(19, 15);
  ctx.lineTo(10, 12);
  ctx.lineTo(6, 20);
  ctx.lineTo(-1, 14);
  ctx.lineTo(-8, 20);
  ctx.lineTo(-13, 13);
  ctx.lineTo(-19, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Overlapping jagged emerald moss fronds across shoulders & chest
  const frondGrad = ctx.createLinearGradient(0, -18, 0, 14);
  if (flash) {
    frondGrad.addColorStop(0, '#ffffff');
    frondGrad.addColorStop(1, '#ffffff');
  } else {
    frondGrad.addColorStop(0, '#4bb383');
    frondGrad.addColorStop(0.55, '#256e50');
    frondGrad.addColorStop(1, '#164734');
  }
  ctx.fillStyle = frondGrad;
  ctx.beginPath();
  ctx.moveTo(-15, -3);
  ctx.quadraticCurveTo(-18, 5, -13, 12);
  ctx.lineTo(-7, 6);
  ctx.quadraticCurveTo(-2, 14, 4, 11);
  ctx.lineTo(8, 5);
  ctx.quadraticCurveTo(15, 11, 17, 4);
  ctx.quadraticCurveTo(15, -7, 0, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pale carved wooden Greenpath mask peering beneath foliage
  ctx.fillStyle = flash ? '#ffffff' : '#e4f5ea';
  ctx.strokeStyle = '#050e0a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7, -15);
  ctx.quadraticCurveTo(3, -24, 13, -15);
  ctx.quadraticCurveTo(15, -5, 6, -2);
  ctx.quadraticCurveTo(-5, -3, -7, -15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lush leafy shrub crown & fern tufts drooping over brow
  ctx.fillStyle = flash ? '#ffffff' : '#3a996e';
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.bezierCurveTo(-18, -28, -4, -34, 4, -27);
  ctx.bezierCurveTo(12, -35, 22, -24, 17, -13);
  ctx.quadraticCurveTo(10, -17, 4, -14);
  ctx.quadraticCurveTo(-3, -18, -14, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sunlit pale-emerald fern sprout swaying on top
  if (!flash) {
    ctx.strokeStyle = '#8ef0be';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(1, -27);
    ctx.quadraticCurveTo(-4 + leafSway, -36, -9 + leafSway * 1.2, -33);
    ctx.moveTo(4, -26);
    ctx.quadraticCurveTo(10 + leafSway, -35, 14 + leafSway, -31);
    ctx.stroke();
  }

  // Amber eyes peering from under the moss hood
  if (telegraph || attacking) {
    drawInfectionHalo(ctx, 8, -11, 20, time, 0.9);
  }
  ctx.fillStyle = telegraph || attacking ? '#ffae40' : '#d67e28';
  ctx.beginPath();
  ctx.ellipse(4.5, -11, 2.2, 3.2, 0, 0, Math.PI * 2);
  ctx.ellipse(10.5, -11, 2.1, 3.1, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawHuskGuard(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  flash: boolean,
  telegraph: boolean,
  attacking: boolean,
  time: number
): void {
  ctx.scale(e.facing, 1);
  const stride = Math.sin(e.animPhase * 6.5);
  const stompBob = Math.abs(stride) * 2.4;
  const windupTilt = telegraph ? -0.15 : attacking ? 0.16 : 0;

  drawGroundShadow(ctx, 0, 35, 32, 6.5);

  ctx.translate(0, -stompBob);
  ctx.rotate(windupTilt);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Heavy armored greaves & stomping iron boots
  ctx.fillStyle = flash ? '#ffffff' : '#182232';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-18 - stride * 3, 14, 13, 20, 4);
  ctx.roundRect(6 + stride * 3, 14, 13, 20, 4);
  ctx.fill();
  ctx.stroke();

  // Tattered dark sentinel tabard between greaves
  ctx.fillStyle = flash ? '#ffffff' : '#111824';
  ctx.beginPath();
  ctx.moveTo(-8, 12);
  ctx.lineTo(9, 12);
  ctx.lineTo(11, 29);
  ctx.lineTo(3, 24);
  ctx.lineTo(-3, 30);
  ctx.lineTo(-10, 25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hulking beveled sentinel carapace torso
  const armorGrad = ctx.createLinearGradient(-22, -20, 22, 20);
  if (flash) {
    armorGrad.addColorStop(0, '#ffffff');
    armorGrad.addColorStop(1, '#ffffff');
  } else {
    armorGrad.addColorStop(0, '#445978');
    armorGrad.addColorStop(0.5, '#29384f');
    armorGrad.addColorStop(1, '#141d2c');
  }
  ctx.fillStyle = armorGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-25, -10);
  ctx.bezierCurveTo(-28, -28, 18, -30, 24, -10);
  ctx.bezierCurveTo(28, 8, 22, 22, 8, 22);
  ctx.lineTo(-12, 22);
  ctx.bezierCurveTo(-24, 20, -28, 6, -25, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Layered chest armor bands & metallic specular edge
  if (!flash) {
    ctx.strokeStyle = 'rgba(134, 168, 206, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -10, 20, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 2, 18, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  }

  // Broad overlapping shoulder pauldron
  ctx.fillStyle = flash ? '#ffffff' : '#3a4e6b';
  ctx.beginPath();
  ctx.ellipse(-12, -13, 14, 11, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pale horned brute mask beneath heavy visor brow
  ctx.fillStyle = flash ? '#ffffff' : '#e1ebf5';
  ctx.beginPath();
  ctx.moveTo(-10, -22);
  ctx.quadraticCurveTo(-18, -38, -8, -46); // left sentinel horn
  ctx.quadraticCurveTo(-2, -37, 2, -36);
  ctx.quadraticCurveTo(8, -37, 15, -45); // right sentinel horn
  ctx.quadraticCurveTo(22, -34, 19, -20);
  ctx.quadraticCurveTo(16, -9, 4, -8);
  ctx.quadraticCurveTo(-8, -9, -10, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark recessed visor slit & smoldering Infection eyes
  if (telegraph || attacking) {
    drawInfectionHalo(ctx, 10, -22, 26, time, telegraph ? 1 : 0.78);
  }
  ctx.fillStyle = '#060a12';
  ctx.beginPath();
  ctx.roundRect(-2, -26, 20, 7.5, 3);
  ctx.fill();
  ctx.fillStyle = telegraph || attacking ? '#ffb045' : '#de7522';
  ctx.beginPath();
  ctx.arc(5, -22.2, 2.7, 0, Math.PI * 2);
  ctx.arc(13, -22.2, 2.7, 0, Math.PI * 2);
  ctx.fill();

  // Massive jagged iron-studded war-club with dramatic windup & slam smear
  const clubAngle = telegraph ? -1.68 : attacking ? 0.82 : -0.78 + stride * 0.08;
  const clubLift = telegraph ? -11 : 0;

  ctx.save();
  ctx.translate(telegraph || attacking ? 12 : -4, -3 + clubLift);
  ctx.rotate(clubAngle);

  // Motion smear arc during downward slam
  if (attacking) {
    ctx.fillStyle = 'rgba(210, 232, 255, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.arc(0, 0, 56, -Math.PI * 0.95, -Math.PI * 0.42);
    ctx.closePath();
    ctx.fill();
  }

  // Wrapped handle + gnarled spiked club head
  const clubGrad = ctx.createLinearGradient(-12, -56, 14, -10);
  if (flash) {
    clubGrad.addColorStop(0, '#ffffff');
    clubGrad.addColorStop(1, '#ffffff');
  } else {
    clubGrad.addColorStop(0, '#728aa8');
    clubGrad.addColorStop(0.55, '#465a75');
    clubGrad.addColorStop(1, '#263345');
  }
  ctx.fillStyle = clubGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-4, 6);
  ctx.lineTo(4, 6);
  ctx.lineTo(7, -18);
  ctx.lineTo(14, -48);
  ctx.lineTo(6, -57);
  ctx.lineTo(-7, -55);
  ctx.lineTo(-13, -44);
  ctx.lineTo(-6, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iron bands & crude spikes on club head
  if (!flash) {
    ctx.fillStyle = '#a4bdd9';
    ctx.beginPath();
    ctx.moveTo(12, -40);
    ctx.lineTo(20, -43);
    ctx.lineTo(13, -34);
    ctx.moveTo(-11, -38);
    ctx.lineTo(-19, -41);
    ctx.lineTo(-10, -32);
    ctx.fill();
    ctx.strokeStyle = '#1b2638';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9, -32);
    ctx.lineTo(10, -32);
    ctx.moveTo(-11, -44);
    ctx.lineTo(12, -44);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawShadeSpirit(ctx: CanvasRenderingContext2D, shade: ShadeEntity, time: number): void {
  const cx = shade.x + shade.w * 0.5;
  const cy = shade.y + shade.h * 0.5 + Math.sin(time * 3.4) * 5.5;

  ctx.save();
  ctx.translate(cx, cy);

  // Ethereal dark abyssal aura ring
  const aura = ctx.createRadialGradient(0, -4, 6, 0, 0, 44);
  aura.addColorStop(0, 'rgba(6, 9, 16, 0.72)');
  aura.addColorStop(0.6, 'rgba(20, 28, 44, 0.25)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.fill();

  const flash = shade.hitFlash > 0;

  // Back undulating void smoke tendrils
  ctx.fillStyle = flash ? '#ffffff' : '#090d16';
  ctx.beginPath();
  for (let i = -2; i <= 2; i++) {
    const wave = Math.sin(time * 5.8 + i * 1.3) * 5;
    const bx = i * 5.5;
    ctx.moveTo(bx - 3, 2);
    ctx.quadraticCurveTo(bx + wave * 0.5, 16, bx + wave, 26 + (i % 2 === 0 ? 5 : 0));
    ctx.quadraticCurveTo(bx + 3 + wave * 0.4, 15, bx + 4, 2);
  }
  ctx.fill();

  // Iconic horned Knight shadow silhouette
  ctx.fillStyle = flash ? '#ffffff' : '#04060b';
  ctx.strokeStyle = 'rgba(195, 220, 248, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-11, -14);
  ctx.quadraticCurveTo(-19, -27, -8, -33);
  ctx.quadraticCurveTo(-4, -23, -1.5, -18);
  ctx.quadraticCurveTo(0, -16, 1.5, -18);
  ctx.quadraticCurveTo(4, -23, 8, -33);
  ctx.quadraticCurveTo(19, -27, 11, -14);
  ctx.quadraticCurveTo(16, 2, 10, 18 + Math.sin(time * 6) * 3.5);
  ctx.lineTo(3, 12);
  ctx.lineTo(0, 21 + Math.cos(time * 5.2) * 3.5);
  ctx.lineTo(-4, 12);
  ctx.lineTo(-10, 19 + Math.cos(time * 6) * 3.5);
  ctx.quadraticCurveTo(-16, 2, -11, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pure luminous white hollow eyes with subtle glow
  const eyeGlow = ctx.createRadialGradient(0, -8, 1, 0, -8, 16);
  eyeGlow.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
  eyeGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = eyeGlow;
  ctx.beginPath();
  ctx.arc(0, -8, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-4.6, -8, 2.8, 4.7, 0, 0, Math.PI * 2);
  ctx.ellipse(4.6, -8, 2.8, 4.7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawHornetBoss(
  ctx: CanvasRenderingContext2D,
  h: HornetBoss,
  time: number,
  drawGlow: (cx: number, cy: number, radius: number, alpha: number) => void
): void {
  if (h.aiState === 'defeated') {
    drawDefeatedHornet(ctx, h, time);
    return;
  }
  const cx = h.x + h.w * 0.5;
  const bottomY = h.y + h.h;
  const isTelegraph =
    h.aiState === 'lunge_windup' ||
    h.aiState === 'needle_windup' ||
    h.aiState === 'air_dive_windup' ||
    h.aiState === 'gossamer_windup';

  // 1. Gossamer Storm whirling luminous silk cocoon sphere
  if (h.aiState === 'gossamer_storm' && h.gossamerRadius > 8) {
    ctx.save();
    ctx.translate(cx, bottomY - 36);
    drawGlow(0, 0, h.gossamerRadius * 1.24, 0.86);
    ctx.strokeStyle = 'rgba(248, 252, 255, 0.94)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 8; i++) {
      const a = time * 8.8 + (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, h.gossamerRadius, h.gossamerRadius * 0.34, a, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Thrown gleaming Steel Needle + taut luminous silk filament
  if (h.needleOut) {
    ctx.save();
    ctx.strokeStyle = 'rgba(246, 251, 255, 0.92)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(cx, bottomY - 40);
    ctx.quadraticCurveTo(
      (cx + h.needleX) * 0.5,
      (bottomY - 40 + h.needleY) * 0.5 + Math.sin(time * 30) * 3.2,
      h.needleX,
      h.needleY
    );
    ctx.stroke();

    ctx.translate(h.needleX, h.needleY);
    ctx.scale(h.facing, 1);
    const nGrad = ctx.createLinearGradient(-22, -6, 38, 6);
    nGrad.addColorStop(0, '#c8d9ec');
    nGrad.addColorStop(0.5, '#ffffff');
    nGrad.addColorStop(1, '#8ea6c2');
    ctx.fillStyle = nGrad;
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(38, 0);
    ctx.lineTo(-10, -5.5);
    ctx.lineTo(-22, -2.5);
    ctx.lineTo(-24, 0);
    ctx.lineTo(-22, 2.5);
    ctx.lineTo(-10, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Needle fuller groove & ringed eyelet
    ctx.strokeStyle = 'rgba(42, 60, 84, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(24, 0);
    ctx.stroke();
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(-28, 0, 5.0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#e8f3ff';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Hornet's razor-graceful silhouette, layered crimson silk dress & crescent porcelain mask
  ctx.save();
  ctx.translate(cx, bottomY);
  if (Math.abs(h.y + h.h - h.floorY) < 8) {
    drawGroundShadow(ctx, 0, 1, 22, 4.8);
  }
  ctx.scale(h.facing * h.scaleX, h.scaleY);

  if (h.aiState === 'lunge_dash') ctx.rotate(0.32);
  if (h.aiState === 'air_dive') ctx.rotate(0.66);
  if (isTelegraph) ctx.rotate(-0.14);

  const flash = h.hitFlash > 0;
  const flutter = Math.sin(time * 8.5) * 3.4;
  const flutter2 = Math.cos(time * 7.2) * 2.6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Tall slender tapered Void insect legs
  const drawSlenderLeg = (hx: number, hy: number, fx: number, fy: number) => {
    ctx.fillStyle = '#04060b';
    ctx.beginPath();
    ctx.moveTo(hx - 2.1, hy);
    ctx.quadraticCurveTo((hx + fx) * 0.5 - 1.2, (hy + fy) * 0.5, fx - 0.8, fy);
    ctx.lineTo(fx + 0.9, fy);
    ctx.quadraticCurveTo((hx + fx) * 0.5 + 1.4, (hy + fy) * 0.5, hx + 2.1, hy);
    ctx.closePath();
    ctx.fill();
  };
  drawSlenderLeg(-4.2, -22, -7.8, 0);
  drawSlenderLeg(4.2, -22, 7.6, 0);

  // Two trailing windswept crimson silk ribbons behind dress
  ctx.fillStyle = flash ? '#ffffff' : '#6c1423';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-7, -44);
  ctx.bezierCurveTo(-24, -36 + flutter, -34, -22 + flutter, -38, -11 + flutter);
  ctx.quadraticCurveTo(-26, -15 + flutter2, -14, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deep burgundy inner dress shadow lining peeking beneath outer pleats
  if (!flash) {
    ctx.fillStyle = '#380912';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-14, -26);
    ctx.lineTo(14, -26);
    ctx.lineTo(19, -7);
    ctx.lineTo(-19, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Iconic multi-pleated billowing scarlet silk cloak dress
  const cloakGrad = ctx.createLinearGradient(-16, -47, 18, -6);
  if (flash) {
    cloakGrad.addColorStop(0, '#ffffff');
    cloakGrad.addColorStop(1, '#ffffff');
  } else {
    cloakGrad.addColorStop(0, '#e3485c');
    cloakGrad.addColorStop(0.45, '#be283d');
    cloakGrad.addColorStop(0.85, '#861829');
    cloakGrad.addColorStop(1, '#580d19');
  }
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.25;
  ctx.beginPath();
  ctx.moveTo(-8.5, -46);
  ctx.quadraticCurveTo(0, -49, 8.5, -46);
  ctx.bezierCurveTo(16, -34, 22, -21, 26 + flutter2 * 0.4, -9);
  ctx.lineTo(15, -14);
  ctx.lineTo(9, -6.5);
  ctx.lineTo(1, -13);
  ctx.lineTo(-6, -6.5);
  ctx.lineTo(-14, -14);
  ctx.lineTo(-26 - flutter * 0.4, -9);
  ctx.bezierCurveTo(-22, -21, -16, -34, -8.5, -46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deep crimson shadow pleats + rose-scarlet silk moonlight edge highlights
  if (!flash) {
    ctx.strokeStyle = 'rgba(42, 6, 14, 0.72)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-4.5, -42);
    ctx.quadraticCurveTo(-11, -27, -14, -14);
    ctx.moveTo(1.2, -41);
    ctx.quadraticCurveTo(2.5, -26, 1.5, -13);
    ctx.moveTo(5.5, -42);
    ctx.quadraticCurveTo(11.5, -27, 15, -14);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 162, 178, 0.56)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(8.2, -43);
    ctx.quadraticCurveTo(16, -28, 22.5, -11);
    ctx.moveTo(-8.0, -43);
    ctx.quadraticCurveTo(-15, -29, -22, -11.5);
    ctx.stroke();

    // Upturned folded silk collar
    ctx.fillStyle = '#cf374b';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-10, -45);
    ctx.quadraticCurveTo(0, -37, 10, -45);
    ctx.quadraticCurveTo(6, -33, 0, -34);
    ctx.quadraticCurveTo(-6, -33, -10, -45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Held gleaming sculpted Needle + delicate trailing silk ribbon when not thrown
  if (!h.needleOut) {
    ctx.save();
    ctx.translate(2, -31);
    ctx.rotate(isTelegraph ? -0.58 : -0.24);
    // Trailing white silk wisp from needle ring
    ctx.strokeStyle = 'rgba(244, 250, 255, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-29, 0);
    ctx.quadraticCurveTo(-40, 4 + flutter * 0.6, -48, -3 + flutter2);
    ctx.stroke();

    const bladeG = ctx.createLinearGradient(-22, -4, 38, 4);
    bladeG.addColorStop(0, '#c2d5e9');
    bladeG.addColorStop(0.55, '#ffffff');
    bladeG.addColorStop(1, '#8ea6c2');
    ctx.fillStyle = bladeG;
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(38, 0);
    ctx.lineTo(-12, -4.4);
    ctx.lineTo(-22, -1.8);
    ctx.lineTo(-24, 0);
    ctx.lineTo(-22, 1.8);
    ctx.lineTo(-12, 4.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(40, 58, 82, 0.6)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(24, 0);
    ctx.stroke();

    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.arc(-28, 0, 4.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#e6f2ff';
    ctx.lineWidth = 1.9;
    ctx.stroke();
    ctx.restore();
  }

  // Tall iconic crescent-forked pearl-shaded alabaster mask
  const headY = -58 + Math.sin(time * 3.2) * 1.1;
  // Dark void neck shadow
  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.ellipse(0, headY + 13.5, 5.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const maskGrad = ctx.createRadialGradient(3, headY - 8, 3, -1, headY + 2, 28);
  maskGrad.addColorStop(0, '#ffffff');
  maskGrad.addColorStop(0.6, '#f0f6fc');
  maskGrad.addColorStop(1, '#bdcde2');
  ctx.fillStyle = maskGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-10.5, headY - 2);
  ctx.bezierCurveTo(-21, headY - 17, -18, headY - 31, -8.5, headY - 39);
  ctx.bezierCurveTo(-5, headY - 25, -2.5, headY - 17, 0, headY - 14.5);
  ctx.bezierCurveTo(2.5, headY - 17, 5, headY - 25, 8.5, headY - 39);
  ctx.bezierCurveTo(18, headY - 31, 21, headY - 17, 10.5, headY - 2);
  ctx.bezierCurveTo(10.5, headY + 10, 4.5, headY + 15.5, 0, headY + 16.5);
  ctx.bezierCurveTo(-4.5, headY + 15.5, -10.5, headY + 10, -10.5, headY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle sculpted pearl rim highlight along crescent prongs
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-12.5, headY - 12);
  ctx.quadraticCurveTo(-15.5, headY - 24, -9.2, headY - 35);
  ctx.moveTo(12.5, headY - 12);
  ctx.quadraticCurveTo(15.5, headY - 24, 9.2, headY - 35);
  ctx.stroke();

  // Fierce angled obsidian eye slits
  ctx.fillStyle = '#04070e';
  ctx.beginPath();
  ctx.ellipse(-2.0, headY + 2.2, 2.3, 5.0, -0.28, 0, Math.PI * 2);
  ctx.ellipse(6.5, headY + 2.2, 2.3, 5.0, 0.28, 0, Math.PI * 2);
  ctx.fill();

  // Sharp luminous silk-gleam telegraph cross flare
  if (isTelegraph) {
    ctx.save();
    ctx.translate(0, headY + 12);
    ctx.strokeStyle = 'rgba(255, 224, 232, 0.95)';
    ctx.lineWidth = 2.4;
    const arm = 24 + Math.sin(time * 34) * 5;
    ctx.beginPath();
    ctx.moveTo(-arm, 0);
    ctx.lineTo(arm, 0);
    ctx.moveTo(0, -arm * 0.72);
    ctx.lineTo(0, arm * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawFalseKnightBoss(
  ctx: CanvasRenderingContext2D,
  boss: FalseKnightBoss,
  time: number,
  drawGlow: (cx: number, cy: number, radius: number, alpha: number) => void
): void {
  if (boss.aiState === 'defeated') {
    drawDefeatedFalseKnight(ctx, boss, time);
    return;
  }
  const cx = boss.x + boss.w * 0.5;
  const bottomY = boss.y + boss.h;
  const isStaggered = boss.aiState === 'stagger_fall' || boss.aiState === 'stagger_exposed';
  const isTelegraph =
    boss.aiState === 'leap_windup' || boss.aiState === 'slam_windup' || boss.aiState === 'fury_windup';

  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(boss.facing * boss.scaleX, boss.scaleY);

  if (isStaggered) {
    ctx.translate(0, -34);
    ctx.rotate(-1.15);
    ctx.translate(0, 34);
  }

  const flash = boss.hitFlash > 0;
  const breath = Math.sin(time * 3.1) * 1.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (!isStaggered) {
    drawGroundShadow(ctx, 0, 2, 62, 11);
  }

  // 1. Tattered dark heraldic knight cape fluttering behind hulking armor
  const capeSway = Math.sin(time * 4.2) * 4.5;
  ctx.fillStyle = flash ? '#ffffff' : '#161f2e';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-36, -86);
  ctx.bezierCurveTo(-58, -62, -62 + capeSway, -30, -54 + capeSway, -6);
  ctx.lineTo(-36 + capeSway * 0.5, -14);
  ctx.lineTo(-24, -6);
  ctx.lineTo(-14, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. Heavy articulated spiked iron greaves & planted knight sabatons
  const drawGreave = (gx: number) => {
    const gGrad = ctx.createLinearGradient(gx - 12, -26, gx + 14, 0);
    if (flash) {
      gGrad.addColorStop(0, '#ffffff');
      gGrad.addColorStop(1, '#ffffff');
    } else {
      gGrad.addColorStop(0, '#465c7a');
      gGrad.addColorStop(0.55, '#253349');
      gGrad.addColorStop(1, '#121a28');
    }
    ctx.fillStyle = gGrad;
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(gx - 11, -24);
    ctx.lineTo(gx + 11, -24);
    ctx.lineTo(gx + 15, -3);
    ctx.quadraticCurveTo(gx + 6, 1, gx - 12, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Knee cop ridge
    if (!flash) {
      ctx.strokeStyle = 'rgba(156, 188, 224, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx - 8, -19);
      ctx.quadraticCurveTo(gx + 2, -15, gx + 10, -19);
      ctx.stroke();
    }
  };
  drawGreave(-22);
  drawGreave(22);

  // 3. Monumental sculpted segmented beetle-knight breastplate cuirass (NOT a simple ellipse!)
  const armorGrad = ctx.createRadialGradient(-8, -76, 8, 2, -52, 64);
  if (flash) {
    armorGrad.addColorStop(0, '#ffffff');
    armorGrad.addColorStop(1, '#ffffff');
  } else {
    armorGrad.addColorStop(0, '#6a86aa');
    armorGrad.addColorStop(0.45, '#3b4f6b');
    armorGrad.addColorStop(0.82, '#222f44');
    armorGrad.addColorStop(1, '#121a28');
  }
  ctx.fillStyle = armorGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-42, -78 + breath);
  ctx.bezierCurveTo(-56, -56, -54, -28, -36, -15);
  ctx.quadraticCurveTo(0, -6, 38, -16);
  ctx.bezierCurveTo(54, -30, 56, -58, 40, -80 + breath);
  ctx.quadraticCurveTo(0, -98 + breath, -42, -78 + breath);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Overlapping horizontal beveled armor lames, iron rivets & cross-hatched battle gouges
  if (!flash) {
    for (let plate = 0; plate < 3; plate++) {
      const py = -68 + plate * 17 + breath * 0.5;
      const wSpan = 42 - plate * 3;
      ctx.strokeStyle = '#090e18';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-wSpan, py);
      ctx.quadraticCurveTo(2, py + 11, wSpan, py);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(170, 202, 238, 0.44)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-wSpan + 4, py + 3);
      ctx.quadraticCurveTo(2, py + 13.5, wSpan - 4, py + 3);
      ctx.stroke();

      // Iron armor rivets along plate edges
      ctx.fillStyle = '#8aa8cb';
      ctx.beginPath();
      ctx.arc(-wSpan + 10, py + 4, 2.0, 0, Math.PI * 2);
      ctx.arc(wSpan - 10, py + 4, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center vertical breastplate keel & deep battle scratches
    ctx.strokeStyle = 'rgba(176, 208, 242, 0.35)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(4, -84 + breath);
    ctx.lineTo(4, -20);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(8, 12, 22, 0.8)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-22, -66);
    ctx.lineTo(-5, -49);
    ctx.moveTo(-15, -69);
    ctx.lineTo(-3, -57);
    ctx.moveTo(16, -42);
    ctx.lineTo(28, -31);
    ctx.stroke();
  }

  // 4. Layered horned shoulder pauldron with spiked flange
  const pauldronGrad = ctx.createLinearGradient(-48, -94, -10, -56);
  if (flash) {
    pauldronGrad.addColorStop(0, '#ffffff');
    pauldronGrad.addColorStop(1, '#ffffff');
  } else {
    pauldronGrad.addColorStop(0, '#6a86aa');
    pauldronGrad.addColorStop(0.55, '#3b506c');
    pauldronGrad.addColorStop(1, '#1b2638');
  }
  ctx.fillStyle = pauldronGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-48, -68 + breath);
  ctx.bezierCurveTo(-54, -88 + breath, -26, -98 + breath, -12, -82 + breath);
  ctx.quadraticCurveTo(-18, -62 + breath, -48, -68 + breath);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shoulder horn spike
  ctx.fillStyle = flash ? '#ffffff' : '#85a2c4';
  ctx.beginPath();
  ctx.moveTo(-42, -82 + breath);
  ctx.lineTo(-56, -95 + breath);
  ctx.lineTo(-32, -89 + breath);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 5. Iconic Sculpted Crested False Knight Greathelm with flared cheekguards & slotted grille visor!
  const helmY = -98 + breath;
  // Sweeping ribbed heraldic beetle crest plume rising behind helm
  const crestGrad = ctx.createLinearGradient(-38, helmY - 46, 10, helmY - 12);
  if (flash) {
    crestGrad.addColorStop(0, '#ffffff');
    crestGrad.addColorStop(1, '#ffffff');
  } else {
    crestGrad.addColorStop(0, '#8ba8cc');
    crestGrad.addColorStop(0.55, '#4d6584');
    crestGrad.addColorStop(1, '#253348');
  }
  ctx.fillStyle = crestGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(8, helmY - 20);
  ctx.bezierCurveTo(-6, helmY - 46, -34, helmY - 44, -40, helmY - 18);
  ctx.quadraticCurveTo(-20, helmY - 24, -4, helmY - 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sculpted angular greathelm dome + flared cheekplates
  const helmGrad = ctx.createRadialGradient(4, helmY - 10, 4, 10, helmY, 32);
  if (flash) {
    helmGrad.addColorStop(0, '#ffffff');
    helmGrad.addColorStop(1, '#ffffff');
  } else {
    helmGrad.addColorStop(0, '#7492b8');
    helmGrad.addColorStop(0.55, '#435a78');
    helmGrad.addColorStop(1, '#1d293c');
  }
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.moveTo(-16, helmY + 8);
  ctx.bezierCurveTo(-20, helmY - 16, -2, helmY - 28, 16, helmY - 24);
  ctx.bezierCurveTo(36, helmY - 19, 40, helmY + 2, 32, helmY + 18);
  ctx.lineTo(14, helmY + 22);
  ctx.lineTo(-10, helmY + 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Recessed iron grille visor slit with vertical armor bars + glowing smoldering Infection eyes
  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.moveTo(8, helmY - 7);
  ctx.lineTo(34, helmY - 5);
  ctx.lineTo(31, helmY + 6);
  ctx.lineTo(8, helmY + 5);
  ctx.closePath();
  ctx.fill();

  if (isTelegraph) {
    drawInfectionHalo(ctx, 22, helmY - 0.5, 32, time, 1);
  }
  ctx.fillStyle = isTelegraph ? '#ffc45c' : '#e88224';
  ctx.beginPath();
  ctx.ellipse(22, helmY - 0.5, isTelegraph ? 5.2 : 3.6, isTelegraph ? 3.8 : 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vertical visor bars over the glowing slit
  ctx.strokeStyle = '#3c506c';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(15, helmY - 6);
  ctx.lineTo(15, helmY + 5);
  ctx.moveTo(27, helmY - 5);
  ctx.lineTo(27, helmY + 5);
  ctx.stroke();

  // 6. Articulated Armored Gauntlet & Greatclub with detailed living curled Macebug!
  ctx.save();
  ctx.translate(18, -66 + breath);
  ctx.rotate(boss.maceAngle);

  // Banded iron-bound war-haft
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 10.5;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(0, -84);
  ctx.stroke();
  ctx.strokeStyle = '#7e99bc';
  ctx.lineWidth = 5.6;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(0, -84);
  ctx.stroke();
  // Iron shaft collar bands
  ctx.fillStyle = '#2d3d54';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.8;
  ctx.fillRect(-5.5, -24, 11, 6);
  ctx.strokeRect(-5.5, -24, 11, 6);
  ctx.fillRect(-6, -68, 12, 7);
  ctx.strokeRect(-6, -68, 12, 7);

  // Armored gauntlet clutching shaft
  ctx.fillStyle = flash ? '#ffffff' : '#4a6282';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-10, -10, 20, 16, 5);
  ctx.fill();
  ctx.stroke();

  // Living curled Macebug shell head (layered overlapping chitin plates + curved spikes + tucked legs!)
  const maceGrad = ctx.createRadialGradient(-8, -102, 5, 0, -94, 28);
  if (flash) {
    maceGrad.addColorStop(0, '#ffffff');
    maceGrad.addColorStop(1, '#ffffff');
  } else {
    maceGrad.addColorStop(0, '#8ba7ca');
    maceGrad.addColorStop(0.55, '#4d6483');
    maceGrad.addColorStop(1, '#1d293b');
  }

  // Curved iron-chitin perimeter spikes drawn behind shell
  ctx.fillStyle = flash ? '#ffffff' : '#657f9f';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.15;
    const bx1 = Math.cos(a - 0.18) * 21;
    const by1 = -94 + Math.sin(a - 0.18) * 21;
    const bx2 = Math.cos(a + 0.18) * 21;
    const by2 = -94 + Math.sin(a + 0.18) * 21;
    const tx = Math.cos(a) * 35;
    const ty = -94 + Math.sin(a) * 35;
    ctx.beginPath();
    ctx.moveTo(bx1, by1);
    ctx.lineTo(tx, ty);
    ctx.lineTo(bx2, by2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sculpted segmented curled Macebug carapace
  ctx.fillStyle = maceGrad;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.ellipse(0, -94, 25, 23, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Segmented chitin shell ribs
    ctx.strokeStyle = '#0a101b';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, -94, 19, -Math.PI * 0.72, Math.PI * 0.35);
    ctx.moveTo(-14, -109);
    ctx.quadraticCurveTo(0, -94, -10, -76);
    ctx.moveTo(4, -115);
    ctx.quadraticCurveTo(10, -95, 2, -73);
    ctx.stroke();

    // Cute tucked Macebug peeking eyes & tiny antennae inside curled spiral
    ctx.fillStyle = '#05080f';
    ctx.beginPath();
    ctx.arc(7, -86, 2.2, 0, Math.PI * 2);
    ctx.arc(13, -88, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Specular moonlight arc
    ctx.strokeStyle = 'rgba(218, 236, 255, 0.56)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(-5, -99, 13, Math.PI * 1.05, Math.PI * 1.72);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();

  // 7. Exposed frightened segmented Maggot popping out of the opened helm when staggered!
  if (boss.aiState === 'stagger_exposed') {
    const maggotX = cx + boss.facing * -22;
    const maggotY = bottomY - 58;
    const squirm = Math.sin(time * 20) * 3.0;

    drawGlow(maggotX, maggotY, 52, 0.94);
    ctx.save();
    ctx.translate(maggotX + squirm, maggotY);
    const magGrad = ctx.createRadialGradient(-4, -5, 2, 0, 2, 22);
    if (boss.maggotFlash > 0) {
      magGrad.addColorStop(0, '#ffffff');
      magGrad.addColorStop(1, '#ffffff');
    } else {
      magGrad.addColorStop(0, '#fffcf2');
      magGrad.addColorStop(0.65, '#f0e4cd');
      magGrad.addColorStop(1, '#bfae8e');
    }
    ctx.fillStyle = magGrad;
    ctx.strokeStyle = '#141720';
    ctx.lineWidth = 2.4;

    // Sculpted soft segmented maggot body
    ctx.beginPath();
    ctx.moveTo(-18, 8);
    ctx.bezierCurveTo(-22, -10, -10, -16, 0, -16);
    ctx.bezierCurveTo(10, -16, 22, -10, 18, 8);
    ctx.quadraticCurveTo(0, 18, -18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft segment creases
    ctx.strokeStyle = 'rgba(130, 114, 88, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 6, 13, Math.PI * 0.14, Math.PI * 0.86);
    ctx.moveTo(-11, 2);
    ctx.quadraticCurveTo(0, 6, 11, 2);
    ctx.stroke();

    // Quivering tiny feelers & worried blinking eyes
    ctx.strokeStyle = '#141720';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-6, -13);
    ctx.quadraticCurveTo(-12, -20, -10, -23 + Math.sin(time * 28) * 2.2);
    ctx.moveTo(6, -13);
    ctx.quadraticCurveTo(12, -20, 10, -23 - Math.sin(time * 28) * 2.2);
    ctx.stroke();

    ctx.fillStyle = '#070a12';
    ctx.beginPath();
    ctx.ellipse(-5.5, -2.5, 2.7, 3.6, -0.1, 0, Math.PI * 2);
    ctx.ellipse(5.5, -2.5, 2.7, 3.6, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-4.7, -3.7, 0.9, 0, Math.PI * 2);
    ctx.arc(6.3, -3.7, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * City of Tears Royal Husk Sentry: Tall crested steel helm, cobalt sentinel mantle, riveted kite shield, and gleaming silver halberd.
 */
function drawSentry(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  flash: boolean,
  telegraph: boolean,
  attacking: boolean,
  time: number
): void {
  ctx.scale(e.facing, 1);
  const stride = Math.sin(e.animPhase * 9.2);
  const bob = Math.abs(stride) * 2.2;
  const lean = attacking ? 0.22 : telegraph ? -0.14 : 0.04;

  drawGroundShadow(ctx, 0, 27, 20, 4.8);

  ctx.translate(0, -bob);
  ctx.rotate(lean);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Marching dark iron greaves
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-5, 13);
  ctx.lineTo(-7 - stride * 5, 27);
  ctx.moveTo(5, 13);
  ctx.lineTo(7 + stride * 5, 27);
  ctx.stroke();

  // Flowing cobalt royal sentinel cape behind torso
  const capeSway = Math.sin(time * 5 + e.animPhase) * 3.5;
  ctx.fillStyle = flash ? '#ffffff' : '#1b3154';
  ctx.strokeStyle = '#04070d';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-10, -10);
  ctx.quadraticCurveTo(-20 - capeSway * 0.4, 6, -24 - capeSway, 21);
  ctx.lineTo(-10, 17);
  ctx.lineTo(-4, 23);
  ctx.lineTo(8, 16);
  ctx.lineTo(9, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Beveled steel royal cuirass & cobalt surcoat
  const armorGrad = ctx.createLinearGradient(-12, -14, 12, 16);
  if (flash) {
    armorGrad.addColorStop(0, '#ffffff');
    armorGrad.addColorStop(1, '#ffffff');
  } else {
    armorGrad.addColorStop(0, '#5a7ea8');
    armorGrad.addColorStop(0.5, '#2b4469');
    armorGrad.addColorStop(1, '#122036');
  }
  ctx.fillStyle = armorGrad;
  ctx.beginPath();
  ctx.moveTo(-12, -12);
  ctx.quadraticCurveTo(0, -16, 12, -11);
  ctx.lineTo(13, 14);
  ctx.quadraticCurveTo(0, 18, -13, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tall City of Tears crested royal steel helm with swept dorsal fin
  ctx.fillStyle = flash ? '#ffffff' : '#d6e5f5';
  ctx.beginPath();
  ctx.moveTo(-9, -14);
  ctx.bezierCurveTo(-15, -24, -13, -38, -2, -45); // tall swept royal helm crest
  ctx.quadraticCurveTo(4, -36, 9, -30);
  ctx.quadraticCurveTo(15, -22, 12, -12);
  ctx.quadraticCurveTo(2, -8, -9, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Visor slit + Infection flare on telegraph
  if (telegraph || attacking) {
    drawInfectionHalo(ctx, 8, -21, 22, time, telegraph ? 1 : 0.78);
  }
  ctx.fillStyle = '#060a12';
  ctx.beginPath();
  ctx.roundRect(0, -24, 13, 6, 2.5);
  ctx.fill();
  ctx.fillStyle = telegraph || attacking ? '#ffb84d' : '#de7c28';
  ctx.beginPath();
  ctx.arc(8.5, -21, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Gleaming silver Royal Halberd (coils back on telegraph, thrusts forward on attack!)
  ctx.save();
  const thrustX = attacking ? 17 : telegraph ? -10 : 2;
  const spearRot = attacking ? 0.04 : telegraph ? -0.22 : -0.32;
  ctx.translate(thrustX, -1);
  ctx.rotate(spearRot);

  // Halberd shaft
  ctx.strokeStyle = '#060a12';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(-18, 8);
  ctx.lineTo(28, -4);
  ctx.stroke();
  ctx.strokeStyle = flash ? '#ffffff' : '#89a9cc';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-18, 8);
  ctx.lineTo(28, -4);
  ctx.stroke();

  // Razor-sharp curved steel halberd blade & spear tip
  ctx.fillStyle = flash ? '#ffffff' : '#e6f3ff';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(22, -2);
  ctx.lineTo(40, -7); // needle spear point
  ctx.lineTo(26, 2);
  ctx.quadraticCurveTo(28, 10, 18, 11); // crescent axe beard
  ctx.quadraticCurveTo(21, 4, 22, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (attacking) {
    ctx.strokeStyle = 'rgba(204, 236, 255, 0.8)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(14, -10);
    ctx.lineTo(44, -8);
    ctx.stroke();
  }
  ctx.restore();

  // Riveted iron kite shield held on near flank
  ctx.fillStyle = flash ? '#ffffff' : '#2a3e5e';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -5);
  ctx.lineTo(8, -5);
  ctx.lineTo(7, 8);
  ctx.lineTo(2, 16);
  ctx.lineTo(-4, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.strokeStyle = '#8db4db';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(2, -3);
    ctx.lineTo(2, 13);
    ctx.stroke();
  }
}

/**
 * City of Tears Winged Sentry: Agile aerial royal lancer with rapid gossamer wings, crested mask, and angled jousting spear.
 */
function drawWingedSentry(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  flash: boolean,
  telegraph: boolean,
  attacking: boolean,
  time: number
): void {
  ctx.scale(e.facing, 1);
  const flapFreq = telegraph ? 52 : attacking ? 44 : 30;
  const flap = Math.sin(time * flapFreq + e.animPhase * 4);
  const hover = Math.sin(time * 4.8 + e.animPhase) * 2.8;
  const speedPitch = attacking
    ? Math.max(-0.22, Math.min(0.55, e.vy / 640 + 0.24))
    : telegraph
      ? -0.26
      : Math.max(-0.14, Math.min(0.18, e.vx * e.facing / 900 + 0.05));

  ctx.translate(0, hover);
  ctx.rotate(speedPitch);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Helper: translucent veined City-Sentry insect wing
  const drawVeinedWing = (
    ox: number,
    oy: number,
    rot: number,
    scale: number,
    isNear: boolean
  ) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    const wGrad = ctx.createLinearGradient(0, -14, -30, 4);
    if (flash) {
      wGrad.addColorStop(0, '#ffffff');
      wGrad.addColorStop(1, '#ffffff');
    } else if (isNear) {
      wGrad.addColorStop(0, 'rgba(222, 244, 255, 0.72)');
      wGrad.addColorStop(0.55, 'rgba(154, 204, 245, 0.46)');
      wGrad.addColorStop(1, 'rgba(92, 142, 196, 0.26)');
    } else {
      wGrad.addColorStop(0, 'rgba(182, 218, 248, 0.44)');
      wGrad.addColorStop(1, 'rgba(72, 112, 162, 0.2)');
    }
    ctx.fillStyle = wGrad;
    ctx.strokeStyle = flash
      ? '#ffffff'
      : isNear
        ? 'rgba(128, 182, 232, 0.88)'
        : 'rgba(66, 108, 156, 0.72)';
    ctx.lineWidth = isNear ? 1.45 : 1.2;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-7, -20, -25, -23, -33, -9);
    ctx.bezierCurveTo(-35, -1, -24, 7, -11, 5);
    ctx.quadraticCurveTo(-4, 4, 0, 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Delicate anatomical wing venation
    if (!flash) {
      ctx.strokeStyle = isNear ? 'rgba(235, 248, 255, 0.56)' : 'rgba(184, 220, 250, 0.35)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.quadraticCurveTo(-15, -11, -29, -8);
      ctx.moveTo(-4, 0);
      ctx.quadraticCurveTo(-15, -4, -26, -1);
      ctx.moveTo(-12, -7);
      ctx.lineTo(-19, -15);
      ctx.stroke();
    }
    ctx.restore();
  };

  // 1. Far pair of translucent veined wings (forewing + smaller hindwing)
  drawVeinedWing(-3, -7, -0.52 + flap * 0.52, 0.92, false);
  drawVeinedWing(-5, -1, -0.15 + flap * 0.42, 0.68, false);

  // 2. Tucked slender armored insect legs dangling beneath torso
  const legSway = Math.sin(time * 10 + e.animPhase) * 2.2;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-3, 11);
  ctx.lineTo(-8 + legSway * 0.5, 19);
  ctx.lineTo(-12 + legSway, 24);
  ctx.moveTo(3, 11);
  ctx.lineTo(-1 + legSway * 0.4, 20);
  ctx.lineTo(-4 + legSway, 25);
  ctx.stroke();

  // 3. Flowing tattered royal-cobalt City Guard cloak streaming behind
  const capeWave = Math.sin(time * 9.5 + e.animPhase) * 3.4;
  const cloakGrad = ctx.createLinearGradient(-16, -6, 8, 24);
  if (flash) {
    cloakGrad.addColorStop(0, '#ffffff');
    cloakGrad.addColorStop(1, '#ffffff');
  } else {
    cloakGrad.addColorStop(0, '#2c4c7d');
    cloakGrad.addColorStop(0.55, '#192d4f');
    cloakGrad.addColorStop(1, '#0c162b');
  }
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-6, -7);
  ctx.bezierCurveTo(-15, 2, -20, 12, -24 + capeWave * 0.5, 22);
  ctx.lineTo(-13, 16);
  ctx.lineTo(-9 + capeWave * 0.3, 24);
  ctx.lineTo(-1, 16);
  ctx.lineTo(5, 20);
  ctx.lineTo(8, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle moonlight cloak hem trim
  if (!flash) {
    ctx.strokeStyle = 'rgba(134, 182, 232, 0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7, -4);
    ctx.quadraticCurveTo(-14, 7, -20 + capeWave * 0.4, 18);
    ctx.stroke();
  }

  // 4. Sculpted layered steel chest cuirass & shoulder pauldron
  const chestGrad = ctx.createLinearGradient(-10, -10, 10, 14);
  if (flash) {
    chestGrad.addColorStop(0, '#ffffff');
    chestGrad.addColorStop(1, '#ffffff');
  } else {
    chestGrad.addColorStop(0, '#6285b3');
    chestGrad.addColorStop(0.45, '#3b567d');
    chestGrad.addColorStop(1, '#1c2b44');
  }
  ctx.fillStyle = chestGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-8, -7);
  ctx.quadraticCurveTo(0, -11, 9, -6);
  ctx.bezierCurveTo(13, 2, 10, 12, 1, 14);
  ctx.bezierCurveTo(-8, 12, -12, 3, -8, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal armored breastplate lamellae & gilded royal clasp
  if (!flash) {
    ctx.strokeStyle = 'rgba(176, 214, 248, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, 1);
    ctx.quadraticCurveTo(1, 4, 8, 0);
    ctx.moveTo(-5, 6.5);
    ctx.quadraticCurveTo(1, 9, 6.5, 6);
    ctx.stroke();

    ctx.fillStyle = '#d6b874';
    ctx.beginPath();
    ctx.moveTo(2, -5.5);
    ctx.lineTo(5, -2.5);
    ctx.lineTo(2, 0.5);
    ctx.lineTo(-1, -2.5);
    ctx.closePath();
    ctx.fill();
  }

  // 5. Iconic crested City of Tears royal porcelain bug-helm
  const helmGrad = ctx.createLinearGradient(-10, -34, 12, -6);
  if (flash) {
    helmGrad.addColorStop(0, '#ffffff');
    helmGrad.addColorStop(1, '#ffffff');
  } else {
    helmGrad.addColorStop(0, '#f5faff');
    helmGrad.addColorStop(0.55, '#dce9f7');
    helmGrad.addColorStop(1, '#9ab2cc');
  }
  ctx.fillStyle = helmGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-8, -9);
  ctx.bezierCurveTo(-15, -20, -10, -32, 1, -37); // swept royal crest point
  ctx.bezierCurveTo(6, -32, 14, -24, 13, -10);
  ctx.quadraticCurveTo(5, -5, -8, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Carved helmet brow ridge & side crest flute
  if (!flash) {
    ctx.strokeStyle = 'rgba(66, 92, 126, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-4, -12);
    ctx.quadraticCurveTo(-7, -23, 0, -33);
    ctx.stroke();
  }

  // Deep recessed visor socket + smoldering Infection eye (blazes on telegraph/attack!)
  if (telegraph || attacking) {
    drawInfectionHalo(ctx, 8, -16, 22, time, telegraph ? 1.05 : 0.82);
  }
  ctx.fillStyle = '#060a12';
  ctx.beginPath();
  ctx.ellipse(7.5, -16, 3.6, 4.9, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = telegraph || attacking ? '#ffbf52' : '#e67e24';
  ctx.beginPath();
  ctx.ellipse(8.1, -16, 2.2, 3.1, 0.14, 0, Math.PI * 2);
  ctx.fill();
  if (telegraph || attacking) {
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(8.7, -17.2, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Sculpted Royal Steel Jousting Lance (pulls back on telegraph, thrusts forward with smear on attack!)
  ctx.save();
  const lanceOffsetX = attacking ? 9 : telegraph ? -7 : 3;
  const lanceOffsetY = attacking ? 2 : telegraph ? -1 : 3;
  const lanceAngle = attacking ? 0.04 : telegraph ? -0.26 : 0.24;
  ctx.translate(lanceOffsetX, lanceOffsetY);
  ctx.rotate(lanceAngle);

  // Air-piercing wind-cone smear around lance during active lunge!
  if (attacking) {
    const smearGrad = ctx.createLinearGradient(-16, 0, 46, 0);
    smearGrad.addColorStop(0, 'rgba(156, 214, 255, 0)');
    smearGrad.addColorStop(0.55, 'rgba(186, 232, 255, 0.34)');
    smearGrad.addColorStop(1, 'rgba(255, 255, 255, 0.78)');
    ctx.fillStyle = smearGrad;
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.lineTo(14, -9);
    ctx.lineTo(-14, -2);
    ctx.lineTo(14, 9);
    ctx.closePath();
    ctx.fill();
  }

  // Dark steel haft + wrapped bronze grip
  ctx.fillStyle = flash ? '#ffffff' : '#1e2c42';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-18, -1.7, 25, 3.4, 1.2);
  ctx.fill();
  ctx.stroke();

  // Ornate fluted crescent vamplate / lance guard collar
  ctx.fillStyle = flash ? '#ffffff' : '#6b8eb5';
  ctx.beginPath();
  ctx.moveTo(4, -5.8);
  ctx.lineTo(11, -2.5);
  ctx.lineTo(11, 2.5);
  ctx.lineTo(4, 5.8);
  ctx.quadraticCurveTo(6.5, 0, 4, -5.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Razor-tapered forged steel jousting spearhead (dual-bevel lit/shaded)
  const tipGrad = ctx.createLinearGradient(10, -4, 42, 4);
  tipGrad.addColorStop(0, '#c8dff5');
  tipGrad.addColorStop(0.5, '#ffffff');
  tipGrad.addColorStop(1, '#8fb2d6');
  ctx.fillStyle = flash ? '#ffffff' : tipGrad;
  ctx.beginPath();
  ctx.moveTo(10, -3.4);
  ctx.lineTo(40, 0);
  ctx.lineTo(10, 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower shadow half of spearhead for crisp 3D steel edge
  if (!flash) {
    ctx.fillStyle = 'rgba(42, 66, 98, 0.42)';
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(39, 0);
    ctx.lineTo(10, 3.1);
    ctx.closePath();
    ctx.fill();
  }

  // Telegraph bright 4-point steel star glint on the lance tip!
  if (telegraph) {
    const gPulse = 0.7 + 0.3 * Math.sin(time * 36);
    const gr = 8 * gPulse;
    ctx.strokeStyle = 'rgba(255, 240, 196, 0.95)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(40 - gr, 0);
    ctx.lineTo(40 + gr, 0);
    ctx.moveTo(40, -gr);
    ctx.lineTo(40, gr);
    ctx.stroke();
  }
  ctx.restore();

  // 7. Near pair of translucent veined wings
  drawVeinedWing(-1, -5, -0.22 - flap * 0.58, 1.0, true);
  drawVeinedWing(-3, 0, 0.1 - flap * 0.45, 0.72, true);
}

/**
 * BOSS 3: LE MAÎTRE DE L'ÂME (Soul Master) — Hovering arcane cathedral scholar-tyrant!
 * Features layered regal violet-indigo tattered robes, gilded mantle trim, towering crowned head,
 * glowing spectral Soul halo, Desolate Dive incandescent aura, and crackling homing Soul orbs!
 */
export function drawSoulMasterBoss(
  ctx: CanvasRenderingContext2D,
  boss: SoulMasterBoss,
  time: number,
  drawGlow: (x: number, y: number, r: number, a: number) => void
): void {
  if (boss.aiState === 'defeated') {
    drawDefeatedSoulMaster(ctx, boss, time, drawGlow);
    return;
  }
  const cx = boss.x + boss.w * 0.5;
  const cy = boss.y + boss.h * 0.5;
  const flash = boss.hitFlash > 0;
  const isDiving = boss.aiState === 'dive_windup' || boss.aiState === 'dive_slam';
  const isCasting = boss.aiState === 'orb_cast' || boss.aiState === 'charge_windup' || boss.aiState === 'charge_dash';

  // 1. Render active homing Soul Orbs with ghostly incandescent wisp tails
  for (let i = 0; i < boss.orbs.length; i++) {
    const orb = boss.orbs[i];
    drawGlow(orb.x, orb.y, orb.radius * 3.6, 0.88);
    ctx.save();
    // Swirling outer Soul ring
    ctx.strokeStyle = 'rgba(182, 232, 255, 0.78)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius * 1.32, time * 5 + i, time * 5 + i + Math.PI * 1.35);
    ctx.stroke();

    const orbG = ctx.createRadialGradient(orb.x - 2, orb.y - 2, 1, orb.x, orb.y, orb.radius);
    orbG.addColorStop(0, '#ffffff');
    orbG.addColorStop(0.55, '#dff4ff');
    orbG.addColorStop(1, '#79c2ff');
    ctx.fillStyle = orbG;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (boss.teleportAlpha <= 0.04) return;

  // Ambient Soul radiance & Dive incandescent aura
  drawGlow(cx, cy - 8, isDiving ? 128 : isCasting ? 102 : 80, (isDiving ? 0.94 : 0.56) * boss.teleportAlpha);

  ctx.save();
  ctx.globalAlpha = boss.teleportAlpha;
  ctx.translate(cx, cy + Math.sin(boss.hoverPhase) * 6.5);
  ctx.scale(boss.facing * boss.scaleX, boss.scaleY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 2. Double counter-rotating Soul Sanctum astrolabe rune rings behind him
  ctx.save();
  ctx.translate(0, -20);
  const spin = time * (boss.phase === 2 ? 2.2 : 1.15);
  ctx.rotate(spin);
  ctx.strokeStyle = isDiving ? 'rgba(255, 255, 255, 0.92)' : 'rgba(176, 224, 255, 0.54)';
  ctx.lineWidth = isDiving ? 2.4 : 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  // Engraved diamond astrolabe vertices
  ctx.beginPath();
  for (let r = 0; r < 6; r++) {
    const a = (r * Math.PI) / 3;
    const px = Math.cos(a) * 44;
    const py = Math.sin(a) * 44;
    if (r === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.rotate(-spin * 2.1);
  ctx.strokeStyle = 'rgba(222, 194, 126, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 3. Deep midnight inner tattered lining + billowing royal indigo-plum bishop robes
  const wave = Math.sin(time * 7.2) * 6.5;
  const wave2 = Math.cos(time * 5.8) * 4.5;

  if (!flash) {
    ctx.fillStyle = '#090a1a';
    ctx.strokeStyle = '#04050a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-28, -10);
    ctx.lineTo(28, -10);
    ctx.lineTo(26 + wave * 0.4, 52);
    ctx.lineTo(8, 39);
    ctx.lineTo(-4 - wave2 * 0.4, 54);
    ctx.lineTo(-26 - wave * 0.4, 49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const robeGrad = ctx.createLinearGradient(-32, -26, 32, 50);
  if (flash) {
    robeGrad.addColorStop(0, '#ffffff');
    robeGrad.addColorStop(1, '#ffffff');
  } else {
    robeGrad.addColorStop(0, '#4c3e85');
    robeGrad.addColorStop(0.45, '#2b2459');
    robeGrad.addColorStop(0.85, '#171538');
    robeGrad.addColorStop(1, '#0b0b1f');
  }
  ctx.fillStyle = robeGrad;
  ctx.strokeStyle = '#05060d';
  ctx.lineWidth = 2.7;
  ctx.beginPath();
  ctx.moveTo(-30, -18);
  ctx.bezierCurveTo(-18, -32, 18, -32, 30, -18);
  ctx.bezierCurveTo(42, 0, 40 + wave * 0.45, 28, 32 + wave * 0.55, 46);
  ctx.lineTo(18 + wave * 0.3, 35);
  ctx.lineTo(8 - wave2 * 0.35, 50);
  ctx.lineTo(-3 + wave * 0.25, 36);
  ctx.lineTo(-14 - wave2 * 0.3, 49);
  ctx.lineTo(-29 - wave * 0.55, 44);
  ctx.bezierCurveTo(-40 - wave * 0.45, 24, -40, 0, -30, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deep pleated robe fold shadows + broad gilded episcopal shoulder mantle & liturgical stole
  if (!flash) {
    ctx.strokeStyle = 'rgba(8, 8, 22, 0.72)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-18, -10);
    ctx.quadraticCurveTo(-24, 14, -22 - wave * 0.3, 39);
    ctx.moveTo(18, -10);
    ctx.quadraticCurveTo(24, 14, 22 + wave * 0.3, 39);
    ctx.stroke();

    // Sculpted layered gilded shoulder mantle
    const mantleGrad = ctx.createLinearGradient(0, -28, 0, 4);
    mantleGrad.addColorStop(0, '#5a4899');
    mantleGrad.addColorStop(1, '#271f4f');
    ctx.fillStyle = mantleGrad;
    ctx.strokeStyle = '#05060d';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-32, -16);
    ctx.quadraticCurveTo(0, -32, 32, -16);
    ctx.quadraticCurveTo(36, 0, 22, 4);
    ctx.quadraticCurveTo(0, -2, -22, 4);
    ctx.quadraticCurveTo(-36, 0, -32, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold embroidered collar, vertical stoles & glowing cyan Soul diamond sigils
    ctx.strokeStyle = '#e3c072';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-29, -12);
    ctx.quadraticCurveTo(0, 2, 29, -12);
    ctx.moveTo(-9, -4);
    ctx.lineTo(-12, 34);
    ctx.moveTo(9, -4);
    ctx.lineTo(12, 34);
    ctx.stroke();

    ctx.fillStyle = isCasting || isDiving ? '#ffffff' : '#9ee0ff';
    for (let d = 0; d < 3; d++) {
      const dy = 4 + d * 11;
      ctx.beginPath();
      ctx.moveTo(0, dy - 3.5);
      ctx.lineTo(3.2, dy);
      ctx.lineTo(0, dy + 3.5);
      ctx.lineTo(-3.2, dy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 4. Articulated gnarled pale-chitin Scholar claws emerging from wide sleeves!
  const clawRaise = isCasting || isDiving ? -12 : Math.sin(time * 3.2) * 2.5;
  const drawScholarClaw = (side: -1 | 1) => {
    ctx.save();
    ctx.translate(side * 28, -2 + clawRaise);
    ctx.rotate(side * (isCasting || isDiving ? -0.45 : 0.15));
    ctx.fillStyle = flash ? '#ffffff' : '#dce7f5';
    ctx.strokeStyle = '#05060d';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(side * 12, -2);
    ctx.lineTo(side * 16, 4);
    ctx.lineTo(side * 10, 4);
    ctx.lineTo(side * 14, 9);
    ctx.lineTo(side * 7, 7);
    ctx.lineTo(side * 8, 12);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crackling Soul spark in raised palm during cast/dive
    if (isCasting || isDiving) {
      ctx.fillStyle = 'rgba(218, 246, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(side * 12, 2, 4.5 + Math.sin(time * 28) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  drawScholarClaw(-1);
  drawScholarClaw(1);

  // 5. Sculpted veined bulbous porcelain Scholar-Tyrant Mask + tall pleated Episcopal Miter Cowl!
  const headGrad = ctx.createRadialGradient(4, -34, 4, 0, -28, 30);
  if (flash) {
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(1, '#ffffff');
  } else {
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.58, '#ebf2fb');
    headGrad.addColorStop(1, '#b5c3db');
  }
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = '#05060d';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-20, -14);
  ctx.bezierCurveTo(-28, -36, -18, -56, 0, -61);
  ctx.bezierCurveTo(18, -56, 28, -36, 20, -14);
  ctx.bezierCurveTo(15, -3, 6, 0, 0, 1);
  ctx.bezierCurveTo(-6, 0, -15, -3, -20, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle sculpted brow furrows & porcelain cheekbone shadow
  if (!flash) {
    ctx.strokeStyle = 'rgba(116, 132, 168, 0.52)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12, -32);
    ctx.quadraticCurveTo(-5, -28, -1, -30);
    ctx.moveTo(13, -32);
    ctx.quadraticCurveTo(7, -28, 3, -30);
    ctx.stroke();
  }

  // Tall gothic pleated episcopal miter / horned cathedral cowl with gilded filigree trim
  const cowlGrad = ctx.createLinearGradient(0, -68, 0, -22);
  if (flash) {
    cowlGrad.addColorStop(0, '#ffffff');
    cowlGrad.addColorStop(1, '#ffffff');
  } else {
    cowlGrad.addColorStop(0, '#3d3275');
    cowlGrad.addColorStop(0.6, '#231e4d');
    cowlGrad.addColorStop(1, '#12102c');
  }
  ctx.fillStyle = cowlGrad;
  ctx.strokeStyle = '#05060d';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-23, -22);
  ctx.bezierCurveTo(-30, -44, -22, -62, -11, -68);
  ctx.lineTo(0, -52);
  ctx.lineTo(11, -68);
  ctx.bezierCurveTo(22, -62, 30, -44, 23, -22);
  ctx.quadraticCurveTo(14, -40, 0, -35);
  ctx.quadraticCurveTo(-14, -40, -23, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.strokeStyle = '#e0be70';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-20, -26);
    ctx.quadraticCurveTo(-11, -41, 0, -37);
    ctx.quadraticCurveTo(11, -41, 20, -26);
    ctx.stroke();
  }

  // Blazing mad Scholar eyes (incandescent Soul white-cyan during Dive/Cast, smoldering Infection amber idle)
  ctx.fillStyle = '#05070e';
  ctx.beginPath();
  ctx.ellipse(-6.5, -21, 4.8, 6.6, -0.18, 0, Math.PI * 2);
  ctx.ellipse(8.5, -21, 4.8, 6.6, 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isDiving || isCasting ? '#ffffff' : '#ffa23b';
  ctx.beginPath();
  ctx.ellipse(-6.0, -21, 3.0, 4.5, -0.18, 0, Math.PI * 2);
  ctx.ellipse(9.0, -21, 3.0, 4.5, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Desolate Dive incandescent vertical lance of Soul energy when slamming!
  if (isDiving) {
    ctx.strokeStyle = 'rgba(222, 246, 255, 0.92)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.lineTo(0, 62);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Hand-inked fallen False Knight: toppled iron carapace cracked open on the arena floor,
 * exhausted white maggot slumped inside, tattered cloak pooled beneath, and iron mace lying beside.
 */
function drawDefeatedFalseKnight(
  ctx: CanvasRenderingContext2D,
  boss: FalseKnightBoss,
  time: number
): void {
  const cx = boss.x + boss.w * 0.5;
  const floorY = boss.floorY;
  const breath = Math.sin(time * 2.1) * 1.1;

  ctx.save();
  ctx.translate(cx, floorY);
  ctx.scale(boss.facing, 1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawGroundShadow(ctx, 4, 2, 78, 10);

  // 1. Tattered dark knight cape pooled flat beneath the toppled armor
  ctx.fillStyle = '#151e2d';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-66, 0);
  ctx.quadraticCurveTo(-52, -16, -24, -14);
  ctx.lineTo(36, -6);
  ctx.quadraticCurveTo(46, 0, 32, 2);
  ctx.lineTo(-56, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. Fallen giant iron mace-bug lying flat on the stone floor beside him
  ctx.save();
  ctx.translate(64, -6);
  ctx.rotate(0.08);
  // Cracked iron haft
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-26, 2);
  ctx.lineTo(28, -2);
  ctx.stroke();
  ctx.strokeStyle = '#536885';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-25, 2);
  ctx.lineTo(27, -2);
  ctx.stroke();
  // Dormant iron mace head resting on floor
  const mGrad = ctx.createLinearGradient(18, -24, 52, 8);
  mGrad.addColorStop(0, '#6e84a3');
  mGrad.addColorStop(0.55, '#3b4e69');
  mGrad.addColorStop(1, '#1c2638');
  ctx.fillStyle = mGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(36, -7, 17, 13, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Mace armor ribs & dimmed sleepy eye slit
  ctx.strokeStyle = '#0c1320';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(27, -17);
  ctx.quadraticCurveTo(32, -7, 28, 3);
  ctx.moveTo(39, -18);
  ctx.quadraticCurveTo(44, -7, 40, 3);
  ctx.stroke();
  ctx.restore();

  // 3. Toppled massive plated iron carapace lying horizontally on the ground
  const bodyGrad = ctx.createLinearGradient(-46, -44, 34, 0);
  bodyGrad.addColorStop(0, '#7289a8');
  bodyGrad.addColorStop(0.45, '#435875');
  bodyGrad.addColorStop(1, '#1d283b');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-54, -2);
  ctx.bezierCurveTo(-58, -28, -32, -45, 2, -42);
  ctx.bezierCurveTo(28, -40, 44, -24, 46, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Articulated shell plate seams & battle cracks
  ctx.strokeStyle = '#070b14';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-26, -39);
  ctx.quadraticCurveTo(-18, -20, -24, -2);
  ctx.moveTo(2, -41);
  ctx.quadraticCurveTo(8, -20, 2, -2);
  ctx.moveTo(-12, -32);
  ctx.lineTo(-4, -22);
  ctx.lineTo(-10, -14);
  ctx.stroke();

  // Subtle metallic rim highlight along upper curved carapace
  ctx.strokeStyle = 'rgba(202, 224, 246, 0.36)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-44, -20);
  ctx.quadraticCurveTo(-18, -40, 20, -34);
  ctx.stroke();

  // 4. Horned Knight Helm toppled sideways on the left edge, visor dim
  ctx.save();
  ctx.translate(-44, -18);
  ctx.rotate(-0.62);
  ctx.fillStyle = '#4e6585';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Curved horns resting low
  ctx.fillStyle = '#cfdced';
  ctx.beginPath();
  ctx.moveTo(-10, -11);
  ctx.quadraticCurveTo(-24, -24, -18, -32);
  ctx.quadraticCurveTo(-10, -22, -2, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6, -12);
  ctx.quadraticCurveTo(18, -26, 24, -20);
  ctx.quadraticCurveTo(16, -12, 12, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Dim hollow visor slit
  ctx.fillStyle = '#060a12';
  ctx.beginPath();
  ctx.ellipse(0, 2, 10, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 5. Exposed pale-ivory Maggot slumped out of the cracked top seam
  ctx.save();
  ctx.translate(-6, -34 + breath * 0.45);
  ctx.fillStyle = '#e7eef5';
  ctx.strokeStyle = '#070b14';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 9.5 + breath * 0.2, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Closed exhausted eyes
  ctx.strokeStyle = '#172030';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -1);
  ctx.lineTo(-2, 1);
  ctx.moveTo(2, -1);
  ctx.lineTo(6, 1);
  ctx.stroke();
  ctx.restore();

  // 6. Faint fading embers/dust wisps drifting off the cracked armor
  for (let i = 0; i < 3; i++) {
    const phase = (time * 0.55 + i * 0.37) % 1;
    const wx = -20 + i * 22 + Math.sin(time * 2 + i * 2) * 5;
    const wy = -38 - phase * 28;
    ctx.fillStyle = `rgba(210, 226, 242, ${(1 - phase) * 0.32})`;
    ctx.beginPath();
    ctx.arc(wx, wy, 2.2 + (1 - phase) * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Hand-inked defeated Hornet: reclined low on the mossy stone floor in her layered crimson cloak,
 * horned ivory mask bowed in stillness, with her gleaming silver needle & slack silk thread beside her.
 */
function drawDefeatedHornet(
  ctx: CanvasRenderingContext2D,
  h: HornetBoss,
  time: number
): void {
  const cx = h.x + h.w * 0.5;
  const floorY = h.floorY;
  const breath = Math.sin(time * 1.9) * 0.9;

  ctx.save();
  ctx.translate(cx, floorY);
  ctx.scale(h.facing, 1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawGroundShadow(ctx, 2, 2, 54, 9);

  // 1. Gleaming silver silk Needle resting diagonally on the floor beside her
  ctx.save();
  ctx.translate(36, -6);
  ctx.rotate(0.18);
  // Slack coiled silk thread on stone
  ctx.strokeStyle = 'rgba(236, 244, 252, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-18, 2);
  ctx.bezierCurveTo(-28, 8, -36, -4, -44, 4);
  ctx.stroke();
  // Needle eyelet & tapered blade
  const nGrad = ctx.createLinearGradient(-16, -4, 34, 4);
  nGrad.addColorStop(0, '#a8bdd4');
  nGrad.addColorStop(0.55, '#eef6ff');
  nGrad.addColorStop(1, '#849cb8');
  ctx.fillStyle = nGrad;
  ctx.strokeStyle = '#060911';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-14, -3.5);
  ctx.lineTo(36, 0);
  ctx.lineTo(-14, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-18, 0, 5.5, 4, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#dbe8f7';
  ctx.lineWidth = 2.1;
  ctx.stroke();
  ctx.restore();

  // 2. Draped layered crimson-scarlet cloak spread flat across the stone floor
  const cloakGrad = ctx.createLinearGradient(-34, -30, 26, 2);
  cloakGrad.addColorStop(0, '#c23a4e');
  cloakGrad.addColorStop(0.55, '#8f2235');
  cloakGrad.addColorStop(1, '#4c101c');
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#07050c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.bezierCurveTo(-36, -18, -18, -28 + breath, 4, -24 + breath);
  ctx.bezierCurveTo(22, -20, 32, -8, 34, 1);
  ctx.lineTo(14, -2);
  ctx.lineTo(2, 2);
  ctx.lineTo(-14, -2);
  ctx.lineTo(-28, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner cloak fold pleats
  ctx.strokeStyle = '#3b0c16';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-16, -22 + breath);
  ctx.quadraticCurveTo(-22, -10, -24, 0);
  ctx.moveTo(0, -21 + breath);
  ctx.quadraticCurveTo(4, -10, 6, 0);
  ctx.stroke();

  // 3. Slender dark obsidian arm resting on the stone
  ctx.strokeStyle = '#080a12';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(10, -14 + breath);
  ctx.quadraticCurveTo(20, -6, 26, -1);
  ctx.stroke();

  // 4. Iconic curved twin-horned ivory mask resting tilted low on her cloak
  ctx.save();
  ctx.translate(10, -22 + breath * 0.7);
  ctx.rotate(0.58);
  const maskGrad = ctx.createLinearGradient(-12, -18, 12, 14);
  maskGrad.addColorStop(0, '#ffffff');
  maskGrad.addColorStop(0.7, '#e2ebf5');
  maskGrad.addColorStop(1, '#b6c7dc');
  ctx.fillStyle = maskGrad;
  ctx.strokeStyle = '#060810';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-9, -4);
  ctx.bezierCurveTo(-15, -16, -11, -28, -4, -30);
  ctx.bezierCurveTo(-2, -20, -1, -14, 0, -12);
  ctx.bezierCurveTo(1, -14, 2, -20, 4, -30);
  ctx.bezierCurveTo(11, -28, 15, -16, 9, -4);
  ctx.bezierCurveTo(12, 6, 8, 13, 0, 15);
  ctx.bezierCurveTo(-8, 13, -12, 6, -9, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Narrowed resting dark eyes
  ctx.fillStyle = '#060810';
  ctx.beginPath();
  ctx.ellipse(-4, 3, 2.5, 1.3, 0.25, 0, Math.PI * 2);
  ctx.ellipse(4, 3, 2.5, 1.3, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/**
 * Hand-inked defeated Soul Master: collapsed indigo-violet scholar robes sprawled on the Sanctum floor,
 * gilded pauldrons & cracked curved ivory mask resting sideways, faint cyan Soul vapor drifting upward.
 */
function drawDefeatedSoulMaster(
  ctx: CanvasRenderingContext2D,
  boss: SoulMasterBoss,
  time: number,
  drawGlow: (x: number, y: number, r: number, a: number) => void
): void {
  const cx = boss.x + boss.w * 0.5;
  const floorY = boss.floorY;

  // Dim lingering cyan Sanctum Soul glow on the floor
  drawGlow(cx, floorY - 12, 64, 0.34 + Math.sin(time * 2.4) * 0.06);

  ctx.save();
  ctx.translate(cx, floorY);
  ctx.scale(boss.facing, 1);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawGroundShadow(ctx, 0, 2, 68, 10);

  // 1. Sprawled tattered indigo-slate Sanctum robes flat across the floor
  const robeGrad = ctx.createLinearGradient(-58, -32, 46, 2);
  robeGrad.addColorStop(0, '#303b66');
  robeGrad.addColorStop(0.5, '#1e2545');
  robeGrad.addColorStop(1, '#101428');
  ctx.fillStyle = robeGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-60, 0);
  ctx.bezierCurveTo(-48, -22, -16, -34, 16, -26);
  ctx.bezierCurveTo(38, -20, 50, -8, 54, 1);
  ctx.lineTo(30, -2);
  ctx.lineTo(14, 2);
  ctx.lineTo(-10, -2);
  ctx.lineTo(-34, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gilded bronze trim & scholar robe pleats
  ctx.strokeStyle = '#9a8458';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-48, -5);
  ctx.quadraticCurveTo(-10, -18, 36, -6);
  ctx.stroke();

  // 2. Fallen gilded bronze pauldron / collar piece
  ctx.fillStyle = '#7c6945';
  ctx.strokeStyle = '#060911';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.ellipse(8, -20, 16, 10, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3. Curved ivory-and-gold Scholar Mask lying tilted on its side on the floor
  ctx.save();
  ctx.translate(32, -14);
  ctx.rotate(1.12);
  const mGrad = ctx.createLinearGradient(-12, -16, 12, 14);
  mGrad.addColorStop(0, '#f3f7fc');
  mGrad.addColorStop(0.65, '#ced9e8');
  mGrad.addColorStop(1, '#93a3ba');
  ctx.fillStyle = mGrad;
  ctx.strokeStyle = '#060911';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.bezierCurveTo(13, -14, 15, 2, 10, 14);
  ctx.quadraticCurveTo(0, 20, -10, 14);
  ctx.bezierCurveTo(-15, 2, -13, -14, 0, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Gold crest bar & dimmed hollow eye slits
  ctx.strokeStyle = '#b49860';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(0, -3);
  ctx.stroke();
  ctx.fillStyle = '#070b14';
  ctx.beginPath();
  ctx.ellipse(-4.5, 3, 2.2, 4.0, 0.1, 0, Math.PI * 2);
  ctx.ellipse(4.5, 3, 2.2, 4.0, -0.1, 0, Math.PI * 2);
  ctx.fill();
  // Fracture crack across cheek
  ctx.strokeStyle = '#182233';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(2, 7);
  ctx.lineTo(7, 11);
  ctx.lineTo(5, 15);
  ctx.stroke();
  ctx.restore();

  // 4. Slow fading pale-cyan Soul wisps drifting upward from his fallen robes
  for (let i = 0; i < 4; i++) {
    const phase = (time * 0.45 + i * 0.25) % 1;
    const wx = -22 + i * 16 + Math.sin(time * 2.2 + i * 1.8) * 6;
    const wy = -22 - phase * 38;
    ctx.fillStyle = `rgba(166, 226, 255, ${(1 - phase) * 0.45})`;
    ctx.beginPath();
    ctx.arc(wx, wy, 2.0 + (1 - phase) * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}


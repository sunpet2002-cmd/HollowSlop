import type { NpcEntity, PlayerState } from './types';
import { PHYSICS } from './physics';

function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.45
): void {
  ctx.save();
  ctx.fillStyle = `rgba(3, 5, 11, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Hand-inked Hollow Knight protagonist ("The Knight") with 3D porcelain-shaded
 * forked-horn mask, pleated mothwing cloak torso, tapered void limbs, and
 * visibly evolving Nail tiers (Old -> Longnail -> Sharpened -> Pure Nail).
 */
export function drawHandInkedKnightBody(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  facing: 1 | -1,
  scaleX: number,
  scaleY: number,
  runDist: number,
  vx: number,
  vy: number,
  grounded: boolean,
  wallSlideDir: -1 | 0 | 1,
  isDashing: boolean,
  isFocusing: boolean,
  isResting: boolean,
  isBlinking: boolean,
  time: number,
  isGhost: boolean,
  player?: PlayerState
): void {
  ctx.save();
  ctx.translate(footX, footY);

  if (!isGhost && grounded) {
    drawContactShadow(ctx, 0, 1, 14, 3.8, isDashing ? 0.25 : 0.46);
  }

  ctx.scale(facing * scaleX, scaleY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const breathe = Math.sin(time * 2.8) * 1.0;
  const focusHunch = isFocusing ? 3.8 : 0;
  const runSpeedRatio = Math.max(-1, Math.min(1, (vx * facing) / 300));
  const walkBob =
    grounded && !isDashing && !isResting && Math.abs(vx) > 45
      ? -Math.abs(Math.sin(runDist * 0.15)) * 2.1
      : 0;
  const wallBraceLean = wallSlideDir !== 0 ? -0.14 : 0;
  const airLean =
    !grounded && !isDashing && wallSlideDir === 0
      ? Math.max(-0.1, Math.min(0.14, vy / 2400))
      : 0;
  const lean = isDashing
    ? 0.28
    : isResting
      ? 0
      : wallBraceLean + runSpeedRatio * 0.11 + airLean;
  ctx.rotate(lean);

  const isPureNail = Boolean(player && player.nailDamage >= 24);
  const nailUpgraded = Boolean(player && player.nailDamage > PHYSICS.BASE_NAIL_DAMAGE);
  const hasLongNail = Boolean(player && player.longNail);
  const hasDoubleJump = Boolean(player && player.hasDoubleJump);
  const doubleJumpReady = Boolean(player && player.canDoubleJump);
  const hasThorns = Boolean(player && player.equippedCharms.includes('thorns_of_agony'));
  const hasHeart = Boolean(player && player.equippedCharms.includes('fragile_heart'));
  const hasDiveReady = Boolean(player && player.hasDesolateDive && player.soul >= 33);
  const hasMaskUpgrade = Boolean(player && player.baseMaxMasks > 5);

  // 1. Folded luminous Monarch Wings behind shoulders when Double Jump is unlocked
  if (!isGhost && hasDoubleJump) {
    ctx.save();
    const wingAlpha = grounded || doubleJumpReady ? 0.94 : 0.34;
    const wingBreath = Math.sin(time * 3.6) * 0.09;
    ctx.globalAlpha = wingAlpha;
    ctx.translate(-7, -23 + focusHunch + walkBob);
    ctx.rotate(-0.48 + wingBreath);

    // Lower veined translucent silk plume
    ctx.fillStyle = doubleJumpReady ? 'rgba(182, 226, 255, 0.72)' : 'rgba(110, 140, 176, 0.42)';
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(-12, -4, -19, 5, -13, 14);
    ctx.quadraticCurveTo(-5, 10, 0, 5);
    ctx.closePath();
    ctx.fill();

    // Main sculpted Monarch moth wing crest
    const wingGrad = ctx.createLinearGradient(0, -10, -22, 10);
    if (doubleJumpReady) {
      wingGrad.addColorStop(0, '#ffffff');
      wingGrad.addColorStop(0.55, '#dff3ff');
      wingGrad.addColorStop(1, '#98ccf5');
    } else {
      wingGrad.addColorStop(0, '#9cb5cf');
      wingGrad.addColorStop(1, '#5e7694');
    }
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = doubleJumpReady ? 'rgba(130, 198, 250, 0.95)' : 'rgba(84, 114, 148, 0.65)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-13, -16, -26, -7, -19, 10);
    ctx.quadraticCurveTo(-9, 8, 0, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Delicate mothwing vein lines
    ctx.strokeStyle = doubleJumpReady ? 'rgba(255, 255, 255, 0.78)' : 'rgba(166, 192, 218, 0.45)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.quadraticCurveTo(-12, -6, -18, -2);
    ctx.moveTo(-2, 1.5);
    ctx.quadraticCurveTo(-11, 2, -16, 6.5);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Sculpted Nail slung across back (unsheathed into the Knight's hand during activeSlash!)
  if (!isGhost && !player?.activeSlash) {
    ctx.save();
    const lenExtra = (isPureNail ? 8 : nailUpgraded ? 5 : 0) + (hasLongNail ? 6 : 0);
    ctx.translate(0, -20 + focusHunch + walkBob);
    ctx.rotate(-0.62);

    const hiltX = -17 - lenExtra * 0.45;
    const tipX = 19 + lenExtra * 0.75;
    const bladeHalfW = isPureNail ? 3.8 : nailUpgraded ? 3.3 : 2.8;

    // Radiant forged aura behind Pure / Sharpened blade
    if (isPureNail || nailUpgraded) {
      ctx.strokeStyle = isPureNail
        ? 'rgba(255, 228, 152, 0.5)'
        : hasLongNail
          ? 'rgba(132, 248, 212, 0.44)'
          : 'rgba(128, 208, 255, 0.46)';
      ctx.lineWidth = isPureNail ? 10.5 : 8.5;
      ctx.beginPath();
      ctx.moveTo(hiltX + 5, 0);
      ctx.lineTo(tipX, 0);
      ctx.stroke();
    }

    // Tapered sculpted Hollow Knight Nail blade polygon
    const bladeGrad = ctx.createLinearGradient(hiltX, -bladeHalfW, tipX, bladeHalfW);
    if (isPureNail) {
      bladeGrad.addColorStop(0, '#fffbf0');
      bladeGrad.addColorStop(0.5, '#eef7ff');
      bladeGrad.addColorStop(1, '#ffe5a3');
    } else if (nailUpgraded) {
      bladeGrad.addColorStop(0, '#f2fbff');
      bladeGrad.addColorStop(0.55, hasLongNail ? '#c8faeb' : '#b7e2ff');
      bladeGrad.addColorStop(1, '#79a8d4');
    } else {
      bladeGrad.addColorStop(0, hasLongNail ? '#d8f6ec' : '#cfdce9');
      bladeGrad.addColorStop(1, '#758aa6');
    }
    ctx.fillStyle = bladeGrad;
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(hiltX + 6, -bladeHalfW);
    ctx.lineTo(tipX - 6, -bladeHalfW * 0.72);
    ctx.lineTo(tipX + 2, 0);
    ctx.lineTo(tipX - 6, bladeHalfW * 0.72);
    ctx.lineTo(hiltX + 6, bladeHalfW);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Etched fuller groove / Pure Nail pale-ore filigree
    ctx.strokeStyle = isPureNail
      ? '#f5ca69'
      : nailUpgraded
        ? hasLongNail
          ? '#6bf2c9'
          : '#68bfff'
        : 'rgba(26, 38, 56, 0.6)';
    ctx.lineWidth = isPureNail ? 1.5 : 1.1;
    ctx.beginPath();
    ctx.moveTo(hiltX + 9, 0);
    ctx.lineTo(tipX - 5, 0);
    ctx.stroke();

    // Wrapped leather grip & sculpted flared crossguard
    ctx.fillStyle = isPureNail ? '#f2c86b' : nailUpgraded ? '#c3dcf4' : '#7f93ad';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hiltX + 6, -bladeHalfW - 2.4);
    ctx.lineTo(hiltX + 8.5, 0);
    ctx.lineTo(hiltX + 6, bladeHalfW + 2.4);
    ctx.lineTo(hiltX + 3.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(hiltX + 4, 0);
    ctx.lineTo(hiltX - 2.5, 0);
    ctx.stroke();
    ctx.strokeStyle = isPureNail ? '#8f5d2b' : '#43536b';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Star gleam on forged pommel
    if (isPureNail || nailUpgraded) {
      const gleam = 0.55 + 0.45 * Math.sin(time * 5.2);
      ctx.fillStyle = isPureNail
        ? `rgba(255, 240, 186, ${gleam})`
        : `rgba(255, 255, 255, ${gleam})`;
      ctx.beginPath();
      ctx.arc(hiltX - 2.5, 0, isPureNail ? 2.6 : 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Tapered Void insect legs (dynamic run stride, air tuck, wall-slide brace, resting)
  const stride = isResting || isDashing || !grounded ? 0 : Math.sin(runDist * 0.15) * 6.0;
  const strideLiftA = isResting || isDashing || !grounded ? 0 : Math.max(0, Math.cos(runDist * 0.15)) * 2.2;
  const strideLiftB = isResting || isDashing || !grounded ? 0 : Math.max(0, -Math.cos(runDist * 0.15)) * 2.2;
  const airTuck = !grounded && !isDashing ? (vy < 0 ? -3.0 : 1.6) : 0;

  const drawVoidLimb = (hipX: number, hipY: number, footTargetX: number, footTargetY: number) => {
    const midX = (hipX + footTargetX) * 0.5 + (footTargetX >= hipX ? 1.2 : -0.8);
    const midY = (hipY + footTargetY) * 0.5;
    ctx.fillStyle = isGhost ? '#7bb6eb' : '#05070e';
    ctx.beginPath();
    ctx.moveTo(hipX - 2.3, hipY);
    ctx.quadraticCurveTo(midX - 1.8, midY, footTargetX - 0.9, footTargetY);
    ctx.lineTo(footTargetX + 1.0, footTargetY);
    ctx.quadraticCurveTo(midX + 1.9, midY, hipX + 2.3, hipY);
    ctx.closePath();
    ctx.fill();
    if (!isGhost) {
      ctx.strokeStyle = 'rgba(130, 162, 198, 0.32)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(hipX + 1.2, hipY + 1);
      ctx.quadraticCurveTo(midX + 1.1, midY, footTargetX + 0.5, footTargetY - 1);
      ctx.stroke();
    }
  };

  if (wallSlideDir !== 0) {
    drawVoidLimb(-3.4, -12, -7.2, -3.5);
    drawVoidLimb(3.4, -12, 8.2, -5.8);
  } else if (isResting) {
    drawVoidLimb(-3.2, -11, -2.5, -1.5);
    drawVoidLimb(3.2, -11, 4.2, -1.5);
  } else {
    drawVoidLimb(-3.4, -12 + walkBob * 0.4, -4.4 - stride, -1.2 + airTuck - strideLiftA);
    drawVoidLimb(3.4, -12 + walkBob * 0.4, 4.6 + stride, -1.2 + airTuck * 0.6 - strideLiftB);
  }

  // 4. Layered hand-inked Mothwing Cloak torso with shaded cloth pleats
  const hemFlare = isDashing
    ? 4.6
    : !grounded
      ? Math.min(3.8, Math.abs(vy) / 210)
      : Math.abs(runSpeedRatio) * 2.8;
  const hemWave = grounded && Math.abs(vx) > 45 ? Math.sin(runDist * 0.18) * 1.4 : 0;
  const torsoTop = -24.5 + focusHunch + walkBob;

  // Dark inner cloak lining peek beneath jagged mothwing hem
  if (!isGhost) {
    ctx.fillStyle = '#121a28';
    ctx.beginPath();
    ctx.moveTo(-10, torsoTop + 6);
    ctx.lineTo(10, torsoTop + 6);
    ctx.lineTo(11 + hemFlare * 0.7, -5.5 + walkBob * 0.5);
    ctx.lineTo(-11 - hemFlare * 0.7, -5.5 + walkBob * 0.5);
    ctx.closePath();
    ctx.fill();
  }

  const cloakGrad = ctx.createLinearGradient(-12, torsoTop, 14, -6);
  if (isGhost) {
    cloakGrad.addColorStop(0, '#a6d4ff');
    cloakGrad.addColorStop(1, '#5d98cf');
  } else if (isDashing) {
    cloakGrad.addColorStop(0, '#7ea2cc');
    cloakGrad.addColorStop(0.55, '#4d6d94');
    cloakGrad.addColorStop(1, '#263954');
  } else {
    cloakGrad.addColorStop(0, '#546f94');
    cloakGrad.addColorStop(0.52, '#344968');
    cloakGrad.addColorStop(1, '#1b283d');
  }

  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = isGhost ? '#b9dcff' : '#05080f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-9.8, torsoTop);
  ctx.quadraticCurveTo(0, torsoTop - 1.5, 9.8, torsoTop);
  ctx.quadraticCurveTo(13.5 + hemFlare * 0.5, torsoTop + 8.5, 13.5 + hemFlare, -7.2 + walkBob * 0.5 + hemWave);
  ctx.lineTo(7.5, -10.5 + walkBob * 0.5);
  ctx.lineTo(3.2, -5.8 + walkBob * 0.5 - hemWave * 0.4);
  ctx.lineTo(-1.8, -10.2 + walkBob * 0.5);
  ctx.lineTo(-7.2, -6.2 + walkBob * 0.5 + hemWave * 0.3);
  ctx.lineTo(-13.5 - hemFlare, -7.5 + walkBob * 0.5 - hemWave);
  ctx.quadraticCurveTo(-13.5 - hemFlare * 0.5, torsoTop + 8.5, -9.8, torsoTop);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hand-inked vertical cloak fold shadows & moonlight lapel edge
  if (!isGhost) {
    ctx.strokeStyle = 'rgba(10, 16, 28, 0.58)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4.8, torsoTop + 3);
    ctx.quadraticCurveTo(-6.2, torsoTop + 10, -7.2, -7.5 + walkBob * 0.5);
    ctx.moveTo(2.4, torsoTop + 3.5);
    ctx.quadraticCurveTo(3.4, torsoTop + 10, 3.2, -6.8 + walkBob * 0.5);
    ctx.stroke();

    // Soft pale moonlight rim on leading cloak fold
    ctx.strokeStyle = 'rgba(170, 204, 240, 0.46)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(8.2, torsoTop + 2);
    ctx.quadraticCurveTo(11.6 + hemFlare * 0.35, torsoTop + 9, 12.0 + hemFlare * 0.85, -8.5 + walkBob * 0.5);
    ctx.stroke();

    // Sculpted folded cloak lapel / collar scarf + upgrade trim
    ctx.fillStyle = '#476186';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10.5, torsoTop + 0.5);
    ctx.quadraticCurveTo(0, torsoTop + 7.5, 10.5, torsoTop + 0.5);
    ctx.quadraticCurveTo(5, torsoTop + 11.2, -1.2, torsoTop + 9.2);
    ctx.quadraticCurveTo(-7.5, torsoTop + 8.5, -10.5, torsoTop + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = hasThorns
      ? '#7ef2b6'
      : isPureNail
        ? '#f7d889'
        : hasDiveReady
          ? '#d2ecff'
          : 'rgba(156, 188, 224, 0.72)';
    ctx.lineWidth = hasThorns || hasDiveReady || isPureNail ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.moveTo(-8.8, torsoTop + 2.2);
    ctx.quadraticCurveTo(0, torsoTop + 8.2, 8.8, torsoTop + 2.2);
    ctx.stroke();
  }

  // Thorns of Agony glowing emerald shoulder barbs
  if (!isGhost && hasThorns) {
    ctx.strokeStyle = '#6fe6a6';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, torsoTop + 3);
    ctx.lineTo(-14.5, torsoTop - 0.5);
    ctx.moveTo(10, torsoTop + 3);
    ctx.lineTo(14.5, torsoTop - 0.5);
    ctx.moveTo(-8.5, torsoTop + 7);
    ctx.lineTo(-13, torsoTop + 8.5);
    ctx.stroke();
  }

  // Fragile Heart faceted luminous golden brooch on chest clasp
  if (!isGhost && hasHeart) {
    ctx.save();
    ctx.fillStyle = 'rgba(247, 206, 98, 0.35)';
    ctx.beginPath();
    ctx.arc(2.2, torsoTop + 7.5, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffdf85';
    ctx.strokeStyle = '#070b14';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(2.2, torsoTop + 2.8);
    ctx.lineTo(6.0, torsoTop + 7.5);
    ctx.lineTo(2.2, torsoTop + 12.2);
    ctx.lineTo(-1.6, torsoTop + 7.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(1.2, torsoTop + 6.0, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. Iconic Hollow Knight Porcelain-Shaded Horned Skull Mask!
  const headY = -33.5 + breathe + focusHunch + walkBob + (!grounded && vy < -80 ? -1.4 : 0);

  // Subtle dark void neck shadow under chin
  if (!isGhost) {
    ctx.fillStyle = '#05080f';
    ctx.beginPath();
    ctx.ellipse(0, headY + 11.2, 7.2, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const maskGrad = ctx.createRadialGradient(2.5, headY - 6, 3, -1, headY + 3, 24);
  if (isGhost) {
    maskGrad.addColorStop(0, '#eef8ff');
    maskGrad.addColorStop(1, '#98ccf7');
  } else {
    maskGrad.addColorStop(0, '#ffffff');
    maskGrad.addColorStop(0.58, '#f1f6fc');
    maskGrad.addColorStop(0.86, '#d6e2f0');
    maskGrad.addColorStop(1, '#b6c7de');
  }

  ctx.fillStyle = maskGrad;
  ctx.strokeStyle = isGhost ? '#94c7f5' : '#05080f';
  ctx.lineWidth = 2.25;

  // Authentic Hollow Knight sculpted forked beetle horns + curved skull cheeks
  ctx.beginPath();
  // Left temple up into left curved split-fork horn
  ctx.moveTo(-9.2, headY - 6.5);
  ctx.bezierCurveTo(-15.8, headY - 14.5, -14.8, headY - 23.5, -8.5, headY - 27.5);
  ctx.quadraticCurveTo(-7.2, headY - 23.8, -5.6, headY - 22.8); // outer tine notch
  ctx.quadraticCurveTo(-4.4, headY - 25.0, -3.5, headY - 25.4); // inner curved prong tip
  ctx.bezierCurveTo(-3.2, headY - 19.2, -3.6, headY - 13.8, -2.0, headY - 11.4);
  // Crown valley between horns
  ctx.quadraticCurveTo(0.4, headY - 9.8, 2.6, headY - 11.4);
  // Right curved split-fork horn (slightly forward in 3/4 perspective!)
  ctx.bezierCurveTo(3.8, headY - 14.2, 4.0, headY - 19.6, 5.2, headY - 25.8);
  ctx.quadraticCurveTo(6.6, headY - 24.4, 7.6, headY - 22.8);
  ctx.quadraticCurveTo(9.2, headY - 24.5, 10.2, headY - 27.0);
  ctx.bezierCurveTo(15.8, headY - 22.5, 15.6, headY - 14.0, 9.6, headY - 6.5);
  // Sculpted tapered porcelain cheeks & rounded chin
  ctx.bezierCurveTo(13.8, headY + 0.5, 12.2, headY + 9.2, 6.4, headY + 11.6);
  ctx.quadraticCurveTo(0.4, headY + 13.6, -6.2, headY + 11.4);
  ctx.bezierCurveTo(-12.2, headY + 9.0, -13.6, headY + 0.5, -9.2, headY - 6.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp moonlight porcelain highlight along upper crown & cheek + soft lower chin shading
  if (!isGhost) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-10.5, headY - 15);
    ctx.quadraticCurveTo(-12.4, headY - 21, -8.8, headY - 25.2);
    ctx.moveTo(10.8, headY - 14);
    ctx.quadraticCurveTo(13.2, headY - 20, 10.0, headY - 24.8);
    ctx.stroke();

    // Subtle cool chin contour crescent
    ctx.strokeStyle = 'rgba(130, 152, 182, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8.2, headY + 7.2);
    ctx.quadraticCurveTo(0, headY + 11.4, 7.6, headY + 7.8);
    ctx.stroke();

    // Pale-soul horn crest glint when Mask Shard upgrade is unlocked
    if (hasMaskUpgrade) {
      ctx.strokeStyle = 'rgba(168, 224, 255, 0.78)';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(-7.2, headY - 12);
      ctx.quadraticCurveTo(-10.2, headY - 19, -7.2, headY - 24);
      ctx.moveTo(7.8, headY - 12);
      ctx.quadraticCurveTo(10.8, headY - 19, 8.2, headY - 24);
      ctx.stroke();
    }

    // Expressive hollow obsidian eyes (natural gaze shift, resting arcs, blink, or Soul Focus gleam)
    const gazeX = runSpeedRatio * 1.15;
    const gazeY = !grounded ? Math.max(-1.2, Math.min(1.4, vy / 520)) : 0;
    ctx.fillStyle = '#04070e';
    ctx.strokeStyle = '#04070e';
    if (isResting) {
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      ctx.arc(-1.8, headY + 1.2, 3.1, 0.2, Math.PI - 0.2);
      ctx.moveTo(4.2, headY + 1.2);
      ctx.arc(6.8, headY + 1.2, 3.1, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else if (isBlinking) {
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-4.4 + gazeX, headY + 1.6);
      ctx.lineTo(1.0 + gazeX, headY + 1.6);
      ctx.moveTo(4.0 + gazeX, headY + 1.6);
      ctx.lineTo(9.2 + gazeX, headY + 1.6);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(-1.6 + gazeX, headY + 1.2 + gazeY, 2.75, 4.5, -0.06, 0, Math.PI * 2);
      ctx.ellipse(6.6 + gazeX, headY + 1.2 + gazeY, 2.95, 4.7, 0.06, 0, Math.PI * 2);
      ctx.fill();

      // Subtle glowing Soul spark deep inside eyes when Focusing or Diving!
      if (isFocusing || player?.diving) {
        ctx.fillStyle = 'rgba(225, 246, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(-1.4 + gazeX, headY + 0.8 + gazeY, 1.15, 0, Math.PI * 2);
        ctx.arc(6.8 + gazeX, headY + 0.8 + gazeY, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}

/**
 * Hand-inked Hollow Knight–inspired Archer protagonist ("Vespera — L'Archère de Soie"):
 * Sculpted swept-antler porcelain hunter mask, crimson-plum hooded mantle with ivory clasp,
 * feathered arrow quiver strapped on back, and a visibly flexing carved bone-and-silk Greatbow
 * that aims dynamically in 4 directions and evolves visually with weapon upgrades.
 */
export function drawHandInkedArcherBody(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  facing: 1 | -1,
  scaleX: number,
  scaleY: number,
  runDist: number,
  vx: number,
  vy: number,
  grounded: boolean,
  wallSlideDir: -1 | 0 | 1,
  isDashing: boolean,
  isFocusing: boolean,
  isResting: boolean,
  isBlinking: boolean,
  time: number,
  isGhost: boolean,
  player?: PlayerState
): void {
  ctx.save();
  ctx.translate(footX, footY);

  if (!isGhost && grounded) {
    drawContactShadow(ctx, 0, 1, 13.5, 3.6, isDashing ? 0.24 : 0.44);
  }

  ctx.scale(facing * scaleX, scaleY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const isPureBow = (player?.nailDamage ?? 10) >= 24;
  const isSharpenedBow = (player?.nailDamage ?? 10) > 10;
  const hasDoubleJump = Boolean(player?.hasDoubleJump);
  const bowRecoil = player?.bowRecoilTimer ?? 0;
  const aimDir = player?.bowAimDir ?? (facing === 1 ? 'right' : 'left');

  const breathe = Math.sin(time * 3.0 + 0.8) * 1.0;
  const focusHunch = isFocusing ? 3.5 : 0;
  const runSpeedRatio = Math.max(-1, Math.min(1, (vx * facing) / 300));
  const walkBob =
    grounded && !isDashing && !isResting && Math.abs(vx) > 45
      ? -Math.abs(Math.sin(runDist * 0.16)) * 2.2
      : 0;
  const wallBraceLean = wallSlideDir !== 0 ? -0.14 : 0;
  const airLean =
    !grounded && !isDashing && wallSlideDir === 0
      ? Math.max(-0.12, Math.min(0.15, vy / 2200))
      : 0;
  const lean = isDashing
    ? 0.3
    : isResting
      ? 0
      : wallBraceLean + runSpeedRatio * 0.12 + airLean;
  ctx.rotate(lean);

  // 1. Folded Monarch Moth-Wings peeking behind shoulders (warm pale-rose tint)
  if (!isGhost && hasDoubleJump && !isResting) {
    const wingPulse = Math.sin(time * 4.0) * 0.06;
    ctx.save();
    ctx.translate(-8, -22 + walkBob + focusHunch);
    ctx.rotate(-0.3 + wingPulse);
    ctx.fillStyle = isPureBow ? 'rgba(255, 236, 198, 0.48)' : 'rgba(246, 214, 224, 0.42)';
    ctx.strokeStyle = 'rgba(255, 240, 244, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-15, -13, -24, -4, -15, 7);
    ctx.bezierCurveTo(-9, 12, -3, 7, 0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 2. Woven Chitin Quiver strapped across back brimming with feathered arrows
  if (!isGhost) {
    ctx.save();
    ctx.translate(-7.5, -23 + focusHunch + walkBob);
    ctx.rotate(-0.46);

    // Feathered arrow fletching peeking out of quiver mouth
    const fletchColor = isPureBow ? '#f5dca0' : isSharpenedBow ? '#bce3ff' : '#e8eff7';
    for (let k = -1; k <= 1; k++) {
      const fx = k * 2.8;
      ctx.strokeStyle = '#060911';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx, -12);
      ctx.lineTo(fx, -2);
      ctx.stroke();

      ctx.fillStyle = fletchColor;
      ctx.strokeStyle = '#060911';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(fx, -14.5);
      ctx.lineTo(fx + 2.6, -10.5);
      ctx.lineTo(fx, -8.5);
      ctx.lineTo(fx - 2.6, -10.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Quiver leather-and-bone cylinder
    const qGrad = ctx.createLinearGradient(-5, -4, 5, 13);
    qGrad.addColorStop(0, '#5a2d3a');
    qGrad.addColorStop(0.6, '#331722');
    qGrad.addColorStop(1, '#190b12');
    ctx.fillStyle = qGrad;
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-4.8, -4);
    ctx.lineTo(4.8, -4);
    ctx.lineTo(3.4, 13);
    ctx.lineTo(-3.4, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ivory leather strap buckle
    ctx.strokeStyle = isPureBow ? '#efd082' : '#c6b6c2';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4.5, 1.5);
    ctx.lineTo(4.5, 1.5);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Agile tapered void hunter legs
  const stride = isResting || isDashing || !grounded ? 0 : Math.sin(runDist * 0.16) * 6.8;
  const airTuck = !grounded && !isDashing ? (vy < 0 ? -3.4 : 1.8) : 0;
  const drawLimb = (x0: number, y0: number, x1: number, y1: number) => {
    ctx.strokeStyle = isGhost ? '#e69db2' : '#04060c';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  if (wallSlideDir !== 0) {
    drawLimb(-3.5, -13, -7.5, -4);
    drawLimb(3.5, -13, 8.2, -6.5);
  } else {
    drawLimb(-3.4, -13 + walkBob * 0.4, -4.6 - stride, -1.5 + airTuck);
    drawLimb(3.4, -13 + walkBob * 0.4, 4.6 + stride, -1.5 + airTuck * 0.6);
  }

  // 4. Layered Crimson-Plum Pleated Hunter Mantle & Hooded Tunic
  const hemFlare = isDashing
    ? 5.2
    : !grounded
      ? Math.min(4.0, Math.abs(vy) / 210)
      : Math.abs(runSpeedRatio) * 3.0;
  const hemWave = grounded && Math.abs(vx) > 45 ? Math.sin(runDist * 0.2) * 1.5 : 0;
  const torsoTop = -25 + focusHunch + walkBob;

  const cloakGrad = ctx.createLinearGradient(-12, torsoTop, 12, -5);
  if (isGhost) {
    cloakGrad.addColorStop(0, '#f2a4bc');
    cloakGrad.addColorStop(1, '#9c4360');
  } else if (isDashing) {
    cloakGrad.addColorStop(0, '#c44b6d');
    cloakGrad.addColorStop(0.55, '#862845');
    cloakGrad.addColorStop(1, '#4c1427');
  } else {
    cloakGrad.addColorStop(0, '#8d2d4a');
    cloakGrad.addColorStop(0.55, '#591b30');
    cloakGrad.addColorStop(1, '#2b0d19');
  }

  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = isGhost ? '#ffd6e2' : '#05080f';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-9.5, torsoTop);
  ctx.lineTo(9.5, torsoTop);
  ctx.lineTo(13.5 + hemFlare, -7.5 + walkBob * 0.5 + hemWave);
  ctx.lineTo(6.5, -10.5 + walkBob * 0.5);
  ctx.lineTo(1.5, -5.5 + walkBob * 0.5 - hemWave * 0.5);
  ctx.lineTo(-5.2, -10.5 + walkBob * 0.5);
  ctx.lineTo(-13.5 - hemFlare, -7.0 + walkBob * 0.5 - hemWave);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pleated cloak shadow folds + silver hem stitching
  if (!isGhost) {
    ctx.strokeStyle = 'rgba(20, 6, 12, 0.55)';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(-4, torsoTop + 3);
    ctx.quadraticCurveTo(-5.5, torsoTop + 11, -5.2, -10.5 + walkBob * 0.5);
    ctx.moveTo(4, torsoTop + 3);
    ctx.quadraticCurveTo(5.8, torsoTop + 11, 6.5, -10.5 + walkBob * 0.5);
    ctx.stroke();

    // Ornate scalloped shoulder collar & bone moon-clasp
    ctx.fillStyle = '#3b1525';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-11, torsoTop + 1);
    ctx.quadraticCurveTo(0, torsoTop + 7.5, 11, torsoTop + 1);
    ctx.lineTo(9, torsoTop - 2.5);
    ctx.quadraticCurveTo(0, torsoTop + 1.5, -9, torsoTop - 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pale ivory brooch clasp at throat
    ctx.fillStyle = isPureBow ? '#f7dfa0' : '#edf4fb';
    ctx.strokeStyle = '#060911';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(2, torsoTop + 0.5);
    ctx.lineTo(5, torsoTop + 3.5);
    ctx.lineTo(2, torsoTop + 6.5);
    ctx.lineTo(-1, torsoTop + 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 5. Sculpted Porcelain Moth-Hunter Mask + Crimson Cowl Hood + Swept Antler Crests
  const headY = -34.5 + breathe + focusHunch + walkBob + (!grounded && vy < -80 ? -1.4 : 0);

  // Dark burgundy-plum hunter hood draping behind the mask
  if (!isGhost) {
    ctx.fillStyle = '#471527';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-11.5, headY + 9);
    ctx.quadraticCurveTo(-17, headY - 3, -10, headY - 12);
    ctx.quadraticCurveTo(-2, headY - 15, 7, headY - 10);
    ctx.lineTo(4, headY + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Porcelain hunter mask with swept-back crescent moth-antler crests
  const maskGrad = ctx.createRadialGradient(3, headY - 4, 2, 0, headY, 22);
  if (isGhost) {
    maskGrad.addColorStop(0, '#ffeef3');
    maskGrad.addColorStop(1, '#d68ea5');
  } else {
    maskGrad.addColorStop(0, '#ffffff');
    maskGrad.addColorStop(0.65, '#f2edf3');
    maskGrad.addColorStop(1, '#c3bccb');
  }

  ctx.fillStyle = maskGrad;
  ctx.strokeStyle = isGhost ? '#f5b8ca' : '#05080f';
  ctx.lineWidth = 2.15;
  ctx.beginPath();
  // Tapered pointed chin up to sleek swept-back twin moth-antler horns
  ctx.moveTo(-8.5, headY - 5);
  // Rear swept-back curved crest horn
  ctx.quadraticCurveTo(-18, headY - 16, -15.5, headY - 25.5);
  ctx.quadraticCurveTo(-9, headY - 19, -4.5, headY - 11.5);
  ctx.quadraticCurveTo(0, headY - 10, 3.2, headY - 11.5);
  // Front sleek curved crest horn
  ctx.quadraticCurveTo(5.5, headY - 19, 12.2, headY - 24.5);
  ctx.quadraticCurveTo(13.8, headY - 15, 8.8, headY - 5.5);
  // Sculpted hunter cheek & pointed porcelain chin
  ctx.quadraticCurveTo(11.8, headY + 2.5, 7.2, headY + 9.2);
  ctx.quadraticCurveTo(1.5, headY + 12.5, -5.5, headY + 9.5);
  ctx.quadraticCurveTo(-11.5, headY + 3.5, -8.5, headY - 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!isGhost) {
    // Crimson hunter crest mark etched cleanly between the horns
    ctx.fillStyle = isPureBow ? '#e8c46a' : '#a83453';
    ctx.beginPath();
    ctx.moveTo(0.8, headY - 9.2);
    ctx.lineTo(3.2, headY - 5.2);
    ctx.lineTo(0.8, headY - 2.6);
    ctx.lineTo(-1.6, headY - 5.2);
    ctx.closePath();
    ctx.fill();

    // Expressive sharp almond hunter void eyes
    const gazeX = runSpeedRatio * 1.1;
    const gazeY = !grounded ? Math.max(-1.2, Math.min(1.4, vy / 520)) : 0;
    ctx.fillStyle = '#04070e';
    ctx.strokeStyle = '#04070e';
    if (isResting) {
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.arc(-1.4, headY + 1.4, 2.9, 0.25, Math.PI - 0.25);
      ctx.moveTo(3.8, headY + 1.4);
      ctx.arc(6.4, headY + 1.4, 2.9, 0.25, Math.PI - 0.25);
      ctx.stroke();
    } else if (isBlinking) {
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-4 + gazeX, headY + 1.8);
      ctx.lineTo(1.2 + gazeX, headY + 1.2);
      ctx.moveTo(4 + gazeX, headY + 1.2);
      ctx.lineTo(9 + gazeX, headY + 1.8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(-1.4 + gazeX, headY + 1.5 + gazeY, 2.5, 4.1, -0.22, 0, Math.PI * 2);
      ctx.ellipse(6.3 + gazeX, headY + 1.4 + gazeY, 2.6, 4.2, 0.2, 0, Math.PI * 2);
      ctx.fill();

      if (isFocusing || bowRecoil > 0.05) {
        ctx.fillStyle = isPureBow ? 'rgba(255, 240, 190, 0.92)' : 'rgba(220, 244, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(-1.2 + gazeX, headY + 1.1 + gazeY, 1.05, 0, Math.PI * 2);
        ctx.arc(6.5 + gazeX, headY + 1.0 + gazeY, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 6. Physical Hand-Held Carved Bone & Silk Greatbow (always visible, dynamically aims & flexes!)
  if (!isGhost && !isResting) {
    let localAimAngle = 0;
    if (aimDir === 'up') localAimAngle = -Math.PI * 0.48;
    else if (aimDir === 'down') localAimAngle = Math.PI * 0.46;
    else localAimAngle = 0;

    const drawPull = bowRecoil > 0 ? Math.min(1, bowRecoil / 0.14) : 0;
    const bowY = -18 + focusHunch + walkBob;

    ctx.save();
    ctx.translate(4, bowY);
    ctx.rotate(localAimAngle);

    // Reaching void bow-arm gripping the riser
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(-4, 1);
    ctx.lineTo(10, 0);
    ctx.stroke();

    // Taut luminous silk bowstring (flexes taut back when shooting!)
    const stringPullX = 6 - drawPull * 11;
    ctx.strokeStyle = isPureBow
      ? 'rgba(255, 240, 176, 0.92)'
      : isSharpenedBow
        ? 'rgba(182, 232, 255, 0.92)'
        : 'rgba(232, 244, 255, 0.78)';
    ctx.lineWidth = drawPull > 0.1 ? 1.7 : 1.15;
    ctx.beginPath();
    ctx.moveTo(6.5 - drawPull * 2.5, -18.5);
    ctx.lineTo(stringPullX, 0);
    ctx.lineTo(6.5 - drawPull * 2.5, 18.5);
    ctx.stroke();

    // Curved carved bone-and-chitin recurve Greatbow limbs
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(6.5 - drawPull * 2.5, -18.5);
    ctx.quadraticCurveTo(15.5, -9, 12, 0);
    ctx.quadraticCurveTo(15.5, 9, 6.5 - drawPull * 2.5, 18.5);
    ctx.stroke();

    const bowGrad = ctx.createLinearGradient(8, -19, 14, 19);
    if (isPureBow) {
      bowGrad.addColorStop(0, '#fff7d4');
      bowGrad.addColorStop(0.5, '#e8c468');
      bowGrad.addColorStop(1, '#fff7d4');
    } else if (isSharpenedBow) {
      bowGrad.addColorStop(0, '#f4fbff');
      bowGrad.addColorStop(0.5, '#99c9f0');
      bowGrad.addColorStop(1, '#f4fbff');
    } else {
      bowGrad.addColorStop(0, '#eef4fa');
      bowGrad.addColorStop(0.5, '#b6c7d9');
      bowGrad.addColorStop(1, '#eef4fa');
    }
    ctx.strokeStyle = bowGrad;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(6.5 - drawPull * 2.5, -18.5);
    ctx.quadraticCurveTo(15.5, -9, 12, 0);
    ctx.quadraticCurveTo(15.5, 9, 6.5 - drawPull * 2.5, 18.5);
    ctx.stroke();

    // Crimson leather grip wrap at riser center
    ctx.fillStyle = '#8b2944';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 1.2;
    ctx.fillRect(10, -3.5, 4.2, 7);
    ctx.strokeRect(10, -3.5, 4.2, 7);

    // Nocked feathered arrow gleaming on the bowstring when drawn/firing!
    if (drawPull > 0.15) {
      ctx.strokeStyle = isPureBow ? '#fff3c4' : '#ffffff';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(stringPullX, 0);
      ctx.lineTo(25, 0);
      ctx.stroke();

      // Razor broadhead tip
      ctx.fillStyle = isPureBow ? '#f5d47a' : '#bfe4ff';
      ctx.beginPath();
      ctx.moveTo(29, 0);
      ctx.lineTo(22, -3.5);
      ctx.lineTo(23.5, 0);
      ctx.lineTo(22, 3.5);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Hand-inked Hollow Knight–inspired Soul Arcanist / Mage hero ("Maelis — Le Mage d'Âme"):
 * - Midnight-indigo & sapphire hooded Soul Sanctum scholar mantle with gilded bronze filigree
 * - Spiral-crescent horned porcelain mask with luminous pale-cyan eye glints
 * - Levitating carved-bone & sapphire Soul Staff catalyst orbiting & tilting cleanly in 4 aim directions
 * - Arcane rune halo flaring brightly during spell casts & arcane bolt discharges
 */
export function drawHandInkedMageBody(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  facing: 1 | -1,
  scaleX: number,
  scaleY: number,
  runDist: number,
  vx: number,
  vy: number,
  grounded: boolean,
  wallSlideDir: -1 | 0 | 1,
  dashing: boolean,
  focusing: boolean,
  resting: boolean,
  blinking: boolean,
  time: number,
  ghost: boolean,
  playerRef?: PlayerState
): void {
  const speed = Math.abs(vx);
  const running = grounded && speed > 22 && !dashing && !resting;
  const runNorm = Math.min(1, speed / 290);
  const phase = runDist * 0.145;
  const strideSin = running ? Math.sin(phase) : 0;
  const strideCos = running ? Math.cos(phase) : 0;
  const hoverFloat = resting ? 0 : Math.sin(time * 3.8) * (running ? 1.4 : 2.6);
  const runBob = running ? -Math.abs(strideSin) * 1.8 * runNorm : 0;
  const idleBreath = !running && grounded && !resting ? Math.sin(time * 2.6) * 0.9 : 0;
  const bodyLift = runBob + idleBreath + hoverFloat;

  const isPureStaff = (playerRef?.nailDamage ?? 10) >= 24;
  const isUpgradedStaff = (playerRef?.nailDamage ?? 10) > 10;
  const castRecoil = Math.max(0, playerRef?.bowRecoilTimer ?? 0);
  const castFlare = Math.min(1, castRecoil / 0.18);
  const aimDir = playerRef?.bowAimDir ?? (facing === 1 ? 'right' : 'left');

  let lean = 0;
  if (dashing) lean = 0.28;
  else if (wallSlideDir !== 0 && !grounded) lean = -0.1;
  else if (running) lean = 0.12 * runNorm;
  else if (!grounded) lean = Math.max(-0.14, Math.min(0.16, vy * 0.00024));
  else if (focusing) lean = -0.05;

  const ink = ghost ? '#6bb8f0' : '#050811';

  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(facing * scaleX, scaleY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Subtle arcane ground hover shadow
  if (!ghost && grounded && !resting) {
    ctx.fillStyle = 'rgba(2, 5, 14, 0.44)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 13, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(lean);

  // 1. Subtle rotating arcane rune ring behind shoulders when focusing or casting
  if (!ghost && (focusing || castFlare > 0.05 || dashing)) {
    const ringAlpha = focusing ? 0.62 : Math.max(castFlare * 0.72, dashing ? 0.48 : 0);
    ctx.save();
    ctx.translate(-2, -26 + bodyLift);
    ctx.rotate(time * 2.6);
    ctx.strokeStyle = isPureStaff
      ? `rgba(248, 224, 152, ${ringAlpha})`
      : `rgba(128, 214, 255, ${ringAlpha})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 18 + castFlare * 4, 0, Math.PI * 2);
    ctx.stroke();
    // 4 etched arcane compass points
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 21);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Slender dark scholar boots / drifting robe feet beneath hem
  const backLegSwing = running ? -strideSin * 4.5 : !grounded ? 2.5 : 0;
  const frontLegSwing = running ? strideSin * 4.5 : !grounded ? -2.2 : 0;
  ctx.fillStyle = ghost ? '#2a588a' : '#080c17';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(-3 + backLegSwing * 0.5, -3 + bodyLift * 0.3, 3.2, 4.4, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(3 + frontLegSwing * 0.5, -3 + bodyLift * 0.3, 3.2, 4.4, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3. Layered midnight-indigo Soul Sanctum Scholar Robes & gilded hem
  const robeGrad = ctx.createLinearGradient(-13, -29 + bodyLift, 12, -2 + bodyLift);
  if (ghost) {
    robeGrad.addColorStop(0, '#5ea8e8');
    robeGrad.addColorStop(1, '#264d80');
  } else {
    robeGrad.addColorStop(0, '#2a3c78');
    robeGrad.addColorStop(0.55, '#19244d');
    robeGrad.addColorStop(1, '#0e142e');
  }
  ctx.fillStyle = robeGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-10, -27 + bodyLift);
  ctx.bezierCurveTo(-15, -18 + bodyLift, -14 - strideCos * 1.4, -7 + bodyLift, -12, -3 + bodyLift);
  ctx.lineTo(-5, -6 + bodyLift);
  ctx.lineTo(0, -2 + bodyLift);
  ctx.lineTo(6, -6 + bodyLift);
  ctx.lineTo(12, -3 + bodyLift);
  ctx.bezierCurveTo(13, -10 + bodyLift, 11, -20 + bodyLift, 9, -27 + bodyLift);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gilded bronze arcane sash & robe pleat lines
  if (!ghost) {
    ctx.strokeStyle = isPureStaff ? '#f0cf7b' : '#9c8657';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(-9, -9 + bodyLift);
    ctx.quadraticCurveTo(0, -11.5 + bodyLift, 9, -9 + bodyLift);
    ctx.stroke();

    // Central scholar stole ribbon with glowing cyan diamond clasp
    ctx.fillStyle = '#121a38';
    ctx.strokeStyle = '#050811';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2.5, -24 + bodyLift);
    ctx.lineTo(2.5, -24 + bodyLift);
    ctx.lineTo(3.8, -8 + bodyLift);
    ctx.lineTo(0, -4.5 + bodyLift);
    ctx.lineTo(-3.8, -8 + bodyLift);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isPureStaff ? '#ffe49e' : '#7fd8ff';
    ctx.beginPath();
    ctx.moveTo(0, -23.5 + bodyLift);
    ctx.lineTo(3.2, -20 + bodyLift);
    ctx.lineTo(0, -16.5 + bodyLift);
    ctx.lineTo(-3.2, -20 + bodyLift);
    ctx.closePath();
    ctx.fill();
  }

  // Draped scholar mantle shoulders
  ctx.fillStyle = ghost ? '#68b2ee' : '#32488a';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-12, -25 + bodyLift);
  ctx.quadraticCurveTo(-8, -31 + bodyLift, 0, -29 + bodyLift);
  ctx.quadraticCurveTo(9, -31 + bodyLift, 12, -25 + bodyLift);
  ctx.quadraticCurveTo(5, -21 + bodyLift, 0, -22 + bodyLift);
  ctx.quadraticCurveTo(-5, -21 + bodyLift, -12, -25 + bodyLift);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 4. Pointed Snail-Shaman / Soul-Sanctum Arcane Hood & Crescent-Horned Ivory Mask
  const headY = -36 + bodyLift;
  ctx.save();
  ctx.translate(0, headY);
  const headTilt = resting ? 0.14 : focusing ? -0.1 : running ? 0.05 * runNorm : 0;
  ctx.rotate(headTilt);

  // Flowing dark-indigo pointed scholar cowl/hood framing the mask
  const hoodGrad = ctx.createLinearGradient(-15, -18, 13, 12);
  if (ghost) {
    hoodGrad.addColorStop(0, '#6dbaf5');
    hoodGrad.addColorStop(1, '#2a568a');
  } else {
    hoodGrad.addColorStop(0, '#3a5096');
    hoodGrad.addColorStop(0.5, '#202e5e');
    hoodGrad.addColorStop(1, '#101733');
  }
  ctx.fillStyle = hoodGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-14, 7);
  ctx.bezierCurveTo(-18, -3, -15, -15, -4, -20);
  ctx.quadraticCurveTo(-11, -24, -14, -17); // swept pointed wizard cowl tail
  ctx.bezierCurveTo(-6, -24, 6, -21, 13, -10);
  ctx.bezierCurveTo(16, -2, 14, 6, 10, 10);
  ctx.quadraticCurveTo(0, 13, -14, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ornate crescent-horned porcelain mask nestled inside the hood
  const maskGrad = ctx.createLinearGradient(-10, -14, 11, 10);
  if (ghost) {
    maskGrad.addColorStop(0, '#dff4ff');
    maskGrad.addColorStop(1, '#82c8f5');
  } else {
    maskGrad.addColorStop(0, '#ffffff');
    maskGrad.addColorStop(0.68, '#e3eef9');
    maskGrad.addColorStop(1, '#b6cae0');
  }
  ctx.fillStyle = maskGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.05;
  ctx.beginPath();
  // Left curled crescent horn
  ctx.moveTo(-7, -7);
  ctx.bezierCurveTo(-13, -14, -12, -23, -5, -23);
  ctx.bezierCurveTo(-6, -17, -4, -13, 0, -12);
  // Right curled crescent horn
  ctx.bezierCurveTo(4, -13, 6, -17, 5, -23);
  ctx.bezierCurveTo(12, -23, 13, -14, 7, -7);
  // Smooth oval arcanist faceplate
  ctx.bezierCurveTo(11.5, -1, 10.5, 8.5, 1.5, 11);
  ctx.quadraticCurveTo(-8.5, 10, -10.5, 1);
  ctx.quadraticCurveTo(-10.5, -4, -7, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gilded Soul Sanctum forehead rune glyph
  if (!ghost) {
    ctx.strokeStyle = isPureStaff ? '#e3b859' : '#65a8de';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(1.5, -10.5);
    ctx.lineTo(1.5, -5.5);
    ctx.moveTo(-0.8, -8);
    ctx.lineTo(3.8, -8);
    ctx.stroke();
  }

  // Hollow void eye sockets with luminous cyan arcane glints
  if (!blinking && !resting) {
    ctx.fillStyle = ghost ? '#153a61' : '#050811';
    ctx.beginPath();
    ctx.ellipse(-2.8, 0.8, 2.8, 4.1, 0.14, 0, Math.PI * 2);
    ctx.ellipse(5.8, 0.8, 2.8, 4.1, -0.14, 0, Math.PI * 2);
    ctx.fill();

    if (!ghost) {
      const glintAlpha = 0.65 + castFlare * 0.35 + Math.sin(time * 4.5) * 0.12;
      ctx.fillStyle = isPureStaff
        ? `rgba(255, 232, 158, ${glintAlpha})`
        : `rgba(138, 224, 255, ${glintAlpha})`;
      ctx.beginPath();
      ctx.arc(-2.5, 0.4, 1.15 + castFlare * 0.45, 0, Math.PI * 2);
      ctx.arc(6.1, 0.4, 1.15 + castFlare * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#050811';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-5.5, 1.2);
    ctx.lineTo(-0.3, 1.2);
    ctx.moveTo(3.0, 1.2);
    ctx.lineTo(8.2, 1.2);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Levitating Carved-Bone & Sapphire Soul Staff ("Bâton d'Âme") aiming dynamically in 4 directions!
  if (!resting) {
    let staffAngle = -0.12;
    if (aimDir === 'up') staffAngle = -Math.PI * 0.5;
    else if (aimDir === 'down') staffAngle = Math.PI * 0.5;

    const orbBob = Math.sin(time * 4.6) * 2.2;
    ctx.save();
    ctx.translate(12, -23 + bodyLift + orbBob * 0.5);
    ctx.rotate(staffAngle);
    const thrust = castFlare * 5.5;

    // Carved dark-iron & silver staff shaft
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-12 + thrust, 0);
    ctx.lineTo(13 + thrust, 0);
    ctx.stroke();

    ctx.strokeStyle = isPureStaff ? '#f0cf7b' : isUpgradedStaff ? '#a9d6ff' : '#8ea7c4';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-11 + thrust, 0);
    ctx.lineTo(12 + thrust, 0);
    ctx.stroke();

    // Twin crescent bone prongs cradling the floating Soul Crystal at the staff tip
    ctx.strokeStyle = ghost ? '#bfe6ff' : '#e6f1fb';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(10 + thrust, -2);
    ctx.quadraticCurveTo(16 + thrust, -8.5, 22 + thrust, -5);
    ctx.moveTo(10 + thrust, 2);
    ctx.quadraticCurveTo(16 + thrust, 8.5, 22 + thrust, 5);
    ctx.stroke();

    // Faceted levitating Sapphire-Soul Crystal diamond at tip
    const crystalScale = 1 + castFlare * 0.42;
    ctx.save();
    ctx.translate(19.5 + thrust, 0);
    ctx.scale(crystalScale, crystalScale);
    if (!ghost) {
      ctx.fillStyle = isPureStaff
        ? `rgba(255, 232, 160, ${0.28 + castFlare * 0.42})`
        : `rgba(118, 212, 255, ${0.32 + castFlare * 0.45})`;
      ctx.beginPath();
      ctx.arc(0, 0, 7.5 + castFlare * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = isPureStaff ? '#fff2c2' : '#d6f4ff';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(5.6, 0);
    ctx.lineTo(0, -3.6);
    ctx.lineTo(-4.8, 0);
    ctx.lineTo(0, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Hand-inked gothic illustrations for all 4 Hallownest NPCs:
 * Sly (with detailed Dirtmouth lantern stall & Greatnail), Elderbug, Quirrel (with Monomon's mask), and Relic Seeker Lemm.
 */
export function drawHandInkedNpcs(
  ctx: CanvasRenderingContext2D,
  npcs: NpcEntity[],
  time: number,
  camX: number,
  viewW: number,
  drawWarmGlow: (x: number, y: number, r: number, a: number) => void,
  drawWhiteGlow: (x: number, y: number, r: number, a: number) => void
): void {
  for (let i = 0; i < npcs.length; i++) {
    const n = npcs[i];
    if (n.x < camX - 180 || n.x > camX + viewW + 180) continue;
    const bob = Math.sin(time * 2.1 + i * 1.4) * 1.1;

    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (n.id === 'npc_sly') {
      drawSlyAndStall(ctx, n.facing, bob, time, drawWarmGlow);
    } else if (n.id === 'npc_elderbug') {
      drawElderbug(ctx, n.facing, bob, time);
    } else if (n.id === 'npc_lemm') {
      drawLemm(ctx, n.facing, bob, time, drawWhiteGlow);
    } else {
      drawQuirrel(ctx, n.facing, bob, time);
    }

    ctx.restore();
  }
}

function drawSlyAndStall(
  ctx: CanvasRenderingContext2D,
  facing: 1 | -1,
  bob: number,
  time: number,
  drawWarmGlow: (x: number, y: number, r: number, a: number) => void
): void {
  drawContactShadow(ctx, 0, 2, 54, 7.5, 0.5);

  // Back recessed dark-oak stall interior
  const stallGrad = ctx.createLinearGradient(0, -76, 0, 0);
  stallGrad.addColorStop(0, '#141925');
  stallGrad.addColorStop(1, '#0a0d15');
  ctx.fillStyle = stallGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-42, 0);
  ctx.lineTo(-42, -70);
  ctx.lineTo(42, -70);
  ctx.lineTo(42, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal weathered timber plank seams inside stall
  ctx.strokeStyle = 'rgba(72, 90, 118, 0.35)';
  ctx.lineWidth = 1.2;
  for (let py = -58; py <= -16; py += 12) {
    ctx.beginPath();
    ctx.moveTo(-40, py);
    ctx.lineTo(40, py);
    ctx.stroke();
  }

  // Sly's legendary oversized Greatnail leaning gleaming behind counter!
  ctx.save();
  ctx.translate(22, -4);
  ctx.rotate(-0.24);
  const gBlade = ctx.createLinearGradient(-5, -62, 6, -62);
  gBlade.addColorStop(0, '#d8e7f6');
  gBlade.addColorStop(0.5, '#9ab2ce');
  gBlade.addColorStop(1, '#4b5f7a');
  ctx.fillStyle = gBlade;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-5.5, -14);
  ctx.lineTo(-4.2, -56);
  ctx.lineTo(0, -68);
  ctx.lineTo(4.2, -56);
  ctx.lineTo(5.5, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Greatnail fuller & crossguard
  ctx.strokeStyle = 'rgba(242, 249, 255, 0.72)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(0, -58);
  ctx.stroke();
  ctx.fillStyle = '#5c6e89';
  ctx.fillRect(-10, -16, 20, 4.5);
  ctx.strokeRect(-10, -16, 20, 4.5);
  ctx.fillStyle = '#2d3748';
  ctx.fillRect(-2.5, -11.5, 5, 11.5);
  ctx.strokeRect(-2.5, -11.5, 5, 11.5);
  ctx.restore();

  // Hanging glass relic charms & baubles under the eave
  const sway = Math.sin(time * 2.2) * 1.4;
  ctx.strokeStyle = '#607492';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-26, -68);
  ctx.lineTo(-26 + sway, -54);
  ctx.moveTo(-14, -68);
  ctx.lineTo(-14 + sway * 0.7, -58);
  ctx.stroke();
  ctx.fillStyle = '#9dd4f7';
  ctx.beginPath();
  ctx.arc(-26 + sway, -51, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c474';
  ctx.beginPath();
  ctx.arc(-14 + sway * 0.7, -55.5, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Carved timber pillars flanking the stall
  ctx.fillStyle = '#242f42';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2;
  ctx.fillRect(-44, -72, 8, 72);
  ctx.strokeRect(-44, -72, 8, 72);
  ctx.fillRect(36, -72, 8, 72);
  ctx.strokeRect(36, -72, 8, 72);

  // Ornate gothic gabled scalloped shingle awning + wrought-iron finial
  const roofGrad = ctx.createLinearGradient(0, -96, 0, -64);
  roofGrad.addColorStop(0, '#445875');
  roofGrad.addColorStop(0.6, '#2a374c');
  roofGrad.addColorStop(1, '#182130');
  ctx.fillStyle = roofGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-52, -66);
  ctx.quadraticCurveTo(-32, -84, 0, -92);
  ctx.quadraticCurveTo(32, -84, 52, -66);
  ctx.lineTo(44, -64);
  ctx.quadraticCurveTo(22, -70, 0, -66);
  ctx.quadraticCurveTo(-22, -70, -44, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shingle highlight arcs & wrought-iron top spire
  ctx.strokeStyle = 'rgba(154, 184, 218, 0.42)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-40, -71);
  ctx.quadraticCurveTo(0, -86, 40, -71);
  ctx.stroke();
  ctx.strokeStyle = '#6c82a3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -92);
  ctx.lineTo(0, -104);
  ctx.moveTo(-5, -98);
  ctx.lineTo(5, -98);
  ctx.stroke();

  // Hanging warm flickering Dirtmouth lantern on scrolled iron arm
  const lanX = -49 + Math.sin(time * 2.5) * 1.4;
  const lanY = -50;
  ctx.strokeStyle = '#536782';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-42, -64);
  ctx.quadraticCurveTo(-51, -64, lanX, -57);
  ctx.stroke();
  drawWarmGlow(lanX, lanY, 44, 0.52 + Math.sin(time * 5.2) * 0.08);
  ctx.fillStyle = '#ffe59c';
  ctx.strokeStyle = '#18202c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(lanX - 4.5, lanY - 5, 9, 11, 3);
  ctx.fill();
  ctx.stroke();

  // Sly himself — diminutive hunched Nailmaster merchant behind/in front of counter!
  ctx.save();
  ctx.translate(-4, 0);
  ctx.scale(facing, 1);

  // Layered folded merchant cloak
  const slyCloak = ctx.createLinearGradient(-12, -22, 12, 0);
  slyCloak.addColorStop(0, '#3e516e');
  slyCloak.addColorStop(0.55, '#243146');
  slyCloak.addColorStop(1, '#121a28');
  ctx.fillStyle = slyCloak;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-10, -20 + bob);
  ctx.quadraticCurveTo(0, -23 + bob, 10, -20 + bob);
  ctx.quadraticCurveTo(14, -9 + bob * 0.4, 13, 0);
  ctx.lineTo(4, -2);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-13, 0);
  ctx.quadraticCurveTo(-14, -9 + bob * 0.4, -10, -20 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cloak fold pleats + folded merchant collar
  ctx.strokeStyle = 'rgba(134, 166, 204, 0.45)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-8, -17 + bob);
  ctx.quadraticCurveTo(0, -12 + bob, 8, -17 + bob);
  ctx.stroke();

  // Tiny curved bug antennae behind mask
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-5, -34 + bob);
  ctx.quadraticCurveTo(-12, -43 + bob, -15, -40 + bob);
  ctx.moveTo(4, -34 + bob);
  ctx.quadraticCurveTo(10, -43 + bob, 14, -39 + bob);
  ctx.stroke();

  // Iconic huge pale sculpted Sly bug mask with cheek flare & 3D porcelain shading
  const slyHead = ctx.createRadialGradient(2, -31 + bob, 2, 0, -27 + bob, 15);
  slyHead.addColorStop(0, '#ffffff');
  slyHead.addColorStop(0.62, '#eaf2fa');
  slyHead.addColorStop(1, '#b7c7dc');
  ctx.fillStyle = slyHead;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-11.5, -28 + bob);
  ctx.bezierCurveTo(-13, -38 + bob, -5, -40 + bob, 0, -39.5 + bob);
  ctx.bezierCurveTo(6, -40 + bob, 14, -37 + bob, 12.5, -27 + bob);
  ctx.bezierCurveTo(12, -20 + bob, 5, -18 + bob, 0, -18.5 + bob);
  ctx.bezierCurveTo(-6, -18 + bob, -11.5, -21 + bob, -11.5, -28 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Huge expressive hollow obsidian Sly eyes
  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.ellipse(-2.5, -27.5 + bob, 3.6, 5.2, -0.08, 0, Math.PI * 2);
  ctx.ellipse(6.2, -27.5 + bob, 3.6, 5.2, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Tiny clasped merchant paws
  ctx.fillStyle = '#060911';
  ctx.beginPath();
  ctx.ellipse(4, -12 + bob, 3.5, 2.2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Front low carved wooden counter ledge with tiny shimmering Geo coins
  ctx.fillStyle = '#2c394d';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-36, -12, 72, 12, 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(154, 184, 218, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-34, -10);
  ctx.lineTo(34, -10);
  ctx.stroke();

  // Tiny glinting Geo pile on counter corner
  ctx.fillStyle = '#d4e9ff';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(20, -14, 2.4, 0, Math.PI * 2);
  ctx.arc(24, -13.5, 2.1, 0, Math.PI * 2);
  ctx.arc(22, -16.2, 2.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawElderbug(
  ctx: CanvasRenderingContext2D,
  facing: 1 | -1,
  bob: number,
  time: number
): void {
  drawContactShadow(ctx, 0, 2, 21, 5, 0.48);
  ctx.scale(facing, 1);

  // Grounded void feet
  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.ellipse(-5, -1.5, 4.2, 2.4, 0, 0, Math.PI * 2);
  ctx.ellipse(6, -1.5, 4.2, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tall dignified pleated dark charcoal cloak with layered vertical folds
  const cloakGrad = ctx.createLinearGradient(-16, -42, 18, 0);
  cloakGrad.addColorStop(0, '#3a4b66');
  cloakGrad.addColorStop(0.5, '#222e42');
  cloakGrad.addColorStop(1, '#111824');
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-13, -41 + bob);
  ctx.quadraticCurveTo(0, -45 + bob, 14, -41 + bob);
  ctx.bezierCurveTo(20, -25, 21, -10, 19, -2);
  ctx.lineTo(10, -4.5);
  ctx.lineTo(3, -1.5);
  ctx.lineTo(-5, -4.5);
  ctx.lineTo(-12, -1.5);
  ctx.lineTo(-20, -2.5);
  ctx.bezierCurveTo(-20, -14, -18, -28, -13, -41 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hand-inked deep cloak pleats & moonlight leading fold
  ctx.strokeStyle = 'rgba(8, 12, 22, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -34 + bob);
  ctx.quadraticCurveTo(-9, -18, -11, -3);
  ctx.moveTo(4, -34 + bob);
  ctx.quadraticCurveTo(7, -18, 9, -4);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(156, 186, 220, 0.36)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(13, -38 + bob);
  ctx.quadraticCurveTo(18, -22, 17, -4);
  ctx.stroke();

  // Draped pale silver-grey elder traveler's collar scarf with gently fluttering tail
  const scarfWave = Math.sin(time * 2.4) * 1.8;
  const scarfGrad = ctx.createLinearGradient(-15, -42 + bob, 15, -28 + bob);
  scarfGrad.addColorStop(0, '#c8d6e6');
  scarfGrad.addColorStop(1, '#788ca6');
  ctx.fillStyle = scarfGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2;
  // Trailing scarf ribbon behind shoulder
  ctx.beginPath();
  ctx.moveTo(-12, -37 + bob);
  ctx.quadraticCurveTo(-22, -26 + bob + scarfWave, -19 + scarfWave, -12);
  ctx.lineTo(-12 + scarfWave * 0.6, -15);
  ctx.quadraticCurveTo(-14, -26 + bob, -8, -34 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front pleated collar wrap
  ctx.beginPath();
  ctx.moveTo(-15, -40 + bob);
  ctx.quadraticCurveTo(0, -32 + bob, 15, -39 + bob);
  ctx.quadraticCurveTo(16, -30 + bob, 8, -27 + bob);
  ctx.quadraticCurveTo(0, -24 + bob, -10, -28 + bob);
  ctx.quadraticCurveTo(-16, -32 + bob, -15, -40 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Swept ridged elder beetle horns (back horn + front horn)
  const drawHorn = (ox: number, oy: number, cx1: number, cy1: number, tx: number, ty: number, w: number) => {
    ctx.fillStyle = '#dde7f2';
    ctx.strokeStyle = '#05080f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox - w, oy);
    ctx.quadraticCurveTo(cx1 - w * 0.7, cy1, tx, ty);
    ctx.quadraticCurveTo(cx1 + w * 0.8, cy1 + 3, ox + w, oy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  drawHorn(-4, -61 + bob, -18, -72 + bob, -12, -83 + bob, 3.6);
  drawHorn(5, -61 + bob, -6, -73 + bob, 3, -81 + bob, 3.4);

  // Sculpted weathered porcelain Elderbug mask with cheekbone contour
  const maskGrad = ctx.createRadialGradient(4, -56 + bob, 3, 1, -50 + bob, 18);
  maskGrad.addColorStop(0, '#ffffff');
  maskGrad.addColorStop(0.62, '#e6eff8');
  maskGrad.addColorStop(1, '#b0c2d8');
  ctx.fillStyle = maskGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-11, -54 + bob);
  ctx.bezierCurveTo(-12, -67 + bob, 12, -68 + bob, 15, -54 + bob);
  ctx.bezierCurveTo(16, -42 + bob, 9, -36 + bob, 2, -36 + bob);
  ctx.bezierCurveTo(-6, -36 + bob, -12, -43 + bob, -11, -54 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gentle tired brow lines & drooping melancholic obsidian eyes
  ctx.strokeStyle = 'rgba(104, 126, 152, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-1, -54.5 + bob);
  ctx.lineTo(6.5, -53 + bob);
  ctx.moveTo(9, -53 + bob);
  ctx.lineTo(13.5, -54.2 + bob);
  ctx.stroke();

  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.ellipse(3.6, -49 + bob, 2.7, 4.4, -0.16, 0, Math.PI * 2);
  ctx.ellipse(10.8, -49 + bob, 2.4, 4.0, 0.16, 0, Math.PI * 2);
  ctx.fill();

  // Gnarled carved darkwood walking staff with pale shell crook held in front
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(16, -46 + bob * 0.5);
  ctx.quadraticCurveTo(19, -22, 15, 0);
  ctx.stroke();
  ctx.strokeStyle = '#6c7c94';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Carved pale bone finial ring atop staff
  ctx.strokeStyle = '#dce8f5';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(17.5, -49 + bob * 0.5, 4.2, Math.PI * 0.4, Math.PI * 2.1);
  ctx.stroke();
}

function drawQuirrel(
  ctx: CanvasRenderingContext2D,
  facing: 1 | -1,
  bob: number,
  time: number
): void {
  drawContactShadow(ctx, 0, 2, 18, 4.5, 0.46);
  ctx.scale(facing, 1);

  // Quirrel's slender tapered Nail slung diagonally across his back
  ctx.save();
  ctx.translate(-2, -26 + bob);
  ctx.rotate(-0.68);
  ctx.fillStyle = '#d8e8f8';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-22, -2.2);
  ctx.lineTo(18, -1.6);
  ctx.lineTo(25, 0);
  ctx.lineTo(18, 1.6);
  ctx.lineTo(-22, 2.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Wrapped grip & guard
  ctx.fillStyle = '#8fa6c2';
  ctx.fillRect(-23, -5, 3.2, 10);
  ctx.strokeRect(-23, -5, 3.2, 10);
  ctx.fillStyle = '#38465a';
  ctx.fillRect(-29, -2, 6, 4);
  ctx.strokeRect(-29, -2, 6, 4);
  ctx.restore();

  // Tapered dark traveler legs
  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.moveTo(-7, -14);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-5.5, 0);
  ctx.lineTo(-3.5, -14);
  ctx.moveTo(3.5, -14);
  ctx.lineTo(5.5, 0);
  ctx.lineTo(9, 0);
  ctx.lineTo(7, -14);
  ctx.closePath();
  ctx.fill();

  // Layered traveling scholar teal-slate poncho with pleated hem & cinched belt
  const ponchoGrad = ctx.createLinearGradient(-14, -36, 15, -4);
  ponchoGrad.addColorStop(0, '#496a8a');
  ponchoGrad.addColorStop(0.55, '#2b445e');
  ponchoGrad.addColorStop(1, '#162536');
  ctx.fillStyle = ponchoGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-11, -33 + bob);
  ctx.quadraticCurveTo(0, -36 + bob, 11, -33 + bob);
  ctx.quadraticCurveTo(17, -20, 16, -7);
  ctx.lineTo(8, -10);
  ctx.lineTo(0, -6);
  ctx.lineTo(-8, -10);
  ctx.lineTo(-16, -7);
  ctx.quadraticCurveTo(-17, -20, -11, -33 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cinched leather travel belt + brass buckle + poncho folds
  ctx.strokeStyle = '#141c28';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-13.5, -19 + bob * 0.5);
  ctx.quadraticCurveTo(0, -16 + bob * 0.5, 13.5, -19 + bob * 0.5);
  ctx.stroke();
  ctx.fillStyle = '#c8a664';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.2;
  ctx.fillRect(2, -20.5 + bob * 0.5, 5, 4.5);
  ctx.strokeRect(2, -20.5 + bob * 0.5, 5, 4.5);

  // Subtle moonlight highlight fold
  ctx.strokeStyle = 'rgba(164, 206, 238, 0.42)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(9, -30 + bob);
  ctx.quadraticCurveTo(14, -19, 13.5, -9);
  ctx.stroke();

  // Quirrel's sculpted friendly round porcelain bug head
  const headGrad = ctx.createRadialGradient(3, -44 + bob, 2, 0, -40 + bob, 14);
  headGrad.addColorStop(0, '#f4f8fd');
  headGrad.addColorStop(0.65, '#d5e1ee');
  headGrad.addColorStop(1, '#9fb2c9');
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0.5, -41 + bob, 11.5, 11.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm attentive dark bug eyes
  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.ellipse(3.6, -40.5 + bob, 2.3, 3.4, 0, 0, Math.PI * 2);
  ctx.ellipse(9.2, -40.5 + bob, 2.0, 3.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic Monomon the Teacher's three-eyed ceremonial mask perched atop Quirrel's crown!
  ctx.save();
  ctx.translate(-1.5, -54.5 + bob);
  ctx.rotate(-0.18 + Math.sin(time * 1.8) * 0.02);
  const monGrad = ctx.createRadialGradient(2, -4, 2, 0, 0, 15);
  monGrad.addColorStop(0, '#ffffff');
  monGrad.addColorStop(0.7, '#eaf2fb');
  monGrad.addColorStop(1, '#becfe3');
  ctx.fillStyle = monGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-13, 3);
  ctx.bezierCurveTo(-15, -7, -6, -12, 0, -11.5);
  ctx.bezierCurveTo(7, -12, 15, -6, 13, 3);
  ctx.quadraticCurveTo(0, 7.5, -13, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Monomon's signature three elongated dark mask eye sockets & delicate brow mark
  ctx.fillStyle = '#070b14';
  ctx.beginPath();
  ctx.ellipse(-5.2, -1.5, 1.8, 3.4, -0.18, 0, Math.PI * 2);
  ctx.ellipse(0, -3.0, 1.7, 3.6, 0, 0, Math.PI * 2);
  ctx.ellipse(5.2, -1.5, 1.8, 3.4, 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLemm(
  ctx: CanvasRenderingContext2D,
  facing: 1 | -1,
  bob: number,
  time: number,
  drawWhiteGlow: (x: number, y: number, r: number, a: number) => void
): void {
  drawContactShadow(ctx, 0, 2, 20, 5, 0.5);
  ctx.scale(facing, 1);

  // Tall aristocratic City of Tears rain-sheened scholar trench-coat
  const coatGrad = ctx.createLinearGradient(-15, -48, 16, 0);
  coatGrad.addColorStop(0, '#364d72');
  coatGrad.addColorStop(0.55, '#1d2c47');
  coatGrad.addColorStop(1, '#0e1729');
  ctx.fillStyle = coatGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-12, -46 + bob);
  ctx.quadraticCurveTo(0, -50 + bob, 13, -46 + bob);
  ctx.bezierCurveTo(18, -28, 19, -12, 17, 0);
  ctx.lineTo(4, -2);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-17, 0);
  ctx.bezierCurveTo(-18, -14, -17, -30, -12, -46 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Overlapping buttoned archivist shoulder capelet + vertical coat pleats
  ctx.fillStyle = '#293d5e';
  ctx.beginPath();
  ctx.moveTo(-13.5, -45 + bob);
  ctx.quadraticCurveTo(0, -49 + bob, 14, -45 + bob);
  ctx.lineTo(17, -28 + bob * 0.7);
  ctx.quadraticCurveTo(0, -23 + bob * 0.7, -16, -28 + bob * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 196, 240, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(12, -42 + bob);
  ctx.quadraticCurveTo(16, -22, 15, -3);
  ctx.stroke();

  // Rich shaded ochre-gold archivist scarf with rain-breeze fluttering tail
  const scarfFlutter = Math.sin(time * 3.1) * 2.2;
  const ochreGrad = ctx.createLinearGradient(-14, -44 + bob, 14, -32 + bob);
  ochreGrad.addColorStop(0, '#e3be76');
  ochreGrad.addColorStop(1, '#9c7838');
  ctx.fillStyle = ochreGrad;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.9;
  // Trailing scarf ribbon
  ctx.beginPath();
  ctx.moveTo(-11, -40 + bob);
  ctx.quadraticCurveTo(-22, -29 + bob + scarfFlutter, -21 + scarfFlutter, -15);
  ctx.lineTo(-14 + scarfFlutter * 0.6, -17);
  ctx.quadraticCurveTo(-14, -29 + bob, -7, -38 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Collar loop
  ctx.beginPath();
  ctx.moveTo(-13, -44 + bob);
  ctx.quadraticCurveTo(0, -35 + bob, 13.5, -43 + bob);
  ctx.quadraticCurveTo(13, -34 + bob, 0, -32 + bob);
  ctx.quadraticCurveTo(-13, -34 + bob, -13, -44 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Delicate curved twin archivist bug antennae
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-2, -70 + bob);
  ctx.quadraticCurveTo(-9, -81 + bob, -14, -77 + bob);
  ctx.moveTo(5, -70 + bob);
  ctx.quadraticCurveTo(11, -80 + bob, 15, -76 + bob);
  ctx.stroke();

  // Sculpted elongated aristocratic pale Lemm head
  const lemmHead = ctx.createRadialGradient(4, -63 + bob, 2, 1, -58 + bob, 17);
  lemmHead.addColorStop(0, '#ffffff');
  lemmHead.addColorStop(0.65, '#e6f0fa');
  lemmHead.addColorStop(1, '#b2c5dc');
  ctx.fillStyle = lemmHead;
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8.5, -60 + bob);
  ctx.bezierCurveTo(-10, -73 + bob, 11, -74 + bob, 12.5, -60 + bob);
  ctx.bezierCurveTo(13, -48 + bob, 7.5, -42 + bob, 2, -42 + bob);
  ctx.bezierCurveTo(-4, -42 + bob, -9, -49 + bob, -8.5, -60 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark eyes behind gleaming brass pince-nez spectacles!
  ctx.fillStyle = '#05080f';
  ctx.beginPath();
  ctx.arc(4.2, -57 + bob, 2.0, 0, Math.PI * 2);
  ctx.arc(10.8, -57 + bob, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Translucent cyan rain-glinting spectacle lenses + brass rims
  ctx.fillStyle = 'rgba(154, 218, 255, 0.32)';
  ctx.strokeStyle = '#dfb966';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.arc(4.2, -57 + bob, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(11.0, -57 + bob, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(7.5, -57.5 + bob);
  ctx.lineTo(8.1, -57.5 + bob);
  ctx.stroke();

  // Hallownest Chronicle tome + softly glowing pale Relic Seal held in hand
  drawWhiteGlow(17, -26 + bob * 0.6, 20, 0.34);
  ctx.fillStyle = '#3d2a2e';
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(10, -32 + bob * 0.6, 13, 15, 2);
  ctx.fill();
  ctx.stroke();
  // Gilded book emblem & glowing pale seal
  ctx.strokeStyle = '#e5c172';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(12.5, -29.5 + bob * 0.6, 8, 10);
  ctx.fillStyle = '#d4f0ff';
  ctx.beginPath();
  ctx.arc(16.5, -24.5 + bob * 0.6, 2.0, 0, Math.PI * 2);
  ctx.fill();
}

// Original canvas art: the lantern-domed survey ship, painted planets, seeded starfields.

import { PALETTE } from './config.js';
import { planetKindOf } from './galaxy.js';
import { streamFor } from './random.js';

const fieldCache = new Map();

export function starfield(seed, w, h, count = 260) {
  const key = `${seed}:${w}x${h}:${count}`;
  if (fieldCache.has(key)) return fieldCache.get(key);
  const rng = streamFor(seed, 'starfield');
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: rng.range(0, w), y: rng.range(0, h), r: rng.range(0.5, 1.9), tw: rng.range(0, Math.PI * 2), layer: rng.int(0, 2) });
  }
  const nebulae = [];
  const hues = ['rgba(90,60,180,', 'rgba(30,110,180,', 'rgba(180,70,120,', 'rgba(40,160,140,', 'rgba(200,140,50,'];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({ x: rng.range(0, w), y: rng.range(0, h), r: rng.range(90, 240), hue: hues[i % hues.length] });
  }
  const field = { stars, nebulae };
  fieldCache.set(key, field);
  return field;
}

export function drawSpaceBackdrop(ctx, seed, x, y, w, h, t) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#070b18');
  grad.addColorStop(0.55, '#0a1024');
  grad.addColorStop(1, '#05070f');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  const field = starfield(seed, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (const nebula of field.nebulae) {
    const g = ctx.createRadialGradient(x + nebula.x, y + nebula.y, 0, x + nebula.x, y + nebula.y, nebula.r);
    g.addColorStop(0, `${nebula.hue}0.20)`);
    g.addColorStop(1, `${nebula.hue}0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x + nebula.x - nebula.r, y + nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
  }
  for (const star of field.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(t * (1 + star.layer * 0.4) + star.tw);
    ctx.globalAlpha = (0.35 + star.layer * 0.25) * twinkle;
    ctx.fillStyle = star.layer === 2 ? '#cfe8ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(x + star.x, y + star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawJumpWake(ctx, x, y, angle, t, strength = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const wake = ctx.createLinearGradient(-14, 0, -150 * strength, 0);
  wake.addColorStop(0, 'rgba(150,235,255,0.85)');
  wake.addColorStop(0.35, 'rgba(84,190,255,0.4)');
  wake.addColorStop(1, 'rgba(84,120,255,0)');
  ctx.fillStyle = wake;
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.lineTo(-150 * strength, 0);
  ctx.lineTo(-14, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,240,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const phase = (t * 0.9 + i / 3) % 1;
    ctx.globalAlpha = (1 - phase) * 0.6;
    ctx.beginPath();
    ctx.ellipse(-20 - phase * 90 * strength, 0, 8 + phase * 16, 5 + phase * 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawBeaconGlow(ctx, x, y, t) {
  const pulse = 1 + Math.sin(t * 1.8) * 0.12;
  const g = ctx.createRadialGradient(x, y, 0, x, y, 74 * pulse);
  g.addColorStop(0, 'rgba(200,160,255,0.75)');
  g.addColorStop(0.35, 'rgba(150,90,255,0.35)');
  g.addColorStop(1, 'rgba(120,60,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 80, y - 80, 160, 160);
  ctx.strokeStyle = 'rgba(216,190,255,0.8)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + t * 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
    ctx.lineTo(x + Math.cos(a) * 30 * pulse, y + Math.sin(a) * 30 * pulse);
    ctx.stroke();
  }
}

export function drawShip(ctx, x, y, angle, scale, t, thrust = 0.6) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  const flame = (12 + Math.sin(t * 22) * 4 + thrust * 22) * (0.6 + thrust);
  const flameGrad = ctx.createLinearGradient(-16, 0, -16 - flame, 0);
  flameGrad.addColorStop(0, 'rgba(140,230,255,0.95)');
  flameGrad.addColorStop(0.5, 'rgba(84,180,255,0.55)');
  flameGrad.addColorStop(1, 'rgba(84,120,255,0)');
  ctx.fillStyle = flameGrad;
  ctx.beginPath();
  ctx.moveTo(-14, -3.5);
  ctx.lineTo(-16 - flame, 0);
  ctx.lineTo(-14, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8fb6d8';
  ctx.beginPath();
  ctx.moveTo(-6, -3);
  ctx.lineTo(-16, -13);
  ctx.lineTo(-19, -4);
  ctx.lineTo(-12, -1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, 3);
  ctx.lineTo(-16, 13);
  ctx.lineTo(-19, 4);
  ctx.lineTo(-12, 1);
  ctx.closePath();
  ctx.fill();
  const hullGrad = ctx.createLinearGradient(0, -7, 0, 7);
  hullGrad.addColorStop(0, '#e8f2ff');
  hullGrad.addColorStop(0.5, '#b9d2ea');
  hullGrad.addColorStop(1, '#6f8fb4');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(10, -5.5);
  ctx.lineTo(-8, -6.5);
  ctx.lineTo(-16, -3);
  ctx.lineTo(-16, 3);
  ctx.lineTo(-8, 6.5);
  ctx.lineTo(10, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#33506e';
  ctx.lineWidth = 1;
  ctx.stroke();
  const domeGrad = ctx.createRadialGradient(6, -2, 1, 6, 0, 7);
  domeGrad.addColorStop(0, '#fff6c8');
  domeGrad.addColorStop(0.6, '#ffc94d');
  domeGrad.addColorStop(1, '#c8841a');
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(6, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5210';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,220,120,0.35)';
  ctx.beginPath();
  ctx.arc(6, 0, 10 + Math.sin(t * 3) * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5c5c';
  ctx.beginPath();
  ctx.arc(-17, -11, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5cf28a';
  ctx.beginPath();
  ctx.arc(-17, 11, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlanet(ctx, planet, x, y, t, scale = 1) {
  const kind = planetKindOf(planet);
  const r = planet.radius * scale;
  const rng = streamFor(planet.seed, `paint:${planet.id}`);
  ctx.save();
  const glow = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.9);
  glow.addColorStop(0, `${kind.sky}55`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(220,200,160,0.75)';
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.12, r * 1.55, r * 0.42, -0.25, Math.PI * 0.95, Math.PI * 1.95);
    ctx.stroke();
  }
  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r);
  body.addColorStop(0, kind.sky);
  body.addColorStop(0.55, kind.land);
  body.addColorStop(1, '#0a0f1c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.4;
  for (let i = 0; i < 7; i += 1) {
    const bandY = y - r + (i + rng.next() * 0.6) * (r * 0.3);
    ctx.fillStyle = i % 2 ? kind.accent : kind.land;
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(t * 0.05 + i) * 2, bandY, r * 1.05, r * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 10; i += 1) {
    const cx = x + rng.range(-r * 0.75, r * 0.75);
    const cy = y + rng.range(-r * 0.75, r * 0.75);
    const cr = rng.range(r * 0.06, r * 0.2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(cx, cy, cr, Math.PI * 1.05, Math.PI * 1.6);
    ctx.stroke();
  }
  if (planet.kind === 'glacial') {
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.82, r * 0.45, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (planet.kind === 'volcanic') {
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#ff9a3c';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      let px = x + rng.range(-r * 0.7, r * 0.7);
      let py = y + rng.range(-r * 0.7, r * 0.7);
      ctx.moveTo(px, py);
      for (let s = 0; s < 3; s += 1) {
        px += rng.range(-r * 0.3, r * 0.3);
        py += rng.range(-r * 0.2, r * 0.3);
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
  const shade = ctx.createLinearGradient(x - r, y, x + r, y);
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,4,10,0.55)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = `${kind.sky}aa`;
  ctx.lineWidth = Math.max(1.5, r * 0.05);
  ctx.beginPath();
  ctx.arc(x, y, r - 1, Math.PI * 0.85, Math.PI * 1.75);
  ctx.stroke();
  if (planet.ring) {
    ctx.strokeStyle = 'rgba(240,220,180,0.9)';
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.12, r * 1.55, r * 0.42, -0.25, Math.PI * 0.02, Math.PI * 0.98);
    ctx.stroke();
  }
  for (let m = 0; m < planet.moons; m += 1) {
    const ma = t * 0.25 * (m + 1) + planet.seed % 6 + m * 2.1;
    const mx = x + Math.cos(ma) * r * 1.8;
    const my = y + Math.sin(ma) * r * 0.75;
    ctx.fillStyle = '#c9d4e4';
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(2, r * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawStar(ctx, system, x, y, t, scale = 1) {
  const r = system.starRadius * scale;
  const pulse = 1 + Math.sin(t * 2 + system.id) * 0.06;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 4.2 * pulse);
  glow.addColorStop(0, `${system.starGlow}cc`);
  glow.addColorStop(0.35, `${system.starGlow}44`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 4.5, y - r * 4.5, r * 9, r * 9);
  const core = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r * pulse);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.5, system.starColor);
  core.addColorStop(1, system.starGlow);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `${system.starColor}88`;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + t * 0.15;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3);
    ctx.lineTo(x + Math.cos(a) * r * 2.1, y + Math.sin(a) * r * 2.1);
    ctx.stroke();
  }
}

export function drawShardIcon(ctx, x, y, size, t) {
  const bob = Math.sin(t * 2.4) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(t * 1.3) * 0.15);
  const g = ctx.createLinearGradient(0, -size, 0, size);
  g.addColorStop(0, '#e8fbff');
  g.addColorStop(0.5, PALETTE.cyan);
  g.addColorStop(1, '#2a7ad8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.55, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.55, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#dff8ff';
  ctx.stroke();
  ctx.restore();
}

export function drawStationIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = PALETTE.mint;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.lineTo(size, 0);
  ctx.moveTo(0, -size);
  ctx.lineTo(0, size);
  ctx.stroke();
  ctx.fillStyle = PALETTE.mint;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function spawnThrust(particles, x, y, angle, count = 2) {
  for (let i = 0; i < count; i += 1) {
    const spread = (Math.sin(particles.length * 12.9898) * 43758.5453) % 1;
    particles.push({
      x: x - Math.cos(angle) * 18,
      y: y - Math.sin(angle) * 18,
      vx: -Math.cos(angle) * (70 + Math.abs(spread) * 60),
      vy: -Math.sin(angle) * (70 + Math.abs(spread) * 60),
      life: 0.8,
      max: 0.8,
      color: '#7ad8ff',
      r: 3.4,
    });
  }
  if (particles.length > 400) particles.splice(0, particles.length - 400);
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.2, dt);
    p.vy *= Math.pow(0.2, dt);
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.85;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

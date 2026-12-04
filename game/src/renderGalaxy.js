// The galaxy chart: 46 systems on a nebula field, routes drawn between neighbours, the engine
// range ring around the Lantern, and the Far Beacon burning violet at the rim. Charted systems
// glow with names; the rest wait as dim promises, so the map itself shows the voyage so far.

import { FONT, MAP_RECT, PALETTE } from './config.js';
import { jumpCost } from './exploration.js';
import { clamp } from './random.js';
import { drawShip, drawSpaceBackdrop, drawStar, drawStationIcon, drawShardIcon, drawParticles, spawnThrust } from './renderArt.js';
import { engineRangeOf, selectedSystem } from './state.js';

export function galaxyToScreen(galaxy, gx, gy) {
  const pad = 34;
  return {
    x: MAP_RECT.x + pad + (gx / galaxy.width) * (MAP_RECT.w - pad * 2),
    y: MAP_RECT.y + pad + (gy / galaxy.height) * (MAP_RECT.h - pad * 2),
  };
}

export function screenToGalaxy(galaxy, sx, sy) {
  const pad = 34;
  return {
    x: ((sx - MAP_RECT.x - pad) / (MAP_RECT.w - pad * 2)) * galaxy.width,
    y: ((sy - MAP_RECT.y - pad) / (MAP_RECT.h - pad * 2)) * galaxy.height,
  };
}

export function pickSystem(state, sx, sy, maxScreenDist = 26) {
  let best = null;
  let bestDist = maxScreenDist;
  for (const system of state.galaxy.systems) {
    const p = galaxyToScreen(state.galaxy, system.x, system.y);
    const d = Math.hypot(p.x - sx, p.y - sy);
    if (d < bestDist) {
      bestDist = d;
      best = system;
    }
  }
  return best;
}

export function shipScreenPos(state, t) {
  const galaxy = state.galaxy;
  if (state.travel) {
    const from = galaxy.systems[state.travel.fromId];
    const to = galaxy.systems[state.travel.toId];
    const a = galaxyToScreen(galaxy, from.x, from.y);
    const b = galaxyToScreen(galaxy, to.x, to.y);
    const k = clamp(state.travel.t, 0, 1);
    const ease = k * k * (3 - 2 * k);
    return { x: a.x + (b.x - a.x) * ease, y: a.y + (b.y - a.y) * ease, angle: Math.atan2(b.y - a.y, b.x - a.x), travelling: true };
  }
  const current = galaxy.systems[state.ship.systemId];
  const p = galaxyToScreen(galaxy, current.x, current.y);
  return { x: p.x + 16, y: p.y - 14 + Math.sin(t * 1.6) * 2, angle: -0.5 + Math.sin(t * 0.7) * 0.12, travelling: false };
}

export function drawGalaxyMap(ctx, state, ui, t) {
  const galaxy = state.galaxy;
  drawSpaceBackdrop(ctx, state.seed, MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h, t);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = FONT.head;
  ctx.fillText('GALAXY CHART — THE SILENT REACH', MAP_RECT.x + 14, MAP_RECT.y + 26);
  const charted = galaxy.systems.filter((s) => s.charted).length;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = FONT.small;
  ctx.textAlign = 'right';
  ctx.fillText(`${charted}/${galaxy.systems.length} systems charted · seed ${state.seed}`, MAP_RECT.x + MAP_RECT.w - 14, MAP_RECT.y + 26);
  ctx.textAlign = 'left';

  const current = galaxy.systems[state.ship.systemId];
  const currentPos = galaxyToScreen(galaxy, current.x, current.y);
  const rangePx = (engineRangeOf(state.ship) / galaxy.width) * (MAP_RECT.w - 68);
  ctx.strokeStyle = 'rgba(84,224,255,0.28)';
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(currentPos.x, currentPos.y, rangePx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(84,224,255,0.7)';
  ctx.font = FONT.tiny;
  const rangeLabelX = clamp(currentPos.x - rangePx * 0.72, MAP_RECT.x + 10, MAP_RECT.x + MAP_RECT.w - 120);
  const rangeLabelY = clamp(currentPos.y - rangePx * 0.72, MAP_RECT.y + 40, MAP_RECT.y + MAP_RECT.h - 30);
  ctx.fillText(`engine range ${engineRangeOf(state.ship)} ly`, rangeLabelX, rangeLabelY);

  for (const route of galaxy.routes) {
    const a = galaxy.systems[route.a];
    const b = galaxy.systems[route.b];
    const pa = galaxyToScreen(galaxy, a.x, a.y);
    const pb = galaxyToScreen(galaxy, b.x, b.y);
    const bothCharted = a.charted && b.charted;
    const touchesCurrent = route.a === state.ship.systemId || route.b === state.ship.systemId;
    ctx.strokeStyle = touchesCurrent ? 'rgba(255,201,77,0.75)' : bothCharted ? 'rgba(110,180,255,0.5)' : 'rgba(110,140,190,0.16)';
    ctx.lineWidth = touchesCurrent ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }

  const target = selectedSystem(state);
  if (target && target.id !== state.ship.systemId) {
    const tp = galaxyToScreen(galaxy, target.x, target.y);
    const cost = jumpCost(state, state.ship.systemId, target.id);
    ctx.strokeStyle = cost && cost.inRange ? PALETTE.gold : PALETTE.rose;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.moveTo(currentPos.x, currentPos.y);
    ctx.lineTo(tp.x, tp.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(tp.x, tp.y, 20 + Math.sin(t * 3) * 2, 0, Math.PI * 2);
    ctx.stroke();
    if (cost) {
      ctx.fillStyle = 'rgba(8,14,28,0.9)';
      const label = `${target.name}: ${cost.fuel} fuel · ${cost.days.toFixed(1)}d${cost.inRange ? '' : ' · OUT OF RANGE'}`;
      ctx.font = '700 13px "Trebuchet MS", sans-serif';
      const w = ctx.measureText(label).width + 16;
      const lx = clamp((currentPos.x + tp.x) / 2 - w / 2, MAP_RECT.x + 6, MAP_RECT.x + MAP_RECT.w - w - 6);
      const ly = clamp((currentPos.y + tp.y) / 2 - 46, MAP_RECT.y + 34, MAP_RECT.y + MAP_RECT.h - 30);
      ctx.fillRect(lx, ly, w, 22);
      ctx.strokeStyle = PALETTE.gold;
      ctx.strokeRect(lx, ly, w, 22);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(label, lx + 8, ly + 15);
    }
  }

  for (const system of galaxy.systems) {
    const p = galaxyToScreen(galaxy, system.x, system.y);
    if (system.charted || system.beacon) {
      drawStar(ctx, system, p.x, p.y, t, system.beacon ? 0.85 : 0.55);
    } else {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = system.starColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (system.station) drawStationIcon(ctx, p.x + 13, p.y - 13, 5.5);
    if (system.beacon) {
      drawShardIcon(ctx, p.x, p.y - 24, 8, t);
      ctx.fillStyle = PALETTE.violet;
      ctx.font = '700 12px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FAR BEACON', p.x, p.y + 30);
      ctx.textAlign = 'left';
    }
    const hasKnownShard = system.planets.some((pl) => pl.hasShard && pl.scanned && state.ship.upgrades.scanner >= 1);
    if (hasKnownShard) drawShardIcon(ctx, p.x - 14, p.y - 14, 6, t);
    if (system.charted) {
      ctx.fillStyle = system.id === state.ship.systemId ? PALETTE.gold : PALETTE.ink;
      ctx.font = system.id === state.ship.systemId ? '700 12px "Trebuchet MS", sans-serif' : FONT.tiny;
      ctx.textAlign = 'center';
      ctx.fillText(system.name, p.x, p.y + 22);
      ctx.textAlign = 'left';
    }
    if (system.home) {
      ctx.fillStyle = PALETTE.mint;
      ctx.font = FONT.tiny;
      ctx.textAlign = 'center';
      ctx.fillText('HOME', p.x, p.y + 34);
      ctx.textAlign = 'left';
    }
  }

  const ship = shipScreenPos(state, t);
  if (ship.travelling) spawnThrust(state.particles, ship.x, ship.y, ship.angle, 2);
  drawParticles(ctx, state.particles);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 17 + Math.sin(t * 3) * 2, 0, Math.PI * 2);
  ctx.stroke();
  drawShip(ctx, ship.x, ship.y, ship.angle, 1.25, t, ship.travelling ? 1 : 0.35);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 11px "Trebuchet MS", sans-serif';
  ctx.fillText('SV LANTERN', ship.x + 20, ship.y - 14);

  const legendY = MAP_RECT.y + MAP_RECT.h - 16;
  ctx.font = FONT.tiny;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('— route   ⦿ station   ✧ beacon / shard   ○ engine range   click a system, then JUMP', MAP_RECT.x + 14, legendY);
  if (state.travel) {
    const to = galaxy.systems[state.travel.toId];
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.fillText(`In jump to ${to.name}… fuel spent ${state.travel.fuel}`, MAP_RECT.x + 14, MAP_RECT.y + 48);
  }
}

// On the ground: rover, headlight, battery, relief terrain, hazard pools, glowing nodes, the shard beam.

import { FONT, MAP_RECT, PALETTE } from './config.js';
import { planetKindOf } from './galaxy.js';
import { findPlanet } from './state.js';
import { nearLander, nearestNode, surfaceRemaining } from './surface.js';
import { drawShip, drawShardIcon } from './renderArt.js';
import { drawBar, roundRect } from './renderHud.js';

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

export function drawSurfaceView(ctx, state, ui, t) {
  const surface = state.surface;
  if (!surface) return;
  const planet = findPlanet(state, surface.planetId);
  const kind = planet ? planetKindOf(planet) : null;
  const land = kind ? kind.land : '#555';
  const accent = kind ? kind.accent : '#fff';
  const ox = MAP_RECT.x + 1;
  const oy = MAP_RECT.y + 1;

  for (const tile of surface.tiles) {
    ctx.fillStyle = shade(land, 0.5 + tile.h * 0.82);
    ctx.fillRect(ox + tile.x * surface.cell, oy + tile.y * surface.cell, surface.cell + 1, surface.cell + 1);
    if (tile.speck > 0.94) {
      const rx = ox + tile.x * surface.cell + 7 + tile.speck * 6;
      const ry = oy + tile.y * surface.cell + 11;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.moveTo(rx - 5, ry + 3);
      ctx.lineTo(rx - 1, ry - 4);
      ctx.lineTo(rx + 4, ry - 2);
      ctx.lineTo(rx + 5, ry + 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(rx - 1, ry - 4);
      ctx.lineTo(rx + 4, ry - 2);
      ctx.lineTo(rx + 1, ry + 1);
      ctx.closePath();
      ctx.fill();
    } else if (tile.speck < 0.05) {
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.arc(ox + tile.x * surface.cell + 13, oy + tile.y * surface.cell + 7, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawContourRelief(ctx, surface, ox, oy);
  ctx.save();
  ctx.globalAlpha = 0.17;
  ctx.fillStyle = accent;
  const patchSeed = planet ? planet.seed : 7;
  for (let i = 0; i < 6; i += 1) {
    const px = ox + ((patchSeed >> (i * 3)) % 700) + 60;
    const py = oy + ((patchSeed >> (i * 4 + 2)) % 480) + 70;
    ctx.beginPath();
    ctx.ellipse(px, py, 100 + (i % 3) * 46, 38 + (i % 2) * 20, i * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  for (const crater of surface.craters) {
    const cx = ox + crater.x;
    const cy = oy + crater.y;
    const cg = ctx.createRadialGradient(cx, cy, crater.r * 0.2, cx, cy, crater.r);
    cg.addColorStop(0, 'rgba(0,0,0,0.30)');
    cg.addColorStop(0.8, 'rgba(0,0,0,0.16)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, crater.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, crater.r * 0.92, Math.PI * 1.05, Math.PI * 1.65);
    ctx.stroke();
  }
  const HAZARD_COLORS = {
    spore: ['rgba(120,220,110,0.5)', 'rgba(90,200,90,0.28)', '#d8ffd2'],
    heat: ['rgba(255,150,60,0.5)', 'rgba(255,110,40,0.28)', '#ffe2c2'],
    cold: ['rgba(160,220,255,0.5)', 'rgba(120,190,255,0.28)', '#e2f4ff'],
    lava: ['rgba(255,92,60,0.55)', 'rgba(255,140,60,0.3)', '#ffd2c2'],
    storm: ['rgba(110,170,255,0.5)', 'rgba(90,140,255,0.28)', '#d2e6ff'],
    shard: ['rgba(200,140,255,0.5)', 'rgba(170,110,255,0.28)', '#f0dcff'],
    dust: ['rgba(220,190,140,0.45)', 'rgba(200,170,120,0.25)', '#fff0d2'],
    acid: ['rgba(190,230,90,0.5)', 'rgba(160,210,70,0.28)', '#f2ffd2'],
    ward: ['rgba(180,140,255,0.5)', 'rgba(150,110,255,0.28)', '#ecdcff'],
  };
  for (const hazard of surface.hazards) {
    const hx = ox + hazard.x;
    const hy = oy + hazard.y;
    const pulse = 1 + Math.sin(t * 2.2 + hazard.x) * 0.08;
    const colors = HAZARD_COLORS[hazard.kind] || HAZARD_COLORS.lava;
    const g = ctx.createRadialGradient(hx, hy, 2, hx, hy, hazard.r * pulse);
    g.addColorStop(0, colors[0]);
    g.addColorStop(0.7, colors[1]);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(hx, hy, hazard.r * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors[0];
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(hx, hy, hazard.r * pulse * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = colors[2];
    ctx.font = FONT.bold13;
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ ${hazard.kind}`, hx, hy + 5);
    ctx.textAlign = 'left';
  }

  for (const track of surface.rover.tracks) {
    ctx.save();
    ctx.translate(ox + track.x, oy + track.y);
    ctx.rotate(track.a);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-5, -7, 3, 4);
    ctx.fillRect(-5, 3, 3, 4);
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ox + surface.lander.x, oy + surface.lander.y + 22, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9d8ea';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ox + surface.lander.x - 12, oy + surface.lander.y + 8);
  ctx.lineTo(ox + surface.lander.x - 24, oy + surface.lander.y + 24);
  ctx.moveTo(ox + surface.lander.x + 12, oy + surface.lander.y + 8);
  ctx.lineTo(ox + surface.lander.x + 24, oy + surface.lander.y + 24);
  ctx.stroke();
  drawShip(ctx, ox + surface.lander.x, oy + surface.lander.y - 6, -Math.PI / 2 + 0.18, 2.05, t, 0.05);
  ctx.fillStyle = 'rgba(8,14,28,0.88)';
  roundRect(ctx, ox + surface.lander.x - 58, oy + surface.lander.y - 74, 116, 24, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.bold13;
  ctx.textAlign = 'center';
  ctx.fillText('LANDER', ox + surface.lander.x, oy + surface.lander.y - 58);
  ctx.textAlign = 'left';
  ctx.strokeStyle = nearLander(surface) ? PALETTE.good : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(ox + surface.lander.x, oy + surface.lander.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (const node of surface.nodes) {
    if (node.taken) continue;
    const nx = ox + node.x;
    const ny = oy + node.y;
    const glowPulse = 0.6 + 0.4 * Math.sin(t * 3 + node.glow);
    if (node.shard) {
      const beam = ctx.createLinearGradient(nx, ny - 160, nx, ny);
      beam.addColorStop(0, 'rgba(84,224,255,0)');
      beam.addColorStop(1, 'rgba(84,224,255,0.6)');
      ctx.fillStyle = beam;
      ctx.fillRect(nx - 11, ny - 160, 22, 160);
      const halo = ctx.createRadialGradient(nx, ny - 16, 2, nx, ny - 16, 44);
      halo.addColorStop(0, 'rgba(160,240,255,0.55)');
      halo.addColorStop(1, 'rgba(84,224,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(nx - 46, ny - 62, 92, 92);
      drawShardIcon(ctx, nx, ny - 16, 20, t);
    } else if (node.relic) {
      ctx.fillStyle = '#8a6a2a';
      ctx.fillRect(nx - 10, ny - 24, 20, 32);
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(nx - 15, ny - 24);
      ctx.lineTo(nx, ny - 38);
      ctx.lineTo(nx + 15, ny - 24);
      ctx.closePath();
      ctx.fill();
      ctx.font = FONT.bold13;
      ctx.fillText('RELIC', nx - 18, ny + 28);
    } else if (node.kind === 'crystal') {
      ctx.save();
      ctx.globalAlpha = 0.4 * glowPulse;
      ctx.fillStyle = PALETTE.violet;
      ctx.beginPath();
      ctx.arc(nx, ny, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#d9b8ff';
      for (let s = -1; s <= 1; s += 1) {
        ctx.beginPath();
        ctx.moveTo(nx + s * 10 - 6, ny + 12);
        ctx.lineTo(nx + s * 10, ny - 18 - Math.abs(s) * -4);
        ctx.lineTo(nx + s * 10 + 6, ny + 12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#efe2ff';
      ctx.font = FONT.bold13;
      ctx.fillText(`crystal ×${node.amount}`, nx - 30, ny + 34);
    } else {
      ctx.fillStyle = '#a86a24';
      ctx.beginPath();
      ctx.moveTo(nx - 16, ny + 12);
      ctx.lineTo(nx - 9, ny - 7);
      ctx.lineTo(nx + 2, ny - 13);
      ctx.lineTo(nx + 12, ny - 4);
      ctx.lineTo(nx + 16, ny + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d89a3c';
      ctx.beginPath();
      ctx.moveTo(nx - 9, ny - 7);
      ctx.lineTo(nx + 2, ny - 13);
      ctx.lineTo(nx + 4, ny + 3);
      ctx.lineTo(nx - 4, ny + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.arc(nx + 6, ny - 3, 3.4, 0, Math.PI * 2);
      ctx.arc(nx - 4, ny + 4, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = FONT.bold13;
      ctx.fillText(`ore ×${node.amount}`, nx - 22, ny + 34);
    }
  }

  drawRover(ctx, ox + surface.rover.x, oy + surface.rover.y, surface.rover.angle, t);

  for (const node of surface.nodes) {
    if (!node.shard || node.taken) continue;
    const nx = ox + node.x;
    const ny = oy + node.y;
    drawShardIcon(ctx, nx, ny - 16, 20, t);
    ctx.font = FONT.bold15;
    const shardLabel = '✧ BEACON SHARD';
    const shardW = ctx.measureText(shardLabel).width + 18;
    const labelX = Math.min(Math.max(nx - shardW / 2, ox + 6), ox + 860 - shardW - 6);
    const labelY = Math.max(ny - 190, oy + 80);
    ctx.fillStyle = 'rgba(6,14,24,0.9)';
    roundRect(ctx, labelX, labelY, shardW, 26, 5);
    ctx.fill();
    ctx.strokeStyle = PALETTE.cyan;
    ctx.stroke();
    ctx.fillStyle = PALETTE.cyan;
    ctx.textAlign = 'center';
    ctx.fillText(shardLabel, labelX + shardW / 2, labelY + 18);
    ctx.textAlign = 'left';
  }

  const near = nearestNode(surface, 34 + state.ship.upgrades.rover * 7);
  if (near) {
    ctx.fillStyle = 'rgba(8,14,28,0.94)';
    roundRect(ctx, ox + surface.rover.x - 96, oy + surface.rover.y - 96, 192, 32, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.bold15;
    ctx.textAlign = 'center';
    ctx.fillText(near.shard ? 'E — TAKE THE SHARD' : `E — collect ${near.kind}`, ox + surface.rover.x, oy + surface.rover.y - 75);
    ctx.textAlign = 'left';
  }

  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h);
  ctx.fillStyle = 'rgba(8,14,28,0.9)';
  roundRect(ctx, MAP_RECT.x + 12, MAP_RECT.y + 12, 560, 62, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = FONT.head;
  ctx.fillText(`SURFACE — ${surface.planetName.toUpperCase()} (${planet ? planet.kindName : ''})`, MAP_RECT.x + 24, MAP_RECT.y + 38);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.small;
  ctx.fillText(`Nodes left ${surfaceRemaining(surface)} · gathered ore ${surface.collected.ore}, crystal ${surface.collected.crystal}, relics ${surface.collected.relics}${surface.collected.shard ? ', SHARD' : ''} · WASD drive, E collect`, MAP_RECT.x + 24, MAP_RECT.y + 60);
  drawBar(ctx, MAP_RECT.x + 584, MAP_RECT.y + 20, 168, 22, surface.rover.battery / 100, PALETTE.gold, 'BATTERY', `${Math.round(surface.rover.battery)}%`);
  drawMinimap(ctx, state, ox, oy);
  void accent;
}

export function drawContourRelief(ctx, surface, ox, oy) {
  const byKey = new Map();
  for (const tile of surface.tiles) byKey.set(`${tile.x},${tile.y}`, tile.h);
  ctx.lineWidth = 1.6;
  for (const tile of surface.tiles) {
    const right = byKey.get(`${tile.x + 1},${tile.y}`);
    const down = byKey.get(`${tile.x},${tile.y + 1}`);
    if (right !== undefined && Math.abs(right - tile.h) > 0.16) {
      ctx.strokeStyle = right > tile.h ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      ctx.moveTo(ox + (tile.x + 1) * surface.cell, oy + tile.y * surface.cell);
      ctx.lineTo(ox + (tile.x + 1) * surface.cell, oy + (tile.y + 1) * surface.cell);
      ctx.stroke();
    }
    if (down !== undefined && Math.abs(down - tile.h) > 0.16) {
      ctx.strokeStyle = down > tile.h ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      ctx.moveTo(ox + tile.x * surface.cell, oy + (tile.y + 1) * surface.cell);
      ctx.lineTo(ox + (tile.x + 1) * surface.cell, oy + (tile.y + 1) * surface.cell);
      ctx.stroke();
    }
  }
}

export function drawRover(ctx, x, y, angle, t) {
  ctx.save();
  ctx.translate(x, y);
  const beamGrad = ctx.createLinearGradient(0, 0, Math.cos(angle) * 155, Math.sin(angle) * 155);
  beamGrad.addColorStop(0, 'rgba(255,244,190,0.42)');
  beamGrad.addColorStop(1, 'rgba(255,244,190,0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(Math.cos(angle) * 20, Math.sin(angle) * 20);
  ctx.lineTo(Math.cos(angle - 0.36) * 158, Math.sin(angle - 0.36) * 158);
  ctx.lineTo(Math.cos(angle + 0.36) * 158, Math.sin(angle + 0.36) * 158);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(3, 9, 30, 12, angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(angle);
  ctx.scale(2.05, 2.05);
  ctx.fillStyle = '#1e2838';
  for (const wy of [-12, 8]) {
    roundRect(ctx, -14, wy, 10, 6, 2);
    ctx.fill();
    roundRect(ctx, 5, wy, 10, 6, 2);
    ctx.fill();
  }
  ctx.fillStyle = '#3c4c64';
  for (const wy of [-12, 8]) {
    ctx.fillRect(-11, wy + 2, 4, 2);
    ctx.fillRect(8, wy + 2, 4, 2);
  }
  const body = ctx.createLinearGradient(0, -10, 0, 10);
  body.addColorStop(0, '#f4f9ff');
  body.addColorStop(0.55, '#c3d6ec');
  body.addColorStop(1, '#7e9ab8');
  ctx.fillStyle = body;
  roundRect(ctx, -15, -10, 30, 20, 5);
  ctx.fill();
  ctx.strokeStyle = '#33506e';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffc94d';
  roundRect(ctx, 1, -4, 9, 8, 2);
  ctx.fill();
  ctx.fillStyle = '#54e0ff';
  ctx.fillRect(13, -6, 4, 3.4);
  ctx.fillRect(13, 2.6, 4, 3.4);
  ctx.strokeStyle = '#e8f2ff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-9, -2);
  ctx.lineTo(-15, -13);
  ctx.stroke();
  ctx.fillStyle = '#22314a';
  ctx.beginPath();
  ctx.arc(-15, -14, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5c5c';
  ctx.beginPath();
  ctx.arc(-15, -14, 1.9 + Math.sin(t * 5) * 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 6);
  ctx.lineTo(17, 11);
  ctx.stroke();
  ctx.restore();
}

export function drawMinimap(ctx, state, ox, oy) {
  const surface = state.surface;
  const mw = 150;
  const mh = 112;
  const mx = MAP_RECT.x + MAP_RECT.w - mw - 12;
  const my = MAP_RECT.y + MAP_RECT.h - mh - 12;
  ctx.fillStyle = 'rgba(8,14,28,0.9)';
  roundRect(ctx, mx, my, mw, mh, 7);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = FONT.tiny;
  ctx.fillText('SURFACE MAP', mx + 8, my + 14);
  const sx = (mw - 16) / 860;
  const sy = (mh - 26) / 640;
  for (const hazard of surface.hazards) {
    ctx.fillStyle = 'rgba(255,92,92,0.6)';
    ctx.beginPath();
    ctx.arc(mx + 8 + hazard.x * sx, my + 20 + hazard.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const node of surface.nodes) {
    if (node.taken) continue;
    ctx.fillStyle = node.shard ? PALETTE.cyan : node.kind === 'crystal' ? PALETTE.violet : node.relic ? PALETTE.gold : '#ffb35c';
    ctx.fillRect(mx + 8 + node.x * sx - 2, my + 20 + node.y * sy - 2, 4, 4);
  }
  ctx.fillStyle = PALETTE.mint;
  ctx.fillRect(mx + 8 + surface.lander.x * sx - 3, my + 20 + surface.lander.y * sy - 3, 6, 6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mx + 8 + surface.rover.x * sx, my + 20 + surface.rover.y * sy, 3.4, 0, Math.PI * 2);
  ctx.fill();
  void ox;
  void oy;
}

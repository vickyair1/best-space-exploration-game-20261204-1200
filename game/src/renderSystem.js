// Inside one star system: the star burns at the centre, worlds ride their orbits with moons
// and rings, and the Lantern's scan pulse washes over the chosen planet until its worth is
// written in the log. Unscanned worlds stay grey questions; scanned ones wear their true colours.

import { FONT, MAP_RECT, PALETTE } from './config.js';
import { currentSystem, selectedPlanet } from './state.js';
import { drawPlanet, drawShip, drawSpaceBackdrop, drawStar, drawStationIcon, drawShardIcon, drawParticles, spawnThrust } from './renderArt.js';
import { roundRect } from './renderHud.js';

export function systemCentre() {
  return { x: MAP_RECT.x + MAP_RECT.w / 2 - 40, y: MAP_RECT.y + MAP_RECT.h / 2 - 16 };
}

export function planetScreenPos(planet, centre, t) {
  const angle = planet.angle + t * planet.speed;
  return {
    x: centre.x + Math.cos(angle) * planet.orbit * 1.32,
    y: centre.y + Math.sin(angle) * planet.orbit * 0.82,
    angle,
  };
}

export function pickPlanet(state, sx, sy, t, maxDist = 42) {
  const centre = systemCentre();
  const system = currentSystem(state);
  let best = null;
  let bestDist = maxDist;
  for (const planet of system.planets) {
    const p = planetScreenPos(planet, centre, t);
    const d = Math.hypot(p.x - sx, p.y - sy);
    if (d < bestDist + planet.radius) {
      bestDist = d;
      best = planet;
    }
  }
  return best;
}

export function shipOrbitPos(state, centre, t) {
  const selected = selectedPlanet(state);
  if (selected && selected.systemId === state.ship.systemId) {
    const p = planetScreenPos(selected, centre, t);
    return { x: p.x - selected.radius - 30, y: p.y - selected.radius - 18, angle: Math.atan2(p.y - (p.y - selected.radius - 18), p.x - (p.x - selected.radius - 30)) };
  }
  const a = t * 0.22;
  return { x: centre.x + Math.cos(a) * 96, y: centre.y + Math.sin(a) * 58, angle: a + Math.PI / 2 };
}

export function drawSystemView(ctx, state, ui, t) {
  const system = currentSystem(state);
  const centre = systemCentre();
  drawSpaceBackdrop(ctx, state.seed + system.id * 131, MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h, t);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = FONT.head;
  ctx.fillText(`SYSTEM — ${system.name.toUpperCase()}${system.epithet ? `, ${system.epithet.toUpperCase()}` : ''}`, MAP_RECT.x + 14, MAP_RECT.y + 26);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = FONT.small;
  ctx.fillText(`${system.starName} · ${system.planets.length} worlds · ${system.planets.filter((p) => p.scanned).length} scanned`, MAP_RECT.x + 14, MAP_RECT.y + 46);

  for (const planet of system.planets) {
    ctx.strokeStyle = 'rgba(120,160,220,0.20)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, planet.orbit * 1.32, planet.orbit * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawStar(ctx, system, centre.x, centre.y, t, 2.1);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(system.name, centre.x, centre.y + 52);
  ctx.textAlign = 'left';

  if (system.station) {
    const sx = MAP_RECT.x + MAP_RECT.w - 64;
    const sy = MAP_RECT.y + 64;
    ctx.fillStyle = 'rgba(8,14,28,0.85)';
    roundRect(ctx, sx - 52, sy - 26, 104, 62, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.mint;
    ctx.stroke();
    drawStationIcon(ctx, sx, sy, 12);
    ctx.fillStyle = PALETTE.mint;
    ctx.font = '700 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GUILD STATION [T]', sx, sy + 28);
    ctx.textAlign = 'left';
  }
  if (system.beacon) {
    drawShardIcon(ctx, centre.x - 150, centre.y - 130, 13, t);
    ctx.fillStyle = PALETTE.violet;
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`FAR BEACON — shards ${state.ship.shards}/5`, centre.x - 210, centre.y - 104);
  }

  const selected = selectedPlanet(state);
  for (const planet of system.planets) {
    const p = planetScreenPos(planet, centre, t);
    if (!planet.scanned) {
      ctx.globalAlpha = 0.75;
      const grey = { ...planet, kind: 'barren', ring: false, moons: 0 };
      drawPlanet(ctx, grey, p.x, p.y, t, 0.9);
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '700 15px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', p.x, p.y + 5);
      ctx.textAlign = 'left';
    } else {
      drawPlanet(ctx, planet, p.x, p.y, t, 1);
    }
    if (planet.hasShard && planet.scanned && state.ship.upgrades.scanner >= 1) drawShardIcon(ctx, p.x + planet.radius + 8, p.y - planet.radius - 6, 7, t);
    if (planet.site && planet.scanned && !planet.siteTaken) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '700 11px "Trebuchet MS", sans-serif';
      ctx.fillText(`⌖ ${planet.site}`, p.x + planet.radius * 0.6, p.y + planet.radius + 14);
    }
    if (selected && selected.id === planet.id) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, planet.radius + 10 + Math.sin(t * 3.4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = planet.scanned ? '700 12px "Trebuchet MS", sans-serif' : FONT.tiny;
    const planetLabel = planet.scanned ? `${planet.name} · ${planet.kindName}` : `${planet.name} · unscanned`;
    const labelW = ctx.measureText(planetLabel).width + 12;
    ctx.fillStyle = 'rgba(6,10,20,0.72)';
    roundRect(ctx, p.x - labelW / 2, p.y + planet.radius + 16, labelW, 18, 4);
    ctx.fill();
    ctx.fillStyle = planet.scanned ? PALETTE.ink : PALETTE.faint;
    ctx.textAlign = 'center';
    ctx.fillText(planetLabel, p.x, p.y + planet.radius + 29);
    ctx.textAlign = 'left';
  }

  const ship = shipOrbitPos(state, centre, t);
  if (state.scan) {
    const target = system.planets.find((p) => p.id === state.scan.planetId);
    if (target) {
      const tp = planetScreenPos(target, centre, t);
      const reach = state.scan.t;
      ctx.strokeStyle = 'rgba(84,224,255,0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -t * 30;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(tp.x, tp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let ring = 0; ring < 3; ring += 1) {
        const phase = (reach + ring / 3) % 1;
        ctx.strokeStyle = `rgba(84,224,255,${0.7 - phase * 0.55})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ship.x, ship.y, 10 + phase * 34, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, target.radius + 7 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      for (let tick = 0; tick < 4; tick += 1) {
        const a = (tick * Math.PI) / 2 + t * 1.2;
        ctx.beginPath();
        ctx.moveTo(tp.x + Math.cos(a) * (target.radius + 3), tp.y + Math.sin(a) * (target.radius + 3));
        ctx.lineTo(tp.x + Math.cos(a) * (target.radius + 12), tp.y + Math.sin(a) * (target.radius + 12));
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(8,14,28,0.9)';
      ctx.font = '700 12px "Trebuchet MS", sans-serif';
      const scanLabel = `SCANNING ${target.name}… ${Math.round(reach * 100)}%`;
      const labelW = ctx.measureText(scanLabel).width + 16;
      const labelX = Math.min(Math.max(tp.x - labelW / 2, MAP_RECT.x + 8), MAP_RECT.x + MAP_RECT.w - labelW - 8);
      const labelY = Math.min(tp.y + target.radius + 36, MAP_RECT.y + MAP_RECT.h - 30);
      roundRect(ctx, labelX, labelY, labelW, 22, 5);
      ctx.fill();
      ctx.strokeStyle = PALETTE.cyan;
      ctx.stroke();
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillText(scanLabel, labelX + 8, labelY + 15);
    }
  }
  spawnThrust(state.particles, ship.x, ship.y, ship.angle, 1);
  drawParticles(ctx, state.particles);
  drawShip(ctx, ship.x, ship.y, ship.angle, 1.15, t, 0.5);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 11px "Trebuchet MS", sans-serif';
  ctx.fillText('SV LANTERN', ship.x + 18, ship.y - 12);

  if (selected) drawPlanetCard(ctx, state, selected, t);
  else {
    ctx.fillStyle = 'rgba(8,14,28,0.85)';
    roundRect(ctx, MAP_RECT.x + 14, MAP_RECT.y + MAP_RECT.h - 64, 470, 48, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.body;
    ctx.fillText('Click a world to select it — then SCAN [C], LAND [L], SCOOP [U] or work its SITE [V].', MAP_RECT.x + 26, MAP_RECT.y + MAP_RECT.h - 34);
  }
}

export function drawPlanetCard(ctx, state, planet, t) {
  const x = MAP_RECT.x + 14;
  const y = MAP_RECT.y + MAP_RECT.h - 118;
  const w = 520;
  const h = 102;
  ctx.fillStyle = 'rgba(8,14,28,0.93)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawPlanet(ctx, planet.scanned ? planet : { ...planet, kind: 'barren' }, x + 48, y + 50, t, 1.15);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillText(planet.scanned ? `${planet.name} — ${planet.kindName}` : `${planet.name} — unscanned`, x + 92, y + 30);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.muted;
  if (planet.scanned) {
    ctx.fillText(`Ore ${planet.ore} · Crystal ${planet.crystal} · Hazard ${planet.hazard} · Moons ${planet.moons}${planet.ring ? ' · ringed' : ''}`, x + 92, y + 52);
    ctx.fillText(planet.landable ? 'Landable: the rover can work this surface.' : 'Gas giant: scoop fuel from its winds [U].', x + 92, y + 70);
    if (planet.hasShard && state.ship.upgrades.scanner >= 1) {
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = '700 13px "Trebuchet MS", sans-serif';
      ctx.fillText('✧ BEACON RESONANCE — a shard sleeps here. Land and dig it out.', x + 92, y + 88);
    } else if (planet.site && !planet.siteTaken) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`Site: ${planet.site} — work it from orbit [V] or land.`, x + 92, y + 88);
    }
  } else {
    ctx.fillText('No readings yet. A scan takes a third of a day and reveals ore, crystal, hazards and sites.', x + 92, y + 52);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillText('Press SCAN [C] — the pulse answers in about a second.', x + 92, y + 74);
  }
}

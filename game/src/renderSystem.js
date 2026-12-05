// Inside one star system: worlds on their orbits, the Lantern's scan pulse answering on the chosen planet.

import { FONT, MAP_RECT, PALETTE } from './config.js';
import { currentSystem, selectedPlanet } from './state.js';
import { drawPlanet, drawShip, drawSpaceBackdrop, drawStar, drawStationIcon, drawShardIcon, drawParticles, spawnThrust, drawJumpWake } from './renderArt.js';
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
    return { x: p.x - selected.radius * 1.5 - 52, y: p.y - selected.radius * 1.5 - 30, angle: Math.atan2(selected.radius * 1.5 + 30, selected.radius * 1.5 + 52) };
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

  drawStar(ctx, system, centre.x, centre.y, t, 2.7);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.bold15;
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
    ctx.font = FONT.bold12;
    ctx.fillText(`FAR BEACON — shards ${state.ship.shards}/5`, centre.x - 210, centre.y - 104);
  }

  const selected = selectedPlanet(state);
  for (const planet of system.planets) {
    const p = planetScreenPos(planet, centre, t);
    if (!planet.scanned) {
      ctx.globalAlpha = 0.75;
      const grey = { ...planet, kind: 'barren', ring: false, moons: 0 };
      drawPlanet(ctx, grey, p.x, p.y, t, 1.35);
      ctx.globalAlpha = 1;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = FONT.bold20;
      ctx.textAlign = 'center';
      ctx.fillText('?', p.x, p.y + 7);
      ctx.textAlign = 'left';
    } else {
      drawPlanet(ctx, planet, p.x, p.y, t, 1.5);
    }
    if (planet.hasShard && planet.scanned && state.ship.upgrades.scanner >= 1) drawShardIcon(ctx, p.x + planet.radius * 1.5 + 10, p.y - planet.radius * 1.5 - 8, 10, t);
    if (planet.site && planet.scanned && !planet.siteTaken) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = FONT.bold13;
      ctx.fillText(`⌖ ${planet.site}`, p.x + planet.radius * 0.9, p.y + planet.radius * 1.5 + 16);
    }
    if (selected && selected.id === planet.id) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, planet.radius * 1.5 + 14 + Math.sin(t * 3.4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = planet.scanned ? FONT.bold13 : FONT.tiny;
    const planetLabel = planet.scanned ? `${planet.name} · ${planet.kindName}` : `${planet.name} · unscanned`;
    const labelW = ctx.measureText(planetLabel).width + 14;
    ctx.fillStyle = 'rgba(6,10,20,0.78)';
    roundRect(ctx, p.x - labelW / 2, p.y + planet.radius * 1.5 + 18, labelW, 20, 4);
    ctx.fill();
    ctx.fillStyle = planet.scanned ? PALETTE.ink : PALETTE.faint;
    ctx.textAlign = 'center';
    ctx.fillText(planetLabel, p.x, p.y + planet.radius * 1.5 + 32);
    ctx.textAlign = 'left';
  }

  const ship = shipOrbitPos(state, centre, t);
  if (state.scan) {
    const target = system.planets.find((p) => p.id === state.scan.planetId);
    if (target) {
      const tp = planetScreenPos(target, centre, t);
      const reach = state.scan.t;
      ctx.strokeStyle = 'rgba(84,224,255,0.8)';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([8, 5]);
      ctx.lineDashOffset = -t * 30;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(tp.x, tp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let ring = 0; ring < 3; ring += 1) {
        const phase = (reach + ring / 3) % 1;
        ctx.strokeStyle = `rgba(84,224,255,${0.75 - phase * 0.55})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ship.x, ship.y, 14 + phase * 54, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, target.radius * 1.5 + 10 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      for (let tick = 0; tick < 4; tick += 1) {
        const a = (tick * Math.PI) / 2 + t * 1.2;
        ctx.beginPath();
        ctx.moveTo(tp.x + Math.cos(a) * (target.radius * 1.5 + 4), tp.y + Math.sin(a) * (target.radius * 1.5 + 4));
        ctx.lineTo(tp.x + Math.cos(a) * (target.radius * 1.5 + 18), tp.y + Math.sin(a) * (target.radius * 1.5 + 18));
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(8,14,28,0.92)';
      ctx.font = FONT.bold14;
      const scanLabel = `SCANNING ${target.name}… ${Math.round(reach * 100)}%`;
      const labelW = ctx.measureText(scanLabel).width + 18;
      const labelX = Math.min(Math.max(tp.x - labelW / 2, MAP_RECT.x + 8), MAP_RECT.x + MAP_RECT.w - labelW - 8);
      const labelY = Math.min(tp.y + target.radius * 1.5 + 44, MAP_RECT.y + MAP_RECT.h - 34);
      roundRect(ctx, labelX, labelY, labelW, 26, 5);
      ctx.fill();
      ctx.strokeStyle = PALETTE.cyan;
      ctx.stroke();
      ctx.fillStyle = PALETTE.cyan;
      ctx.fillText(scanLabel, labelX + 9, labelY + 18);
    }
  }
  drawJumpWake(ctx, ship.x, ship.y, ship.angle, t, 0.55);
  spawnThrust(state.particles, ship.x, ship.y, ship.angle, 2);
  drawParticles(ctx, state.particles);
  drawShip(ctx, ship.x, ship.y, ship.angle, 2.2, t, 0.8);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONT.bold13;
  ctx.fillText('SV LANTERN', ship.x + 34, ship.y - 22);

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
  drawPlanet(ctx, planet.scanned ? planet : { ...planet, kind: 'barren' }, x + 54, y + 50, t, 1.3);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 19px "Trebuchet MS", sans-serif';
  ctx.fillText(planet.scanned ? `${planet.name} — ${planet.kindName}` : `${planet.name} — unscanned`, x + 106, y + 30);
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.muted;
  if (planet.scanned) {
    ctx.fillText(`Ore ${planet.ore} · Crystal ${planet.crystal} · Hazard ${planet.hazard} · Moons ${planet.moons}${planet.ring ? ' · ringed' : ''}`, x + 106, y + 52);
    ctx.fillText(planet.landable ? 'Landable: the rover can work this surface.' : 'Gas giant: scoop fuel from its winds [U].', x + 106, y + 70);
    if (planet.hasShard && state.ship.upgrades.scanner >= 1) {
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = FONT.bold13;
      ctx.fillText('✧ BEACON RESONANCE — a shard sleeps here. Land and dig it out.', x + 106, y + 88);
    } else if (planet.site && !planet.siteTaken) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`Site: ${planet.site} — work it from orbit [V] or land.`, x + 106, y + 88);
    }
  } else {
    ctx.fillText('No readings yet. A scan takes a third of a day and reveals ore, crystal, hazards and sites.', x + 106, y + 52);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillText('Press SCAN [C] — the pulse answers in about a second.', x + 106, y + 74);
  }
}

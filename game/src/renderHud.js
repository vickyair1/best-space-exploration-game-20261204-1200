// The survey console furniture: top bar, ship figures, resource tallies, objectives, the
// discovery log and context action buttons. Every screen keeps this sidebar, so any single
// frame shows the ship's state, a resource figure and what the voyage has found so far.

import { FONT, MAP_RECT, PALETTE, SIDE_RECT, TOP_RECT, UPGRADES } from './config.js';
import { jumpCost, reachableSystems, systemSummary } from './exploration.js';
import { recentEntries, formatDay } from './logbook.js';
import { clamp, formatCredits } from './random.js';
import { cargoCapacity, cargoUsed, currentSystem, hullMaxOf, selectedPlanet, selectedSystem, VIEW_GALAXY, VIEW_LOG, VIEW_STATION, VIEW_SURFACE, VIEW_SYSTEM } from './state.js';

export function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  if (title) {
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = FONT.small;
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 12, y + 19);
    ctx.strokeStyle = 'rgba(84,224,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 26);
    ctx.lineTo(x + w - 10, y + 26);
    ctx.stroke();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawBar(ctx, x, y, w, h, frac, color, label, figure, lowIsBad = true) {
  ctx.fillStyle = '#0a1220';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  const filled = clamp(frac, 0, 1);
  ctx.fillStyle = lowIsBad && filled < 0.25 ? PALETTE.danger : color;
  if (filled > 0) {
    roundRect(ctx, x + 1, y + 1, Math.max(3, (w - 2) * filled), h - 2, 3);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, x, y, w, h, 4);
  ctx.stroke();
  ctx.font = '700 11px "Trebuchet MS", sans-serif';
  const labelW = ctx.measureText(label).width;
  const figureW = ctx.measureText(figure).width;
  ctx.fillStyle = 'rgba(4,8,16,0.55)';
  ctx.fillRect(x + 3, y + 2, labelW + 7, h - 4);
  ctx.fillRect(x + w - figureW - 10, y + 2, figureW + 7, h - 4);
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(figure, x + w - 6, y + h - 4);
  ctx.textAlign = 'left';
}

export function drawButton(ctx, ui, id, x, y, w, h, label, enabled = true, accent = PALETTE.cyan) {
  const hover = ui.mouse && ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
  ctx.fillStyle = !enabled ? '#131c2e' : hover ? '#1d3a63' : '#16294a';
  ctx.strokeStyle = enabled ? accent : '#2a3a56';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = enabled ? PALETTE.ink : PALETTE.faint;
  ctx.font = '700 13px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 5);
  ctx.textAlign = 'left';
  ui.buttons.push({ id, x, y, w, h, enabled });
  return { x, y, w, h };
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 6) {
  const words = String(text).split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = word;
      if (lines >= maxLines) return lines;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, y + lines * lineHeight);
    lines += 1;
  }
  return lines;
}

export function drawTopBar(ctx, state, ui) {
  ctx.fillStyle = '#080e1c';
  ctx.fillRect(TOP_RECT.x, TOP_RECT.y, TOP_RECT.w, TOP_RECT.h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath();
  ctx.moveTo(0, TOP_RECT.h);
  ctx.lineTo(TOP_RECT.w, TOP_RECT.h);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 21px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.fillText('✧ STARLANTERN', 16, 34);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = FONT.small;
  ctx.fillText('Silent Reach Survey', 212, 34);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.head;
  ctx.fillText(formatDay(state.day), 360, 34);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`Score ${formatCredits(state.score)}`, 450, 34);
  const tabs = [
    { id: 'view-galaxy', label: 'GALAXY [G]', view: VIEW_GALAXY },
    { id: 'view-system', label: 'SYSTEM [Y]', view: VIEW_SYSTEM },
    { id: 'view-log', label: 'LOG [TAB]', view: VIEW_LOG },
  ];
  let tx = 620;
  for (const tab of tabs) {
    const active = state.view === tab.view;
    drawButton(ctx, ui, tab.id, tx, 12, 118, 30, tab.label, true, active ? PALETTE.gold : PALETTE.cyan);
    tx += 126;
  }
  drawButton(ctx, ui, 'help', 1010, 12, 76, 30, 'HELP [H]');
  drawButton(ctx, ui, 'mute', 1094, 12, 84, 30, state.muted ? 'SOUND OFF' : 'SOUND ON');
  drawButton(ctx, ui, 'pause', 1186, 12, 80, 30, state.paused ? 'RESUME' : 'PAUSE');
}

export function drawShipPanel(ctx, state, x, y, w) {
  const ship = state.ship;
  panel(ctx, x, y, w, 118, `SHIP — ${'SV Lantern'} · ${currentSystem(state).name}`);
  drawBar(ctx, x + 12, y + 36, w - 24, 18, ship.hull / hullMaxOf(ship), PALETTE.mint, 'HULL', `${Math.ceil(ship.hull)}/${hullMaxOf(ship)}`);
  drawBar(ctx, x + 12, y + 60, w - 24, 18, ship.fuel / 100, PALETTE.cyan, 'FUEL', `${Math.floor(ship.fuel)}/100`);
  ctx.font = FONT.tiny;
  let ux = x + 12;
  for (const up of UPGRADES) {
    const level = ship.upgrades[up.key];
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(up.icon, ux, y + 96);
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = i < level ? PALETTE.gold : '#24344f';
      ctx.fillRect(ux + i * 9, y + 101, 7, 5);
    }
    ux += 72;
  }
}

export function drawResourcePanel(ctx, state, x, y, w) {
  const ship = state.ship;
  panel(ctx, x, y, w, 122, 'RESOURCES');
  ctx.fillStyle = PALETTE.gold;
  ctx.font = FONT.bigNum;
  ctx.fillText(`◈ ${formatCredits(ship.credits)}`, x + 12, y + 56);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = FONT.small;
  ctx.fillText('credits', x + 12, y + 74);
  const rows = [
    { icon: '⬢', label: 'Ore', value: ship.ore, color: '#ffb35c' },
    { icon: '◆', label: 'Crystal', value: ship.crystal, color: PALETTE.violet },
    { icon: '♜', label: 'Relics', value: ship.relics, color: PALETTE.gold },
    { icon: '✧', label: 'Shards', value: `${ship.shards}/5`, color: PALETTE.cyan },
  ];
  let rx = x + 150;
  for (const row of rows) {
    ctx.fillStyle = row.color;
    ctx.font = '700 19px "Trebuchet MS", sans-serif';
    ctx.fillText(`${row.icon} ${row.value}`, rx, y + 52);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = FONT.tiny;
    ctx.fillText(row.label, rx, y + 68);
    rx += 56;
  }
  drawBar(ctx, x + 12, y + 88, w - 24, 16, cargoUsed(ship) / cargoCapacity(ship), PALETTE.violet, 'CARGO', `${cargoUsed(ship)}/${cargoCapacity(ship)}`, false);
}

export function drawObjectivesPanel(ctx, state, x, y, w) {
  panel(ctx, x, y, w, 100, 'SURVEY OBJECTIVES');
  ctx.font = FONT.small;
  let oy = y + 44;
  for (const objective of state.objectives) {
    ctx.fillStyle = objective.done ? PALETTE.good : PALETTE.muted;
    ctx.fillText(objective.done ? '☑' : '☐', x + 12, oy);
    ctx.fillStyle = objective.done ? PALETTE.good : PALETTE.ink;
    ctx.fillText(objective.label, x + 34, oy);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`${Math.min(objective.value, objective.target)}/${objective.target}`, x + w - 12, oy);
    ctx.textAlign = 'left';
    oy += 16;
  }
}

export function drawLogPanel(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h, 'DISCOVERY LOG — what was found');
  const entries = recentEntries(state.logbook, 4);
  let ly = y + 42;
  for (const entry of entries) {
    ctx.fillStyle = entry.kind === 'shard' ? PALETTE.cyan : entry.kind === 'warning' ? PALETTE.rose : PALETTE.gold;
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`${entry.icon} D${entry.day}`, x + 12, ly);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    const title = entry.title.length > 46 ? `${entry.title.slice(0, 46)}…` : entry.title;
    ctx.fillText(title, x + 56, ly);
    ly += 11;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = FONT.tiny;
    const detail = entry.detail.length > 60 ? `${entry.detail.slice(0, 60)}…` : entry.detail;
    ctx.fillText(detail, x + 56, ly);
    ly += 12;
  }
  ctx.fillStyle = PALETTE.faint;
  ctx.font = FONT.tiny;
  ctx.fillText(`TAB opens the full log (${state.logbook.entries.length} entries) and planet codex.`, x + 12, y + h - 9);
}

export function drawContextPanel(ctx, state, ui, x, y, w, h) {
  panel(ctx, x, y, w, h, 'ORDERS');
  const ship = state.ship;
  const rowY = y + h - 32;
  ctx.font = FONT.small;
  if (state.view === VIEW_GALAXY || state.view === VIEW_LOG) {
    const target = selectedSystem(state);
    const current = currentSystem(state);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText(`At ${current.name}${current.station ? ' ⌂ station' : ''}${current.beacon ? ' ✧ Far Beacon' : ''}`, x + 12, y + 44);
    if (current.station) drawButton(ctx, ui, 'dock', x + w - 122, y + 30, 110, 26, 'DOCK [T]', true, PALETTE.mint);
    ctx.font = FONT.small;
    if (target && target.id !== ship.systemId) {
      const cost = jumpCost(state, ship.systemId, target.id);
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Selected: ${target.name}${target.charted ? ` — ${target.starName}` : ' — uncharted'}`, x + 12, y + 64);
      if (cost) {
        ctx.fillStyle = cost.inRange && ship.fuel >= cost.fuel ? PALETTE.mint : PALETTE.rose;
        ctx.font = '700 12px "Trebuchet MS", sans-serif';
        ctx.fillText(`Route ${Math.round(cost.dist)} ly · fuel ${cost.fuel} · ${cost.days.toFixed(1)} days${cost.inRange ? '' : ' · OUT OF RANGE'}`, x + 12, y + 82);
      } else {
        ctx.fillStyle = PALETTE.rose;
        ctx.fillText('No direct route: jump via a neighbour system.', x + 12, y + 82);
      }
      drawButton(ctx, ui, 'jump', x + 12, rowY, 160, 28, 'JUMP [J]', !!cost && cost.inRange && ship.fuel >= cost.fuel && !state.travel, PALETTE.gold);
    } else {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Click a neighbouring system to preview its route.', x + 12, y + 64);
      const near = reachableSystems(state).slice(0, 2);
      ctx.fillStyle = PALETTE.faint;
      ctx.font = FONT.tiny;
      near.forEach((n, i) => {
        const s = state.galaxy.systems[n.id];
        ctx.fillText(`→ ${s.name}: fuel ${n.fuel} · ${n.days.toFixed(1)}d`, x + 12, y + 82 + i * 13);
      });
      drawButton(ctx, ui, 'jump', x + 12, rowY, 160, 28, 'JUMP [J]', false, PALETTE.gold);
    }
    drawButton(ctx, ui, 'to-system', x + w - 172, rowY, 160, 28, 'SYSTEM [Y]');
  } else if (state.view === VIEW_SYSTEM || state.view === VIEW_STATION) {
    const planet = selectedPlanet(state);
    const system = currentSystem(state);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText(`${system.name} — ${system.starName}`, x + 12, y + 44);
    ctx.font = FONT.small;
    if (planet) {
      ctx.fillStyle = PALETTE.muted;
      if (planet.scanned) {
        ctx.fillText(`${planet.name}: ${planet.kindName} · ore ${planet.ore} · crystal ${planet.crystal}`, x + 12, y + 62);
        ctx.fillStyle = planet.hasShard && ship.upgrades.scanner >= 1 ? PALETTE.cyan : PALETTE.muted;
        ctx.font = FONT.tiny;
        ctx.fillText(`Hazard ${planet.hazard}${planet.site ? ` · site ${planet.site}` : ''}${planet.hasShard && ship.upgrades.scanner >= 1 ? ' · ✧ SHARD' : ''}`, x + 12, y + 78);
      } else {
        ctx.fillText(`${planet.name}: unscanned world. Scan to reveal its worth.`, x + 12, y + 62);
      }
    } else {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Click a planet to select it, then scan or land.', x + 12, y + 62);
      const summary = systemSummary(system);
      ctx.fillStyle = PALETTE.faint;
      ctx.font = FONT.tiny;
      ctx.fillText(`${summary.scanned}/${summary.planets} worlds scanned here.`, x + 12, y + 74);
    }
    const btnY = y + 82;
    drawButton(ctx, ui, 'scan', x + 12, btnY, 104, 26, 'SCAN [C]', !!planet && !state.scan);
    drawButton(ctx, ui, 'land', x + 124, btnY, 104, 26, 'LAND [L]', !!planet && planet.scanned && planet.landable, PALETTE.gold);
    drawButton(ctx, ui, 'scoop', x + 236, btnY, 104, 26, 'SCOOP [U]', !!planet && planet.scanned && planet.kind === 'gas');
    drawButton(ctx, ui, 'site', x + 12, rowY, 104, 28, 'SITE [V]', !!planet && planet.scanned && !!planet.site && !planet.siteTaken);
    drawButton(ctx, ui, 'to-galaxy', x + 124, rowY, 104, 28, 'GALAXY [G]');
    if (state.view === VIEW_STATION) drawButton(ctx, ui, 'undock', x + 236, rowY, 104, 28, 'UNDOCK', true, PALETTE.rose);
    else if (system.station) drawButton(ctx, ui, 'dock', x + 236, rowY, 104, 28, 'DOCK [T]', true, PALETTE.mint);
    else drawButton(ctx, ui, 'dock', x + 236, rowY, 104, 28, 'NO STATION', false);
  } else if (state.view === VIEW_SURFACE && state.surface) {
    const surface = state.surface;
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText(`Rover on ${surface.planetName}`, x + 12, y + 44);
    drawBar(ctx, x + 12, y + 52, w - 24, 16, surface.rover.battery / 100, PALETTE.gold, 'ROVER BATTERY', `${Math.round(surface.rover.battery)}%`);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = FONT.small;
    ctx.fillText(`Gathered: ore ${surface.collected.ore} · crystal ${surface.collected.crystal} · relics ${surface.collected.relics}${surface.collected.shard ? ' · ✧ SHARD' : ''}`, x + 12, y + 86);
    ctx.fillStyle = PALETTE.faint;
    ctx.font = FONT.tiny;
    ctx.fillText('WASD drive · E collect · return to the lander to lift off.', x + 12, y + 100);
    drawButton(ctx, ui, 'liftoff', x + 12, rowY, 170, 28, 'LIFT OFF [L]', true, PALETTE.gold);
    drawButton(ctx, ui, 'collect', x + 194, rowY, 146, 28, 'COLLECT [E]');
  }
}

export function drawSidebar(ctx, state, ui) {
  const { x, y, w } = SIDE_RECT;
  drawShipPanel(ctx, state, x, y, w);
  drawResourcePanel(ctx, state, x, y + 122, w);
  drawObjectivesPanel(ctx, state, x, y + 248, w);
  drawLogPanel(ctx, state, x, y + 352, w, 140);
  drawContextPanel(ctx, state, ui, x, y + 496, w, 144);
}

export function drawToast(ctx, state) {
  if (!state.toast || state.toastT <= 0 || state.view === VIEW_LOG) return;
  const alpha = clamp(state.toastT, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '700 14px "Trebuchet MS", sans-serif';
  const textWidth = ctx.measureText(state.toast).width;
  const w = Math.min(MAP_RECT.w - 40, textWidth + 36);
  const x = MAP_RECT.x + (MAP_RECT.w - w) / 2;
  const y = state.view === VIEW_SYSTEM ? MAP_RECT.y + 76 : MAP_RECT.y + MAP_RECT.h - 64;
  ctx.fillStyle = 'rgba(10,18,34,0.92)';
  ctx.strokeStyle = PALETTE.gold;
  roundRect(ctx, x, y, w, 36, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText(state.toast, x + w / 2, y + 23);
  ctx.textAlign = 'left';
  ctx.restore();
}

// The renderer: one dispatcher that paints the survey console — title art, the four working
// views, the full discovery log with its planet codex, encounter choices, help, pause, and the
// endings. It reads state and never changes it; the sidebar stays up so every frame tells the
// whole story: ship, figures, objectives and what was found.

import { FONT, MAP_RECT, PALETTE, VIEW } from './config.js';
import { codexRows, formatDay, LOG_KINDS } from './logbook.js';
import { formatCredits } from './random.js';
import { finalScore, surveySummary, VIEW_GALAXY, VIEW_LOG, VIEW_OVER, VIEW_STATION, VIEW_SURFACE, VIEW_SYSTEM, VIEW_WIN } from './state.js';
import { drawPlanet, drawShip, drawShardIcon, drawSpaceBackdrop } from './renderArt.js';
import { drawGalaxyMap } from './renderGalaxy.js';
import { drawButton, drawSidebar, drawToast, drawTopBar, panel, roundRect, wrapText } from './renderHud.js';
import { drawStationView } from './renderStation.js';
import { drawSurfaceView } from './renderSurface.js';
import { drawSystemView } from './renderSystem.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = VIEW.width * dpr;
    canvas.height = VIEW.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);
  return {
    draw(state, ui, t) {
      ui.buttons = [];
      ctx.fillStyle = PALETTE.void;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      if (!state.started) {
        drawTitle(ctx, state, ui, t);
        return;
      }
      drawTopBar(ctx, state, ui);
      ctx.save();
      ctx.beginPath();
      ctx.rect(MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h);
      ctx.clip();
      if (state.view === VIEW_GALAXY || state.view === VIEW_LOG) drawGalaxyMap(ctx, state, ui, t);
      else if (state.view === VIEW_SYSTEM) drawSystemView(ctx, state, ui, t);
      else if (state.view === VIEW_SURFACE) drawSurfaceView(ctx, state, ui, t);
      else if (state.view === VIEW_STATION) drawStationView(ctx, state, ui, t);
      else drawGalaxyMap(ctx, state, ui, t);
      ctx.restore();
      drawSidebar(ctx, state, ui);
      if (state.view === VIEW_LOG) drawLogView(ctx, state, ui);
      if (state.event) drawEventModal(ctx, state, ui, t);
      if (ui.help) drawHelp(ctx, state, ui);
      if (state.paused && !state.event) drawPaused(ctx, ui);
      if (state.view === VIEW_WIN) drawWin(ctx, state, ui, t);
      if (state.view === VIEW_OVER) drawGameOver(ctx, state, ui, t);
      drawToast(ctx, state);
    },
  };
}

export function drawTitle(ctx, state, ui, t) {
  drawSpaceBackdrop(ctx, state.seed, 0, 0, VIEW.width, VIEW.height, t);
  const galaxy = state.galaxy;
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (const route of galaxy.routes) {
    const a = galaxy.systems[route.a];
    const b = galaxy.systems[route.b];
    ctx.strokeStyle = 'rgba(110,180,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(80 + (a.x / galaxy.width) * 1120, 90 + (a.y / galaxy.height) * 480);
    ctx.lineTo(80 + (b.x / galaxy.width) * 1120, 90 + (b.y / galaxy.height) * 480);
    ctx.stroke();
  }
  for (const system of galaxy.systems) {
    ctx.fillStyle = system.starColor;
    ctx.beginPath();
    ctx.arc(80 + (system.x / galaxy.width) * 1120, 90 + (system.y / galaxy.height) * 480, system.beacon ? 5 : 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawShip(ctx, 640 + Math.sin(t * 0.6) * 14, 238 + Math.cos(t * 0.8) * 6, -0.12, 2.6, t, 0.8);
  drawShardIcon(ctx, 520, 196, 12, t);
  drawShardIcon(ctx, 760, 286, 9, t + 1);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 64px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.fillText('STARLANTERN', 640, 150);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = '700 20px "Trebuchet MS", sans-serif';
  ctx.fillText('Cartographer of the Silent Reach', 640, 182);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT.body;
  wrapText(ctx, 'Pilot the survey ship SV Lantern across 46 uncharted systems. Scan worlds, land the rover, dig ore and crystal, recover the five Beacon Shards and light the Far Beacon — before fuel, hull and days run out.', 640, 330, 520, 19, 4);
  ctx.textAlign = 'left';
  const facts = [
    '✦ 46 seeded systems · jump routes · fuel & range decisions',
    '◉ Scan planets · land a rover · hazards, relics and shard sites',
    '◈ Ore, crystal and relics buy fuel, repairs and 5 upgrade ladders',
    '✧ Every find is written in the discovery log and planet codex',
  ];
  ctx.font = FONT.body;
  facts.forEach((line, i) => {
    ctx.fillStyle = i % 2 ? PALETTE.muted : PALETTE.ink;
    ctx.fillText(line, 390, 424 + i * 22);
  });
  drawButton(ctx, ui, 'start', 520, 524, 240, 48, 'BEGIN THE SURVEY', true, PALETTE.gold);
  drawButton(ctx, ui, 'new-seed', 520, 584, 240, 36, `NEW SEED · now ${state.seed}`);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = FONT.small;
  ctx.textAlign = 'center';
  ctx.fillText('Mouse + WASD · G galaxy · Y system · C scan · L land · E collect · T dock · TAB log · H help', 640, 652);
  if (ui.best > 0) {
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`Best survey score: ${formatCredits(ui.best)}`, 640, 676);
  }
  ctx.textAlign = 'left';
}

export function drawLogView(ctx, state, ui) {
  const x = MAP_RECT.x + 10;
  const y = MAP_RECT.y + 10;
  const w = MAP_RECT.w - 20;
  const h = MAP_RECT.h - 20;
  ctx.fillStyle = '#060a14';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = FONT.head;
  ctx.fillText('DISCOVERY LOG — the voyage so far', x + 18, y + 32);
  const summary = surveySummary(state);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = FONT.small;
  ctx.fillText(`${formatDay(state.day)} · ${summary.charted}/${summary.systems} systems · ${summary.scans} scans · ${summary.landings} landings · ${summary.discoveries} log entries`, x + 18, y + 52);
  const entries = state.logbook.entries.slice(-15).reverse();
  let ly = y + 82;
  for (const entry of entries) {
    const kind = LOG_KINDS[entry.kind] || LOG_KINDS.planet;
    ctx.fillStyle = entry.kind === 'shard' ? PALETTE.cyan : entry.kind === 'warning' ? PALETTE.rose : PALETTE.gold;
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`${entry.icon} Day ${entry.day}`, x + 18, ly);
    ctx.fillStyle = PALETTE.faint;
    ctx.font = FONT.tiny;
    ctx.fillText(kind.label, x + 96, ly);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText(entry.title, x + 200, ly);
    ly += 15;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = FONT.tiny;
    ctx.fillText(entry.detail.length > 96 ? `${entry.detail.slice(0, 96)}…` : entry.detail, x + 200, ly);
    ly += 17;
  }
  const codexY = y + h - 128;
  panel(ctx, x + 18, codexY, w - 36, 110, 'PLANET CODEX — scan one world of every kind');
  const rows = codexRows(state.logbook);
  rows.forEach((row, i) => {
    const cx = x + 34 + (i % 5) * 156;
    const cy = codexY + 52 + Math.floor(i / 5) * 34;
    ctx.fillStyle = row.found > 0 ? row.accent : '#2a3a56';
    ctx.beginPath();
    ctx.arc(cx + 8, cy - 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = row.found > 0 ? PALETTE.ink : PALETTE.faint;
    ctx.font = FONT.small;
    ctx.fillText(row.found > 0 ? `${row.name} ×${row.found}` : `${row.name} —`, cx + 22, cy);
  });
  drawButton(ctx, ui, 'close-log', x + w - 150, y + 14, 124, 32, 'CLOSE [TAB]');
}

export function drawEventModal(ctx, state, ui, t) {
  const event = state.event;
  ctx.fillStyle = 'rgba(3,5,12,0.72)';
  ctx.fillRect(MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h);
  const w = 560;
  const h = 300;
  const x = MAP_RECT.x + (MAP_RECT.w - w) / 2;
  const y = MAP_RECT.y + (MAP_RECT.h - h) / 2;
  ctx.fillStyle = '#0d1730';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.rose;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.rose;
  ctx.font = '700 13px "Trebuchet MS", sans-serif';
  ctx.fillText('! ENCOUNTER', x + 24, y + 34);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 26px "Trebuchet MS", sans-serif';
  ctx.fillText(event.title, x + 24, y + 68);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.muted;
  wrapText(ctx, event.body, x + 24, y + 98, w - 48, 19, 4);
  ctx.fillStyle = PALETTE.faint;
  ctx.font = FONT.small;
  ctx.fillText(`Fuel ${Math.floor(state.ship.fuel)} · Hull ${Math.ceil(state.ship.hull)} · Credits ◈ ${state.ship.credits} · ${formatDay(state.day)}`, x + 24, y + 188);
  drawShip(ctx, x + w - 70, y + 60, -0.3, 1.1, t, 0.5);
  event.choices.forEach((choice, i) => {
    drawButton(ctx, ui, `event-${i}`, x + 24, y + 204 + i * 44, w - 48, 36, `${i + 1}. ${choice.label}`, true, i === 0 ? PALETTE.gold : PALETTE.cyan);
  });
}

export function drawHelp(ctx, state, ui) {
  const w = 640;
  const h = 470;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(3,5,12,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#0d1730';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.stroke();
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = FONT.head;
  ctx.fillText('HOW TO SURVEY THE SILENT REACH', x + 24, y + 36);
  const lines = [
    ['Goal', 'Recover 5 Beacon Shards on distant worlds, then light the Far Beacon at the rim. Charting 14 systems and scanning every planet kind are bonuses.'],
    ['Galaxy [G]', 'Click a neighbouring system for its route, fuel and days. JUMP [J] burns fuel; the dashed ring is engine range. Stations sell fuel, repairs and upgrades.'],
    ['System [Y]', 'Click a planet. SCAN [C] reveals ore, crystal, hazards, sites and shard resonance. LAND [L] sends the rover down; SCOOP [U] draws fuel from gas giants; SITE [V] works sites.'],
    ['Surface', 'WASD drives the rover. E collects the nearest node. Hazards drain the battery; rough ground slows wheels. Return to the lander and LIFT OFF [L].'],
    ['Station [T]', 'Sell ore (9cr), crystal (24cr), relics (65cr). Buy fuel, repairs and five upgrades: engine, scanner, cargo, hull, rover.'],
    ['Survival', 'Hull at zero ends the survey. Stranded without fuel costs a 90cr tow — or worse. Encounters ask hard questions; every answer is logged.'],
    ['Keys', 'G galaxy · Y system · TAB log · C scan · L land/lift · E collect · J jump · T dock · U scoop · V site · P pause · M mute · H help.'],
  ];
  let ly = y + 66;
  ctx.font = FONT.small;
  for (const [head, body] of lines) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText(head, x + 24, ly);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.small;
    const used = wrapText(ctx, body, x + 24, ly + 16, w - 48, 15, 3);
    ly += 16 + used * 15 + 10;
  }
  drawButton(ctx, ui, 'close-help', x + w - 170, y + h - 52, 146, 36, 'CLOSE [H]');
}

export function drawPaused(ctx, ui) {
  ctx.fillStyle = 'rgba(3,5,12,0.6)';
  ctx.fillRect(MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 34px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SURVEY PAUSED', MAP_RECT.x + MAP_RECT.w / 2, MAP_RECT.y + MAP_RECT.h / 2 - 10);
  ctx.font = FONT.body;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P or RESUME to keep charting.', MAP_RECT.x + MAP_RECT.w / 2, MAP_RECT.y + MAP_RECT.h / 2 + 22);
  ctx.textAlign = 'left';
  drawButton(ctx, ui, 'pause', MAP_RECT.x + MAP_RECT.w / 2 - 80, MAP_RECT.y + MAP_RECT.h / 2 + 44, 160, 40, 'RESUME');
}

function drawEndPanel(ctx, state, ui, t, won) {
  ctx.fillStyle = 'rgba(3,5,12,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 680;
  const h = 470;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = '#0d1730';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = won ? PALETTE.gold : PALETTE.rose;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (won) {
    for (let i = 0; i < 5; i += 1) drawShardIcon(ctx, x + w / 2 - 90 + i * 45, y + 62, 13, t + i);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 38px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE FAR BEACON IS LIT', x + w / 2, y + 122);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.body;
    ctx.fillText('Light runs down the Silent Reach. Every charted system answers.', x + w / 2, y + 150);
  } else {
    drawShip(ctx, x + w / 2, y + 62, 0.5, 1.6, t, 0.05);
    ctx.fillStyle = PALETTE.rose;
    ctx.font = '700 38px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE LANTERN GOES DARK', x + w / 2, y + 122);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = FONT.body;
    wrapText(ctx, state.overReason, x + 80, y + 148, w - 160, 19, 3);
  }
  ctx.textAlign = 'left';
  const summary = surveySummary(state);
  const rows = [
    ['Final score', formatCredits(finalScore(state))],
    ['Survey days', String(summary.day)],
    ['Systems charted', `${summary.charted}/${summary.systems}`],
    ['Worlds scanned', String(summary.scans)],
    ['Landings', String(summary.landings)],
    ['Jumps made', String(summary.jumps)],
    ['Beacon Shards', `${summary.shards}/5`],
    ['Credits held', `◈ ${formatCredits(summary.credits)}`],
    ['Log entries', String(summary.discoveries)],
  ];
  let ry = y + 196;
  ctx.font = FONT.body;
  for (const [label, value] of rows) {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(label, x + 120, ry);
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - 120, ry);
    ctx.textAlign = 'left';
    ry += 22;
  }
  drawButton(ctx, ui, 'restart', x + w / 2 - 130, y + h - 62, 260, 42, 'NEW SURVEY [R]', true, PALETTE.gold);
}

export function drawWin(ctx, state, ui, t) {
  drawEndPanel(ctx, state, ui, t, true);
}

export function drawGameOver(ctx, state, ui, t) {
  drawEndPanel(ctx, state, ui, t, false);
}

export function drawPlanetPreview(ctx, planet, x, y, t) {
  drawPlanet(ctx, planet, x, y, t, 1.4);
}

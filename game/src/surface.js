// Planet surfaces: each landable world grows its own terrain from its seed — craters, ridges,
// hazard pools and glowing resource nodes — and the rover drives it with momentum, a draining
// battery and a collection arm. Richer scans seed richer ground, and one node may be a shard.

import { SHIP } from './config.js';
import { addCargo } from './economy.js';
import { addDiscovery } from './logbook.js';
import { clamp, streamFor } from './random.js';
import { pushToast } from './state.js';

export const SURFACE_W = 860;
export const SURFACE_H = 640;

export function generateSurface(planet, scannerLevel) {
  const rng = streamFor(planet.seed, `surface:${planet.id}`);
  const tiles = [];
  const cols = 43;
  const rows = 32;
  const cell = 20;
  const coarse = [];
  const coarseCols = 8;
  const coarseRows = 7;
  for (let i = 0; i < coarseCols * coarseRows; i += 1) coarse.push(rng.next());
  const coarseAt = (cx, cy) => coarse[Math.min(coarseRows - 1, Math.max(0, cy)) * coarseCols + Math.min(coarseCols - 1, Math.max(0, cx))];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const gx = (x / cols) * (coarseCols - 1);
      const gy = (y / rows) * (coarseRows - 1);
      const x0 = Math.floor(gx);
      const y0 = Math.floor(gy);
      const fx = gx - x0;
      const fy = gy - y0;
      const smooth = (coarseAt(x0, y0) * (1 - fx) + coarseAt(x0 + 1, y0) * fx) * (1 - fy)
        + (coarseAt(x0, y0 + 1) * (1 - fx) + coarseAt(x0 + 1, y0 + 1) * fx) * fy;
      const wave = Math.sin(x * 0.22 + planet.seed % 7) * Math.cos(y * 0.19 + planet.seed % 5);
      const h = clamp(0.5 + (smooth - 0.5) * 0.6 + wave * 0.08, 0, 1);
      tiles.push({ x, y, h, rough: h > 0.78, speck: rng.next() });
    }
  }
  const craters = [];
  for (let i = 0; i < 7; i += 1) craters.push({ x: rng.range(60, SURFACE_W - 60), y: rng.range(60, SURFACE_H - 60), r: rng.range(18, 46) });
  const hazards = [];
  const hazardCount = planet.hazard === 'none' ? 0 : 3 + Math.floor(rng.next() * 3);
  for (let i = 0; i < hazardCount; i += 1) hazards.push({ x: rng.range(80, SURFACE_W - 80), y: rng.range(110, SURFACE_H - 80), r: rng.range(26, 52), kind: planet.hazard });
  const nodes = [];
  const nodeCount = 6 + planet.ore + planet.crystal + scannerLevel;
  for (let i = 0; i < nodeCount; i += 1) {
    const kind = i % 3 === 2 ? 'crystal' : 'ore';
    nodes.push({
      id: i,
      x: rng.range(50, SURFACE_W - 50),
      y: rng.range(95, SURFACE_H - 50),
      kind,
      amount: kind === 'crystal' ? rng.int(1, 2) : rng.int(1, 3),
      taken: false,
      shard: false,
      relic: false,
      glow: rng.range(0, Math.PI * 2),
    });
  }
  if (planet.site === 'ruin' || planet.hasShard) {
    nodes.push({ id: nodes.length, x: rng.range(140, SURFACE_W - 140), y: rng.range(120, SURFACE_H - 120), kind: 'relic', amount: 1, taken: false, shard: planet.hasShard, relic: true, glow: 0 });
  }
  return {
    planetId: planet.id,
    tiles,
    cols,
    rows,
    cell,
    craters,
    hazards,
    nodes,
    lander: { x: 90, y: SURFACE_H - 90 },
    rover: { x: 130, y: SURFACE_H - 90, vx: 0, vy: 0, angle: -0.4, battery: 100, tracks: [] },
    collected: { ore: 0, crystal: 0, relics: 0, shard: false },
    time: 0,
  };
}

export function surfaceTileAt(surface, x, y) {
  const col = clamp(Math.floor(x / surface.cell), 0, surface.cols - 1);
  const row = clamp(Math.floor(y / surface.cell), 0, surface.rows - 1);
  return surface.tiles[row * surface.cols + col];
}

export function roverInHazard(surface) {
  const rover = surface.rover;
  for (const hazard of surface.hazards) {
    const dx = rover.x - hazard.x;
    const dy = rover.y - hazard.y;
    if (dx * dx + dy * dy < hazard.r * hazard.r) return hazard;
  }
  return null;
}

export function nearestNode(surface, maxDist) {
  const rover = surface.rover;
  let best = null;
  let bestDist = maxDist;
  for (const node of surface.nodes) {
    if (node.taken) continue;
    const dx = node.x - rover.x;
    const dy = node.y - rover.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

export function collectNode(state, surface, node) {
  if (!node || node.taken) return null;
  node.taken = true;
  const planetName = surface.planetName || 'the surface';
  if (node.shard) {
    state.ship.shards += 1;
    surface.collected.shard = true;
    state.score += 400;
    addDiscovery(state.logbook, state.day, 'shard', `Beacon Shard recovered on ${planetName}`, `Shard ${state.ship.shards} of 5 hums in the hold. The Far Beacon feels closer. +400 score.`);
    pushToast(state, `BEACON SHARD ${state.ship.shards}/5 recovered!`);
    return 'shard';
  }
  if (node.relic) {
    const fits = addCargo(state, 'relics', 1);
    surface.collected.relics += fits;
    state.score += 60;
    addDiscovery(state.logbook, state.day, 'resource', `Relic recovered on ${planetName}`, 'A worked stone older than the Reach charts. Stations pay well for these.');
    pushToast(state, 'Relic recovered: +1 relic, +60 score.');
    return 'relic';
  }
  const fits = addCargo(state, node.kind, node.amount);
  surface.collected[node.kind] += fits;
  state.score += fits * 4;
  pushToast(state, `Collected ${fits} ${node.kind}.`);
  return node.kind;
}

export function updateRover(state, surface, input, dt) {
  const rover = surface.rover;
  const speed = SHIP.roverSpeed[state.ship.upgrades.rover];
  const accel = 420;
  let ax = 0;
  let ay = 0;
  if (input.left) ax -= accel;
  if (input.right) ax += accel;
  if (input.up) ay -= accel;
  if (input.down) ay += accel;
  const tile = surfaceTileAt(surface, rover.x, rover.y);
  const grip = tile && tile.rough ? 0.55 : 1;
  rover.vx = (rover.vx + ax * grip * dt) * Math.pow(0.12, dt);
  rover.vy = (rover.vy + ay * grip * dt) * Math.pow(0.12, dt);
  const velocity = Math.sqrt(rover.vx * rover.vx + rover.vy * rover.vy);
  if (velocity > speed) {
    rover.vx = (rover.vx / velocity) * speed;
    rover.vy = (rover.vy / velocity) * speed;
  }
  rover.x = clamp(rover.x + rover.vx * dt, 24, SURFACE_W - 24);
  rover.y = clamp(rover.y + rover.vy * dt, 24, SURFACE_H - 24);
  if (velocity > 12) rover.angle = Math.atan2(rover.vy, rover.vx);
  rover.battery = Math.max(0, rover.battery - dt * (velocity > 20 ? 1.5 : 0.35));
  surface.time += dt;
  if (velocity > 30 && surface.time % 0.12 < dt) {
    rover.tracks.push({ x: rover.x, y: rover.y, a: rover.angle });
    if (rover.tracks.length > 220) rover.tracks.shift();
  }
  const hazard = roverInHazard(surface);
  if (hazard) {
    rover.battery = Math.max(0, rover.battery - dt * 6);
    if (surface.time % 1 < dt) pushToast(state, `Hazard: ${hazard.kind} draining the rover battery.`);
  }
  if (rover.battery <= 0) {
    rover.x = surface.lander.x + 40;
    rover.y = surface.lander.y;
    rover.vx = 0;
    rover.vy = 0;
    rover.battery = 45;
    state.ship.hull = Math.max(1, state.ship.hull - 4);
    pushToast(state, 'Rover battery spent: towed back to the lander. Hull -4.');
    addDiscovery(state.logbook, state.day, 'warning', 'Rover towed to the lander', 'The battery died out on the flats. The winch did the rest.');
  }
  const armReach = 34 + state.ship.upgrades.rover * 7;
  const node = nearestNode(surface, armReach);
  if (node && input.collect) collectNode(state, surface, node);
  return { velocity, hazard: hazard ? hazard.kind : null, nodeNear: node ? node.kind : null };
}

export function nearLander(surface, maxDist = 70) {
  const dx = surface.rover.x - surface.lander.x;
  const dy = surface.rover.y - surface.lander.y;
  return dx * dx + dy * dy < maxDist * maxDist;
}

export function surfaceRemaining(surface) {
  return surface.nodes.filter((n) => !n.taken).length;
}

// Screenshot scenes behind ?shot=galaxy|system|surface|station, each played forward with the game's real rules.

import { STEP } from './config.js';
import { buyFuel, purchaseUpgrade, repairHull, sellAllCargo, scoopGas } from './economy.js';
import { resolveEventChoice } from './events.js';
import { dockStation, landOnPlanet, liftOff, scanPlanet, startJump, updateScan, updateTravel } from './exploration.js';
import { neighboursOf } from './galaxy.js';
import { spawnThrust, updateParticles } from './renderArt.js';
import { shipScreenPos } from './renderGalaxy.js';
import { createGameState, pushToast, VIEW_GALAXY, VIEW_STATION, VIEW_SURFACE, VIEW_SYSTEM } from './state.js';
import { planetScreenPos, systemCentre } from './renderSystem.js';
import { nearLander, nearestNode, updateRover } from './surface.js';

export function findPath(state, targetId, maxHop) {
  const prev = new Map([[state.ship.systemId, null]]);
  const queue = [state.ship.systemId];
  while (queue.length) {
    const id = queue.shift();
    if (id === targetId) break;
    for (const n of neighboursOf(state.galaxy.routes, id)) {
      if (maxHop && n.dist > maxHop) continue;
      if (!prev.has(n.id)) {
        prev.set(n.id, id);
        queue.push(n.id);
      }
    }
  }
  if (!prev.has(targetId)) return null;
  const path = [];
  let cur = targetId;
  while (cur !== null && cur !== undefined) {
    path.unshift(cur);
    cur = prev.get(cur);
  }
  return path.slice(1);
}

export function resolveAnyEvent(state) {
  let guard = 0;
  while (state.event && guard < 6) {
    resolveEventChoice(state, 0);
    guard += 1;
  }
}

export function scanAllPlanets(state, leaveOneUnscanned = false) {
  const system = state.galaxy.systems[state.ship.systemId];
  let left = leaveOneUnscanned;
  for (const planet of system.planets) {
    if (planet.scanned) continue;
    if (left) {
      left = false;
      continue;
    }
    if (scanPlanet(state, planet.id)) {
      let guard = 0;
      while (state.scan && guard < 400) {
        updateScan(state, STEP);
        guard += 1;
      }
    }
  }
}

export function driveRoverTo(state, targetX, targetY, maxSteps = 2400, stopDist = 14, collect = true) {
  const surface = state.surface;
  if (!surface) return false;
  for (let i = 0; i < maxSteps; i += 1) {
    const dx = targetX - surface.rover.x;
    const dy = targetY - surface.rover.y;
    if (Math.hypot(dx, dy) <= stopDist) return true;
    const input = {
      left: dx < -6,
      right: dx > 6,
      up: dy < -6,
      down: dy > 6,
      collect,
    };
    updateRover(state, surface, input, STEP);
  }
  return Math.hypot(targetX - surface.rover.x, targetY - surface.rover.y) <= stopDist + 10;
}

export function harvestSurface(state, maxNodes = 99, stopBeforeShard = false) {
  const surface = state.surface;
  if (!surface) return 0;
  let taken = 0;
  let guard = 0;
  while (taken < maxNodes && guard < 40) {
    guard += 1;
    const targets = surface.nodes.filter((n) => !n.taken && !(stopBeforeShard && n.shard));
    if (!targets.length) break;
    targets.sort((a, b) => Math.hypot(a.x - surface.rover.x, a.y - surface.rover.y) - Math.hypot(b.x - surface.rover.x, b.y - surface.rover.y));
    const node = targets[0];
    const before = surface.nodes.filter((n) => n.taken).length;
    driveRoverTo(state, node.x, node.y, 2400, 10);
    const after = surface.nodes.filter((n) => n.taken).length;
    if (after === before) {
      const near = nearestNode(surface, 60);
      if (near) {
        updateRover(state, surface, { left: false, right: false, up: false, down: false, collect: true }, STEP);
      } else break;
    }
    taken = surface.nodes.filter((n) => n.taken).length;
  }
  return taken;
}

export function landHarvestLift(state, planet, maxNodes = 99, stopBeforeShard = false) {
  if (!landOnPlanet(state, planet.id)) return false;
  harvestSurface(state, maxNodes, stopBeforeShard);
  driveRoverTo(state, state.surface.lander.x + 30, state.surface.lander.y, 2400, 16);
  if (!nearLander(state.surface)) driveRoverTo(state, state.surface.lander.x, state.surface.lander.y, 2400, 8);
  return liftOff(state);
}

export function refitAtStation(state, upgrades = []) {
  const system = state.galaxy.systems[state.ship.systemId];
  if (!system.station) return false;
  dockStation(state);
  sellAllCargo(state);
  buyFuel(state, 100);
  repairHull(state, 200);
  for (const key of upgrades) purchaseUpgrade(state, key);
  state.view = VIEW_SYSTEM;
  return true;
}

export function jumpAlong(state, targetId) {
  const system = state.galaxy.systems[state.ship.systemId];
  if (state.ship.fuel < 45) {
    if (system.station) {
      dockStation(state);
      buyFuel(state, 100);
      state.view = VIEW_SYSTEM;
    } else {
      const gas = system.planets.find((p) => p.kind === 'gas' && p.scanned);
      if (gas) scoopGas(state, gas);
    }
  }
  if (!startJump(state, targetId)) return false;
  let guard = 0;
  while (state.travel && guard < 600) {
    updateTravel(state, STEP);
    guard += 1;
  }
  resolveAnyEvent(state);
  return state.ship.systemId === targetId;
}

export function shardSystems(state) {
  return state.galaxy.systems.filter((s) => s.planets.some((p) => p.hasShard));
}

export function playSurvey(seed, options = {}) {
  const state = createGameState(seed);
  state.started = true;
  scanAllPlanets(state);
  const home = state.galaxy.systems[0];
  const homeLandable = home.planets.filter((p) => p.landable && p.scanned);
  if (homeLandable.length) landHarvestLift(state, homeLandable[0], 6);
  refitAtStation(state, ['scanner', 'engine']);
  const candidates = shardSystems(state)
    .map((s) => ({ system: s, path: findPath(state, s.id, 285) }))
    .filter((c) => c.path)
    .sort((a, b) => a.path.length - b.path.length);
  const target = candidates.length ? candidates[0] : null;
  if (!target) return state;
  let hops = 0;
  for (const hop of target.path) {
    if (!jumpAlong(state, hop)) break;
    hops += 1;
    const arrived = state.galaxy.systems[state.ship.systemId];
    const isShardSystem = arrived.id === target.system.id;
    scanAllPlanets(state, isShardSystem && options.leaveOneUnscanned);
    if (isShardSystem) {
      const shardPlanet = arrived.planets.find((p) => p.hasShard);
      if (shardPlanet && options.landShard) {
        landOnPlanet(state, shardPlanet.id);
        harvestSurface(state, 3, true);
        const shardNode = state.surface.nodes.find((n) => n.shard && !n.taken);
        if (shardNode) {
          driveRoverTo(state, shardNode.x - 30, shardNode.y + 18, 2400, 4, false);
          state.surface.rover.angle = Math.atan2(shardNode.y - state.surface.rover.y, shardNode.x - state.surface.rover.x);
        }
        pushToast(state, `Beacon resonance peak — the shard is right here on ${shardPlanet.name}.`);
        state.view = VIEW_SURFACE;
        return state;
      }
      if (shardPlanet && !options.stopAtShardSystem) {
        landHarvestLift(state, shardPlanet, 99);
      }
      if (options.stopAtShardSystem) {
        const rich = arrived.planets.filter((p) => p.landable && p.scanned && !p.hasShard).sort((a, b) => b.ore + b.crystal - (a.ore + a.crystal))[0];
        if (rich) landHarvestLift(state, rich, 4);
        state.selectedPlanetId = shardPlanet ? shardPlanet.id : null;
        const unscanned = arrived.planets.find((p) => !p.scanned);
        if (unscanned && scanPlanet(state, unscanned.id)) state.scan.t = 0.62;
        if (shardPlanet) pushToast(state, `BEACON RESONANCE on ${shardPlanet.name} — a shard sleeps there. Land and dig it out.`);
        state.view = VIEW_SYSTEM;
        return state;
      }
    } else {
      const rich = arrived.planets.filter((p) => p.landable && p.scanned).sort((a, b) => b.ore + b.crystal - (a.ore + a.crystal))[0];
      if (rich && hops % 2 === 1) landHarvestLift(state, rich, 5);
      if (arrived.station) refitAtStation(state, hops > 2 ? ['cargo'] : []);
    }
  }
  const beaconPath = findPath(state, state.galaxy.beaconId, 400);
  if (beaconPath && beaconPath.length) {
    jumpAlong(state, beaconPath[0]);
    scanAllPlanets(state);
    const here = state.galaxy.systems[state.ship.systemId];
    if (here.station) refitAtStation(state, ['hull']);
  }
  return state;
}

export function bestSystemTime(state) {
  const centre = systemCentre();
  const system = state.galaxy.systems[state.ship.systemId];
  let bestT = 3.1;
  let bestScore = -Infinity;
  for (let t = 0; t < 90; t += 0.35) {
    const points = system.planets.map((p) => planetScreenPos(p, centre, t));
    let minPair = Infinity;
    for (let i = 0; i < points.length; i += 1) {
      for (let j = i + 1; j < points.length; j += 1) {
        minPair = Math.min(minPair, Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y));
        if (Math.abs(points[i].x - points[j].x) < 210 && Math.abs(points[i].y - points[j].y) < 34) minPair -= 60;
      }
    }
    let cardPenalty = 0;
    for (const p of points) {
      if (p.x < 560 && p.y > 520) cardPenalty += 60;
      if (Math.hypot(p.x - centre.x, p.y - centre.y) < 95) cardPenalty += 45;
    }
    const shardAt = points[system.planets.findIndex((p) => p.hasShard)];
    if (shardAt && shardAt.y < centre.y - 55) cardPenalty += 90;
    const score = minPair - cardPenalty;
    if (score > bestScore) {
      bestScore = score;
      bestT = t;
    }
  }
  return bestT;
}

export function stageJumpWake(state, t) {
  for (let i = 0; i < 26; i += 1) {
    const ship = shipScreenPos(state, t);
    spawnThrust(state.particles, ship.x, ship.y, ship.angle, 3);
    updateParticles(state.particles, STEP);
  }
}

export function stageShot(name, seed) {
  if (name === 'system') {
    const state = playSurvey(seed, { stopAtShardSystem: true, leaveOneUnscanned: true });
    return { state, t: bestSystemTime(state) };
  }
  if (name === 'surface') {
    const state = playSurvey(seed, { landShard: true });
    if (state.view !== VIEW_SURFACE) {
      const system = state.galaxy.systems[state.ship.systemId];
      const planet = system.planets.find((p) => p.landable && p.scanned) || system.planets.find((p) => p.landable);
      if (planet) {
        if (!planet.scanned) scanAllPlanets(state);
        landOnPlanet(state, planet.id);
        harvestSurface(state, 3, true);
      }
    }
    return { state, t: 4.2 };
  }
  if (name === 'station') {
    const state = playSurvey(seed, {});
    let guard = 0;
    while (!state.galaxy.systems[state.ship.systemId].station && guard < 8) {
      guard += 1;
      const station = state.galaxy.systems.find((s) => s.station && findPath(state, s.id, 400));
      if (!station) break;
      const path = findPath(state, station.id, 400);
      if (!path || !path.length) break;
      if (!jumpAlong(state, path[0])) break;
      scanAllPlanets(state);
    }
    const here = state.galaxy.systems[state.ship.systemId];
    if (here.station) {
      const rich = here.planets.find((p) => p.landable && p.scanned);
      if (rich && state.ship.ore + state.ship.crystal === 0) landHarvestLift(state, rich, 4);
      dockStation(state);
      pushToast(state, `Docked at ${here.name} station — sell cargo, refuel, refit the Lantern.`);
      state.view = VIEW_STATION;
    }
    return { state, t: 2.6 };
  }
  const state = playSurvey(seed, {});
  for (let extra = 0; extra < 2; extra += 1) {
    const path = findPath(state, state.galaxy.beaconId, 470);
    if (!path || !path.length) break;
    if (!jumpAlong(state, path[0])) break;
    scanAllPlanets(state);
    const here = state.galaxy.systems[state.ship.systemId];
    const rich = here.planets.filter((p) => p.landable && p.scanned).sort((a, b) => b.ore + b.crystal - (a.ore + a.crystal))[0];
    if (rich && extra === 0) landHarvestLift(state, rich, 4);
    if (here.station) refitAtStation(state, []);
  }
  const beaconPath = findPath(state, state.galaxy.beaconId, 470);
  const next = beaconPath && beaconPath.length ? beaconPath[0] : null;
  if (next !== null && startJump(state, next)) {
    state.travel.t = 0.58;
    state.selectedSystemId = next;
    stageJumpWake(state, 2.4);
  } else {
    const near = neighboursOf(state.galaxy.routes, state.ship.systemId)[0];
    state.selectedSystemId = near ? near.id : null;
  }
  state.view = VIEW_GALAXY;
  return { state, t: 2.4 };
}

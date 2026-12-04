// The verbs of the voyage: jump between systems, scan a world, land the rover, work a site and
// light the Far Beacon. Each verb prices itself in fuel, hull and days before it fires, checks
// the ship can pay, then writes what it found into the log — exploration as a chain of decisions.

import { SHIP, SURVEY } from './config.js';
import { rollEvent, strandedCheck } from './events.js';
import { neighboursOf, routeDistance } from './galaxy.js';
import { addDiscovery, recordPlanetKind } from './logbook.js';
import { clamp } from './random.js';
import { currentSystem, endSurvey, engineRangeOf, findPlanet, pushToast, refreshObjectives, VIEW_GALAXY, VIEW_STATION, VIEW_SURFACE, VIEW_SYSTEM } from './state.js';
import { generateSurface, nearLander } from './surface.js';
import { addCargo } from './economy.js';

export function jumpCost(state, fromId, toId) {
  const dist = routeDistance(state.galaxy.routes, fromId, toId);
  if (dist === null) return null;
  const efficiency = SHIP.engineEfficiency[state.ship.upgrades.engine];
  return {
    dist,
    fuel: Math.ceil(dist * SHIP.jumpFuelPerUnit * efficiency),
    days: Math.max(0.6, dist * SHIP.jumpDaysPerUnit),
    inRange: dist <= engineRangeOf(state.ship),
  };
}

export function reachableSystems(state) {
  return neighboursOf(state.galaxy.routes, state.ship.systemId).map((n) => {
    const cost = jumpCost(state, state.ship.systemId, n.id);
    return { ...n, fuel: cost ? cost.fuel : Infinity, days: cost ? cost.days : 0, inRange: cost ? cost.inRange : false, affordable: cost ? state.ship.fuel >= cost.fuel : false };
  });
}

export function chartSystem(state, system, arrived) {
  const first = !system.charted;
  system.charted = true;
  system.visited = true;
  if (first) {
    state.score += SURVEY.scorePerSystem;
    const label = system.epithet ? `${system.name}, ${system.epithet}` : system.name;
    addDiscovery(state.logbook, state.day, 'system', `Charted ${label}`, `${system.starName} with ${system.planets.length} worlds${system.station ? ' and a guild station' : ''}${system.beacon ? ' — the Far Beacon itself' : ''}. +${SURVEY.scorePerSystem} score.`);
  } else if (arrived) {
    state.message = `Back at ${system.name}.`;
  }
  refreshObjectives(state);
  return first;
}

export function startJump(state, toId) {
  if (state.travel || state.event) return false;
  const fromId = state.ship.systemId;
  const cost = jumpCost(state, fromId, toId);
  const target = state.galaxy.systems[toId];
  if (!cost) {
    pushToast(state, `No charted route to ${target.name}. Jump along a drawn route.`);
    return false;
  }
  if (!cost.inRange) {
    pushToast(state, `${target.name} is beyond engine range (${Math.round(cost.dist)} > ${engineRangeOf(state.ship)}). Upgrade the Ion Engine.`);
    return false;
  }
  if (state.ship.fuel < cost.fuel) {
    pushToast(state, `Jump needs ${cost.fuel} fuel. You have ${Math.floor(state.ship.fuel)}. Refuel or scoop a gas giant.`);
    return false;
  }
  state.ship.fuel -= cost.fuel;
  state.day += cost.days;
  state.ship.jumps += 1;
  state.travel = { fromId, toId, t: 0, duration: clamp(cost.dist / 150, 0.9, 2.2), fuel: cost.fuel };
  state.view = VIEW_GALAXY;
  state.selectedPlanetId = null;
  pushToast(state, `Jumping to ${target.name}: ${cost.fuel} fuel, ${cost.days.toFixed(1)} days.`);
  return true;
}

export function updateTravel(state, dt) {
  if (!state.travel) return false;
  state.travel.t += dt / state.travel.duration;
  if (state.travel.t < 1) return false;
  const arrived = state.galaxy.systems[state.travel.toId];
  state.ship.systemId = arrived.id;
  state.travel = null;
  chartSystem(state, arrived, true);
  state.view = VIEW_SYSTEM;
  pushToast(state, `Arrived at ${arrived.name}. Scan its worlds.`);
  if (arrived.beacon) checkBeacon(state);
  rollEvent(state, `jump:${arrived.id}`);
  strandedCheck(state);
  return true;
}

export function scanPlanet(state, planetId) {
  const planet = findPlanet(state, planetId);
  if (!planet || state.scan) return false;
  if (planet.systemId !== state.ship.systemId) {
    pushToast(state, 'The scanner only reaches worlds in this system.');
    return false;
  }
  state.scan = { planetId, t: 0, duration: 1.1 };
  return true;
}

export function finishScan(state, planet) {
  const first = !planet.scanned;
  planet.scanned = true;
  state.ship.scans += 1;
  state.day += SHIP.scanDays;
  const scanner = state.ship.upgrades.scanner;
  if (first) {
    state.score += SURVEY.scorePerPlanet;
    recordPlanetKind(state.logbook, state.day, planet);
    const finds = [];
    if (planet.ore > 0) finds.push(`ore ${planet.ore + scanner}`);
    if (planet.crystal > 0) finds.push(`crystal ${planet.crystal + scanner}`);
    if (planet.kind === 'gas') finds.push('scoopable fuel');
    if (planet.hasShard && scanner >= 1) finds.push('BEACON RESONANCE');
    else if (planet.hasShard) finds.push('a strange resonance (upgrade scanner)');
    if (planet.site) finds.push(`site: ${planet.site}`);
    addDiscovery(state.logbook, state.day, 'planet', `Scanned ${planet.name} (${planet.kindName})`, `Finds: ${finds.join(', ') || 'barren readings'}. Hazard: ${planet.hazard}. +${SURVEY.scorePerPlanet} score.`);
    pushToast(state, `Scan complete: ${planet.name} — ${finds.join(', ') || 'nothing rich'}.`);
  } else {
    pushToast(state, `${planet.name} rescanned: readings unchanged.`);
  }
  refreshObjectives(state);
  return first;
}

export function updateScan(state, dt) {
  if (!state.scan) return false;
  state.scan.t += dt / state.scan.duration;
  if (state.scan.t < 1) return false;
  const planet = findPlanet(state, state.scan.planetId);
  state.scan = null;
  if (planet) finishScan(state, planet);
  return true;
}

export function landOnPlanet(state, planetId) {
  const planet = findPlanet(state, planetId);
  if (!planet) return false;
  if (!planet.scanned) {
    pushToast(state, `Scan ${planet.name} before landing: blind landings wreck rovers.`);
    return false;
  }
  if (!planet.landable) {
    pushToast(state, `${planet.name} is a gas giant: no surface to land on. Scoop its fuel instead.`);
    return false;
  }
  const surface = generateSurface(planet, state.ship.upgrades.scanner);
  surface.planetName = planet.name;
  state.surface = surface;
  planet.landed = true;
  state.ship.landings += 1;
  state.day += SHIP.landDays;
  state.view = VIEW_SURFACE;
  addDiscovery(state.logbook, state.day, 'landing', `Landed on ${planet.name}`, `${planet.kindName} ground, hazard ${planet.hazard}. ${surface.nodes.length} resource nodes on the scanner.`);
  pushToast(state, `Touchdown on ${planet.name}. Drive with WASD, collect with E.`);
  return true;
}

export function liftOff(state) {
  if (!state.surface) return false;
  if (!nearLander(state.surface)) {
    pushToast(state, 'Return the rover to the lander before lifting off.');
    return false;
  }
  const planet = findPlanet(state, state.surface.planetId);
  const gathered = state.surface.collected;
  if (planet && surfaceDepleted(state.surface)) planet.depleted = true;
  addDiscovery(state.logbook, state.day, 'landing', `Lifted off from ${planet ? planet.name : 'the surface'}`, `Brought up ore ${gathered.ore}, crystal ${gathered.crystal}, relics ${gathered.relics}${gathered.shard ? ' and a Beacon Shard' : ''}.`);
  state.surface = null;
  state.view = VIEW_SYSTEM;
  state.day += 0.3;
  refreshObjectives(state);
  return true;
}

export function surfaceDepleted(surface) {
  return surface.nodes.every((n) => n.taken);
}

export function workSite(state, planetId) {
  const planet = findPlanet(state, planetId);
  if (!planet || !planet.scanned || !planet.site || planet.siteTaken) return false;
  planet.siteTaken = true;
  state.day += 0.6;
  let detail = '';
  if (planet.site === 'derelict') {
    const ore = addCargo(state, 'ore', 4);
    state.ship.credits += 40;
    detail = `Derelict stripped: ore +${ore}, +40 credits.`;
  } else if (planet.site === 'anomaly') {
    state.score += 120;
    detail = 'The anomaly sang back at the scanner. +120 score and a page of impossible readings.';
  } else if (planet.site === 'comet') {
    const crystal = addCargo(state, 'crystal', 2);
    detail = `Comet ice mined in passing: crystal +${crystal}.`;
  } else {
    const relic = addCargo(state, 'relics', 1);
    state.score += 60;
    detail = `Ruin surveyed from orbit: relic +${relic} beamed up by drone. Land for the rest.`;
  }
  addDiscovery(state.logbook, state.day, 'resource', `Site worked at ${planet.name}: ${planet.site}`, detail);
  pushToast(state, detail);
  refreshObjectives(state);
  return true;
}

export function dockStation(state) {
  const system = currentSystem(state);
  if (!system.station) {
    pushToast(state, `No station at ${system.name}. Guild stations are marked ⌂ on the chart.`);
    return false;
  }
  state.view = VIEW_STATION;
  addDiscovery(state.logbook, state.day, 'station', `Docked at ${system.name} station`, `Fuel ${Math.floor(state.ship.fuel)}, hull ${Math.ceil(state.ship.hull)}, credits ${state.ship.credits}.`);
  return true;
}

export function checkBeacon(state) {
  const system = currentSystem(state);
  if (!system.beacon) return false;
  if (state.ship.shards >= SURVEY.shards) {
    state.beaconLit = true;
    state.score += 1000;
    refreshObjectives(state);
    addDiscovery(state.logbook, state.day, 'shard', 'THE FAR BEACON IS LIT', 'Five shards seated. Light runs down the Reach like a struck bell. The survey is complete.');
    endSurvey(state, true, 'lit');
    return true;
  }
  pushToast(state, `The Far Beacon is dark: it needs ${SURVEY.shards} shards. You carry ${state.ship.shards}.`);
  addDiscovery(state.logbook, state.day, 'warning', 'Far Beacon reached, unlit', `The socket array is empty. ${SURVEY.shards - state.ship.shards} shards still sleep in the Reach.`);
  return false;
}

export function systemSummary(system) {
  const scanned = system.planets.filter((p) => p.scanned).length;
  const shards = system.planets.filter((p) => p.hasShard && p.scanned).length;
  return { planets: system.planets.length, scanned, shards, station: system.station, beacon: system.beacon };
}

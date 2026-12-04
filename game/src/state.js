// The whole survey in one state object: the galaxy, the ship and its figures, the cargo hold,
// the objectives, the current view and everything in motion (jumps, scans, the rover). Logic
// modules change this state; renderers only read it, which keeps the rules testable headlessly.

import { SHIP, SURVEY } from './config.js';
import { generateGalaxy } from './galaxy.js';
import { addDiscovery, createLogbook } from './logbook.js';

export const VIEW_TITLE = 'title';
export const VIEW_GALAXY = 'galaxy';
export const VIEW_SYSTEM = 'system';
export const VIEW_SURFACE = 'surface';
export const VIEW_STATION = 'station';
export const VIEW_LOG = 'log';
export const VIEW_WIN = 'win';
export const VIEW_OVER = 'over';

export function createShip() {
  return {
    systemId: 0,
    hull: SHIP.hullMax,
    fuel: SURVEY.startFuel,
    credits: SURVEY.startCredits,
    ore: 0,
    crystal: 0,
    relics: 0,
    shards: 0,
    upgrades: { engine: 0, scanner: 0, cargo: 0, hull: 0, rover: 0 },
    jumps: 0,
    scans: 0,
    landings: 0,
  };
}

export function cargoUsed(ship) {
  return ship.ore + ship.crystal + ship.relics * 3;
}

export function cargoCapacity(ship) {
  return SHIP.cargoCapacity[ship.upgrades.cargo];
}

export function hullMaxOf(ship) {
  return SHIP.hullPlating[ship.upgrades.hull];
}

export function engineRangeOf(ship) {
  return SHIP.engineRange[ship.upgrades.engine];
}

export function createObjectives() {
  return [
    { key: 'chart', label: `Chart ${SURVEY.chartGoal} star systems`, target: SURVEY.chartGoal, value: 1, done: false },
    { key: 'shards', label: `Recover ${SURVEY.shards} Beacon Shards`, target: SURVEY.shards, value: 0, done: false },
    { key: 'beacon', label: 'Reach the Far Beacon and light it', target: 1, value: 0, done: false },
    { key: 'codex', label: 'Scan one world of every kind', target: 10, value: 0, done: false },
  ];
}

export function createGameState(seed) {
  const galaxy = generateGalaxy(seed);
  const state = {
    seed,
    galaxy,
    ship: createShip(),
    day: SURVEY.startDay,
    score: 0,
    view: VIEW_GALAXY,
    started: false,
    paused: false,
    muted: false,
    won: false,
    over: false,
    overReason: '',
    selectedSystemId: null,
    selectedPlanetId: null,
    travel: null,
    scan: null,
    surface: null,
    event: null,
    toast: null,
    toastT: 0,
    particles: [],
    objectives: createObjectives(),
    logbook: createLogbook(),
    beaconLit: false,
    eventCounter: 0,
    message: 'Chart the Silent Reach. Find the five Beacon Shards.',
  };
  addDiscovery(state.logbook, state.day, 'system', 'Survey begun at Lantern Home', 'The SV Lantern casts off. Five Beacon Shards sleep somewhere in the Silent Reach.');
  addDiscovery(state.logbook, state.day, 'objective', 'Orders received', `Chart ${SURVEY.chartGoal} systems, recover ${SURVEY.shards} shards, then light the Far Beacon.`);
  return state;
}

export function currentSystem(state) {
  return state.galaxy.systems[state.ship.systemId];
}

export function findPlanet(state, planetId) {
  for (const system of state.galaxy.systems) {
    for (const planet of system.planets) if (planet.id === planetId) return planet;
  }
  return null;
}

export function selectedSystem(state) {
  return state.selectedSystemId === null ? null : state.galaxy.systems[state.selectedSystemId];
}

export function selectedPlanet(state) {
  return state.selectedPlanetId ? findPlanet(state, state.selectedPlanetId) : null;
}

export function refreshObjectives(state) {
  const charted = state.galaxy.systems.filter((s) => s.charted).length;
  const kinds = Object.keys(state.logbook.codex).filter((k) => state.logbook.codex[k] > 0).length;
  for (const objective of state.objectives) {
    if (objective.key === 'chart') objective.value = charted;
    if (objective.key === 'shards') objective.value = state.ship.shards;
    if (objective.key === 'beacon') objective.value = state.beaconLit ? 1 : 0;
    if (objective.key === 'codex') objective.value = kinds;
    if (!objective.done && objective.value >= objective.target) {
      objective.done = true;
      state.score += 250;
      addDiscovery(state.logbook, state.day, 'objective', `Objective complete: ${objective.label}`, 'The survey office marks it done. +250 score.');
    }
  }
  return state.objectives;
}

export function addScore(state, points, why) {
  state.score += points;
  if (why) state.message = why;
}

export function pushToast(state, text) {
  state.toast = text;
  state.toastT = 3.2;
}

export function endSurvey(state, won, reason) {
  if (won) {
    state.won = true;
    state.view = VIEW_WIN;
  } else {
    state.over = true;
    state.overReason = reason;
    state.view = VIEW_OVER;
  }
}

export function finalScore(state) {
  const dayBonus = Math.max(0, 120 - Math.floor(state.day)) * SURVEY.scorePerDaySaved;
  return state.score + state.ship.credits + dayBonus + state.ship.shards * 50;
}

export function surveySummary(state) {
  return {
    seed: state.seed,
    day: Math.floor(state.day),
    score: finalScore(state),
    charted: state.galaxy.systems.filter((s) => s.charted).length,
    systems: state.galaxy.systems.length,
    scans: state.ship.scans,
    landings: state.ship.landings,
    jumps: state.ship.jumps,
    shards: state.ship.shards,
    credits: state.ship.credits,
    discoveries: state.logbook.entries.length,
    won: state.won,
  };
}

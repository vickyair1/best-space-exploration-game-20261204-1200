// Encounters between the stars: solar storms, derelicts, distress calls and comets that ask the
// captain a question with a price on each answer. Events are seeded by survey and counter, so
// the same voyage meets the same void, and every choice lands in the discovery log.

import { PRICES } from './config.js';
import { addCargo } from './economy.js';
import { addDiscovery } from './logbook.js';
import { streamFor } from './random.js';
import { endSurvey, pushToast, refreshObjectives } from './state.js';

export const EVENT_DEFS = [
  {
    key: 'storm',
    title: 'Solar storm front',
    body: 'A wall of charged light rolls across the route. The Lantern can burn fuel to skirt it, or ride the edge and trust the hull.',
    choices: [
      { label: 'Skirt it: burn 10 fuel', apply: 'stormSkirt' },
      { label: 'Ride the edge: risk hull, chance of crystal', apply: 'stormRide' },
    ],
  },
  {
    key: 'derelict',
    title: 'Silent derelict',
    body: 'A hull with no beacon drifts across the bow, cargo clamps still sealed. Boarding is quick, but old ships keep old traps.',
    choices: [
      { label: 'Board and salvage', apply: 'derelictBoard' },
      { label: 'Log it and fly on', apply: 'derelictLog' },
    ],
  },
  {
    key: 'distress',
    title: 'Distress call',
    body: 'A prospector skiff is venting air two jumps off the route. Helping costs fuel and a day; the guild pays well for rescues.',
    choices: [
      { label: 'Answer: spend 12 fuel', apply: 'distressHelp' },
      { label: 'Stay on route', apply: 'distressSkip' },
    ],
  },
  {
    key: 'comet',
    title: 'Comet crossing',
    body: 'A bright comet crosses ahead, shedding ice and old star-metal. A close pass could fill the hold, if the crew dares the tail.',
    choices: [
      { label: 'Chase the tail', apply: 'cometChase' },
      { label: 'Scan from a safe distance', apply: 'cometScan' },
    ],
  },
  {
    key: 'signal',
    title: 'Strange signal',
    body: 'A repeating pulse, too regular for nature, points off the charted routes. Following it will cost days. It might be a Beacon echo.',
    choices: [
      { label: 'Follow the pulse', apply: 'signalFollow' },
      { label: 'Note the bearing and continue', apply: 'signalNote' },
    ],
  },
];

export function rollEvent(state, context) {
  const rng = streamFor(state.seed, `event:${state.eventCounter}:${context}`);
  state.eventCounter += 1;
  if (!rng.chance(0.34)) return null;
  const def = rng.pick(EVENT_DEFS);
  state.event = { key: def.key, title: def.title, body: def.body, choices: def.choices, context, roll: rng.next() };
  return state.event;
}

export function forceEvent(state, key) {
  const def = EVENT_DEFS.find((e) => e.key === key) || EVENT_DEFS[0];
  state.event = { key: def.key, title: def.title, body: def.body, choices: def.choices, context: 'staged', roll: 0.5 };
  return state.event;
}

function damageHull(state, amount, why) {
  state.ship.hull -= amount;
  pushToast(state, `${why} Hull -${amount}.`);
  if (state.ship.hull <= 0) {
    state.ship.hull = 0;
    endSurvey(state, false, 'The SV Lantern broke up in the Silent Reach. The log was recovered; the shards were not.');
  }
}

export function resolveEventChoice(state, index) {
  const event = state.event;
  if (!event) return null;
  const choice = event.choices[index] || event.choices[0];
  const ship = state.ship;
  let outcome = '';
  switch (choice.apply) {
    case 'stormSkirt':
      ship.fuel = Math.max(0, ship.fuel - 10);
      outcome = 'The Lantern skirted the storm on a long burn. Fuel -10, hull untouched.';
      break;
    case 'stormRide': {
      const found = addCargo(state, 'crystal', 2);
      outcome = `The hull sang in the charged wind. Crystal +${found} shaken loose from the storm's edge.`;
      damageHull(state, 12, 'Storm edge scraped the hull.');
      break;
    }
    case 'derelictBoard': {
      const ore = addCargo(state, 'ore', 5);
      const relic = addCargo(state, 'relics', 1);
      ship.credits += 35;
      outcome = `Salvage hauled aboard: ore +${ore}, relic +${relic}, and 35 credits in old scrip.`;
      if (event.roll > 0.72) damageHull(state, 8, 'A derelict clamp snapped.');
      break;
    }
    case 'derelictLog':
      state.score += 30;
      outcome = 'The derelict was charted for the guild. +30 score, no risk taken.';
      break;
    case 'distressHelp':
      ship.fuel = Math.max(0, ship.fuel - 12);
      state.day += 1;
      ship.credits += 110;
      state.score += 80;
      outcome = 'The prospector lives. Guild rescue fee: +110 credits, +80 score.';
      break;
    case 'distressSkip':
      outcome = 'The call faded astern. The route, and the fuel, stayed intact.';
      break;
    case 'cometChase': {
      const crystal = addCargo(state, 'crystal', 3);
      const ore = addCargo(state, 'ore', 3);
      outcome = `Through the tail and out the other side: crystal +${crystal}, ore +${ore}.`;
      if (event.roll > 0.6) damageHull(state, 6, 'Comet grit sanded the hull.');
      break;
    }
    case 'cometScan':
      state.score += 45;
      outcome = 'A clean spectral scan from a safe distance. +45 score.';
      break;
    case 'signalFollow': {
      state.day += 1.5;
      const relic = addCargo(state, 'relics', 1);
      state.score += 90;
      outcome = `The pulse led to a buried marker buoy. Relic +${relic}, +90 score.`;
      break;
    }
    case 'signalNote':
      state.score += 20;
      outcome = 'Bearing noted in the log for a later survey. +20 score.';
      break;
    default:
      outcome = 'The moment passed.';
  }
  addDiscovery(state.logbook, state.day, 'event', event.title, outcome);
  state.event = null;
  refreshObjectives(state);
  pushToast(state, outcome);
  return outcome;
}

export function strandedCheck(state) {
  const ship = state.ship;
  const system = state.galaxy.systems[ship.systemId];
  if (ship.fuel > 1 || state.travel) return false;
  if (system.station) return false;
  const hasGas = system.planets.some((p) => p.kind === 'gas' && p.scanned);
  if (hasGas) return false;
  if (ship.credits >= PRICES.towFee) {
    ship.credits -= PRICES.towFee;
    ship.fuel = 30;
    state.day += 2;
    addDiscovery(state.logbook, state.day, 'warning', 'Towed to safety', `Out of fuel with no station near. A guild tug charged ${PRICES.towFee} credits and left 30 fuel.`);
    pushToast(state, `Towed: -${PRICES.towFee} credits, fuel 30.`);
    return true;
  }
  endSurvey(state, false, 'Stranded between stars with empty tanks and an empty purse. The Lantern drifts on, unlit.');
  return true;
}

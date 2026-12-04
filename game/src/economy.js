// The survey economy: fuel and repairs cost credits, ore and crystal sell for more than they
// cost to dig, and five upgrade ladders turn a lucky haul into longer jumps and deeper scans.
// Every purchase checks the hold and the purse first, so a figure on screen is a real decision.

import { PRICES, SHIP, UPGRADES } from './config.js';
import { addDiscovery } from './logbook.js';
import { cargoCapacity, cargoUsed, hullMaxOf, pushToast } from './state.js';

export function upgradeDef(key) {
  return UPGRADES.find((u) => u.key === key);
}

export function upgradeCost(ship, key) {
  const def = upgradeDef(key);
  const level = ship.upgrades[key];
  return level >= def.costs.length ? null : def.costs[level];
}

export function canAfford(ship, cost) {
  return cost !== null && ship.credits >= cost;
}

export function buyFuel(state, units) {
  const ship = state.ship;
  const room = Math.floor(SHIP.fuelMax - ship.fuel);
  const amount = Math.min(units, room, Math.floor(ship.credits / PRICES.fuelPerUnit));
  if (amount <= 0) {
    pushToast(state, room <= 0 ? 'Fuel tanks already full.' : 'Not enough credits for fuel.');
    return 0;
  }
  ship.fuel += amount;
  ship.credits -= amount * PRICES.fuelPerUnit;
  pushToast(state, `Took on ${amount} fuel for ${amount * PRICES.fuelPerUnit} credits.`);
  return amount;
}

export function repairHull(state, points) {
  const ship = state.ship;
  const room = Math.ceil(hullMaxOf(ship) - ship.hull);
  const amount = Math.min(points, room, Math.floor(ship.credits / PRICES.repairPerHull));
  if (amount <= 0) {
    pushToast(state, room <= 0 ? 'Hull already sound.' : 'Not enough credits for repairs.');
    return 0;
  }
  ship.hull += amount;
  ship.credits -= amount * PRICES.repairPerHull;
  pushToast(state, `Hull patched +${amount} for ${amount * PRICES.repairPerHull} credits.`);
  return amount;
}

export function sellCargo(state, kind) {
  const ship = state.ship;
  const prices = { ore: PRICES.oreSell, crystal: PRICES.crystalSell, relics: PRICES.relicSell };
  const held = ship[kind] || 0;
  if (held <= 0) {
    pushToast(state, `No ${kind} in the hold to sell.`);
    return 0;
  }
  const gained = held * prices[kind];
  ship[kind] = 0;
  ship.credits += gained;
  pushToast(state, `Sold ${held} ${kind} for ${gained} credits.`);
  addDiscovery(state.logbook, state.day, 'station', `Cargo sold: ${held} ${kind}`, `The station paid ${gained} credits. Balance ${ship.credits}.`);
  return gained;
}

export function sellAllCargo(state) {
  return sellCargo(state, 'ore') + sellCargo(state, 'crystal') + sellCargo(state, 'relics');
}

export function purchaseUpgrade(state, key) {
  const ship = state.ship;
  const def = upgradeDef(key);
  const cost = upgradeCost(ship, key);
  if (cost === null) {
    pushToast(state, `${def.name} is already at its best.`);
    return false;
  }
  if (!canAfford(ship, cost)) {
    pushToast(state, `${def.name} needs ${cost} credits. You have ${ship.credits}.`);
    return false;
  }
  ship.credits -= cost;
  ship.upgrades[key] += 1;
  if (key === 'hull') ship.hull += 25;
  pushToast(state, `${def.name} fitted: level ${ship.upgrades[key]}.`);
  addDiscovery(state.logbook, state.day, 'upgrade', `${def.name} level ${ship.upgrades[key]}`, `${def.blurb} Cost ${cost} credits.`);
  state.score += 40;
  return true;
}

export function addCargo(state, kind, amount) {
  const ship = state.ship;
  const unit = kind === 'relics' ? 3 : 1;
  const room = cargoCapacity(ship) - cargoUsed(ship);
  const fits = Math.max(0, Math.min(amount, Math.floor(room / unit)));
  ship[kind] += fits;
  if (fits < amount) pushToast(state, `Cargo hold full: left ${amount - fits} ${kind} behind.`);
  return fits;
}

export function cargoValue(ship) {
  return ship.ore * PRICES.oreSell + ship.crystal * PRICES.crystalSell + ship.relics * PRICES.relicSell;
}

export function scoopGas(state, planet) {
  const ship = state.ship;
  if (planet.kind !== 'gas' || !planet.scanned) return 0;
  const gained = Math.min(PRICES.gasScoopFuel, Math.floor(SHIP.fuelMax - ship.fuel));
  if (gained <= 0) {
    pushToast(state, 'Tanks full: nothing to scoop.');
    return 0;
  }
  ship.fuel += gained;
  state.day += 0.4;
  pushToast(state, `Scooped ${gained} fuel from ${planet.name}.`);
  addDiscovery(state.logbook, state.day, 'resource', `Fuel scooped at ${planet.name}`, `The gas giant's upper winds filled the tanks: +${gained} fuel.`);
  return gained;
}

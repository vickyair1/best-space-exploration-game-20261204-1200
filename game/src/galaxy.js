// The Silent Reach: a seeded galaxy of named star systems joined by jump routes, each with its
// own planets, sites and secrets. Five Beacon Shards sleep on distant worlds and the Far Beacon
// waits at the rim, so every route is a decision about fuel, days and what to scan on the way.

import { PLANET_KINDS, STAR_KINDS, SURVEY } from './config.js';
import { createRandom, distance, streamFor } from './random.js';

const NAME_HEADS = ['Ves', 'Aur', 'Thren', 'Kel', 'Mir', 'Sol', 'Ner', 'Cal', 'Ost', 'Rav', 'El', 'Tor', 'Zan', 'Il', 'Mor', 'Fen', 'Hal', 'Syr', 'Dun', 'Ash', 'Bri', 'Cor', 'Lum', 'Nym', 'Ond', 'Par', 'Rin', 'Sel', 'Tav', 'Umb'];
const NAME_TAILS = ['per', 'el', 'is', 'ara', 'on', 'ia', 'eth', 'ora', 'une', 'ath', 'ir', 'os', 'ek', 'an', 'il', 'or', 'essa', 'ina', 'ulo', 'ath'];
const NAME_EPITHETS = ['the Quiet', 'the Pale', 'the Far', 'the Low', 'the High', 'the Sleeping', 'the Gilded', 'the Hollow', 'the First', 'the Last'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const SITE_KINDS = ['derelict', 'anomaly', 'comet', 'ruin'];

export function makeSystemName(rng, used) {
  for (let tries = 0; tries < 40; tries += 1) {
    const name = rng.pick(NAME_HEADS) + rng.pick(NAME_TAILS);
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  const fallback = `Reach-${used.size + 1}`;
  used.add(fallback);
  return fallback;
}

export function makePlanetName(systemName, index) {
  return `${systemName} ${ROMAN[index] || String(index + 1)}`;
}

export function generatePlanet(seed, system, index) {
  const rng = streamFor(seed, `planet:${system.id}:${index}`);
  const kind = rng.weighted(PLANET_KINDS.map((k) => ({ value: k, weight: k.weight })));
  const richness = 0.6 + rng.next() * 1.1;
  return {
    id: `${system.id}p${index}`,
    systemId: system.id,
    index,
    name: makePlanetName(system.name, index),
    kind: kind.key,
    kindName: kind.name,
    landable: kind.landable,
    radius: kind.key === 'gas' ? rng.range(30, 44) : rng.range(13, 26),
    orbit: 62 + index * 52 + rng.range(-8, 8),
    angle: rng.range(0, Math.PI * 2),
    speed: rng.range(0.02, 0.07) * (rng.chance(0.5) ? 1 : -1),
    ring: rng.chance(0.22),
    richness,
    ore: Math.round(kind.ore * richness),
    crystal: Math.round(kind.crystal * richness),
    hazard: kind.hazard,
    hasShard: false,
    scanned: false,
    landed: false,
    depleted: false,
    site: rng.chance(0.3) ? rng.pick(SITE_KINDS) : null,
    siteTaken: false,
    moons: rng.int(0, 3),
    seed: Math.floor(rng.next() * 4294967296),
  };
}

export function generateSystem(seed, id, x, y, name, homeDistance) {
  const rng = streamFor(seed, `system:${id}`);
  const star = rng.pick(STAR_KINDS);
  const system = {
    id,
    name,
    epithet: rng.chance(0.3) ? rng.pick(NAME_EPITHETS) : '',
    x,
    y,
    star: star.key,
    starName: star.name,
    starColor: star.color,
    starGlow: star.glow,
    starRadius: rng.range(9, 16),
    charted: false,
    visited: false,
    station: false,
    beacon: false,
    home: false,
    homeDistance,
    planets: [],
    nebula: { hue: rng.int(0, 5), r: rng.range(40, 90) },
  };
  const count = rng.int(3, 6);
  for (let i = 0; i < count; i += 1) system.planets.push(generatePlanet(seed, system, i));
  return system;
}

export function buildRoutes(systems) {
  const routes = [];
  const seen = new Set();
  const addRoute = (a, b) => {
    const key = a < b ? `${a}:${b}` : `${b}:${a}`;
    if (seen.has(key) || a === b) return;
    seen.add(key);
    routes.push({ a, b, dist: distance(systems[a].x, systems[a].y, systems[b].x, systems[b].y) });
  };
  for (const system of systems) {
    const neighbours = systems
      .filter((other) => other.id !== system.id)
      .map((other) => ({ id: other.id, d: distance(system.x, system.y, other.x, other.y) }))
      .sort((p, q) => p.d - q.d);
    for (let i = 0; i < Math.min(3, neighbours.length); i += 1) addRoute(system.id, neighbours[i].id);
  }
  const connected = new Set([0]);
  let guard = 0;
  while (connected.size < systems.length && guard < 500) {
    guard += 1;
    let best = null;
    for (const a of connected) {
      for (const b of systems) {
        if (connected.has(b.id)) continue;
        const d = distance(systems[a].x, systems[a].y, b.x, b.y);
        if (!best || d < best.d) best = { a, b: b.id, d };
      }
    }
    if (!best) break;
    addRoute(best.a, best.b);
    connected.add(best.b);
  }
  return routes;
}

export function neighboursOf(routes, systemId) {
  const out = [];
  for (const route of routes) {
    if (route.a === systemId) out.push({ id: route.b, dist: route.dist });
    else if (route.b === systemId) out.push({ id: route.a, dist: route.dist });
  }
  return out.sort((a, b) => a.dist - b.dist);
}

export function routeDistance(routes, a, b) {
  for (const route of routes) {
    if ((route.a === a && route.b === b) || (route.a === b && route.b === a)) return route.dist;
  }
  return null;
}

export function generateGalaxy(seed) {
  const rng = createRandom(seed ^ 0x51ab3);
  const used = new Set();
  const width = 820;
  const height = 600;
  const points = [{ x: 90, y: height - 90 }];
  let guard = 0;
  while (points.length < SURVEY.systems && guard < 4000) {
    guard += 1;
    const candidate = { x: rng.range(50, width - 50), y: rng.range(50, height - 50) };
    let ok = true;
    for (const p of points) {
      if (distance(p.x, p.y, candidate.x, candidate.y) < 78) {
        ok = false;
        break;
      }
    }
    if (ok) points.push(candidate);
  }
  while (points.length < SURVEY.systems) points.push({ x: rng.range(60, width - 60), y: rng.range(60, height - 60) });
  const home = points[0];
  const systems = points.map((p, id) => generateSystem(seed, id, p.x, p.y, makeSystemName(rng, used), distance(p.x, p.y, home.x, home.y)));
  systems[0].home = true;
  systems[0].name = 'Lantern Home';
  systems[0].station = true;
  systems[0].charted = true;
  systems[0].visited = true;
  let beacon = systems[0];
  for (const system of systems) if (system.homeDistance > beacon.homeDistance) beacon = system;
  beacon.beacon = true;
  beacon.name = 'Far Beacon';
  const byDistance = systems.slice().sort((a, b) => b.homeDistance - a.homeDistance);
  for (let i = 0; i < 7; i += 1) {
    const stationSystem = byDistance[Math.floor((i + 1) * (systems.length / 9)) % systems.length];
    if (stationSystem) stationSystem.station = true;
  }
  const shardCandidates = systems.filter((s) => !s.home && !s.beacon && s.homeDistance > 260);
  const shardSystems = rng.shuffle(shardCandidates).slice(0, SURVEY.shards);
  for (const system of shardSystems) {
    const landable = system.planets.filter((p) => p.landable);
    const host = landable.length ? rng.pick(landable) : system.planets[0];
    host.hasShard = true;
    host.kind = 'relic';
    host.kindName = 'Relic World';
    host.hazard = 'ward';
    host.site = 'ruin';
  }
  const routes = buildRoutes(systems);
  return { seed, systems, routes, homeId: 0, beaconId: beacon.id, width, height };
}

export function planetKindOf(planet) {
  return PLANET_KINDS.find((k) => k.key === planet.kind) || PLANET_KINDS[0];
}

export function galaxyStats(galaxy) {
  let planets = 0;
  let scanned = 0;
  let landed = 0;
  let charted = 0;
  for (const system of galaxy.systems) {
    if (system.charted) charted += 1;
    for (const planet of system.planets) {
      planets += 1;
      if (planet.scanned) scanned += 1;
      if (planet.landed) landed += 1;
    }
  }
  return { systems: galaxy.systems.length, planets, scanned, landed, charted };
}

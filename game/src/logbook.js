// The discovery log and planet codex: everything found, written down with its survey day.

import { PLANET_KINDS } from './config.js';

export const LOG_KINDS = {
  system: { icon: '✦', label: 'System charted' },
  planet: { icon: '◉', label: 'World scanned' },
  landing: { icon: '⬇', label: 'Landing' },
  resource: { icon: '◆', label: 'Resources' },
  shard: { icon: '✧', label: 'Beacon Shard' },
  event: { icon: '!', label: 'Encounter' },
  station: { icon: '⌂', label: 'Station' },
  upgrade: { icon: '▲', label: 'Upgrade' },
  objective: { icon: '★', label: 'Objective' },
  warning: { icon: '⚠', label: 'Warning' },
};

export function createLogbook() {
  return { entries: [], codex: {}, firstFinds: [] };
}

export function addDiscovery(logbook, day, kind, title, detail) {
  const entry = { day: Math.floor(day), kind, title, detail, icon: (LOG_KINDS[kind] || LOG_KINDS.planet).icon };
  logbook.entries.push(entry);
  return entry;
}

export function recordPlanetKind(logbook, day, planet) {
  const seen = logbook.codex[planet.kind] || 0;
  logbook.codex[planet.kind] = seen + 1;
  if (seen === 0) {
    logbook.firstFinds.push(planet.kind);
    addDiscovery(logbook, day, 'planet', `First ${planet.kindName} world`, `${planet.name}: first ${planet.kindName.toLowerCase()} world. Codex updated.`);
    return true;
  }
  return false;
}

export function recentEntries(logbook, count) {
  return logbook.entries.slice(-count).reverse();
}

export function codexRows(logbook) {
  return PLANET_KINDS.map((kind) => ({
    key: kind.key,
    name: kind.name,
    found: logbook.codex[kind.key] || 0,
    accent: kind.accent,
  }));
}

export function codexComplete(logbook) {
  return PLANET_KINDS.every((kind) => (logbook.codex[kind.key] || 0) > 0);
}

export function formatDay(day) {
  return `Day ${Math.floor(day)}`;
}

export function logSummary(logbook) {
  const counts = {};
  for (const entry of logbook.entries) counts[entry.kind] = (counts[entry.kind] || 0) + 1;
  return counts;
}

// STARLANTERN tuning: console layout, ship figures, prices, upgrades, planet kinds, palette.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const MAP_RECT = { x: 16, y: 64, w: 862, h: 640 };
export const SIDE_RECT = { x: 890, y: 64, w: 374, h: 640 };
export const TOP_RECT = { x: 0, y: 0, w: 1280, h: 54 };

export const SURVEY = {
  systems: 46,
  shards: 5,
  chartGoal: 14,
  startCredits: 140,
  startFuel: 72,
  startDay: 1,
  scorePerSystem: 120,
  scorePerPlanet: 35,
  scorePerShard: 400,
  scorePerRelic: 60,
  scorePerDaySaved: 25,
};

export const SHIP = {
  name: 'SV Lantern',
  hullMax: 100,
  fuelMax: 100,
  cargoBase: 40,
  jumpFuelPerUnit: 0.052,
  jumpDaysPerUnit: 0.011,
  scanDays: 0.35,
  landDays: 0.5,
  engineRange: [230, 280, 335, 395, 470],
  engineEfficiency: [1, 0.92, 0.84, 0.76, 0.68],
  scannerPower: [1, 2, 3, 4, 5],
  cargoCapacity: [40, 60, 85, 115, 150],
  hullPlating: [100, 125, 155, 190, 230],
  roverSpeed: [150, 172, 196, 222, 250],
};

export const PRICES = {
  fuelPerUnit: 2,
  repairPerHull: 3,
  oreSell: 9,
  crystalSell: 24,
  relicSell: 65,
  gasScoopFuel: 14,
  towFee: 90,
};

export const UPGRADES = [
  { key: 'engine', name: 'Ion Engine', icon: 'ENGINE', blurb: 'Longer jumps, less fuel per light-year.', costs: [120, 220, 360, 540] },
  { key: 'scanner', name: 'Deep Scanner', icon: 'SCANNER', blurb: 'Scans reveal richer deposits, hidden shards.', costs: [100, 190, 320, 480] },
  { key: 'cargo', name: 'Cargo Bays', icon: 'CARGO', blurb: 'Carry more ore, crystal, relics home.', costs: [80, 160, 270, 420] },
  { key: 'hull', name: 'Hull Plating', icon: 'HULL', blurb: 'More hull between you and the void.', costs: [90, 175, 300, 460] },
  { key: 'rover', name: 'Rover Drive', icon: 'ROVER', blurb: 'Faster wheels, wider collection arm.', costs: [70, 145, 250, 390] },
];

export const PLANET_KINDS = [
  { key: 'verdant', name: 'Verdant', weight: 14, landable: true, ore: 3, crystal: 2, hazard: 'spore', sky: '#7fd08a', land: '#2e6b3e', accent: '#b8e986' },
  { key: 'arid', name: 'Arid', weight: 15, landable: true, ore: 5, crystal: 1, hazard: 'heat', sky: '#e8b06a', land: '#8a5a2b', accent: '#f4d58a' },
  { key: 'glacial', name: 'Glacial', weight: 12, landable: true, ore: 2, crystal: 4, hazard: 'cold', sky: '#bfe9ff', land: '#5f87a8', accent: '#ffffff' },
  { key: 'volcanic', name: 'Volcanic', weight: 10, landable: true, ore: 6, crystal: 3, hazard: 'lava', sky: '#ff9a5c', land: '#5a2a22', accent: '#ffc46b' },
  { key: 'oceanic', name: 'Oceanic', weight: 12, landable: true, ore: 2, crystal: 3, hazard: 'storm', sky: '#6fc3ff', land: '#1d4e6e', accent: '#a8e6ff' },
  { key: 'crystalline', name: 'Crystalline', weight: 9, landable: true, ore: 3, crystal: 7, hazard: 'shard', sky: '#d9a7ff', land: '#4a3566', accent: '#ffb8f2' },
  { key: 'barren', name: 'Barren', weight: 14, landable: true, ore: 4, crystal: 1, hazard: 'dust', sky: '#c9c2b4', land: '#6e6658', accent: '#e8e2d2' },
  { key: 'toxic', name: 'Toxic', weight: 7, landable: true, ore: 4, crystal: 4, hazard: 'acid', sky: '#a8d86a', land: '#3e5522', accent: '#d8ff8a' },
  { key: 'gas', name: 'Gas Giant', weight: 10, landable: false, ore: 0, crystal: 0, hazard: 'none', sky: '#e0a878', land: '#8a5a3a', accent: '#ffd9a8' },
  { key: 'relic', name: 'Relic World', weight: 5, landable: true, ore: 2, crystal: 2, hazard: 'ward', sky: '#ffd98a', land: '#4c3a26', accent: '#d8b8ff' },
];

export const STAR_KINDS = [
  { key: 'amber', name: 'Amber dwarf', color: '#ffb35c', glow: '#ff8a3c' },
  { key: 'white', name: 'White star', color: '#f4f8ff', glow: '#bcd8ff' },
  { key: 'azure', name: 'Azure giant', color: '#7ac8ff', glow: '#3c8aff' },
  { key: 'crimson', name: 'Crimson ember', color: '#ff7a6a', glow: '#e83c2a' },
  { key: 'violet', name: 'Violet beacon-star', color: '#c89aff', glow: '#8a4dff' },
];

export const PALETTE = {
  void: '#05070f',
  deep: '#0a1020',
  panel: '#0d1526',
  panelEdge: '#24406b',
  panelSoft: '#12203a',
  ink: '#eaf2ff',
  muted: '#93a7c8',
  faint: '#5d7196',
  gold: '#ffc94d',
  cyan: '#54e0ff',
  mint: '#5cf2b8',
  rose: '#ff7a9a',
  violet: '#b48aff',
  danger: '#ff5c5c',
  good: '#5cf28a',
};

export const FONT = {
  title: '700 46px "Trebuchet MS", "Segoe UI", sans-serif',
  head: '700 19px "Trebuchet MS", "Segoe UI", sans-serif',
  body: '15px "Trebuchet MS", "Segoe UI", sans-serif',
  small: '13px "Trebuchet MS", "Segoe UI", sans-serif',
  tiny: '12px "Trebuchet MS", "Segoe UI", sans-serif',
  mono: '13px "Consolas", "Menlo", monospace',
  bigNum: '700 34px "Trebuchet MS", "Segoe UI", sans-serif',
  bold12: '700 12px "Trebuchet MS", sans-serif',
  bold13: '700 13px "Trebuchet MS", sans-serif',
  bold14: '700 14px "Trebuchet MS", sans-serif',
  bold15: '700 15px "Trebuchet MS", sans-serif',
  bold16: '700 16px "Trebuchet MS", sans-serif',
  bold20: '700 20px "Trebuchet MS", sans-serif',
};

export const BEST_KEY = 'starlantern.best';
export const SAVE_KEY = 'starlantern.survey';

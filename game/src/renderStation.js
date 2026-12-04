// A guild station: the ring turns slowly overhead, the Lantern hangs in its dock, and the
// market board prices fuel, repairs and five upgrade ladders against the hold's ore and crystal.
// This is where a rich landing becomes a longer jump next time — the economy made visible.

import { FONT, MAP_RECT, PALETTE, PRICES, UPGRADES } from './config.js';
import { cargoValue, upgradeCost } from './economy.js';
import { formatCredits } from './random.js';
import { drawShip, drawSpaceBackdrop, drawParticles } from './renderArt.js';
import { drawButton, drawBar, panel, roundRect } from './renderHud.js';
import { currentSystem, hullMaxOf } from './state.js';

export function drawStationArt(ctx, cx, cy, t) {
  ctx.save();
  ctx.translate(cx, cy);
  const ringR = 118;
  ctx.strokeStyle = '#9fc4e8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#5d84ad';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, ringR - 12, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3 + t * 0.05;
    ctx.strokeStyle = '#7fa8cc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
    ctx.lineTo(Math.cos(a) * ringR, Math.sin(a) * ringR);
    ctx.stroke();
    ctx.fillStyle = i % 2 ? PALETTE.gold : PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * ringR, Math.sin(a) * ringR, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const hub = ctx.createRadialGradient(-8, -8, 2, 0, 0, 30);
  hub.addColorStop(0, '#f4faff');
  hub.addColorStop(1, '#6f8fb4');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#33506e';
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + t * 0.05;
    ctx.fillRect(Math.cos(a) * (ringR - 3) - 2, Math.sin(a) * (ringR - 3) - 2, 4, 4);
  }
  ctx.restore();
}

export function drawStationView(ctx, state, ui, t) {
  const system = currentSystem(state);
  const ship = state.ship;
  drawSpaceBackdrop(ctx, state.seed + 77, MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h, t);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MAP_RECT.x, MAP_RECT.y, MAP_RECT.w, MAP_RECT.h);
  ctx.fillStyle = PALETTE.mint;
  ctx.font = FONT.head;
  ctx.fillText(`GUILD STATION — ${system.name.toUpperCase()}`, MAP_RECT.x + 14, MAP_RECT.y + 26);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = FONT.small;
  ctx.fillText(`Credits ◈ ${formatCredits(ship.credits)} · hold worth ◈ ${formatCredits(cargoValue(ship))} · fuel ${PRICES.fuelPerUnit}cr · repair ${PRICES.repairPerHull}cr`, MAP_RECT.x + 14, MAP_RECT.y + 46);

  drawStationArt(ctx, MAP_RECT.x + 190, MAP_RECT.y + 178, t);
  drawShip(ctx, MAP_RECT.x + 190, MAP_RECT.y + 322, -0.25, 1.5, t, 0.15);
  drawParticles(ctx, state.particles);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SV LANTERN — DOCKED', MAP_RECT.x + 190, MAP_RECT.y + 352);
  ctx.textAlign = 'left';
  drawBar(ctx, MAP_RECT.x + 60, MAP_RECT.y + 364, 260, 18, ship.hull / hullMaxOf(ship), PALETTE.mint, 'HULL', `${Math.ceil(ship.hull)}/${hullMaxOf(ship)}`);
  drawBar(ctx, MAP_RECT.x + 60, MAP_RECT.y + 388, 260, 18, ship.fuel / 100, PALETTE.cyan, 'FUEL', `${Math.floor(ship.fuel)}/100`);

  const shopX = MAP_RECT.x + 380;
  panel(ctx, shopX, MAP_RECT.y + 62, 464, 150, 'DOCK SERVICES — fuel, repairs, cargo market');
  ctx.font = FONT.small;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`Fuel: ${Math.floor(ship.fuel)}/100 at ${PRICES.fuelPerUnit}cr each`, shopX + 14, MAP_RECT.y + 94);
  drawButton(ctx, ui, 'buy-fuel-10', shopX + 300, MAP_RECT.y + 78, 70, 28, '+10');
  drawButton(ctx, ui, 'buy-fuel-full', shopX + 378, MAP_RECT.y + 78, 72, 28, 'FILL');
  ctx.fillText(`Hull: ${Math.ceil(ship.hull)}/${hullMaxOf(ship)} at ${PRICES.repairPerHull}cr each`, shopX + 14, MAP_RECT.y + 126);
  drawButton(ctx, ui, 'repair-25', shopX + 300, MAP_RECT.y + 110, 70, 28, '+25');
  drawButton(ctx, ui, 'repair-full', shopX + 378, MAP_RECT.y + 110, 72, 28, 'PATCH');
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Sell: ore ×${ship.ore} @${PRICES.oreSell} · crystal ×${ship.crystal} @${PRICES.crystalSell} · relics ×${ship.relics} @${PRICES.relicSell}`, shopX + 14, MAP_RECT.y + 158);
  drawButton(ctx, ui, 'sell-ore', shopX + 14, MAP_RECT.y + 168, 104, 28, 'SELL ORE', ship.ore > 0, PALETTE.gold);
  drawButton(ctx, ui, 'sell-crystal', shopX + 126, MAP_RECT.y + 168, 116, 28, 'SELL CRYSTAL', ship.crystal > 0, PALETTE.gold);
  drawButton(ctx, ui, 'sell-relics', shopX + 250, MAP_RECT.y + 168, 104, 28, 'SELL RELICS', ship.relics > 0, PALETTE.gold);
  drawButton(ctx, ui, 'sell-all', shopX + 362, MAP_RECT.y + 168, 88, 28, 'SELL ALL', cargoValue(ship) > 0, PALETTE.gold);

  panel(ctx, shopX, MAP_RECT.y + 226, 464, 330, 'SHIPYARD — upgrades that change the next voyage');
  let uy = MAP_RECT.y + 282;
  for (const up of UPGRADES) {
    const level = ship.upgrades[up.key];
    const cost = upgradeCost(ship, up.key);
    ctx.fillStyle = 'rgba(18,32,58,0.8)';
    roundRect(ctx, shopX + 12, uy - 18, 440, 52, 7);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.fillText(up.name, shopX + 24, uy);
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = i < level ? PALETTE.gold : '#24344f';
      ctx.fillRect(shopX + 170 + i * 14, uy - 10, 11, 7);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = FONT.tiny;
    ctx.fillText(up.blurb, shopX + 24, uy + 17);
    if (cost === null) {
      ctx.fillStyle = PALETTE.good;
      ctx.font = '700 13px "Trebuchet MS", sans-serif';
      ctx.fillText('MAXED', shopX + 360, uy + 4);
    } else {
      drawButton(ctx, ui, `upgrade-${up.key}`, shopX + 340, uy - 14, 100, 34, `◈ ${cost}`, ship.credits >= cost, PALETTE.gold);
    }
    uy += 57;
  }

  const noteX = MAP_RECT.x + 60;
  panel(ctx, noteX, MAP_RECT.y + 420, 260, 96, 'DOCKMASTER');
  ctx.fillStyle = PALETTE.muted;
  ctx.font = FONT.small;
  const lines = [
    '"Shard resonance reads stronger',
    'past the rim systems. Bring me',
    'crystal and I will make the',
    'Lantern fly further."',
  ];
  lines.forEach((line, i) => ctx.fillText(line, noteX + 14, MAP_RECT.y + 456 + i * 16));
  drawButton(ctx, ui, 'undock', MAP_RECT.x + 60, MAP_RECT.y + 528, 260, 38, 'UNDOCK — BACK TO SYSTEM', true, PALETTE.rose);
}

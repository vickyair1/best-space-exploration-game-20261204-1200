// Boot and the survey loop: input becomes orders, orders move the ship, the renderer paints
// the console. ?seed=N fixes the galaxy; ?shot=galaxy|system|surface|station stages a
// played-forward scene, paints it twice and sets window.__shotReady.

import { createAudioEngine } from './audio.js';
import { BEST_KEY, STEP } from './config.js';
import { buyFuel, purchaseUpgrade, repairHull, sellCargo, scoopGas } from './economy.js';
import { resolveEventChoice } from './events.js';
import { dockStation, landOnPlanet, liftOff, scanPlanet, startJump, updateScan, updateTravel, workSite } from './exploration.js';
import { ACT, createInput, hitRect } from './input.js';
import { updateParticles } from './renderArt.js';
import { pickSystem } from './renderGalaxy.js';
import { pickPlanet } from './renderSystem.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createGameState, currentSystem, findPlanet, finalScore, pushToast, selectedPlanet, VIEW_GALAXY, VIEW_LOG, VIEW_OVER, VIEW_STATION, VIEW_SURFACE, VIEW_SYSTEM, VIEW_WIN } from './state.js';
import { updateRover } from './surface.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam >>> 0 : (Math.floor(performance.now() * 1000) % 4294967296) >>> 0;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudioEngine();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, seed);
  const ui = { buttons: [], help: false, best: 0, mouse: null };
  let painted = 0;
  function paint() {
    renderer.draw(scene.state, ui, scene.t);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let state = createGameState(seed);
  let best = readBest();
  const ui = { buttons: [], help: false, best, mouse: input.mouse };
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;
  let ended = false;

  function announce(message) {
    status.textContent = message;
  }

  function restart(newSeed) {
    state = createGameState(newSeed === undefined ? seed : newSeed);
    state.started = true;
    ended = false;
    accumulator = 0;
    announce('New survey begun at Lantern Home.');
  }

  function handleButton(id) {
    audio.unlock();
    audio.playClick();
    const planet = selectedPlanet(state);
    if (id === 'start') {
      state.started = true;
      audio.startHum();
      announce('Survey begun. Click a neighbouring system, then jump.');
    } else if (id === 'new-seed') {
      const fresh = (seed + 7919 + Math.floor(elapsed * 1000)) >>> 0;
      state = createGameState(fresh);
      announce(`New galaxy seeded ${fresh}.`);
    } else if (id === 'restart') restart((state.seed + 104729) >>> 0);
    else if (id === 'help') ui.help = true;
    else if (id === 'close-help') ui.help = false;
    else if (id === 'pause') state.paused = !state.paused;
    else if (id === 'mute') {
      state.muted = !state.muted;
      audio.setMuted(state.muted);
    } else if (id === 'view-galaxy' || id === 'to-galaxy') state.view = VIEW_GALAXY;
    else if (id === 'view-system' || id === 'to-system') state.view = VIEW_SYSTEM;
    else if (id === 'view-log') state.view = VIEW_LOG;
    else if (id === 'close-log') state.view = VIEW_GALAXY;
    else if (id === 'jump') {
      if (state.selectedSystemId !== null && startJump(state, state.selectedSystemId)) audio.playJump();
    } else if (id === 'scan') {
      if (planet && scanPlanet(state, planet.id)) audio.playScan();
    } else if (id === 'land') {
      if (planet && landOnPlanet(state, planet.id)) audio.playLand();
    } else if (id === 'liftoff') {
      if (liftOff(state)) audio.playArrive();
    } else if (id === 'collect') {
      if (state.surface) updateRover(state, state.surface, { left: false, right: false, up: false, down: false, collect: true }, STEP);
    } else if (id === 'scoop') {
      if (planet) scoopGas(state, planet);
    } else if (id === 'site') {
      if (planet) workSite(state, planet.id);
    } else if (id === 'dock') dockStation(state);
    else if (id === 'undock') state.view = VIEW_SYSTEM;
    else if (id === 'buy-fuel-10') { buyFuel(state, 10); audio.playBuy(); }
    else if (id === 'buy-fuel-full') { buyFuel(state, 100); audio.playBuy(); }
    else if (id === 'repair-25') { repairHull(state, 25); audio.playBuy(); }
    else if (id === 'repair-full') { repairHull(state, 500); audio.playBuy(); }
    else if (id === 'sell-ore') { sellCargo(state, 'ore'); audio.playBuy(); }
    else if (id === 'sell-crystal') { sellCargo(state, 'crystal'); audio.playBuy(); }
    else if (id === 'sell-relics') { sellCargo(state, 'relics'); audio.playBuy(); }
    else if (id === 'sell-all') {
      sellCargo(state, 'ore');
      sellCargo(state, 'crystal');
      sellCargo(state, 'relics');
      audio.playBuy();
    } else if (id.startsWith('upgrade-')) {
      if (purchaseUpgrade(state, id.slice('upgrade-'.length))) audio.playBuy();
    } else if (id.startsWith('event-')) {
      const outcome = resolveEventChoice(state, Number(id.slice('event-'.length)));
      if (outcome) announce(outcome);
      audio.playScanDone();
    }
    if (state.view === VIEW_WIN && !ended) {
      ended = true;
      audio.playBeacon();
    }
    if ((state.view === VIEW_WIN || state.view === VIEW_OVER) && finalScore(state) > best) {
      best = finalScore(state);
      ui.best = best;
      saveBest(best);
    }
  }

  function handleClick(click) {
    for (let i = ui.buttons.length - 1; i >= 0; i -= 1) {
      const button = ui.buttons[i];
      if (button.enabled && hitRect(click.x, click.y, button)) {
        handleButton(button.id);
        return;
      }
    }
    if (!state.started || state.event || ui.help) return;
    audio.unlock();
    if (state.view === VIEW_GALAXY) {
      const system = pickSystem(state, click.x, click.y);
      if (system) {
        state.selectedSystemId = system.id;
        audio.playClick();
        if (system.id === state.ship.systemId) state.view = VIEW_SYSTEM;
      }
    } else if (state.view === VIEW_SYSTEM) {
      const planet = pickPlanet(state, click.x, click.y, elapsed);
      if (planet) {
        state.selectedPlanetId = planet.id;
        audio.playClick();
      }
    }
  }

  function handleActions(actions) {
    if (!state.started) {
      if (actions & ACT.CONFIRM) handleButton('start');
      return;
    }
    if (actions & ACT.MUTE) handleButton('mute');
    if (actions & ACT.HELP) ui.help = !ui.help;
    if (actions & ACT.PAUSE) {
      if (ui.help) ui.help = false;
      else if (state.view === VIEW_LOG) state.view = VIEW_GALAXY;
      else state.paused = !state.paused;
    }
    if (state.event) {
      if (actions & ACT.CONFIRM) handleButton('event-0');
      return;
    }
    if (state.paused || ui.help) return;
    if (actions & ACT.RESTART && (state.view === VIEW_WIN || state.view === VIEW_OVER)) handleButton('restart');
    if (actions & ACT.LOG) state.view = state.view === VIEW_LOG ? VIEW_GALAXY : VIEW_LOG;
    if (actions & ACT.GALAXY) state.view = VIEW_GALAXY;
    if (actions & ACT.SYSTEM) state.view = VIEW_SYSTEM;
    if (actions & ACT.JUMP) handleButton('jump');
    if (actions & ACT.SCAN) handleButton('scan');
    if (actions & ACT.LAND) {
      if (state.view === VIEW_SURFACE) handleButton('liftoff');
      else handleButton('land');
    }
    if (actions & ACT.SCOOP) handleButton('scoop');
    if (actions & ACT.SITE) handleButton('site');
    if (actions & ACT.DOCK) {
      if (state.view === VIEW_STATION) handleButton('undock');
      else handleButton('dock');
    }
  }

  function step() {
    if (!state.started || state.paused || state.event) return;
    updateParticles(state.particles, STEP);
    if (state.toastT > 0) state.toastT -= STEP;
    const wasTravelling = !!state.travel;
    if (updateTravel(state, STEP)) {
      audio.playArrive();
      announce(`Arrived at ${currentSystem(state).name}.`);
    } else if (wasTravelling && !state.travel) {
      audio.playArrive();
    }
    if (updateScan(state, STEP)) audio.playScanDone();
    if (state.view === VIEW_SURFACE && state.surface) {
      const before = state.ship.shards;
      updateRover(state, state.surface, { ...input.held, collect: false }, STEP);
      if (state.ship.shards > before) audio.playShard();
    }
    if (state.view === VIEW_WIN && !ended) {
      ended = true;
      audio.playBeacon();
      if (finalScore(state) > best) {
        best = finalScore(state);
        ui.best = best;
        saveBest(best);
      }
    }
    if (state.view === VIEW_OVER && !ended) {
      ended = true;
      audio.playAlarm();
      if (finalScore(state) > best) {
        best = finalScore(state);
        ui.best = best;
        saveBest(best);
      }
    }
  }

  function collectHeld() {
    if (state.view === VIEW_SURFACE && state.surface) {
      const beforeShards = state.ship.shards;
      updateRover(state, state.surface, { left: false, right: false, up: false, down: false, collect: true }, 0.0001);
      if (state.ship.shards > beforeShards) audio.playShard();
      else audio.playCollect();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    elapsed += dt;
    const actions = input.takeActions();
    if (actions & ACT.COLLECT) collectHeld();
    handleActions(actions);
    const click = input.takeClick();
    if (click) handleClick(click);
    accumulator += dt;
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    renderer.draw(state, ui, elapsed);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.started && !state.event) state.paused = true;
  });

  window.__starlanternState = () => state;
  announce('STARLANTERN. Press Space or click Begin the Survey.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

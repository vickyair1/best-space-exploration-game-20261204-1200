// Keyboard and mouse for the survey console: held keys drive the rover and pan the chart, taps
// fire one-shot orders (scan, land, collect, dock, views), and the mouse picks systems, worlds
// and buttons. Presses are queued as flags so a tap between frames is never lost or doubled.

export const ACT = {
  CONFIRM: 1,
  PAUSE: 2,
  SCAN: 4,
  LAND: 8,
  COLLECT: 16,
  DOCK: 32,
  JUMP: 64,
  HELP: 128,
  LOG: 256,
  MUTE: 512,
  GALAXY: 1024,
  SYSTEM: 2048,
  SCOOP: 4096,
  SITE: 8192,
  RESTART: 16384,
};

const KEYMAP = {
  Space: ACT.CONFIRM,
  Enter: ACT.CONFIRM,
  KeyP: ACT.PAUSE,
  Escape: ACT.PAUSE,
  KeyC: ACT.SCAN,
  KeyL: ACT.LAND,
  KeyE: ACT.COLLECT,
  KeyT: ACT.DOCK,
  KeyJ: ACT.JUMP,
  KeyH: ACT.HELP,
  Tab: ACT.LOG,
  KeyM: ACT.MUTE,
  KeyG: ACT.GALAXY,
  KeyY: ACT.SYSTEM,
  KeyU: ACT.SCOOP,
  KeyV: ACT.SITE,
  KeyR: ACT.RESTART,
};

export function createInput(canvas) {
  const held = { left: false, right: false, up: false, down: false };
  let actions = 0;
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') held.left = true;
    else if (event.code === 'ArrowRight' || event.code === 'KeyD') held.right = true;
    else if (event.code === 'ArrowUp' || event.code === 'KeyW') held.up = true;
    else if (event.code === 'ArrowDown' || event.code === 'KeyS') held.down = true;
    else if (KEYMAP[event.code]) {
      if (!event.repeat) actions |= KEYMAP[event.code];
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') held.left = false;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') held.right = false;
    if (event.code === 'ArrowUp' || event.code === 'KeyW') held.up = false;
    if (event.code === 'ArrowDown' || event.code === 'KeyS') held.down = false;
  });
  window.addEventListener('blur', () => {
    held.left = held.right = held.up = held.down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  });
  canvas.addEventListener('pointerup', () => {
    mouse.down = false;
  });

  return {
    held,
    mouse,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
    queueAction(flag) {
      actions |= flag;
    },
  };
}

export function hitRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

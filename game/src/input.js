// Pier Pressure — Seaside Derby: keyboard and mouse input.
// WASD / arrows move, Space shoots, J or K passes, Shift sprints, P pauses,
// M mutes, R restarts, Enter starts. A mouse click sets a move target — or,
// when the controlled player is on the ball, shoots toward the click.
import { PITCH } from './config.js';

export function createInput() {
  return {
    keys: new Set(),
    moveX: 0,
    moveY: 0,
    sprint: false,
    shoot: false,
    shootX: 0,
    shootY: 0,
    pass: false,
    // One-shot intents consumed by the loop: 'start' | 'restart' | 'pause' | 'mute' | null
    intent: null,
    // Click point in canvas pixels, consumed by the loop.
    click: null,
    // True while the pointer is down (for the move-target marker).
    pointerDown: false,
  };
}

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export function attachInput(input, canvas, onAction) {
  const recompute = () => {
    let x = 0;
    let y = 0;
    for (const code of input.keys) {
      const v = MOVE_KEYS[code];
      if (v) {
        x += v[0];
        y += v[1];
      }
    }
    const len = Math.hypot(x, y) || 1;
    input.moveX = x / len;
    input.moveY = y / len;
    input.sprint = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;
    input.keys.add(e.code);
    if (e.code === 'Space') {
      input.shoot = true;
      input.shootX = 0; // 0 means "toward the opposing goal", resolved in the loop.
      input.shootY = 0;
    }
    if (e.code === 'KeyJ' || e.code === 'KeyK') input.pass = true;
    if (e.code === 'Enter') input.intent = 'start';
    if (e.code === 'KeyR') input.intent = 'restart';
    if (e.code === 'KeyP' || e.code === 'Escape') input.intent = 'pause';
    if (e.code === 'KeyM') input.intent = 'mute';
    recompute();
    onAction();
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    recompute();
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    recompute();
  });

  canvas.addEventListener('pointerdown', (e) => {
    input.pointerDown = true;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.click = { x, y };
    onAction();
  });
  canvas.addEventListener('pointerup', () => {
    input.pointerDown = false;
  });
  // Keep the page from scrolling on touch drags over the pitch.
  canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
}

/** Map a canvas click to pitch coordinates (identity: canvas is the pitch). */
export function canvasToPitch(x, y) {
  return { x, y };
}

export { PITCH };

// Pier Pressure — Seaside Derby: the game loop and the player's seat.
// Fixed-step simulation, keyboard + mouse control, sounds, and the
// ?shot= scenes the screenshots are taken from. Exposes window.__game
// so the automated playtest can drive and inspect the real game.
import { VIEW } from './config.js';
import { PHASE, createState } from './state.js';
import { STEP, controlledPlayer, startMatch, stepWorld } from './engine.js';
import { attachInput, createInput } from './input.js';
import { createAudio } from './audio.js';
import { BUTTONS, render } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 20261208);

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');

const state = createState(SEED);
const input = createInput();
const audio = createAudio();
audio.muted = state.muted;

let last = performance.now();
let acc = 0;
let now = 0;

function insideButton(b, x, y) {
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

function soundFor(events) {
  for (const e of events) {
    if (e.type === 'goal') audio.goal();
    else if (e.type === 'shoot') audio.kick();
    else if (e.type === 'pass') audio.pass();
    else if (e.type === 'halftime' || e.type === 'fulltime') audio.whistle(true);
    else if (e.type === 'kickoff' || e.type === 'second-half') audio.whistle(false);
  }
}

function handleClick() {
  const click = input.click;
  if (!click) return;
  input.click = null;
  audio.ensure();
  if (state.phase === PHASE.TITLE) {
    if (insideButton(BUTTONS.start, click.x, click.y)) {
      audio.click();
      startMatch(state);
      audio.whistle(false);
    }
    return;
  }
  if (state.phase === PHASE.FULLTIME) {
    if (state.restartIn <= 0 && insideButton(BUTTONS.restart, click.x, click.y)) {
      audio.click();
      restart();
    }
    return;
  }
  if (state.phase !== PHASE.PLAY || state.paused) return;
  const me = controlledPlayer(state);
  if (!me) return;
  const ballDist = Math.hypot(me.x - state.ball.x, me.y - state.ball.y);
  const clickNearBall = Math.hypot(click.x - state.ball.x, click.y - state.ball.y) < 60;
  if (ballDist < 44 && clickNearBall) {
    // Shoot at the clicked spot.
    input.shoot = true;
    input.shootX = click.x;
    input.shootY = click.y;
    audio.ensure();
  } else {
    // Run toward the clicked spot.
    me.moveTarget = { x: click.x, y: click.y };
    state.moveMarker = { x: click.x, y: click.y, until: 0.9 };
  }
}

function restart() {
  const fresh = createState(SEED);
  // Keep the same object identity so window.__game stays valid.
  const keep = state;
  for (const key of Object.keys(fresh)) keep[key] = fresh[key];
  startMatch(keep);
  audio.whistle(false);
}

function handleIntent() {
  const intent = input.intent;
  input.intent = null;
  if (!intent) return;
  if (intent === 'mute') {
    state.muted = !state.muted;
    audio.muted = state.muted;
    return;
  }
  if (intent === 'pause' && state.phase === PHASE.PLAY) {
    state.paused = !state.paused;
    audio.click();
    return;
  }
  if (intent === 'start' && state.phase === PHASE.TITLE) {
    audio.ensure();
    audio.click();
    startMatch(state);
    audio.whistle(false);
    return;
  }
  if (intent === 'restart' && (state.phase === PHASE.FULLTIME || state.phase === PHASE.PLAY)) {
    audio.ensure();
    restart();
  }
}

attachInput(input, canvas, () => {
  handleIntent();
  handleClick();
});

function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000);
  last = t;
  now = t / 1000;
  handleIntent();
  handleClick();
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 8) {
    const events = stepWorld(state, input, STEP, false);
    soundFor(events);
    acc -= STEP;
    guard += 1;
  }
  if (guard === 8) acc = 0;
  render(ctx, state, now);
  requestAnimationFrame(frame);
}

function snapshot() {
  const me = controlledPlayer(state);
  return {
    phase: state.phase,
    started: state.started,
    paused: state.paused,
    muted: state.muted,
    clock: state.clock,
    half: state.half,
    score: { ...state.score },
    shots: { ...state.shots },
    winner: state.winner,
    ball: { x: Math.round(state.ball.x), y: Math.round(state.ball.y) },
    controlledId: state.controlledId,
    controlled: me ? { x: Math.round(me.x), y: Math.round(me.y), team: me.team } : null,
    events: state.events.map((e) => e.text),
    players: state.players.length,
  };
}

window.__game = {
  state,
  input,
  snapshot,
  start: () => startMatch(state),
  restart,
  shootAt: (x, y) => {
    const me = controlledPlayer(state);
    if (me) {
      input.shoot = true;
      input.shootX = x;
      input.shootY = y;
    }
  },
};

if (SHOT) {
  // A screenshot scene: simulate the real match, then hold the frame.
  const shot = stageShot(SHOT, state);
  render(ctx, state, 0);
  window.__game.shot = shot;
  document.getElementById('status').textContent = `Pier Pressure — ${SHOT} scene`;
} else {
  document.getElementById('status').textContent =
    'Pier Pressure: North Pier Pelicans vs South Quay Kestrels. WASD to move, Space to shoot, J to pass.';
  requestAnimationFrame(frame);
}

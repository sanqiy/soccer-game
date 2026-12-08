// Pier Pressure — Seaside Derby: match state.
// One plain object holds the whole match; every other module reads or steps it.
import { FORMATION, MATCH, PITCH, TEAMS, makeRng } from './config.js';

export const PHASE = {
  TITLE: 'title',
  PLAY: 'play',
  HALFTIME: 'halftime',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
};

export function createState(seed = 20261208) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    phase: PHASE.TITLE,
    phaseTimer: 0,
    // Real seconds of play elapsed (pauses do not count). 2s = 1 match minute.
    clock: 0,
    half: 1,
    score: { home: 0, away: 0 },
    shots: { home: 0, away: 0 },
    // +1: home attacks the right goal; -1: home attacks the left goal.
    attackDir: { home: 1, away: -1 },
    ball: { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, lastTouch: 'home' },
    players: [],
    controlledId: null,
    // { team, minute, text } — newest first, capped in render.
    events: [],
    lastGoal: null, // { team, minute, scorer }
    goalScorer: null,
    winner: null,
    paused: false,
    muted: false,
    started: false,
    // Transient UI: { x, y, until } move-target marker from a mouse click.
    moveMarker: null,
    // Countdown seconds shown on the full-time screen before restart is offered.
    restartIn: 0,
  };
  for (const teamKey of ['home', 'away']) {
    FORMATION.forEach((slot, i) => {
      state.players.push({
        id: `${teamKey}-${i}`,
        team: teamKey,
        role: slot.role,
        number: i + 1,
        fx: slot.fx,
        fy: slot.fy,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        face: teamKey === 'home' ? 1 : -1,
        controlled: false,
        moveTarget: null,
        kickCooldown: 0,
        passCooldown: 0,
        sprint: 0,
        // Seconds of "celebrating" after a goal (arms-up bounce).
        celebrate: 0,
      });
    });
  }
  placeFormation(state, 'home');
  placeFormation(state, 'away');
  state.controlledId = nearestOutfield(state, 'home').id;
  markControlled(state);
  return state;
}

/** Put a team on its formation spots for its current attacking direction. */
export function placeFormation(state, teamKey) {
  const dir = state.attackDir[teamKey];
  for (const p of state.players) {
    if (p.team !== teamKey) continue;
    const attackX = dir === 1 ? PITCH.left + p.fx * PITCH.width : PITCH.right - p.fx * PITCH.width;
    p.x = attackX;
    p.y = PITCH.top + p.fy * PITCH.height;
    p.vx = 0;
    p.vy = 0;
    p.face = dir;
    p.moveTarget = null;
    p.celebrate = 0;
  }
}

/** Kickoff: ball to the centre, conceding (or home, at the start) team in possession. */
export function kickoff(state, teamKey) {
  state.ball.x = PITCH.centerX;
  state.ball.y = PITCH.centerY;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.lastTouch = teamKey;
  placeFormation(state, 'home');
  placeFormation(state, 'away');
  // The kickoff taker stands beside the ball.
  const taker = state.players.find((p) => p.team === teamKey && p.role === 'FW');
  if (taker) {
    taker.x = PITCH.centerX - state.attackDir[teamKey] * 26;
    taker.y = PITCH.centerY + 6;
  }
  state.controlledId = nearestOutfield(state, 'home').id;
  markControlled(state);
}

export function markControlled(state) {
  for (const p of state.players) p.controlled = p.id === state.controlledId;
}

export function nearestOutfield(state, teamKey) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== teamKey || p.role === 'GK') continue;
    const d = (p.x - state.ball.x) ** 2 + (p.y - state.ball.y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function teamOf(player) {
  return TEAMS[player.team];
}

/** Match clock as shown on the scoreboard: "MM:SS" of a 90-minute match. */
export function clockText(state) {
  const minutes = (state.clock / MATCH.realSeconds) * MATCH.matchMinutes;
  const m = Math.min(90, Math.floor(minutes));
  const s = Math.floor((minutes - m) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function halfText(state) {
  if (state.phase === PHASE.FULLTIME) return 'FULL TIME';
  if (state.phase === PHASE.HALFTIME) return 'HALF TIME';
  return state.half === 1 ? '1ST HALF' : '2ND HALF';
}

export function pushEvent(state, text) {
  state.events.unshift({ minute: clockText(state), text });
  if (state.events.length > 5) state.events.length = 5;
}

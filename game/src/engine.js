// Pier Pressure — Seaside Derby: one fixed step of the match.
// Wires input, AI, physics and the clock together; returns match events
// (goal, whistle, kickoff...) for the caller to sound or announce.
import { PITCH, PLAYER } from './config.js';
import { PHASE, kickoff, markControlled, nearestOutfield } from './state.js';
import { STEP, movePlayer, passBall, separatePlayers, shoot, stepBall, stepClock, touchBall } from './physics.js';
import { autopilotInput, stepAI } from './ai.js';

export { STEP };

/** Find the controlled player object. */
export function controlledPlayer(state) {
  return state.players.find((p) => p.id === state.controlledId) || null;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Step the world by `dt` seconds. `input` carries the live keyboard/mouse
 * state; `auto` makes the autopilot drive the controlled player instead.
 * Returns an array of events: { type: 'goal'|'kickoff'|'halftime'|
 * 'second-half'|'fulltime'|'shoot'|'pass' }.
 */
export function stepWorld(state, input, dt, auto = false) {
  const events = [];
  if (state.paused) return events;
  if (state.phase === PHASE.TITLE || state.phase === PHASE.FULLTIME) {
    state.phaseTimer += dt;
    if (state.phase === PHASE.FULLTIME && state.restartIn > 0) state.restartIn -= dt;
    return events;
  }

  // Cooldowns tick down for everyone.
  for (const p of state.players) {
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    if (p.passCooldown > 0) p.passCooldown -= dt;
    if (p.celebrate > 0) p.celebrate -= dt;
  }
  if (state.moveMarker && state.moveMarker.until > 0) state.moveMarker.until -= dt;

  // The clock machine may change phase (goal pause, half time, full time).
  const clockEvents = stepClock(state, dt);
  events.push(...clockEvents);
  if (state.phase === PHASE.GOAL || state.phase === PHASE.HALFTIME) {
    // During the pauses the ball and players freeze.
    return events;
  }

  const me = controlledPlayer(state);
  if (auto) autopilotInput(state, input);

  // Controlled player: keys, or a mouse move-target, steer them.
  if (me) {
    let mx = input.moveX;
    let my = input.moveY;
    if (me.moveTarget && (mx !== 0 || my !== 0)) me.moveTarget = null;
    if (me.moveTarget) {
      const dx = me.moveTarget.x - me.x;
      const dy = me.moveTarget.y - me.y;
      const d = Math.hypot(dx, dy);
      if (d < 10) me.moveTarget = null;
      else {
        mx = dx / d;
        my = dy / d;
      }
    }
    const speed = PLAYER.maxSpeed * (input.sprint ? PLAYER.sprintMult : 1);
    movePlayer(me, mx * speed, my * speed, dt, speed);

    if (input.shoot) {
      const oppGoalX = state.attackDir[me.team] === 1 ? PITCH.right : PITCH.left;
      const tx = input.shootX !== 0 ? input.shootX : oppGoalX;
      const ty = input.shootY !== 0 ? input.shootY : PITCH.centerY;
      if (shoot(state, me, tx, ty, 0.85)) events.push({ type: 'shoot', team: me.team });
      input.shoot = false;
    }
    if (input.pass) {
      if (passBall(state, me)) events.push({ type: 'pass', team: me.team });
      input.pass = false;
    }
  }

  // Everyone else plays their AI.
  for (const p of state.players) {
    if (p.controlled) continue;
    stepAI(state, p, dt);
  }

  // Ball contact, flight, goals.
  for (const p of state.players) touchBall(state, p, dt);
  const goalEvent = stepBall(state, dt);
  if (goalEvent) events.push(goalEvent);
  separatePlayers(state.players);

  // Auto-switch control to the home outfielder nearest the ball.
  if (state.phase === PHASE.PLAY) {
    state.switchTimer = (state.switchTimer || 0) - dt;
    const nearest = nearestOutfield(state, 'home');
    if (nearest && nearest.id !== state.controlledId && state.switchTimer <= 0) {
      const oldDist = me ? Math.hypot(me.x - state.ball.x, me.y - state.ball.y) : Infinity;
      const newDist = Math.hypot(nearest.x - state.ball.x, nearest.y - state.ball.y);
      if (newDist < oldDist - 26) {
        state.controlledId = nearest.id;
        markControlled(state);
        state.switchTimer = 0.6;
      }
    }
  }
  return events;
}

/** Start a fresh match from the title screen. */
export function startMatch(state) {
  state.phase = PHASE.PLAY;
  state.phaseTimer = 0;
  state.clock = 0;
  state.half = 1;
  state.score.home = 0;
  state.score.away = 0;
  state.shots.home = 0;
  state.shots.away = 0;
  state.events = [];
  state.lastGoal = null;
  state.winner = null;
  state.started = true;
  state.attackDir.home = 1;
  state.attackDir.away = -1;
  kickoff(state, 'home');
}

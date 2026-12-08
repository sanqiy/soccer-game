// Pier Pressure — Seaside Derby: physics and the rules of the match.
// Ball flight, player movement, tackles, shots, passes, goals, kickoffs.
import { BALL, MATCH, PITCH, PLAYER } from './config.js';
import { PHASE, kickoff, pushEvent } from './state.js';

export const STEP = 1 / 60;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Which goal the ball is heading for: the goal a team defends is behind it. */
export function goalLineX(teamKey, state) {
  // Home attacks right in half 1, so home defends the left line.
  return state.attackDir[teamKey] === 1 ? PITCH.left : PITCH.right;
}

function goalMouthTop() {
  return PITCH.centerY - PITCH.goalMouth / 2;
}
function goalMouthBottom() {
  return PITCH.centerY + PITCH.goalMouth / 2;
}

/** Move one player toward a desired velocity with acceleration and friction. */
export function movePlayer(p, dvx, dvy, dt, maxSpeed) {
  const want = Math.hypot(dvx, dvy);
  if (want > 0.01) {
    const s = Math.min(1, (PLAYER.accel * dt) / want);
    p.vx += dvx * s;
    p.vy += dvy * s;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > maxSpeed) {
      p.vx = (p.vx / sp) * maxSpeed;
      p.vy = (p.vy / sp) * maxSpeed;
    }
    p.face = Math.abs(p.vx) > 12 ? Math.sign(p.vx) : p.face;
  } else {
    // No input: quick stop.
    p.vx *= Math.max(0, 1 - 10 * dt);
    p.vy *= Math.max(0, 1 - 10 * dt);
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.left + PLAYER.radius, PITCH.right - PLAYER.radius);
  p.y = clamp(p.y, PITCH.top + PLAYER.radius, PITCH.bottom - PLAYER.radius);
  // Keepers are zoned by the AI (stepAI), which knows the current attacking
  // direction; this function only keeps players on the pitch.
}

/** Keep players from overlapping: push them apart, gently. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/**
 * Ball meets player: a slow touch dribbles the ball with the player;
 * a fast player shoulder-charges it loose (a tackle).
 */
export function touchBall(state, p, dt) {
  const ball = state.ball;
  const reach = PLAYER.radius + BALL.radius + 2 + (p.role === 'GK' ? 10 : 0);
  const d = dist(p.x, p.y, ball.x, ball.y);
  if (d > reach) return;
  const speed = Math.hypot(p.vx, p.vy);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const nx = d > 0.01 ? (ball.x - p.x) / d : 1;
  const ny = d > 0.01 ? (ball.y - p.y) / d : 0;
  if (p.role === 'GK' && ballSpeed > 380) {
    // A save: parry the shot back out toward the field, wide of the goal.
    const dir = state.attackDir[p.team];
    ball.vx = dir * 330;
    ball.vy = (state.rng() - 0.5) * 760;
    ball.x = p.x + dir * (PLAYER.radius + BALL.radius + 2);
    ball.lastTouch = p.team;
    return;
  }
  if (speed > 190) {
    // Tackle: knock the ball ahead of the run.
    ball.vx = p.vx * 1.15 + nx * 60;
    ball.vy = p.vy * 1.15 + ny * 60;
  } else {
    // Dribble: the ball rides just ahead of the feet.
    const targetX = p.x + nx * (PLAYER.radius + BALL.radius + 1);
    const targetY = p.y + ny * (PLAYER.radius + BALL.radius + 1);
    ball.vx += (targetX - ball.x) * 14 * dt * 60 * 0.16;
    ball.vy += (targetY - ball.y) * 14 * dt * 60 * 0.16;
    ball.vx += p.vx * 0.25;
    ball.vy += p.vy * 0.25;
  }
  // Push the ball out of the player so it never sticks.
  const overlap = PLAYER.radius + BALL.radius - d;
  if (overlap > 0) {
    ball.x += nx * overlap;
    ball.y += ny * overlap;
  }
  ball.lastTouch = p.team;
}

export function stepBall(state, dt) {
  const ball = state.ball;
  // Exponential drag.
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  const sp = Math.hypot(ball.vx, ball.vy);
  if (sp > BALL.maxSpeed) {
    ball.vx = (ball.vx / sp) * BALL.maxSpeed;
    ball.vy = (ball.vy / sp) * BALL.maxSpeed;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Top and bottom boards bounce.
  if (ball.y < PITCH.top + BALL.radius) {
    ball.y = PITCH.top + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.82;
  }
  if (ball.y > PITCH.bottom - BALL.radius) {
    ball.y = PITCH.bottom - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.82;
  }

  // Goal posts: two small circles at each mouth corner.
  for (const lineX of [PITCH.left, PITCH.right]) {
    for (const postY of [goalMouthTop(), goalMouthBottom()]) {
      const dx = ball.x - lineX;
      const dy = ball.y - postY;
      const d = Math.hypot(dx, dy);
      if (d < BALL.radius + 4 && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.9;
          ball.vy *= 0.9;
        }
        ball.x = lineX + nx * (BALL.radius + 4);
        ball.y = postY + ny * (BALL.radius + 4);
      }
    }
  }

  // Goal or wall on the short sides.
  if (ball.x < PITCH.left + BALL.radius) {
    if (ball.y > goalMouthTop() && ball.y < goalMouthBottom()) return checkGoal(state, 'away');
    ball.x = PITCH.left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.8;
  }
  if (ball.x > PITCH.right - BALL.radius) {
    if (ball.y > goalMouthTop() && ball.y < goalMouthBottom()) return checkGoal(state, 'home');
    ball.x = PITCH.right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.8;
  }
  return null;
}

/** A goal has been scored by `teamKey`. Returns the event for the caller. */
function checkGoal(state, teamKey) {
  state.score[teamKey] += 1;
  state.phase = PHASE.GOAL;
  state.phaseTimer = 0;
  const scorer = state.players.find((p) => p.team === teamKey && p.role === 'FW');
  state.goalScorer = scorer ? scorer.number : 9;
  state.lastGoal = { team: teamKey, minute: state.clock, scorer: state.goalScorer };
  for (const p of state.players) {
    if (p.team === teamKey) p.celebrate = MATCH.goalPause + 0.6;
  }
  pushEvent(state, `GOAL! ${teamKey === 'home' ? 'Pelicans' : 'Kestrels'} score — ${state.score.home}–${state.score.away}`);
  return { type: 'goal', team: teamKey };
}

/** Shoot: drive the ball toward a point, hard. Returns true when it fired. */
export function shoot(state, p, tx, ty, power = 1) {
  if (p.kickCooldown > 0) return false;
  const ball = state.ball;
  if (dist(p.x, p.y, ball.x, ball.y) > PLAYER.kickReach + 14) return false;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 540 + 260 * clamp(power, 0, 1);
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.lastTouch = p.team;
  state.shots[p.team] += 1;
  p.kickCooldown = PLAYER.shootCooldown;
  p.face = dx >= 0 ? 1 : -1;
  return true;
}

/** Pass: roll the ball to the best teammate in the direction the player faces. */
export function passBall(state, p) {
  if (p.passCooldown > 0) return false;
  const ball = state.ball;
  if (dist(p.x, p.y, ball.x, ball.y) > PLAYER.kickReach + 14) return false;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== p.team || mate.id === p.id) continue;
    const dx = mate.x - p.x;
    const dy = mate.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    // Prefer mates ahead of the play, close, and in the facing direction.
    const forward = (dx * p.face) / d;
    const score = forward * 2 - d / 400 + (mate.role === 'FW' ? 0.4 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  const dx = best.x - ball.x;
  const dy = best.y - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = clamp(300 + d * 0.55, 300, 560);
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.lastTouch = p.team;
  p.passCooldown = PLAYER.passCooldown;
  p.kickCooldown = Math.max(p.kickCooldown, 0.2);
  return true;
}

/** Step the match clock and the phase machine. Returns events for sound/UI. */
export function stepClock(state, dt) {
  const events = [];
  if (state.phase === PHASE.GOAL) {
    state.phaseTimer += dt;
    if (state.phaseTimer >= MATCH.goalPause) {
      const conceding = state.lastGoal.team === 'home' ? 'away' : 'home';
      kickoff(state, conceding);
      state.phase = PHASE.PLAY;
      events.push({ type: 'kickoff' });
    }
    return events;
  }
  if (state.phase === PHASE.HALFTIME) {
    state.phaseTimer += dt;
    if (state.phaseTimer >= MATCH.halftimePause) {
      state.attackDir.home *= -1;
      state.attackDir.away *= -1;
      state.half = 2;
      kickoff(state, 'home');
      state.phase = PHASE.PLAY;
      events.push({ type: 'second-half' });
    }
    return events;
  }
  if (state.phase !== PHASE.PLAY) return events;
  state.clock += dt;
  if (state.clock >= MATCH.halftimeAtReal && state.half === 1) {
    state.phase = PHASE.HALFTIME;
    state.phaseTimer = 0;
    state.half = 1;
    pushEvent(state, 'Half time — Pelicans ' + state.score.home + ', Kestrels ' + state.score.away);
    events.push({ type: 'halftime' });
    return events;
  }
  if (state.clock >= MATCH.realSeconds) {
    state.clock = MATCH.realSeconds;
    state.phase = PHASE.FULLTIME;
    state.phaseTimer = 0;
    state.restartIn = 1.2;
    state.winner =
      state.score.home > state.score.away ? 'home' : state.score.away > state.score.home ? 'away' : 'draw';
    pushEvent(
      state,
      `Full time — Pelicans ${state.score.home}, Kestrels ${state.score.away}`,
    );
    events.push({ type: 'fulltime' });
  }
  return events;
}

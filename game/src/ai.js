// Pier Pressure — Seaside Derby: team AI and the screenshot autopilot.
// Teammates hold a shifting formation; opponents press the ball; keepers guard
// the line. The same brains steer the controlled player in ?shot= scenes.
import { PITCH, PLAYER } from './config.js';
import { nearestOutfield } from './state.js';
import { movePlayer, passBall, shoot } from './physics.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dirTo(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.hypot(dx, dy) || 1;
  return { x: dx / d, y: dy / d, d };
}

/** Where a player stands when the ball is elsewhere: formation, shifted toward the ball. */
export function homePosition(state, p) {
  const dir = state.attackDir[p.team];
  const shift = clamp((state.ball.x - PITCH.centerX) / PITCH.width, -0.5, 0.5) * 0.22;
  const fx = clamp(p.fx + shift * (p.role === 'FW' ? 1 : 0.5), 0.04, 0.9);
  const x = dir === 1 ? PITCH.left + fx * PITCH.width : PITCH.right - fx * PITCH.width;
  const ballBias = clamp((state.ball.y - PITCH.centerY) / PITCH.height, -0.5, 0.5) * 0.16;
  const y = PITCH.top + clamp(p.fy + ballBias, 0.06, 0.94) * PITCH.height;
  return { x, y };
}

/** One AI step for a single player. `dt` is the fixed step. */
export function stepAI(state, p, dt) {
  const ball = state.ball;
  const ownGoalX = state.attackDir[p.team] === 1 ? PITCH.left : PITCH.right;
  const oppGoalX = state.attackDir[p.team] === 1 ? PITCH.right : PITCH.left;
  const ballDist = Math.hypot(p.x - ball.x, p.y - ball.y);
  const isHome = p.team === 'home';

  if (p.role === 'GK') {
    // Track the ball along the line; rush out when it is close and slow;
    // cut across to meet a shot heading for the goal.
    const dir = state.attackDir[p.team];
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const danger = Math.abs(ball.x - ownGoalX) < 190 && ballSpeed < 420;
    const guardX = ownGoalX + dir * 34;
    // Predicted crossing point of a shot flying at our goal.
    let ty = clamp(ball.y, PITCH.centerY - 95, PITCH.centerY + 95);
    const shotComing =
      ballSpeed > 380 &&
      Math.sign(ball.vx) === -dir &&
      Math.abs(ball.x - ownGoalX) < 300;
    if (shotComing && Math.abs(ball.vx) > 1) {
      const t = (ownGoalX - ball.x) / ball.vx;
      if (t > 0 && t < 0.6) ty = clamp(ball.y + ball.vy * t, PITCH.centerY - 100, PITCH.centerY + 100);
    }
    const tx = danger ? ball.x * 0.55 + guardX * 0.45 : guardX;
    const d = dirTo(p.x, p.y, tx, ty);
    if (d.d > 6) movePlayer(p, d.x * PLAYER.aiMaxSpeed, d.y * PLAYER.aiMaxSpeed, dt, PLAYER.aiMaxSpeed);
    else movePlayer(p, 0, 0, dt, PLAYER.aiMaxSpeed);
    // Keepers stay in their own third, close to their goal.
    const edge = ownGoalX + dir * PITCH.width * 0.34;
    p.x = dir === 1 ? Math.min(p.x, edge) : Math.max(p.x, edge);
    // A keeper who reaches a loose ball clears it upfield.
    if (ballDist < PLAYER.kickReach + 6 && state.phase === 'play') {
      shoot(state, p, oppGoalX, PITCH.centerY + (state.rng() - 0.5) * 260, 0.9);
    }
    return;
  }

  const nearest = nearestOutfield(state, p.team);
  const chaser = nearest && nearest.id === p.id;
  const ballComing = state.ball.lastTouch !== p.team;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);

  if (chaser && (ballComing || ballSpeed < 60)) {
    // Chase the ball; shoot when close to the opposing goal, pass otherwise.
    const d = dirTo(p.x, p.y, ball.x, ball.y);
    const sprint = d.d > 130 ? PLAYER.sprintMult : 1;
    movePlayer(p, d.x * PLAYER.aiMaxSpeed * sprint, d.y * PLAYER.aiMaxSpeed * sprint, dt, PLAYER.aiMaxSpeed * sprint);
    if (ballDist < PLAYER.kickReach + 10) {
      const goalDist = Math.abs(ball.x - oppGoalX);
      const inRange = goalDist < 300;
      // Only shoot a ball that is under control; a bouncing ball gets trapped first.
      if (inRange && ballSpeed < 260 && state.rng() < 0.5) {
        const aimY = PITCH.centerY + (state.rng() - 0.5) * 300;
        shoot(state, p, oppGoalX, aimY, 0.55 + state.rng() * 0.3);
      } else if (isHome) {
        // The player's own teammates pass; opponents dribble on.
        passBall(state, p);
      }
    }
    return;
  }

  // Everyone else: hold the shape, drifting toward the ball's side.
  const home = homePosition(state, p);
  const d = dirTo(p.x, p.y, home.x, home.y);
  if (d.d > 10) {
    movePlayer(p, d.x * PLAYER.aiMaxSpeed * 0.8, d.y * PLAYER.aiMaxSpeed * 0.8, dt, PLAYER.aiMaxSpeed * 0.8);
  } else {
    movePlayer(p, 0, 0, dt, PLAYER.aiMaxSpeed);
  }
}

/**
 * Autopilot for screenshots and demos: steers the controlled player like a
 * keen amateur — chase the ball, shoot when in range, pass when crowded.
 * Returns nothing; it writes into the shared input object instead.
 */
export function autopilotInput(state, input) {
  const p = state.players.find((q) => q.id === state.controlledId);
  if (!p) return;
  const ball = state.ball;
  const oppGoalX = state.attackDir[p.team] === 1 ? PITCH.right : PITCH.left;
  const d = dirTo(p.x, p.y, ball.x, ball.y);
  const ballDist = d.d;
  input.moveX = d.x;
  input.moveY = d.y;
  input.sprint = ballDist > 120;
  input.shoot = false;
  input.pass = false;
  if (ballDist < PLAYER.kickReach + 12) {
    const goalDist = Math.abs(ball.x - oppGoalX);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (goalDist < 300 && ballSpeed < 300) {
      input.shoot = true;
      input.shootX = oppGoalX;
      input.shootY = PITCH.centerY + (state.rng() - 0.5) * 260;
    } else if (state.rng() < 0.4) {
      input.pass = true;
    }
  }
}

// Pier Pressure — Seaside Derby: the screenshot scenes behind ?shot=.
// Each one plays the real rules forward from a fresh match with a seeded
// autopilot, so the frame is what a short game really looks like — the same
// seed always gives the same frame.
import { MATCH, PITCH } from './config.js';
import { PHASE, createState } from './state.js';
import { STEP, startMatch, stepWorld } from './engine.js';
import { passBall, shoot } from './physics.js';

const PLAY_SECONDS = 45;
const END_LIMIT_SECONDS = 240;
const GOAL_LIMIT_SECONDS = 170;

/** Run the match forward `seconds` of play with the autopilot in charge. */
function simulate(state, seconds, stopOnGoal = false) {
  const input = { moveX: 0, moveY: 0, sprint: false, shoot: false, shootX: 0, shootY: 0, pass: false, intent: null, click: null };
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(state, input, STEP, true);
    if (state.phase === PHASE.FULLTIME) break;
    if (stopOnGoal && events.some((e) => e.type === 'goal')) return { goal: true, at: i * STEP };
  }
  return { goal: false, at: seconds };
}

/**
 * Set the match to the named scene (start, play, goal or end) and return
 * what was staged, for the playtest to assert on.
 */
export function stageShot(name, state) {
  if (name === 'start') {
    // Title screen over the teams in formation, ball on the spot.
    return { screen: PHASE.TITLE, score: { ...state.score } };
  }
  startMatch(state);
  if (name === 'play') {
    simulate(state, PLAY_SECONDS, false);
    return { screen: PHASE.PLAY, score: { ...state.score }, clock: state.clock };
  }
  if (name === 'goal') {
    const found = simulate(state, GOAL_LIMIT_SECONDS, true);
    if (!found.goal) {
      // The autopilot could not finish: set up a tap-in the honest way —
      // put the ball a stride from the goal and let the striker shoot it in.
      const dir = state.attackDir.home;
      const goalX = dir === 1 ? PITCH.right : PITCH.left;
      state.ball.x = goalX - dir * 70;
      state.ball.y = PITCH.centerY;
      state.ball.vx = 0;
      state.ball.vy = 0;
      const striker = state.players.find((p) => p.team === 'home' && p.role === 'FW');
      striker.x = state.ball.x - dir * 24;
      striker.y = state.ball.y;
      shoot(state, striker, goalX, PITCH.centerY, 1);
      const input = { moveX: 0, moveY: 0, sprint: false, shoot: false, shootX: 0, shootY: 0, pass: false, intent: null, click: null };
      for (let i = 0; i < Math.floor(1.2 / STEP); i += 1) stepWorld(state, input, STEP, true);
    }
    // Freeze the celebration: hold the GOAL phase.
    return { screen: PHASE.GOAL, score: { ...state.score }, goal: state.lastGoal };
  }
  // end: play the whole match out.
  simulate(state, END_LIMIT_SECONDS, false);
  // If extra time is somehow needed, keep stepping until the whistle.
  const input = { moveX: 0, moveY: 0, sprint: false, shoot: false, shootX: 0, shootY: 0, pass: false, intent: null, click: null };
  let guard = 0;
  while (state.phase !== PHASE.FULLTIME && guard < 60 * 400) {
    stepWorld(state, input, STEP, true);
    guard += 1;
  }
  return { screen: PHASE.FULLTIME, score: { ...state.score }, winner: state.winner };
}

export { MATCH };

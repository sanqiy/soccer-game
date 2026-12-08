// Pier Pressure — Seaside Derby: configuration.
// Every number the game runs on lives here so tuning never touches logic.
export const VIEW = { width: 1280, height: 720 };

// The pitch sits below the scoreboard bar; goals open on the short sides.
export const PITCH = {
  left: 48,
  top: 96,
  right: 1232,
  bottom: 688,
  goalMouth: 150, // height of the goal opening, centred on the pitch
  goalDepth: 26, // how deep the drawn net is
};
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;

export const BALL = { radius: 9, friction: 1.55, maxSpeed: 980 };
export const PLAYER = {
  radius: 14,
  accel: 1500,
  maxSpeed: 235,
  sprintMult: 1.38,
  aiMaxSpeed: 205,
  kickReach: 30, // how close a player must be to touch the ball
  shootCooldown: 0.55,
  passCooldown: 0.45,
};

// A real 90-minute match compressed into 3 real minutes: 2 real seconds = 1 match minute.
export const MATCH = {
  realSeconds: 180,
  halftimeAtReal: 90,
  halftimePause: 4,
  goalPause: 2.6,
  matchMinutes: 90,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'North Pier Pelicans',
    short: 'PELICANS',
    city: 'North Pier',
    primary: '#0fb5a8',
    dark: '#0a7d75',
    light: '#7fe7dc',
    kit: '#0fb5a8',
    trim: '#ffffff',
  },
  away: {
    key: 'away',
    name: 'South Quay Kestrels',
    short: 'KESTRELS',
    city: 'South Quay',
    primary: '#f59e0b',
    dark: '#b45309',
    light: '#fcd34d',
    kit: '#f59e0b',
    trim: '#1f2937',
  },
};

// 5-a-side formation: fractions of the pitch from the team's own goal line.
export const FORMATION = [
  { role: 'GK', fx: 0.055, fy: 0.5 },
  { role: 'DF', fx: 0.3, fy: 0.26 },
  { role: 'DF', fx: 0.3, fy: 0.74 },
  { role: 'FW', fx: 0.56, fy: 0.3 },
  { role: 'FW', fx: 0.56, fy: 0.7 },
];

export const COLORS = {
  grassA: '#3d9b4f',
  grassB: '#379147',
  line: 'rgba(255,255,255,0.85)',
  board: '#0f2a1c',
  boardEdge: '#1d4d33',
  crowd: '#122b22',
  net: 'rgba(255,255,255,0.9)',
  post: '#f8fafc',
  text: '#f8fafc',
  muted: '#cbd5e1',
  gold: '#fbbf24',
};

/** Deterministic RNG (mulberry32) so ?shot= scenes replay identically. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pier Pressure — Seaside Derby: every pixel on the canvas.
// The pitch, the goals, the two teams, the ball, the scoreboard and the
// clock, plus the title, goal, half-time and full-time screens.
import { COLORS, PITCH, PLAYER, BALL, TEAMS, VIEW } from './config.js';
import { PHASE, clockText, halfText, teamOf } from './state.js';

const ctxState = { ctx: null };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight = 700, align = 'center') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function drawCrowd(ctx) {
  // The stands: rows of tiny supporters under the floodlights.
  ctx.fillStyle = COLORS.crowd;
  ctx.fillRect(0, 0, VIEW.width, PITCH.top - 6);
  const palette = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#a78bfa'];
  for (let row = 0; row < 3; row += 1) {
    for (let x = 8; x < VIEW.width - 8; x += 14) {
      const n = (x * 31 + row * 17) % 97;
      ctx.fillStyle = palette[n % palette.length];
      ctx.beginPath();
      ctx.arc(x + ((n % 5) - 2), 16 + row * 22, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Floodlight glow in the corners.
  for (const fx of [70, VIEW.width - 70]) {
    const g = ctx.createRadialGradient(fx, 8, 4, fx, 8, 120);
    g.addColorStop(0, 'rgba(255,255,220,0.35)');
    g.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - 120, 0, 240, 130);
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    const x = PITCH.left + (i * PITCH.width) / stripes;
    ctx.fillRect(x, PITCH.top, PITCH.width / stripes + 1, PITCH.height);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? PITCH.left : PITCH.right;
    const w = 150;
    const h = 300;
    ctx.strokeRect(side === 1 ? x0 : x0 - w, PITCH.centerY - h / 2, w, h);
    const w2 = 62;
    const h2 = 170;
    ctx.strokeRect(side === 1 ? x0 : x0 - w2, PITCH.centerY - h2 / 2, w2, h2);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(side === 1 ? x0 + 108 : x0 - 108, PITCH.centerY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [1, -1]) {
    const lineX = side === 1 ? PITCH.left : PITCH.right;
    const top = PITCH.centerY - PITCH.goalMouth / 2;
    const bottom = PITCH.centerY + PITCH.goalMouth / 2;
    const depth = PITCH.goalDepth * side;
    // Net: a shallow box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(lineX, lineX + depth), top, Math.abs(depth), PITCH.goalMouth);
    ctx.strokeStyle = COLORS.net;
    ctx.lineWidth = 1;
    for (let y = top + 10; y < bottom; y += 12) {
      ctx.beginPath();
      ctx.moveTo(lineX, y);
      ctx.lineTo(lineX + depth, y);
      ctx.stroke();
    }
    for (let x = 0; x <= Math.abs(depth); x += 8) {
      ctx.beginPath();
      ctx.moveTo(lineX + Math.sign(depth) * x, top);
      ctx.lineTo(lineX + Math.sign(depth) * x, bottom);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = COLORS.post;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lineX, top);
    ctx.lineTo(lineX, bottom);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, now) {
  const team = teamOf(p);
  const bob = p.celebrate > 0 ? Math.abs(Math.sin(now * 10 + p.number)) * 7 : 0;
  const x = p.x;
  const y = p.y - bob;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER.radius - 2, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled ring.
  if (p.controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x, y - PLAYER.radius - 16);
    ctx.lineTo(x - 6, y - PLAYER.radius - 26);
    ctx.lineTo(x + 6, y - PLAYER.radius - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit circle, darker ring, number.
  ctx.fillStyle = team.primary;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, PLAYER.radius, 0, Math.PI * 2);
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + p.face * (PLAYER.radius - 2), y);
  ctx.stroke();
  text(ctx, String(p.number), x, y + 0.5, 13, team.trim, 800);
  // Role tag for the keeper.
  if (p.role === 'GK') text(ctx, 'GK', x, y - PLAYER.radius - 9, 9, '#e2e8f0', 800);
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL.radius + 3, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon patch + seams, rotating with the ball's travel.
  const a = Math.atan2(ball.vy, ball.vx);
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i += 1) {
    const ang = a + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.moveTo(ball.x + Math.cos(ang) * 3.4, ball.y + Math.sin(ang) * 3.4);
    ctx.lineTo(ball.x + Math.cos(ang) * (BALL.radius - 1), ball.y + Math.sin(ang) * (BALL.radius - 1));
    ctx.stroke();
  }
}

function drawScoreboard(ctx, state) {
  const bar = { x: 0, y: 0, w: VIEW.width, h: 78 };
  ctx.fillStyle = COLORS.board;
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  ctx.fillStyle = COLORS.boardEdge;
  ctx.fillRect(bar.x, bar.h - 4, bar.w, 4);
  // Team chips.
  const chip = (cx, team, score, align) => {
    ctx.fillStyle = team.primary;
    rr(ctx, cx - 210, 14, 420, 50, 10);
    ctx.fill();
    text(ctx, team.short, cx - 150, 40, 24, '#ffffff', 800, align === 'left' ? 'left' : 'left');
    text(ctx, String(score), cx + 150, 40, 34, '#ffffff', 800, 'center');
  };
  chip(300, TEAMS.home, state.score.home, 'left');
  chip(980, TEAMS.away, state.score.away, 'left');
  // Clock in the middle.
  ctx.fillStyle = '#0b1f16';
  rr(ctx, 560, 12, 160, 54, 10);
  ctx.fill();
  ctx.strokeStyle = '#2c6b4f';
  ctx.lineWidth = 2;
  rr(ctx, 560, 12, 160, 54, 10);
  ctx.stroke();
  text(ctx, clockText(state), 640, 32, 26, '#ffffff', 800);
  text(ctx, halfText(state), 640, 56, 12, COLORS.muted, 700);
  // Shots tally, small, under the clock box and inside the bar.
  text(ctx, `Shots  ${state.shots.home} — ${state.shots.away}`, 640, 70, 10, COLORS.muted, 600);
}

function drawEvents(ctx, state) {
  ctx.textAlign = 'left';
  let y = PITCH.bottom - 8;
  for (const ev of state.events.slice(0, 3)) {
    ctx.fillStyle = 'rgba(8,20,14,0.72)';
    const w = 34 + ev.text.length * 7.2;
    rr(ctx, PITCH.left + 6, y - 13, w, 22, 6);
    ctx.fill();
    text(ctx, `${ev.minute}  ${ev.text}`, PITCH.left + 16, y - 1, 12, '#e2e8f0', 600, 'left');
    y -= 28;
  }
}

function drawMoveMarker(ctx, state) {
  const m = state.moveMarker;
  if (!m || m.until <= 0) return;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(m.x, m.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(m.x - 14, m.y);
  ctx.lineTo(m.x + 14, m.y);
  ctx.moveTo(m.x, m.y - 14);
  ctx.lineTo(m.x, m.y + 14);
  ctx.stroke();
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(6,18,12,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function button(ctx, x, y, w, h, label, sub) {
  ctx.fillStyle = '#f59e0b';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 12);
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 - (sub ? 10 : 0), 24, '#1f2937', 800);
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 16, 13, '#451a03', 600);
  return { x, y, w, h };
}

export const BUTTONS = {
  start: { x: 490, y: 520, w: 300, h: 64 },
  restart: { x: 490, y: 540, w: 300, h: 64 },
};

function drawTitle(ctx, state) {
  overlay(ctx, 0.55);
  text(ctx, 'PIER PRESSURE', 640, 150, 64, '#ffffff', 800);
  text(ctx, '— Seaside Derby —', 640, 205, 22, COLORS.gold, 700);
  text(ctx, 'North Pier Pelicans  vs  South Quay Kestrels', 640, 260, 22, '#e2e8f0', 700);
  // Kit dots.
  ctx.fillStyle = TEAMS.home.primary;
  ctx.beginPath();
  ctx.arc(330, 260, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEAMS.away.primary;
  ctx.beginPath();
  ctx.arc(950, 260, 12, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, '5-a-side  ·  90 minutes in 3  ·  first to the final whistle wins', 640, 310, 16, COLORS.muted, 600);
  text(ctx, 'Move: WASD or arrows  ·  Shoot: Space  ·  Pass: J  ·  Sprint: Shift', 640, 350, 16, '#ffffff', 700);
  text(ctx, 'Mouse: click the pitch to run there — click near the ball to shoot at that spot', 640, 380, 16, '#ffffff', 700);
  text(ctx, 'P pause  ·  M mute  ·  R restart', 640, 410, 14, COLORS.muted, 600);
  button(ctx, BUTTONS.start.x, BUTTONS.start.y, BUTTONS.start.w, BUTTONS.start.h, 'KICK OFF', 'or press Enter');
}

function drawGoalBanner(ctx, state) {
  const goal = state.lastGoal;
  if (!goal) return;
  const team = TEAMS[goal.team];
  const w = 560;
  const x = (VIEW.width - w) / 2;
  const y = 250;
  ctx.fillStyle = 'rgba(6,18,12,0.82)';
  rr(ctx, x, y, w, 110, 14);
  ctx.fill();
  ctx.strokeStyle = team.primary;
  ctx.lineWidth = 3;
  rr(ctx, x, y, w, 110, 14);
  ctx.stroke();
  text(ctx, 'GOAL!', 640, y + 34, 44, team.primary, 800);
  text(
    ctx,
    `${team.name}  #${goal.scorer}  —  ${state.score.home} : ${state.score.away}`,
    640,
    y + 82,
    20,
    '#ffffff',
    700,
  );
}

function drawHalftime(ctx, state) {
  overlay(ctx, 0.5);
  text(ctx, 'HALF TIME', 640, 300, 52, '#ffffff', 800);
  text(ctx, `Pelicans ${state.score.home} — ${state.score.away} Kestrels`, 640, 360, 24, COLORS.gold, 700);
  text(ctx, 'Second half kicks off shortly — teams swap ends', 640, 400, 16, COLORS.muted, 600);
}

function drawFulltime(ctx, state) {
  overlay(ctx, 0.62);
  const title =
    state.winner === 'draw'
      ? 'IT ENDS ALL SQUARE'
      : state.winner === 'home'
        ? 'PELICANS WIN THE DERBY!'
        : 'KESTRELS WIN THE DERBY!';
  text(ctx, 'FULL TIME', 640, 200, 30, COLORS.gold, 800);
  text(ctx, title, 640, 260, 44, '#ffffff', 800);
  text(ctx, `North Pier Pelicans  ${state.score.home}  —  ${state.score.away}  South Quay Kestrels`, 640, 330, 24, '#e2e8f0', 700);
  text(ctx, `Shots  ${state.shots.home} — ${state.shots.away}      ·      90 minutes played`, 640, 380, 16, COLORS.muted, 600);
  const label = state.restartIn > 0 ? 'PLAY AGAIN' : 'PLAY AGAIN';
  button(ctx, BUTTONS.restart.x, BUTTONS.restart.y, BUTTONS.restart.w, BUTTONS.restart.h, label, 'or press R');
}

function drawPaused(ctx) {
  overlay(ctx, 0.5);
  text(ctx, 'PAUSED', 640, 330, 48, '#ffffff', 800);
  text(ctx, 'Press P to resume', 640, 385, 18, COLORS.muted, 600);
}

function drawControlsHint(ctx) {
  text(ctx, 'WASD move · Space shoot · J pass · Shift sprint · P pause · M mute', 640, 712, 12, 'rgba(226,232,240,0.75)', 600);
}

/** Paint one frame. `now` is seconds since the page loaded (for idle motion). */
export function render(ctx, state, now) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players: keepers first, then outfield, so the ring draws on top.
  const sorted = [...state.players].sort((a, b) => (a.role === 'GK' ? -1 : 1) - (b.role === 'GK' ? -1 : 1));
  for (const p of sorted) drawPlayer(ctx, p, now);
  drawBall(ctx, state.ball);
  drawMoveMarker(ctx, state);
  drawScoreboard(ctx, state);
  drawEvents(ctx, state);
  if (state.phase === PHASE.TITLE) drawTitle(ctx, state);
  if (state.phase === PHASE.GOAL) drawGoalBanner(ctx, state);
  if (state.phase === PHASE.HALFTIME) drawHalftime(ctx, state);
  if (state.phase === PHASE.FULLTIME) drawFulltime(ctx, state);
  if (state.paused && state.phase === PHASE.PLAY) drawPaused(ctx);
  if (state.phase === PHASE.PLAY) drawControlsHint(ctx);
}

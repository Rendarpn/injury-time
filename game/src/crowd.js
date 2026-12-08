// The crowd: a painterly mass in the stands, a momentum meter that lives in the
// people themselves, and the match ticker that runs along the stadium LED ribbon.
import { PITCH } from './match.js';

export const SCOREBOARD = { x: 430, y: 8, w: 420, h: 98 };

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#c2273f', '#e8dcc8', '#232c5c', '#d9a441', '#e8e4d8', '#3a478a', '#7a2e35', '#4a5a7a', '#c98d64', '#2e3a4a', '#e0526a', '#8a94b8'];

export function createCrowd() {
  const rnd = mulberry32(77123);
  const dots = [];
  // top stand, either side of the scoreboard
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 1280;
    const y = 6 + rnd() * 100;
    if (x > SCOREBOARD.x - 14 && x < SCOREBOARD.x + SCOREBOARD.w + 14 && y < SCOREBOARD.y + SCOREBOARD.h + 6) continue;
    dots.push({ x, y, r: 1.6 + rnd() * 2.4, c: CROWD_COLORS[(rnd() * CROWD_COLORS.length) | 0], ph: rnd() * 6.28, sp: 6 + rnd() * 8 });
  }
  return {
    dots,
    momentum: 62,
    excite: 0.4, // 0 calm .. 1 jumping
    ticker: "90+1' SENJA trail 1-2 — RANGGA wins a free kick 25 yards out...",
    tickerT: 0,
  };
}

export function updateCrowd(G, dt) {
  const c = G.crowd;
  c.tickerT += dt;
  // momentum decays gently toward the middle unless the game feeds it
  c.momentum += (50 - c.momentum) * 0.004 * dt;
  c.excite = Math.max(0.25, c.excite - dt * 0.25);
  if (G.match.phase === 'goal') c.excite = 1;
}

export function renderCrowd(ctx, G, t) {
  const c = G.crowd;
  const jump = c.excite * 7;
  for (const d of c.dots) {
    const jy = Math.abs(Math.sin(t * d.sp * 0.4 + d.ph)) * -jump * (0.4 + c.excite);
    ctx.fillStyle = d.c;
    ctx.globalAlpha = 0.92;
    ctx.beginPath(); ctx.arc(d.x, d.y + jy, d.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // a few flags waving in the stands
  ctx.save();
  for (const [fx, fy, col] of [[120, 30, '#c2273f'], [1150, 26, '#232c5c'], [300, 88, '#d9a441'], [990, 90, '#c2273f']]) {
    const wave = Math.sin(t * 3 + fx) * 3;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + 14, fy - 4 + wave, fx + 26, fy + wave);
    ctx.lineTo(fx + 26, fy + 10 + wave); ctx.quadraticCurveTo(fx + 14, fy + 6 + wave, fx, fy + 10);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

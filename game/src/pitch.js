// The pitch: painterly grass, mow stripes, chalk lines and two goals, pre-painted once
// onto an offscreen canvas so the match loop only blits it. No hard outlines anywhere:
// the chalk is soft white, the grass is layered brush strokes.
import { PITCH, GOAL } from './match.js';

let pitchCanvas = null;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildPitch() {
  if (pitchCanvas) return pitchCanvas;
  const c = document.createElement('canvas');
  c.width = 1280; c.height = 720;
  const x = c.getContext('2d');
  const rnd = mulberry32(90210);

  // night sky above the stands
  const sky = x.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#0d1f2e'); sky.addColorStop(1, '#16324a');
  x.fillStyle = sky; x.fillRect(0, 0, 1280, 720);
  // floodlight glow in the sky (the light itself; no masts drawn over the crowd)
  for (const lx of [180, 1100]) {
    const g = x.createRadialGradient(lx, 26, 4, lx, 26, 260);
    g.addColorStop(0, 'rgba(255,244,200,0.55)');
    g.addColorStop(0.25, 'rgba(255,240,190,0.16)');
    g.addColorStop(1, 'rgba(255,240,190,0)');
    x.fillStyle = g; x.fillRect(lx - 260, 0, 520, 300);
  }

  // grass base with mow stripes
  const p = PITCH;
  const stripeW = p.w / 14;
  for (let i = 0; i < 14; i++) {
    x.fillStyle = i % 2 === 0 ? '#3d8a48' : '#35803f';
    x.fillRect(p.x + i * stripeW, p.y, stripeW + 1, p.h);
  }
  // painterly brush strokes on the grass
  for (let i = 0; i < 2600; i++) {
    const sx = p.x + rnd() * p.w, sy = p.y + rnd() * p.h;
    const len = 6 + rnd() * 22, ang = (rnd() - 0.5) * 0.7 + (rnd() < 0.5 ? 0 : Math.PI);
    x.strokeStyle = rnd() < 0.5
      ? 'rgba(255,255,220,' + (0.02 + rnd() * 0.05) + ')'
      : 'rgba(10,60,20,' + (0.03 + rnd() * 0.07) + ')';
    x.lineWidth = 1 + rnd() * 2.4;
    x.beginPath(); x.moveTo(sx, sy);
    x.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len); x.stroke();
  }
  // soft vignette of light across the grass
  const lg = x.createRadialGradient(640, 380, 80, 640, 380, 720);
  lg.addColorStop(0, 'rgba(255,246,200,0.10)');
  lg.addColorStop(1, 'rgba(0,20,8,0.20)');
  x.fillStyle = lg; x.fillRect(p.x, p.y, p.w, p.h);

  // chalk lines, soft and slightly worn
  x.strokeStyle = 'rgba(245,255,245,0.85)';
  x.lineWidth = 3; x.lineCap = 'round';
  x.shadowColor = 'rgba(255,255,255,0.35)'; x.shadowBlur = 3;
  const line = (x1, y1, x2, y2) => { x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
  x.strokeRect(p.x, p.y, p.w, p.h);
  line(p.x + p.w / 2, p.y, p.x + p.w / 2, p.y + p.h);
  x.beginPath(); x.arc(p.x + p.w / 2, p.y + p.h / 2, 62, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.arc(p.x + p.w / 2, p.y + p.h / 2, 4, 0, Math.PI * 2); x.fillStyle = 'rgba(245,255,245,0.85)'; x.fill();
  // penalty boxes
  const bw = 150, bh = 220;
  x.strokeRect(p.x, p.y + (p.h - bh) / 2, bw, bh);
  x.strokeRect(p.x + p.w - bw, p.y + (p.h - bh) / 2, bw, bh);
  const gw = 62, gh = 130;
  x.strokeRect(p.x, p.y + (p.h - gh) / 2, gw, gh);
  x.strokeRect(p.x + p.w - gw, p.y + (p.h - gh) / 2, gw, gh);
  // penalty spots and arcs
  x.beginPath(); x.arc(p.x + 108, p.y + p.h / 2, 3.5, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.arc(p.x + p.w - 108, p.y + p.h / 2, 3.5, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.arc(p.x + 108, p.y + p.h / 2, 52, -0.93, 0.93); x.stroke();
  x.beginPath(); x.arc(p.x + p.w - 108, p.y + p.h / 2, 52, Math.PI - 0.93, Math.PI + 0.93); x.stroke();
  // corner arcs
  for (const [cx, cy, a0, a1] of [
    [p.x, p.y, 0, Math.PI / 2], [p.x + p.w, p.y, Math.PI / 2, Math.PI],
    [p.x, p.y + p.h, -Math.PI / 2, 0], [p.x + p.w, p.y + p.h, Math.PI, Math.PI * 1.5],
  ]) { x.beginPath(); x.arc(cx, cy, 12, a0, a1); x.stroke(); }
  x.shadowBlur = 0;

  // LED advertising boards below the pitch: dark panels with a thin gold top edge.
  // Their text (live stats) is painted over them at render time, so the boards are
  // world objects, not console panels.
  const bw2 = p.w / 6;
  for (let i = 0; i < 6; i++) {
    const ax = p.x + i * bw2;
    x.fillStyle = i % 2 === 0 ? '#101c2e' : '#141824';
    x.fillRect(ax + 2, p.y + p.h + 6, bw2 - 4, 22);
    x.fillStyle = 'rgba(217,164,65,0.85)';
    x.fillRect(ax + 2, p.y + p.h + 6, bw2 - 4, 2);
    x.fillStyle = 'rgba(255,255,255,0.05)';
    x.fillRect(ax + 2, p.y + p.h + 8, bw2 - 4, 20);
  }
  pitchCanvas = c;
  return c;
}

export function renderPitch(ctx, G, t) {
  ctx.drawImage(buildPitch(), 0, 0);
  renderGoal(ctx, G, 'left', t);
  renderGoal(ctx, G, 'right', t);
}

function renderGoal(ctx, G, side, t) {
  const p = PITCH;
  const cy = p.y + p.h / 2;
  const shake = G.match.netShake > 0 ? Math.sin(t * 46) * 2.2 * G.match.netShake : 0;
  const isLeft = side === 'left';
  const lineX = isLeft ? p.x : p.x + p.w;
  const dir = isLeft ? -1 : 1;
  const depth = 26;
  const top = cy - GOAL.half, bot = cy + GOAL.half;

  // net: soft mesh, slightly sagging
  ctx.save();
  ctx.translate(shake, 0);
  ctx.fillStyle = 'rgba(235,245,235,0.10)';
  ctx.beginPath();
  ctx.moveTo(lineX, top); ctx.lineTo(lineX + dir * depth, top - 6);
  ctx.lineTo(lineX + dir * depth, bot + 6); ctx.lineTo(lineX, bot);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,240,0.45)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i++) {
    const yy = top + (bot - top) * (i / 6);
    ctx.beginPath(); ctx.moveTo(lineX, yy); ctx.lineTo(lineX + dir * depth, yy + (i < 3 ? -6 * (1 - i / 3) : 6 * ((i - 3) / 3))); ctx.stroke();
  }
  for (let i = 0; i <= 4; i++) {
    const xx = lineX + dir * depth * (i / 4);
    ctx.beginPath(); ctx.moveTo(xx, top - 6 * (1 - i / 4)); ctx.lineTo(xx, bot + 6 * (1 - i / 4)); ctx.stroke();
  }
  // posts and crossbar: warm white with a soft glow, no hard edge
  ctx.strokeStyle = '#f4f8f0'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255,255,255,0.55)'; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.moveTo(lineX, top); ctx.lineTo(lineX, bot); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(lineX, top); ctx.lineTo(lineX + dir * depth, top - 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(lineX, bot); ctx.lineTo(lineX + dir * depth, bot + 6); ctx.stroke();
  ctx.restore();
}

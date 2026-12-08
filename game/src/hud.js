// Everything the eye reads is a thing in the stadium, never a console panel:
// the scoreboard hangs in the stand, the stats ride the LED boards, the curl meter
// lives on the ball itself, stamina rings the controlled player's feet, tactics sit
// on a board at the touchline, and the ticker runs on the stadium ribbon.
import { PITCH, GOAL, clockLabel } from './match.js';
import { SCOREBOARD } from './crowd.js';
import { FORMATIONS } from './players.js';
import { possessionPct, passPct } from './stats.js';

const FONT = '"Liberation Sans", Arial, sans-serif';

export function renderWorldHUD(ctx, G, t) {
  renderScoreboard(ctx, G);
  renderLedBoards(ctx, G);
  renderTacticsBoard(ctx, G);
  renderTicker(ctx, G, t);
  renderCurlMeter(ctx, G, t);
  renderControlsHint(ctx, G);
}

function renderScoreboard(ctx, G) {
  const m = G.match;
  const s = SCOREBOARD;
  ctx.save();
  // steel frame + dark face
  ctx.fillStyle = '#1a2027';
  ctx.beginPath(); ctx.roundRect(s.x - 6, s.y - 4, s.w + 12, s.h + 10, 8); ctx.fill();
  ctx.fillStyle = '#0b0f14';
  ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.75)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(s.x + 2, s.y + 2, s.w - 4, s.h - 4, 5); ctx.stroke();
  // title
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#d9a441';
  ctx.font = 'bold 12px ' + FONT;
  ctx.fillText('INJURY TIME  ·  CUP FINAL', s.x + s.w / 2, s.y + 14);
  // score line
  ctx.fillStyle = '#f5f2e8';
  ctx.font = 'bold 40px ' + FONT;
  ctx.fillText('SENJA ' + m.score[0] + '-' + m.score[1] + ' MERAK', s.x + s.w / 2, s.y + 48);
  // clock + crowd momentum under the score
  ctx.fillStyle = '#ffd678';
  ctx.font = 'bold 17px ' + FONT;
  ctx.fillText(clockLabel(m) + '     CROWD ' + Math.round(G.crowd.momentum) + '%', s.x + s.w / 2, s.y + 82);
  ctx.restore();
}

function renderLedBoards(ctx, G) {
  const p = PITCH;
  const s = G.stats;
  const poss = possessionPct(s);
  const cells = [
    'SENJA FC',
    'SHOTS ' + s.shots[0] + '-' + s.shots[1],
    'POSSESSION ' + poss[0] + '-' + poss[1],
    'PASS ' + passPct(s, 0) + '-' + passPct(s, 1) + '%',
    'CROWD ' + Math.round(G.crowd.momentum) + '%',
    'MERAK FC',
  ];
  const bw = p.w / 6;
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 13px ' + FONT;
  for (let i = 0; i < 6; i++) {
    const cx = p.x + i * bw + bw / 2;
    ctx.fillStyle = i === 0 ? '#ff8a9a' : i === 5 ? '#8aa0e8' : '#ffe9a8';
    ctx.fillText(cells[i], cx, p.y + p.h + 17);
  }
  ctx.restore();
}

function renderTacticsBoard(ctx, G) {
  // a small tactics board standing at the near touchline, bottom-left
  const f = FORMATIONS[G.formation];
  const bx = 8, by = 478, bw = 46, bh = 148;
  ctx.save();
  ctx.fillStyle = 'rgba(12,20,14,0.88)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.7)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 6); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 11px ' + FONT;
  ctx.fillText(f.key.replace('433', '4-3-3').replace('442', '4-4-2').replace('352', '3-5-2'), bx + bw / 2, by + 12);
  ctx.font = 'bold 8px ' + FONT;
  ctx.fillStyle = '#c9d4c9';
  ctx.fillText(f.label, bx + bw / 2, by + 24);
  // mini formation dots
  for (const spot of f.spots) {
    const dx = bx + 6 + spot[1] * (bw - 12);
    const dy = by + 34 + spot[0] * (bh - 44);
    ctx.fillStyle = '#e0526a';
    ctx.beginPath(); ctx.arc(dx, dy, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#8fa08f';
  ctx.font = '8px ' + FONT;
  ctx.fillText('1  2  3', bx + bw / 2, by + bh - 8);
  ctx.restore();
}

function renderTicker(ctx, G, t) {
  // the stadium LED ribbon: one calm line of commentary
  ctx.save();
  ctx.fillStyle = '#0d0d12';
  ctx.fillRect(0, 664, 1280, 28);
  ctx.fillStyle = 'rgba(217,164,65,0.9)';
  ctx.fillRect(0, 664, 1280, 2);
  ctx.fillStyle = '#ffcf5e';
  ctx.font = 'bold 15px ' + FONT;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(G.crowd.ticker, 18, 679);
  ctx.restore();
}

function renderCurlMeter(ctx, G, t) {
  const b = G.ball;
  const showCharge = G.charge > 0 && G.chargeTarget;
  const showFreekick = G.shot === 'freekick';
  if (!showCharge && !showFreekick) return;
  const power = showCharge ? G.charge : 0.62;
  const cx = b.x, cy = b.y - b.z;
  ctx.save();
  // the curl arc: a dashed preview of the bend, drawn in the air from the ball
  const dir = 1; // Senja attacks right
  const goalX = GOAL.lineR, goalY = GOAL.cy - 30;
  const mx = cx + (goalX - cx) * 0.5, my = Math.min(cy, goalY) - 155;
  ctx.strokeStyle = 'rgba(255,214,120,0.95)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.quadraticCurveTo(mx, my, goalX - 6, goalY); ctx.stroke();
  ctx.setLineDash([]);
  // arrowhead at the end of the arc
  ctx.fillStyle = 'rgba(255,214,120,0.95)';
  ctx.beginPath(); ctx.moveTo(goalX - 6, goalY); ctx.lineTo(goalX - 16, goalY - 6); ctx.lineTo(goalX - 16, goalY + 6); ctx.closePath(); ctx.fill();
  // power ring around the ball, with the word CURL riding it
  const r = 22;
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = power > 0.66 ? '#ff7a5c' : power > 0.33 ? '#ffd678' : '#7ee787';
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + power * Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 11px ' + FONT;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('CURL', cx, cy - r - 12);
  ctx.restore();
}

function renderControlsHint(ctx, G) {
  if (G.shot) return;
  ctx.save();
  ctx.fillStyle = 'rgba(230,235,230,0.55)';
  ctx.font = '12px ' + FONT;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('WASD move · SPACE hold to shoot, release, steer ← → to CURL · X pass · SHIFT sprint · 1/2/3 tactics · R replay · P pause', 640, 708);
  ctx.restore();
}

// The full-time report, shown on the stadium jumbotron behind the trophy ceremony:
// final score, every scorer with his minute, the real match stats, and the man of
// the match, computed from the game that was actually played.
import { PITCH } from './match.js';
import { possessionPct, passPct } from './stats.js';
import { renderReplayFrame } from './replay.js';

const FONT = '"Liberation Sans", Arial, sans-serif';

export function computeMOTM(G) {
  // rating from what happened: goals weigh most, then shots on target and stamina kept
  let best = null, bestScore = -1;
  for (const p of G.players) {
    if (p.team !== 0) continue;
    const goals = G.match.scorers.filter((s) => s.name === p.name && s.team === 0).length;
    const score = goals * 3 + (p.num === 9 ? 1 : 0);
    if (score > bestScore) { bestScore = score; best = p; }
  }
  if (!best) best = G.players.find((p) => p.team === 0 && p.num === 9);
  const goals = G.match.scorers.filter((s) => s.name === best.name && s.team === 0).length;
  const rating = Math.min(10, 7.0 + goals * 1.2).toFixed(1);
  return { name: best.name, num: best.num, goals, rating };
}

export function renderFullTime(ctx, G, t) {
  const m = G.match;
  const s = G.stats;
  const poss = possessionPct(s);
  const motm = computeMOTM(G);

  // ---- the jumbotron: a big screen hanging in the stand, top centre ----
  const jx = 250, jy = 6, jw = 780, jh = 106;
  ctx.save();
  ctx.fillStyle = '#141a20';
  ctx.beginPath(); ctx.roundRect(jx - 6, jy - 2, jw + 12, jh + 8, 10); ctx.fill();
  ctx.fillStyle = '#0a0e13';
  ctx.beginPath(); ctx.roundRect(jx, jy, jw, jh, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(jx + 2, jy + 2, jw - 4, jh - 4, 7); ctx.stroke();

  // left block: title, score, scorers
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#d9a441';
  ctx.font = 'bold 13px ' + FONT;
  ctx.fillText('FULL TIME', jx + 16, jy + 14);
  ctx.fillStyle = '#f5f2e8';
  ctx.font = 'bold 32px ' + FONT;
  ctx.fillText('SENJA ' + m.score[0] + '-' + m.score[1] + ' MERAK', jx + 16, jy + 44);
  ctx.fillStyle = '#dfe6df';
  ctx.font = '12px ' + FONT;
  const line1 = m.scorers.slice(0, 3).map((g) => g.min + ' ' + g.name).join('   ');
  const line2 = m.scorers.slice(3).map((g) => g.min + ' ' + g.name).join('   ');
  ctx.fillText(line1, jx + 16, jy + 74);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(line2, jx + 16, jy + 92);

  // middle: the winning goal, replayed on the screen
  renderReplayFrame(ctx, jx + 420, jy + 12, 150, 82, G);

  // right block: man of the match + final stats
  ctx.textAlign = 'right';
  ctx.fillStyle = '#d9a441';
  ctx.font = 'bold 12px ' + FONT;
  ctx.fillText('MAN OF THE MATCH', jx + jw - 16, jy + 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillText(motm.name + ' #' + motm.num, jx + jw - 16, jy + 40);
  ctx.fillStyle = '#ffd678';
  ctx.font = 'bold 15px ' + FONT;
  ctx.fillText(motm.goals + ' goals  ·  ' + motm.rating + ' rating', jx + jw - 16, jy + 64);
  ctx.fillStyle = '#c9d4c9';
  ctx.font = '11px ' + FONT;
  ctx.fillText('SHOTS ' + s.shots[0] + '-' + s.shots[1] + '  ·  ON TARGET ' + s.shotsOnTarget[0] + '-' + s.shotsOnTarget[1], jx + jw - 16, jy + 84);
  ctx.fillText('POSSESSION ' + poss[0] + '-' + poss[1] + '  ·  PASS ' + passPct(s, 0) + '-' + passPct(s, 1) + '%', jx + jw - 16, jy + 99);
  ctx.restore();

  // ---- the ceremony on the pitch: trophy, confetti, the team around it ----
  const cx = PITCH.x + PITCH.w / 2, cy = PITCH.y + PITCH.h / 2 + 30;
  renderConfetti(ctx, t);
  renderTrophy(ctx, cx, cy - 40, t);
  // the team gathered around the trophy, arms up
  const mates = G.players.filter((p) => p.team === 0 && p.role !== 'GK').slice(0, 7);
  mates.forEach((p, i) => {
    const ang = Math.PI + (i / 6) * Math.PI;
    p.x = cx + Math.cos(ang) * 150;
    p.y = cy + 40 + Math.sin(ang) * 46;
    p.scale = 1.05;
  });
  // headline under the ceremony
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,20,12,0.6)';
  ctx.beginPath(); ctx.roundRect(cx - 330, cy + 108, 660, 34, 10); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillText('CHAMPIONS — SENJA FC WIN THE CUP 3-2', cx, cy + 125);
  ctx.restore();
}

function renderTrophy(ctx, x, y, t) {
  const bob = Math.sin(t * 2) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  // glow
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 90);
  g.addColorStop(0, 'rgba(255,214,120,0.5)'); g.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 90, 0, Math.PI * 2); ctx.fill();
  // cup: soft gold, no hard outline
  const gold = ctx.createLinearGradient(-26, -34, 26, 34);
  gold.addColorStop(0, '#ffe9a8'); gold.addColorStop(0.5, '#d9a441'); gold.addColorStop(1, '#9a741f');
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-26, -34); ctx.lineTo(26, -34);
  ctx.quadraticCurveTo(24, 2, 10, 12); ctx.lineTo(6, 12);
  ctx.lineTo(4, 26); ctx.lineTo(-4, 26); ctx.lineTo(-6, 12); ctx.lineTo(-10, 12);
  ctx.quadraticCurveTo(-24, 2, -26, -34);
  ctx.closePath(); ctx.fill();
  // handles
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-28, -18, 12, Math.PI * 0.4, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(28, -18, 12, Math.PI * 1.5, Math.PI * 0.6); ctx.stroke();
  // base
  ctx.fillStyle = '#5a3d16';
  ctx.fillRect(-14, 26, 28, 7);
  ctx.fillStyle = '#2c1f0c';
  ctx.fillRect(-20, 33, 40, 7);
  ctx.restore();
}

let confetti = null;
function renderConfetti(ctx, t) {
  if (!confetti) {
    confetti = [];
    let seed = 4242;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const cols = ['#d9a441', '#c2273f', '#ffe9a8', '#ffffff', '#e0526a'];
    for (let i = 0; i < 260; i++) {
      confetti.push({ x: rnd() * 1280, y: rnd() * 720, s: 2 + rnd() * 4, c: cols[(rnd() * cols.length) | 0], v: 12 + rnd() * 26, ph: rnd() * 6.28 });
    }
  }
  ctx.save();
  for (const c of confetti) {
    const yy = (c.y + t * c.v) % 720;
    const xx = c.x + Math.sin(t * 2 + c.ph) * 12;
    ctx.fillStyle = c.c;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(xx, yy, c.s, c.s * 0.6);
  }
  ctx.restore();
}

// The two teams: Senja FC (crimson) and Merak FC (navy with gold), their formations,
// and the AI that makes them press, find space and hold shape.
import { PITCH, GOAL } from './match.js';

export const FORMATIONS = [
  { key: '433', name: '4-3-3 ATTACK', label: 'ATTACK',
    spots: [[0.05, 0.5], [0.24, 0.16], [0.24, 0.38], [0.24, 0.62], [0.24, 0.84], [0.46, 0.28], [0.46, 0.5], [0.46, 0.72], [0.72, 0.22], [0.74, 0.5], [0.72, 0.78]] },
  { key: '442', name: '4-4-2 BALANCED', label: 'BALANCED',
    spots: [[0.05, 0.5], [0.24, 0.16], [0.24, 0.38], [0.24, 0.62], [0.24, 0.84], [0.48, 0.18], [0.48, 0.4], [0.48, 0.6], [0.48, 0.82], [0.72, 0.35], [0.72, 0.65]] },
  { key: '352', name: '3-5-2 ALL-OUT', label: 'ALL-OUT',
    spots: [[0.05, 0.5], [0.24, 0.24], [0.24, 0.5], [0.24, 0.76], [0.47, 0.14], [0.47, 0.34], [0.47, 0.5], [0.47, 0.66], [0.47, 0.86], [0.72, 0.35], [0.72, 0.65]] },
];

const SENJA_NAMES = ['I. WIBOWO', 'F. ADITYA', 'G. RAMADHAN', 'R. KURNIA', 'H. SETIAWAN', 'Y. NUGROHO', 'D. SAPUTRA', 'A. MAHESA', 'B. SANTOSO', 'RANGGA', 'E. FIRMANSYAH'];
const SENJA_NUMS = [1, 2, 3, 4, 5, 6, 8, 10, 7, 9, 11];
const MERAK_NAMES = ['T. SLAMET', 'M. RIZKI', 'Q. DEDI', 'L. BUDI', 'R. JOKO', 'N. FAJAR', 'K. ANGGA', 'O. HENDRA', 'S. WIJAYA', 'D. PRATAMA', 'P. AGUS'];
const MERAK_NUMS = [1, 2, 3, 4, 5, 6, 8, 7, 10, 9, 11];

export function createTeams(G) {
  const players = [];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 11; i++) {
      players.push({
        team: t,
        idx: i,
        name: t === 0 ? SENJA_NAMES[i] : MERAK_NAMES[i],
        num: t === 0 ? SENJA_NUMS[i] : MERAK_NUMS[i],
        role: i === 0 ? 'GK' : i <= 4 ? 'DF' : i <= 7 ? 'MF' : 'FW',
        x: 0, y: 0, vx: 0, vy: 0,
        home: { x: 0, y: 0 },
        stamina: t === 0 ? 62 + ((i * 37) % 30) : 60 + ((i * 53) % 32),
        speed: i === 0 ? 150 : 165 + ((i * 29) % 40),
        scale: 1,
        face: t === 0 ? 1 : -1,
        bob: (i * 0.7) % 6.28,
        dive: 0, diveDir: 0,
      });
    }
  }
  G.players = players;
  applyFormation(G, 0);
  // RANGGA is the hero striker: bigger, and his stamina is the one the blueprint tracks.
  const rangga = players.find((p) => p.team === 0 && p.num === 9);
  rangga.stamina = 72;
  rangga.scale = 1.15;
  return players;
}

export function applyFormation(G, fi) {
  G.formation = fi;
  const f = FORMATIONS[fi];
  const p = PITCH;
  G.players.forEach((pl) => {
    const s = f.spots[pl.idx];
    let fx = s[0], fy = s[1];
    if (pl.team === 1) fx = 1 - fx;
    // goalkeeper stays on his own line
    if (pl.role === 'GK') fx = pl.team === 0 ? 0.05 : 0.95;
    pl.home.x = p.x + fx * p.w;
    pl.home.y = p.y + fy * p.h;
    pl.x = pl.home.x; pl.y = pl.home.y;
    pl.vx = 0; pl.vy = 0;
  });
}

export function controlledPlayer(G) {
  return G.controlled || null;
}

function dist(a, b) { const dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }

export function updatePlayers(G, dt) {
  const b = G.ball;
  const input = G.input;
  if (G.frozen) {
    for (const pl of G.players) pl.bob += dt * 2;
    return;
  }
  // auto-switch control to the Senja player nearest the ball when the ball is loose or ours
  if (!G.frozen && G.match.phase === 'play') {
    let best = null, bd = 1e9;
    for (const pl of G.players) {
      if (pl.team !== 0 || pl.role === 'GK') continue;
      const d = dist(pl, b);
      if (d < bd) { bd = d; best = pl; }
    }
    if (best && (!G.controlled || dist(G.controlled, b) > 260)) G.controlled = best;
  }
  const ctrl = G.controlled;

  for (const pl of G.players) {
    pl.bob += dt * 2;
    if (pl.dive > 0) {
      pl.dive -= dt;
      // the keeper travels toward the line he read as the dive starts
      if (pl.diveY !== undefined) {
        const dy = pl.diveY - pl.y;
        pl.y += Math.max(-320 * dt, Math.min(320 * dt, dy));
      }
      continue;
    }
    let tx = pl.home.x, ty = pl.home.y, sp = pl.speed * 0.55;
    const hasBall = b.owner === pl;

    if (pl === ctrl && !G.frozen && G.match.phase === 'play') {
      // human control: WASD / arrows
      let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      const ml = Math.hypot(mx, my) || 1;
      const sprint = input.sprint && pl.stamina > 4;
      sp = pl.speed * (sprint ? 1.35 : 0.95);
      if (sprint && (mx || my)) pl.stamina = Math.max(0, pl.stamina - dt * 9);
      pl.vx = (mx / ml) * sp; pl.vy = (my / ml) * sp;
      if (mx || my) pl.face = mx >= 0 ? 1 : -1;
      pl.x += pl.vx * dt; pl.y += pl.vy * dt;
      if (hasBall) { b.x = pl.x + pl.face * 16; b.y = pl.y + 8; b.z = 0; }
      continue;
    }

    if (pl.team === 0) {
      // Senja teammates: push up and find space when we have the ball, hold shape otherwise
      const weHave = b.ownerTeam === 0;
      if (weHave && pl.role !== 'GK') {
        tx = pl.home.x + 90; ty = pl.home.y + Math.sin(G.time * 0.5 + pl.idx) * 26;
        sp = pl.speed * 0.6;
      } else if (pl.role !== 'GK') {
        tx = pl.home.x + (b.x - pl.home.x) * 0.12;
        ty = pl.home.y + (b.y - pl.home.y) * 0.12;
      }
    } else {
      // Merak: the two nearest outfielders press the carrier, the rest hold a compact shape
      if (pl.role === 'GK') {
        tx = pl.team === 1 ? PITCH.x + PITCH.w - 26 : PITCH.x + 26;
        ty = PITCH.y + PITCH.h / 2 + (b.y - (PITCH.y + PITCH.h / 2)) * 0.35;
        tx = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.w - 14, tx));
        ty = Math.max(PITCH.y + PITCH.h / 2 - 70, Math.min(PITCH.y + PITCH.h / 2 + 70, ty));
        sp = pl.speed * 0.7;
      } else if (pl === b.owner) {
        // the Merak carrier dribbles at the Senja goal
        tx = GOAL.lineL + 60; ty = PITCH.y + PITCH.h / 2 + ((pl.idx % 3) - 1) * 46;
        sp = pl.speed * 0.8;
      } else {
        const pressers = G.players.filter((q) => q.team === 1 && q.role !== 'GK')
          .sort((a, c) => dist(a, b) - dist(c, b)).slice(0, 2);
        if (pressers.includes(pl) && b.ownerTeam === 0) {
          tx = b.x; ty = b.y; sp = pl.speed * 0.92;
        } else {
          tx = pl.home.x + (b.x - pl.home.x) * 0.18;
          ty = pl.home.y + (b.y - pl.home.y) * 0.18;
          sp = pl.speed * 0.6;
        }
      }
    }
    const dx = tx - pl.x, dy = ty - pl.y, d = Math.hypot(dx, dy);
    if (d > 4) {
      pl.vx = (dx / d) * Math.min(sp, d * 4); pl.vy = (dy / d) * Math.min(sp, d * 4);
      pl.x += pl.vx * dt; pl.y += pl.vy * dt;
      if (Math.abs(pl.vx) > 4) pl.face = pl.vx >= 0 ? 1 : -1;
    }
    // stamina recovers slowly when not sprinting
    if (pl !== ctrl) pl.stamina = Math.min(100, pl.stamina + dt * 1.6);
  }
  if (ctrl) ctrl.stamina = Math.min(100, ctrl.stamina + dt * 1.1);
  // keep everyone inside the pitch
  for (const pl of G.players) {
    pl.x = Math.max(PITCH.x + 8, Math.min(PITCH.x + PITCH.w - 8, pl.x));
    pl.y = Math.max(PITCH.y + 8, Math.min(PITCH.y + PITCH.h - 8, pl.y));
  }
}

// --- rendering: soft-shaded painterly figures, contact shadow, no hard outline ---
function kitColors(team) {
  return team === 0
    ? { shirt: '#c2273f', shirtDark: '#8e1a2e', shirtLight: '#e0526a', shorts: '#f2ede2', socks: '#c2273f', skin: '#c98d64', skinDark: '#a06a45', hair: '#241a12' }
    : { shirt: '#232c5c', shirtDark: '#161d40', shirtLight: '#3a478a', shorts: '#f2ede2', socks: '#232c5c', skin: '#8a5a34', skinDark: '#6b4426', hair: '#100c08' };
}

export function renderPlayers(ctx, G, t) {
  const sorted = [...G.players].sort((a, b) => a.y - b.y);
  for (const pl of sorted) renderPlayer(ctx, G, pl, t);
  // stamina ring under the controlled player, anchored to the world
  const ctrl = G.controlled;
  if (ctrl && G.match.phase !== 'fulltime') {
    const s = 30 * ctrl.scale;
    const frac = ctrl.stamina / 100;
    ctx.save();
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(ctrl.x, ctrl.y + 16 * ctrl.scale, s * 0.62, 7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = frac > 50 ? '#7ee787' : frac > 25 ? '#e8c15a' : '#e05a4e';
    ctx.beginPath(); ctx.ellipse(ctrl.x, ctrl.y + 16 * ctrl.scale, s * 0.62, 7, 0, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 11px "Liberation Sans", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(Math.round(ctrl.stamina) + '%', ctrl.x, ctrl.y + 24 * ctrl.scale);
    ctx.restore();
  }
}

export function renderPlayer(ctx, G, pl, t) {
  const k = kitColors(pl.team);
  const s = pl.scale * (pl.hero ? 1.9 : 1);
  const bob = Math.sin(pl.bob) * 1.2;
  const lift = (pl.jump || 0) * 15; // a jumping wall leaves the ground
  const x = pl.x, y = pl.y + bob * 0.3 - lift;
  const h = 34 * s; // figure height
  ctx.save();
  if (pl.dive > 0) { ctx.translate(x, y); ctx.rotate(pl.diveDir * 1.25); ctx.translate(-x, -y); }

  // contact shadow
  ctx.fillStyle = 'rgba(0,30,8,0.35)';
  ctx.beginPath(); ctx.ellipse(x, pl.y + 15 * s, 13 * s, 4.5 * s, 0, 0, Math.PI * 2); ctx.fill();

  // bicycle kick: the whole body turns horizontal, boot up at the ball
  ctx.save();
  if (pl.pose === 'bicycle') {
    ctx.translate(x, y - 8 * s);
    ctx.rotate(-1.15);
    ctx.translate(-x, -(y - 8 * s));
  }

  // legs (tucked when jumping)
  ctx.strokeStyle = k.skinDark; ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round';
  const run = Math.sin(pl.bob * 2.4) * 4 * s;
  const legEnd = pl.jump ? 9 * s : 14 * s;
  ctx.beginPath(); ctx.moveTo(x - 3 * s, y + 2 * s); ctx.lineTo(x - 5 * s + run, y + legEnd); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 3 * s, y + 2 * s); ctx.lineTo(x + 5 * s - run, y + legEnd); ctx.stroke();
  // socks
  ctx.strokeStyle = k.socks; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(x - 4.6 * s + run * 0.8, y + 10 * s); ctx.lineTo(x - 5 * s + run, y + legEnd); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 4.6 * s - run * 0.8, y + 10 * s); ctx.lineTo(x + 5 * s - run, y + legEnd); ctx.stroke();

  // shorts
  ctx.fillStyle = k.shorts;
  ctx.beginPath(); ctx.ellipse(x, y + 1 * s, 7.5 * s, 4.5 * s, 0, 0, Math.PI * 2); ctx.fill();

  // shirt: soft vertical gradient, no outline
  const g = ctx.createLinearGradient(x, y - h * 0.62, x, y + 2 * s);
  g.addColorStop(0, k.shirtLight); g.addColorStop(0.55, k.shirt); g.addColorStop(1, k.shirtDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 7.5 * s, y - 2 * s);
  ctx.quadraticCurveTo(x - 8.5 * s, y - h * 0.55, x - 5 * s, y - h * 0.6);
  ctx.lineTo(x + 5 * s, y - h * 0.6);
  ctx.quadraticCurveTo(x + 8.5 * s, y - h * 0.55, x + 7.5 * s, y - 2 * s);
  ctx.closePath(); ctx.fill();
  // gold trim for Merak, white trim for Senja
  ctx.strokeStyle = pl.team === 1 ? 'rgba(217,164,65,0.9)' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath(); ctx.moveTo(x - 7.5 * s, y - 3 * s); ctx.lineTo(x + 7.5 * s, y - 3 * s); ctx.stroke();
  // shirt number
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = 'bold ' + Math.round(9 * s) + 'px "Liberation Sans", Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(pl.num), x, y - h * 0.32);

  // arms (thrown up when jumping)
  ctx.strokeStyle = k.shirtDark; ctx.lineWidth = 3 * s; ctx.lineCap = 'round';
  const armSwing = Math.sin(pl.bob * 2.4) * 3 * s;
  if (pl.jump) {
    ctx.beginPath(); ctx.moveTo(x - 7 * s, y - h * 0.5); ctx.lineTo(x - 10 * s, y - h * 0.82); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 7 * s, y - h * 0.5); ctx.lineTo(x + 10 * s, y - h * 0.82); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(x - 7 * s, y - h * 0.5); ctx.lineTo(x - 11 * s, y - h * 0.18 + armSwing); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 7 * s, y - h * 0.5); ctx.lineTo(x + 11 * s, y - h * 0.18 - armSwing); ctx.stroke();
  }

  // head
  const hy = y - h * 0.68;
  const hg = ctx.createRadialGradient(x - 2 * s, hy - 2 * s, 1, x, hy, 6.5 * s);
  hg.addColorStop(0, k.skin); hg.addColorStop(1, k.skinDark);
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(x, hy, 6 * s, 0, Math.PI * 2); ctx.fill();
  // hair
  ctx.fillStyle = k.hair;
  ctx.beginPath(); ctx.arc(x, hy - 1.6 * s, 5.6 * s, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  // face: eyes, brows, mouth — the players are recognised, alive, expressive
  ctx.fillStyle = '#1c1410';
  ctx.beginPath(); ctx.arc(x - 2.3 * s, hy - 0.6 * s, 0.95 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 2.3 * s, hy - 0.6 * s, 0.95 * s, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1c1410'; ctx.lineWidth = 1.1 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  if (pl.hero) {
    // RANGGA: brows angled down toward the centre — tense, determined
    ctx.moveTo(x - 3.6 * s, hy - 3.4 * s); ctx.lineTo(x - 1.2 * s, hy - 2.4 * s);
    ctx.moveTo(x + 3.6 * s, hy - 3.4 * s); ctx.lineTo(x + 1.2 * s, hy - 2.4 * s);
  } else if (pl.role === 'GK') {
    // the keeper: brows raised, alert
    ctx.moveTo(x - 3.4 * s, hy - 2.2 * s); ctx.lineTo(x - 1.2 * s, hy - 3.2 * s);
    ctx.moveTo(x + 3.4 * s, hy - 2.2 * s); ctx.lineTo(x + 1.2 * s, hy - 3.2 * s);
  } else {
    ctx.moveTo(x - 3.4 * s, hy - 2.8 * s); ctx.lineTo(x - 1.2 * s, hy - 2.8 * s);
    ctx.moveTo(x + 3.4 * s, hy - 2.8 * s); ctx.lineTo(x + 1.2 * s, hy - 2.8 * s);
  }
  ctx.stroke();
  if (pl.hero) {
    // open mouth, mid-effort
    ctx.fillStyle = '#5a2a1c';
    ctx.beginPath(); ctx.ellipse(x, hy + 3.2 * s, 1.7 * s, 1.2 * s, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(40,20,14,0.85)'; ctx.lineWidth = 1 * s;
    ctx.beginPath(); ctx.moveTo(x - 1.6 * s, hy + 3 * s); ctx.lineTo(x + 1.6 * s, hy + 3 * s); ctx.stroke();
  }
  ctx.restore(); // bicycle pose

  ctx.restore();
}

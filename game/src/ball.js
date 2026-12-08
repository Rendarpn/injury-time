// The ball: real flight, a rising shot, and CURL — lateral bend steered after the kick,
// with the curved trail left behind in the air.
import { PITCH, GOAL, registerGoal } from './match.js';
import { capture } from './replay.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2,
    vx: 0, vy: 0, z: 0, vz: 0,
    owner: null, ownerTeam: -1,
    trail: [], // {x, y, z} points while the ball flies
    curling: 0, curlDir: 0, // seconds of curl left, -1 left / +1 right
    shotTeam: -1, shotPower: 0,
    lastTouch: null,
  };
}

// Shoot from a player toward the opponent goal. aimY -1..1 steers up/down the pitch,
// power 0..1 comes from the charge. After release the player steers the curl.
export function shoot(G, player, power, aimY) {
  const b = G.ball;
  const dir = player.team === 0 ? 1 : -1;
  const goalX = dir === 1 ? GOAL.lineR : GOAL.lineL;
  const goalY = GOAL.cy + aimY * 34;
  const dx = goalX - b.x, dy = goalY - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 430 + power * 520;
  b.vx = (dx / d) * speed; b.vy = (dy / d) * speed;
  b.z = 0; b.vz = 150 + power * 260;
  b.owner = null; b.ownerTeam = -1;
  b.shotTeam = player.team; b.shotPower = power;
  b.trail = [{ x: b.x, y: b.y, z: 0 }];
  b.curling = 0.85; b.curlDir = 0;
  b.lastTouch = player;
  G.stats.shots[player.team]++;
  G.crowd.momentum = Math.min(100, G.crowd.momentum + 4);
  G.crowd.excite = Math.max(G.crowd.excite, 0.6);
  player.stamina = Math.max(0, player.stamina - 6 - power * 6);
  if (player.team === 0) {
    G.crowd.ticker = "RANGGA shoots — the crowd holds its breath...";
    G.crowd.tickerT = 0;
  }
}

export function passBall(G, from, target) {
  const b = G.ball;
  if (!target || target === from) return false;
  const dx = target.x - b.x, dy = target.y - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.min(620, 300 + d * 1.1);
  b.vx = (dx / d) * speed; b.vy = (dy / d) * speed;
  b.z = 0; b.vz = 30;
  b.owner = null; b.ownerTeam = -1;
  b.shotTeam = -1;
  b.trail = [];
  b.lastTouch = from;
  b.passTarget = target;
  G.stats.passesAtt[from.team]++;
  return true;
}

export function updateBall(G, dt) {
  const b = G.ball;
  const m = G.match;
  if (G.frozen || m.phase !== 'play') return;

  // curl steering while the ball flies: steer keys bend it sideways
  if (b.curling > 0 && (b.vx !== 0 || b.vy !== 0)) {
    b.curling -= dt;
    const steer = (G.input.curlLeft ? -1 : 0) + (G.input.curlRight ? 1 : 0);
    if (steer !== 0) {
      const sp = Math.hypot(b.vx, b.vy) || 1;
      const px = -b.vy / sp, py = b.vx / sp; // perpendicular
      b.vx += px * steer * 300 * dt;
      b.vy += py * steer * 300 * dt;
      b.curlDir = steer;
    }
  }

  if (b.owner) {
    b.x = b.owner.x + b.owner.face * 16; b.y = b.owner.y + 8; b.z = 0;
    return;
  }

  b.x += b.vx * dt; b.y += b.vy * dt;
  b.z += b.vz * dt; b.vz -= 520 * dt; // gravity on the rising ball
  if (b.z < 0) { b.z = 0; b.vz = 0; }
  const fr = Math.pow(0.4, dt); // rolling friction
  b.vx *= fr; b.vy *= fr;

  // trail while flying fast
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 240 || b.z > 4) {
    b.trail.push({ x: b.x, y: b.y, z: b.z });
    if (b.trail.length > 42) b.trail.shift();
  } else if (b.trail.length > 0 && speed < 60) {
    b.trail.shift();
  }

  // keeper dive trigger: a shot heading at his goal
  if (b.shotTeam !== -1) {
    const gk = G.players.find((p) => p.role === 'GK' && p.team !== b.shotTeam);
    if (gk && gk.dive <= 0) {
      const goalX = b.shotTeam === 0 ? GOAL.lineR : GOAL.lineL;
      const distToGoal = Math.abs(goalX - b.x);
      if (distToGoal < 260 && Math.abs(b.vx) > 200) {
        // the keeper reads the line at the moment of the dive; curl after that beats him
        const tHit = distToGoal / Math.abs(b.vx);
        const predY = b.y + b.vy * tHit;
        gk.dive = 0.7;
        gk.diveDir = predY > GOAL.cy ? 1 : -1;
        gk.diveY = predY;
      }
    }
  }

  // goal detection: across the line, inside the mouth, under the bar
  const inMouth = b.y > GOAL.cy - GOAL.half && b.y < GOAL.cy + GOAL.half;
  if (inMouth && b.z < GOAL.crossbar) {
    if (b.x >= GOAL.lineR && b.vx > 0) {
      const scorer = b.lastTouch && b.lastTouch.team === 0 ? b.lastTouch : G.players.find((p) => p.team === 0 && p.num === 9);
      capture(G);
      registerGoal(G, 0, scorer.name);
      b.vx = 40; b.vy = 0; b.vz = 0;
      return;
    }
    if (b.x <= GOAL.lineL && b.vx < 0) {
      const scorer = b.lastTouch && b.lastTouch.team === 1 ? b.lastTouch : G.players.find((p) => p.team === 1 && p.num === 10);
      capture(G);
      registerGoal(G, 1, scorer.name);
      b.vx = -40; b.vy = 0; b.vz = 0;
      return;
    }
  }
  // keeper save: close to the ball as it arrives, low enough to reach
  const gk = G.players.find((p) => p.role === 'GK');
  const gk2 = G.players.find((p) => p.role === 'GK' && p.team === 1);
  for (const k of [gk, gk2]) {
    if (!k) continue;
    const d = Math.hypot(b.x - k.x, b.y - k.y);
    if (b.shotTeam !== -1 && b.shotTeam !== k.team && d < 30 && b.z < 20 && Math.abs(b.vx) > 150) {
      b.vx = -b.vx * 0.35 + (k.team === 0 ? -120 : 120);
      b.vy = (Math.random() - 0.5) * 320;
      b.vz = 120;
      b.shotTeam = -1;
      G.crowd.ticker = 'Saved! The keeper gets a hand to it!';
      G.crowd.tickerT = 0;
      G.crowd.momentum = Math.max(0, G.crowd.momentum - 4);
      break;
    }
  }
  // posts: bounce off the frame
  if (inMouth && b.z < GOAL.crossbar) {
    if ((b.x > GOAL.lineR - 6 && b.x < GOAL.lineR + 6) || (b.x > GOAL.lineL - 6 && b.x < GOAL.lineL + 6)) {
      if (Math.abs(b.y - (GOAL.cy - GOAL.half)) < 8 || Math.abs(b.y - (GOAL.cy + GOAL.half)) < 8) {
        b.vx = -b.vx * 0.5; b.vy = -b.vy * 0.5;
        G.crowd.ticker = 'OFF THE POST! Inches away!';
        G.crowd.tickerT = 0;
      }
    }
  }
  // touchlines: keep the ball in play (throw-ins are not simulated; it just stays in)
  if (b.x < PITCH.x + 4) { b.x = PITCH.x + 4; b.vx = Math.abs(b.vx) * 0.4; }
  if (b.x > PITCH.x + PITCH.w - 4) { b.x = PITCH.x + PITCH.w - 4; b.vx = -Math.abs(b.vx) * 0.4; }
  if (b.y < PITCH.y + 4) { b.y = PITCH.y + 4; b.vy = Math.abs(b.vy) * 0.4; }
  if (b.y > PITCH.y + PITCH.h - 4) { b.y = PITCH.y + PITCH.h - 4; b.vy = -Math.abs(b.vy) * 0.4; }

  // loose-ball pickup
  if (!b.owner && speed < 420) {
    let best = null, bd = 26;
    for (const pl of G.players) {
      if (pl.role === 'GK' && Math.abs(pl.x - b.x) > 60) continue;
      const d = Math.hypot(pl.x - b.x, pl.y - b.y);
      if (d < bd) { bd = d; best = pl; }
    }
    if (best && b.z < 8) {
      b.owner = best; b.ownerTeam = best.team;
      b.vx = 0; b.vy = 0; b.vz = 0;
      if (b.passTarget === best) {
        G.stats.passesOk[best.team]++;
        b.passTarget = null;
      }
      if (b.shotTeam !== -1) { b.shotTeam = -1; }
    }
  }
}

export function renderBall(ctx, G) {
  const b = G.ball;
  // curl trail: a fading golden arc through the air
  if (b.trail.length > 2) {
    for (let i = 1; i < b.trail.length; i++) {
      const a = i / b.trail.length;
      ctx.strokeStyle = 'rgba(255,214,120,' + (a * 0.8) + ')';
      ctx.lineWidth = 1.2 + a * 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y - b.trail[i - 1].z);
      ctx.lineTo(b.trail[i].x, b.trail[i].y - b.trail[i].z);
      ctx.stroke();
    }
  }
  const bx = b.x, by = b.y - b.z;
  // shadow on the grass
  ctx.fillStyle = 'rgba(0,25,6,' + Math.max(0.12, 0.4 - b.z * 0.006) + ')';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 4, 7 - Math.min(3, b.z * 0.04), 2.6, 0, 0, Math.PI * 2); ctx.fill();
  // the ball itself
  const g = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 7);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#e8e4d8'); g.addColorStop(1, '#b9b4a4');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(bx, by, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c2c30';
  ctx.beginPath(); ctx.arc(bx - 1, by - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(bx + 3, by + 2.4, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,60,66,0.5)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(bx, by, 6.4, 0, Math.PI * 2); ctx.stroke();
}

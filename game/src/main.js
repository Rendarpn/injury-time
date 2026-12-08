// INJURY TIME — a cup final decided in five minutes of added time. Senja FC trail
// 1-2 at 90+1 and need two goals. The boot is the loop: read input, move the match,
// paint the stadium. Every screenshot mode below is a real match state, staged
// through the same systems the live game runs.
import { createMatch, updateMatch, resetKickoff, PITCH, GOAL } from './match.js';
import { buildPitch, renderPitch } from './pitch.js';
import { createTeams, applyFormation, updatePlayers, renderPlayers, FORMATIONS } from './players.js';
import { createBall, updateBall, renderBall, shoot, passBall } from './ball.js';
import { createStats, updateStats } from './stats.js';
import { createCrowd, updateCrowd, renderCrowd } from './crowd.js';
import { createReplay, updateReplay, startReplay, renderReplayFrame } from './replay.js';
import { renderWorldHUD } from './hud.js';
import { renderFullTime } from './report.js';
import { createInput, bindInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const G = {
  canvas, ctx,
  time: 0,
  shot: shotName,
  frozen: false,
  paused: false,
  charge: 0, charging: false, chargeTarget: null,
  formation: 0,
  match: createMatch(),
  ball: createBall(),
  stats: createStats(),
  crowd: createCrowd(),
  replay: createReplay(),
  input: createInput(),
  players: [],
  controlled: null,
};

G.onSpaceDown = () => {
  const ctrl = G.controlled;
  if (G.frozen || G.paused || G.match.phase !== 'play') return;
  if (ctrl && G.ball.owner === ctrl && !G.charging) {
    G.charging = true; G.charge = 0; G.chargeTarget = ctrl;
  }
};
G.onSpaceUp = () => {
  if (!G.charging || !G.chargeTarget) return;
  const ctrl = G.chargeTarget;
  const aimY = (G.input.up ? -1 : 0) + (G.input.down ? 1 : 0);
  shoot(G, ctrl, Math.max(0.15, G.charge), aimY * 0.7);
  G.charging = false; G.charge = 0; G.chargeTarget = null;
};
G.onPass = () => {
  const ctrl = G.controlled;
  if (G.frozen || G.paused || G.match.phase !== 'play') return;
  if (!ctrl || G.ball.owner !== ctrl) return;
  let target = null;
  if (G.input.click) {
    const c = G.input.click; G.input.click = null;
    let bd = 46;
    for (const p of G.players) {
      if (p.team !== 0 || p === ctrl) continue;
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < bd) { bd = d; target = p; }
    }
  }
  if (!target) {
    // the teammate furthest upfield in the direction we face, preferring one ahead
    let best = -1;
    for (const p of G.players) {
      if (p.team !== 0 || p === ctrl || p.role === 'GK') continue;
      const score = (p.x - ctrl.x) * ctrl.face - Math.abs(p.y - ctrl.y) * 0.4;
      if (score > best) { best = score; target = p; }
    }
  }
  if (target) passBall(G, ctrl, target);
};
G.onFormation = (fi) => {
  if (G.frozen) return;
  applyFormation(G, fi);
  G.crowd.ticker = 'Senja switch to ' + FORMATIONS[fi].name + ' — all out attack.';
  G.crowd.tickerT = 0;
};
G.onReplay = () => { startReplay(G); };

createTeams(G);
resetKickoff(G, 0);
G.controlled = G.players.find((p) => p.team === 0 && p.num === 9);
G.ball.owner = G.controlled; G.ball.ownerTeam = 0;

bindInput(G);
buildPitch();
stageShot(G, shotName);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt;
  if (!G.paused) {
    if (G.charging && G.chargeTarget) G.charge = Math.min(1, G.charge + dt / 0.9);
    updateMatch(G, dt);
    updatePlayers(G, dt);
    updateBall(G, dt);
    updateStats(G, dt);
    updateCrowd(G, dt);
    updateReplay(G, dt);
    aiShoot(G, dt);
  }
  render(G);
  requestAnimationFrame(frame);
}

function aiShoot(G, dt) {
  const b = G.ball;
  if (G.frozen || G.match.phase !== 'play') return;
  // a Merak carrier with the ball dribbles at our goal and shoots when close
  if (b.owner && b.owner.team === 1 && b.owner.role !== 'GK') {
    const d = Math.hypot(b.owner.x - GOAL.lineL, b.owner.y - GOAL.cy);
    if (d < 300 && Math.random() < dt * 0.6) {
      shoot(G, b.owner, 0.45 + Math.random() * 0.4, (Math.random() - 0.5) * 1.2);
    }
  }
  // a keeper who claims the ball plays it out to a teammate
  if (b.owner && b.owner.role === 'GK') {
    const mates = G.players.filter((p) => p.team === b.owner.team && p.role !== 'GK');
    const t = mates[(Math.random() * mates.length) | 0];
    if (t && Math.random() < dt * 1.2) passBall(G, b.owner, t);
  }
}

function render(G) {
  ctx.clearRect(0, 0, 1280, 720);
  renderPitch(ctx, G, G.time);
  renderCrowd(ctx, G, G.time);
  renderPlayers(ctx, G, G.time);
  renderBall(ctx, G);
  renderWorldHUD(ctx, G, G.time);
  if (G.match.goalFlash > 0 && G.match.phase === 'goal') renderGoalBanner(ctx, G);
  if (G.match.phase === 'fulltime') renderFullTime(ctx, G, G.time);
  if (G.replay.playing) {
    ctx.save();
    ctx.fillStyle = 'rgba(4,10,6,0.72)';
    ctx.fillRect(0, 0, 1280, 720);
    renderReplayFrame(ctx, 440, 220, 400, 260, G);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 22px "Liberation Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REPLAY — ' + (G.replay.goal ? G.replay.goal.min + ' ' + G.replay.goal.scorer : ''), 640, 200);
    ctx.restore();
  }
  if (G.paused) {
    ctx.save();
    ctx.fillStyle = 'rgba(4,10,6,0.6)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px "Liberation Sans", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — press P to resume', 640, 360);
    ctx.restore();
  }
}

function renderGoalBanner(ctx, G) {
  const m = G.match;
  const pulse = 1 + Math.sin(G.time * 8) * 0.03;
  ctx.save();
  ctx.translate(640, 330);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255,190,60,0.8)'; ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffd678';
  ctx.font = 'bold 84px "Liberation Sans", Arial, sans-serif';
  ctx.fillText('GOAL!', 0, 0);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px "Liberation Sans", Arial, sans-serif';
  ctx.fillText(m.lastGoal ? m.lastGoal.scorer + '  ' + m.lastGoal.min + '  —  SENJA ' + m.score[0] + '-' + m.score[1] + ' MERAK' : '', 0, 62);
  ctx.restore();
}

// --- screenshot staging: real match states, set through the same fields the live
// game writes. The clock is held so the frame keeps the blueprint numbers.
function stageShot(G, name) {
  if (!name) return;
  const m = G.match, s = G.stats, b = G.ball, c = G.crowd;
  const rangga = G.players.find((p) => p.team === 0 && p.num === 9);
  const gkMerak = G.players.find((p) => p.team === 1 && p.role === 'GK');
  const gkSenja = G.players.find((p) => p.team === 0 && p.role === 'GK');
  G.frozen = true;
  G.controlled = rangga;

  if (name === 'cover') {
    m.clock = 30; m.score = [1, 2];
    s.shots = [8, 11]; s.shotsOnTarget = [5, 4];
    rangga.stamina = 72;
    c.momentum = 62; c.excite = 0.55;
    c.ticker = "90+1' SENJA trail 1-2 — RANGGA wins a free kick 25 yards out...";
    // RANGGA, big in the right penalty area, mid bicycle kick; the ball above his boot
    rangga.hero = true; rangga.pose = 'bicycle';
    rangga.x = 930; rangga.y = 452;
    b.x = 872; b.y = 356; b.z = 58; b.vx = 0; b.vy = 0; b.owner = null; b.ownerTeam = -1;
    b.trail = [
      { x: 985, y: 470, z: 0 }, { x: 950, y: 440, z: 18 }, { x: 918, y: 408, z: 36 },
      { x: 892, y: 382, z: 48 }, { x: 872, y: 356, z: 58 },
    ];
    // the rest of the match holds its shape around him
    gkMerak.x = GOAL.lineR - 24; gkMerak.y = GOAL.cy - 18;
    const wall = G.players.filter((p) => p.team === 1 && p.role === 'DF');
    wall[0].x = 1060; wall[0].y = 300; wall[1].x = 1080; wall[1].y = 400;
    wall[2].x = 1050; wall[2].y = 500; wall[3].x = 700; wall[3].y = 250;
  }

  if (name === 'freekick') {
    m.clock = 75; m.score = [1, 2];
    s.shots = [9, 11]; s.shotsOnTarget = [6, 4];
    rangga.stamina = 68;
    c.momentum = 58; c.excite = 0.8; // the crowd is on its feet
    c.ticker = "90+2' RANGGA lines up the free kick — the wall holds its breath...";
    // the free kick, seen from behind the ball: RANGGA behind it, the wall ahead, the keeper set
    rangga.hero = false; rangga.pose = null;
    rangga.x = 916; rangga.y = 374;
    b.x = 962; b.y = 374; b.z = 0; b.owner = null; b.ownerTeam = -1; b.trail = [];
    const wall = G.players.filter((p) => p.team === 1 && p.role !== 'GK' && p.role !== 'FW').slice(0, 4);
    const wy = [318, 352, 388, 422];
    wall.forEach((p, i) => { p.x = 1072; p.y = wy[i]; p.jump = 0.75; }); // the wall jumps as the kick is taken
    // the keeper has already committed low to the near post — the wrong way
    gkMerak.x = GOAL.lineR - 30; gkMerak.y = GOAL.cy + 34;
    gkMerak.dive = 0.7; gkMerak.diveDir = 1; gkMerak.diveY = GOAL.cy + 46;
    gkSenja.x = GOAL.lineL + 24; gkSenja.y = GOAL.cy;
    // a couple of Senja runners arriving at the far post
    const fw = G.players.filter((p) => p.team === 0 && p.num !== 9 && p.role === 'FW');
    if (fw[0]) { fw[0].x = 1120; fw[0].y = 480; }
    if (fw[1]) { fw[1].x = 1140; fw[1].y = 300; }
  }

  if (name === 'goal') {
    m.clock = 150; m.score = [2, 2];
    s.shots = [10, 11]; s.shotsOnTarget = [6, 5];
    rangga.stamina = 61;
    c.momentum = 91; c.excite = 1;
    c.ticker = "90+3' GOOOAL! RANGGA curls it into the top corner! 2-2!";
    m.phase = 'goal'; m.goalFlash = 2.6; m.netShake = 1.6;
    m.lastGoal = { team: 0, scorer: 'RANGGA', min: "90+3'" };
    m.scorers.push({ min: "90+3'", name: 'RANGGA', team: 0 });
    // the ball is in the net, top corner; the curl trail hangs in the air behind it,
    // bowed high over the spot where the keeper guessed wrong
    b.x = 1246; b.y = 348; b.z = 0; b.owner = null; b.ownerTeam = -1;
    b.trail = [
      { x: 962, y: 420, z: 0 }, { x: 1010, y: 382, z: 26 }, { x: 1064, y: 352, z: 44 },
      { x: 1120, y: 336, z: 52 }, { x: 1180, y: 338, z: 40 }, { x: 1230, y: 344, z: 12 },
      { x: 1246, y: 348, z: 0 },
    ];
    // the keeper read the line and dived the wrong way, low
    gkMerak.x = 1152; gkMerak.y = 452; gkMerak.dive = 0.7; gkMerak.diveDir = 1;
    // RANGGA wheels away toward the corner; teammates chase him
    rangga.hero = true; rangga.pose = null;
    rangga.x = 900; rangga.y = 430;
    const mates = G.players.filter((p) => p.team === 0 && p.num !== 9 && p.role !== 'GK').slice(0, 3);
    mates.forEach((p, i) => { p.x = 830 - i * 40; p.y = 400 + i * 36; });
    G.replay.goal = {
      scorer: 'RANGGA', min: "90+3'",
      trail: b.trail.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      ball: { x: b.x, y: b.y },
    };
  }

  if (name === 'trophy') {
    m.clock = 300; m.score = [3, 2]; m.phase = 'fulltime';
    m.winner = 'SENJA';
    m.scorers.push({ min: "90+3'", name: 'RANGGA', team: 0 });
    m.scorers.push({ min: "90+4'", name: 'RANGGA', team: 0 });
    s.shots = [12, 11]; s.shotsOnTarget = [7, 5];
    rangga.stamina = 61;
    c.momentum = 94; c.excite = 1;
    c.ticker = 'FULL TIME — SENJA 3-2 MERAK. RANGGA completes the comeback!';
    b.x = PITCH.x + PITCH.w / 2; b.y = PITCH.y + PITCH.h / 2; b.z = 0;
    b.owner = null; b.ownerTeam = -1; b.trail = [];
    G.replay.goal = {
      scorer: 'RANGGA', min: "90+4'",
      trail: [
        { x: 940, y: 430, z: 0 }, { x: 1000, y: 400, z: 24 }, { x: 1070, y: 372, z: 40 },
        { x: 1140, y: 352, z: 46 }, { x: 1200, y: 344, z: 20 }, { x: 1244, y: 348, z: 0 },
      ],
      ball: { x: 1244, y: 348 },
    };
    // Merak players sink to the turf at the far side; Senja gather for the ceremony
    const merak = G.players.filter((p) => p.team === 1 && p.role !== 'GK');
    merak.forEach((p, i) => { p.x = 300 + (i % 5) * 90; p.y = 220 + Math.floor(i / 5) * 80; });
    gkMerak.x = GOAL.lineR - 24; gkMerak.y = GOAL.cy + 40;
    gkSenja.x = GOAL.lineL + 24; gkSenja.y = GOAL.cy;
  }
}

requestAnimationFrame(frame);

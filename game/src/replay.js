// The goal replay: the last few seconds of ball flight are recorded when a goal
// is scored, and R plays them back as a small frame on the stadium screen.
export function createReplay() {
  return { frames: [], playing: false, t: 0, goal: null };
}

export function capture(G) {
  const r = G.replay;
  r.frames = [];
  const b = G.ball;
  r.goal = {
    scorer: G.match.lastGoal ? G.match.lastGoal.scorer : 'RANGGA',
    min: G.match.lastGoal ? G.match.lastGoal.min : "90+3'",
    trail: b.trail.map((p) => ({ x: p.x, y: p.y, z: p.z })),
    ball: { x: b.x, y: b.y },
  };
  r.playing = false;
  r.t = 0;
}

export function startReplay(G) {
  if (!G.replay.goal) return;
  G.replay.playing = true;
  G.replay.t = 0;
}

export function updateReplay(G, dt) {
  const r = G.replay;
  if (!r.playing) return;
  r.t += dt;
  if (r.t > 3.2) r.playing = false;
}

// a small replay frame drawn on the jumbotron / full-time screen
export function renderReplayFrame(ctx, x, y, w, h, G) {
  const r = G.replay;
  ctx.save();
  ctx.fillStyle = '#12351c';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  ctx.beginPath(); ctx.moveTo(x + w / 2, y + 4); ctx.lineTo(x + w / 2, y + h - 4); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 12, 0, Math.PI * 2); ctx.stroke();
  // goal mouths
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.strokeRect(x + 4, y + h / 2 - 10, 5, 20);
  ctx.strokeRect(x + w - 9, y + h / 2 - 10, 5, 20);
  if (r.goal && r.goal.trail.length > 1) {
    const tr = r.goal.trail;
    for (let i = 1; i < tr.length; i++) {
      const a = i / tr.length;
      ctx.strokeStyle = 'rgba(255,214,120,' + (0.3 + a * 0.7) + ')';
      ctx.lineWidth = 1 + a * 2;
      ctx.beginPath();
      ctx.moveTo(x + 4 + ((tr[i - 1].x - 60) / 1160) * (w - 8), y + 4 + ((tr[i - 1].y - 118) / 512) * (h - 8));
      ctx.lineTo(x + 4 + ((tr[i].x - 60) / 1160) * (w - 8), y + 4 + ((tr[i].y - 118) / 512) * (h - 8));
      ctx.stroke();
    }
    const last = tr[tr.length - 1];
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x + 4 + ((last.x - 60) / 1160) * (w - 8), y + 4 + ((last.y - 118) / 512) * (h - 8), 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 9px "Liberation Sans", Arial, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText(r.goal ? 'REPLAY ' + r.goal.min + ' ' + r.goal.scorer : 'REPLAY', x + 7, y + 6);
  ctx.restore();
}

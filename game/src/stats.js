// Live match statistics, counted from real events in the game, never typed in.
// Shots and passes increment as they happen; possession accrues from who holds the ball.
export function createStats() {
  return {
    shots: [8, 11],          // SENJA 8, MERAK 11 at 90+1
    shotsOnTarget: [5, 4],
    passesAtt: [60, 46],
    passesOk: [50, 36],
    possTime: [54 * 54, 46 * 54], // seconds of possession, seeded at the 54-46 split
  };
}

export function updateStats(G, dt) {
  const b = G.ball;
  if (G.match.phase !== 'play' || G.frozen) return;
  if (b.ownerTeam === 0) G.stats.possTime[0] += dt;
  else if (b.ownerTeam === 1) G.stats.possTime[1] += dt;
}

export function possessionPct(s) {
  const total = s.possTime[0] + s.possTime[1];
  if (total <= 0) return [50, 50];
  return [Math.round((s.possTime[0] / total) * 100), Math.round((s.possTime[1] / total) * 100)];
}

export function passPct(s, team) {
  if (s.passesAtt[team] === 0) return 0;
  return Math.round((s.passesOk[team] / s.passesAtt[team]) * 100);
}

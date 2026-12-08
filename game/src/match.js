// Match state: the clock, the score, the scorers and the phases of an injury-time comeback.
// The match starts at 90+1 with Senja FC trailing 1-2 and ends at 90+5.
export const PITCH = { x: 60, y: 118, w: 1160, h: 512 };
export const GOAL = { half: 52, lineL: 60, lineR: 1220, cy: 118 + 256, crossbar: 26 };

export function createMatch() {
  return {
    // clock in game-seconds past 90:00; 0 = the first seconds of 90+1, 300 = full time at 90+5
    clock: 0,
    clockSpeed: 2, // game-seconds per real second
    score: [1, 2], // [SENJA, MERAK]
    scorers: [
      { min: "23'", name: 'S. WIJAYA', team: 1 },
      { min: "41'", name: 'B. SANTOSO', team: 0 },
      { min: "67'", name: 'D. PRATAMA', team: 1 },
    ],
    phase: 'play', // play | goal | fulltime
    phaseT: 0,
    goalFlash: 0, // seconds left showing the GOAL banner
    lastGoal: null, // {team, scorer, min}
    winner: null, // 'SENJA' | 'MERAK' | 'DRAW' at full time
    netShake: 0,
    kickoffTeam: 0,
  };
}

export function clockLabel(m) {
  const s = Math.floor(m.clock);
  const extra = Math.floor(s / 60) + 1;
  const sec = s % 60;
  return "90+" + extra + "'" + (sec < 10 ? '0' : '') + sec + '"';
}

export function clockShort(m) {
  return "90+" + (Math.floor(m.clock / 60) + 1) + "'";
}

export function minuteLabel(m) {
  return "90+" + (Math.floor(m.clock / 60) + 1) + "'";
}

export function updateMatch(G, dt) {
  const m = G.match;
  if (m.phase === 'fulltime') return;
  if (G.frozen) return;
  if (m.phase === 'goal') {
    m.phaseT += dt;
    m.goalFlash = Math.max(0, m.goalFlash - dt);
    m.netShake = Math.max(0, m.netShake - dt);
    if (m.phaseT > 2.6) {
      m.phase = 'play';
      m.phaseT = 0;
      resetKickoff(G, m.kickoffTeam);
    }
    return;
  }
  m.clock += dt * m.clockSpeed;
  if (m.clock >= 300) {
    m.clock = 300;
    m.phase = 'fulltime';
    m.phaseT = 0;
    m.winner = m.score[0] > m.score[1] ? 'SENJA' : m.score[0] < m.score[1] ? 'MERAK' : 'DRAW';
  }
}

export function registerGoal(G, team, scorerName) {
  const m = G.match;
  m.score[team]++;
  const min = minuteLabel(m);
  m.scorers.push({ min, name: scorerName, team });
  m.lastGoal = { team, scorer: scorerName, min };
  m.phase = 'goal';
  m.phaseT = 0;
  m.goalFlash = 2.6;
  m.netShake = 2.6;
  m.kickoffTeam = 1 - team;
  G.crowd.momentum = Math.min(100, G.crowd.momentum + (team === 0 ? 30 : 6));
  G.crowd.excite = 1;
  G.stats.shotsOnTarget[team]++;
  pushGoalTicker(G, team, scorerName, min);
}

export function pushGoalTicker(G, team, scorer, min) {
  if (team === 0) {
    G.crowd.ticker = min + " GOOOAL! " + scorer + " curls it into the top corner! " + G.match.score[0] + "-" + G.match.score[1] + "!";
  } else {
    G.crowd.ticker = min + " Goal for MERAK — " + scorer + " scores. " + G.match.score[0] + "-" + G.match.score[1] + ".";
  }
  G.crowd.tickerT = 0;
}

export function resetKickoff(G, team) {
  const b = G.ball;
  b.x = PITCH.x + PITCH.w / 2; b.y = PITCH.y + PITCH.h / 2;
  b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0; b.owner = null; b.ownerTeam = -1; b.trail = []; b.curling = 0;
  G.players.forEach((p) => { p.x = p.home.x; p.y = p.home.y; p.vx = 0; p.vy = 0; });
  // the kickoff team's two forwards take the kickoff at the centre spot
  const fw = G.players.filter((p) => p.team === team && p.role === 'FW');
  if (fw[0]) { fw[0].x = PITCH.x + PITCH.w / 2 - 16; fw[0].y = PITCH.y + PITCH.h / 2; }
  if (fw[1]) { fw[1].x = PITCH.x + PITCH.w / 2 + 16; fw[1].y = PITCH.y + PITCH.h / 2 + 12; }
  G.controlled = null;
}

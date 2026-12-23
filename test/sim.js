// corre todos os minijogos só com bots e verifica se acabam bem
import { Room } from '../server/room.js';
import { GAMES, GAME_IDS } from '../shared/games.js';
import { DT } from '../shared/sim.js';
const only = process.argv[2]; let bad = 0; const real = Date.now;
for (const id of only ? [only] : GAME_IDS) {
  const res = [], N = 14; let len = 0, bytes = 0, maxd = 0, cpu = 0, ticks = 0;
  for (let k = 0; k < N; k++) {
    let clock = 1e6; Date.now = () => clock; const r = new Room('T'); const fake = { readyState: 1, send: (s) => (bytes += s.length) };
    r.add({ k: 'x', h: 'x', name: 'Teste', money: 300, items: [], eq: {}, parts: k % 3 ? {} : { pernaE: [1], pernaD: [1], olho: [1] }, st: {} }, fake);
    const nb = [1, 3, 5, 7, 11][k % 5]; for (let i = 0; i < nb; i++) r.addBot(); for (const p of r.pl) if (!p.bot && 0) p.bot = true;
    r.pl[0].on = true; r.cfg.next = id; r.startBets(); if (!r.pending) { console.log(id, 'sem pending'); bad++; continue; }
    r.startGame(); const g = r.game; for (const p of g.ps) if (!p.bot) { p.bot = true; p.wasH = true; } let t = 0;
    const c0 = performance.now();
    while (r.phase === 'jogo' && t < 200) { clock += DT * 1000; t += DT; r.machine = () => {}; r.tick(); ticks++; for (const p of r.pl) { const b = p.body; if (![b.x, b.y, b.z, b.vx, b.vy].every(Number.isFinite)) throw new Error(id + ' NaN'); if (b.arena && p.alive) maxd = Math.max(maxd, Math.hypot(b.x, b.z)); } }
    cpu += performance.now() - c0; len += g.t; if (r.phase !== 'fim') { console.log(id, 'NAO ACABOU', g.t, g.score); bad++; }
    res.push((g.sides.length > 2 ? 'F' : '') + g.size + ':' + (g.done === -1 ? 'E' : g.def.kind === 'elim' ? g.done : g.score.join('/')) + '@' + Math.round(g.t));
  }
  console.log(id.padEnd(9), (len / N).toFixed(0) + 's', 'dist', maxd.toFixed(1), 'cpu/tick', (cpu / ticks).toFixed(3) + 'ms', 'B/s', Math.round(bytes / len), res.join(' '));
}
Date.now = real; process.exit(bad ? 1 : 0);

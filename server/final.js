// Final do jogo: o primeiro a fazer o gesto 6-7 ganha, a sala fecha e as contas de lá voltam ao zero.
import { TABLE_H } from '../shared/world.js';
import { save, limpa } from './store.js';
export const SEIS7 = 'emote:seis7', VIT7 = 10;
export const vf = (q) => q.st.vf ?? q.st.vit ?? 0;
export const venceu = (q) => { const n = vf(q) + 1; q.st.vit++; q.st.vf = n; };
export const extra = {
  final(p) {
    const q = p.prof; if (!q.items.includes(SEIS7)) return; if (p.body.arena || this.phase !== 'livre') return this.err(p, 'O 6-7 só vale no intervalo entre rondas.');
    const rank = this.pl.map((o) => ({ i: o.idx, n: o.prof.name, v: vf(o.prof), m: o.prof.money })).sort((a, b) => (b.i === p.idx) - (a.i === p.idx) || b.v - a.v || b.m - a.m), nome = q.name;
    q.st.finais = (q.st.finais || 0) + 1; for (const i of [...this.cars.keys()]) this.tiraCarro(i); for (const o of this.pl) { if (!o.bot) { limpa(o.prof); save(o.prof); this.mods(o); } this.seat(o); }
    Object.assign(p.body, { x: 0, y: TABLE_H + 0.05, z: 0, face: 0, yaw: 0 }); this.fechada = true; this.res = { fin: 1, w: p.idx, n: nome, rank }; this.go('final', 25); this.players(); for (const o of this.pl) this.sendProf(o); this.say(null, `${nome} fez o 6-7 e ganhou o jogo!`);
  },
  fecha() { for (const p of [...this.pl]) { if (p.ws) { this.send(p, { t: 'fora', m: 'O jogo acabou e a sala fechou. As contas voltaram ao zero, criem uma sala nova!' }); p.ws.room = null; p.ws = null; } } this.pl.length = 0; this.morta = true; },
};

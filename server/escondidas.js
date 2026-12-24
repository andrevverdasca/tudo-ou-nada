// Escondidas na vila e final do jogo (gesto 6-7). Métodos juntos à Room.
import { BTN, angDiff } from '../shared/sim.js';
import { SHOPS, TREES, BENCHES, CRATES, PADS, WORLD_R, MURO_R, TABLE_H } from '../shared/world.js';
import { DISF } from '../shared/disfarces.js';
const ri = (n) => Math.floor(Math.random() * n), pick = (a) => a[ri(a.length)];
export const ESC = { conta: 20, procura: 100, fim: 8, vivo: 120, apanha: 40, todos: 60, nada: 10 }, SEIS7 = 'emote:seis7', VIT7 = 10;
export const vf = (q) => q.st.vf ?? q.st.vit ?? 0;
export const venceu = (q) => { const n = vf(q) + 1; q.st.vit++; q.st.vf = n; };

export const extra = {
  emEsc() { return this.phase === 'esconde' || this.phase === 'procura'; },
  escMsg() { const e = this.esc; return { s: [...e.s], h: [...e.h].map(([i, o]) => [i, o.d, o.ap ? 1 : 0]) }; },
  escSync() { this.all({ t: 'esc', e: this.escMsg() }); },
  startEsc() {
    const L = this.pl.filter((p) => p.on || p.bot); if (L.length < 2) { this.say(null, 'Para as escondidas são precisos pelo menos 2 jogadores.'); return false; }
    const n = Math.max(1, Math.round(L.length / 4)), ord = L.map((p) => ({ p, w: (p.procs || 0) + Math.random() * 0.9 + (p.bot ? 0.5 : 0) })).sort((a, b) => a.w - b.w).map((o) => o.p), s = ord.slice(0, n);
    for (const p of s) p.procs = (p.procs || 0) + 1; for (const p of this.pl) { p.bet = null; p.lastAct = false; this.seat(p); p.bs = {}; }
    this.esc = { s: new Set(s.map((p) => p.idx)), s0: new Set(s.map((p) => p.idx)), h: new Map(ord.slice(n).map((p) => [p.idx, { d: 0, ap: 0 }])), ap: {}, as: 0 }; this.env.R = MURO_R; this.go('esconde', ESC.conta); this.players(); return true;
  },
  escAct(p, y) { // botão do rato: quem se esconde muda de disfarce, quem procura apanha
    const e = this.esc, h = e.h.get(p.idx), now = this.now; if (h && !h.ap) { if (now < (p.dcd || 0)) return; p.dcd = now + 250; h.d = (h.d + 1) % (DISF.length + 1); this.ev(['disf', p.idx]); return this.escSync(); }
    if (this.phase !== 'procura' || !e.s.has(p.idx) || now <= p.pcd) return; p.pcd = now + 750; const b = p.body; b.face = y; this.ev(['push', p.idx]); let best = null, bd = 2.5;
    for (const q of this.pl) { const o = e.h.get(q.idx); if (!o || o.ap) continue; const x = q.body.x - b.x, z = q.body.z - b.z, d = Math.hypot(x, z); if (d > bd || Math.abs(q.body.y - b.y) > 2 || (d > 0.8 && Math.abs(angDiff(Math.atan2(x, z), y)) > 0.8)) continue; best = q; bd = d; }
    if (best) this.apanha(p, best);
  },
  apanha(p, q) { const e = this.esc, o = e.h.get(q.idx); o.ap = this.now; o.d = 0; e.s.add(q.idx); e.ap[p.idx] = (e.ap[p.idx] || 0) + 1; q.bs = {}; Object.assign(q.body, { vy: 5, gr: false, stun: 1.2 }); this.ev(['apanhou', p.idx, q.idx]); this.escSync(); },
  escTick(now) {
    const e = this.esc; for (const i of [...e.h.keys()]) if (!this.pl.some((p) => p.idx === i)) e.h.delete(i); for (const i of [...e.s]) if (!this.pl.some((p) => p.idx === i)) e.s.delete(i);
    const vivos = [...e.h].filter(([, o]) => !o.ap); if (!e.s.size || !vivos.length) return this.endEsc();
    if (this.phase === 'esconde') { if (now > this.until) { e.as = now + 18000; this.go('procura', ESC.procura); } return; }
    if (now > this.until) return this.endEsc(); if (now > e.as) { e.as = now + (this.until - now < 32000 ? 8000 : 18000); for (const [i] of vivos) this.ev(['assobio', i]); }
  },
  endEsc() {
    const e = this.esc, pay = [], todos = ![...e.h.values()].some((o) => !o.ap);
    for (const p of this.pl) { const h = e.h.get(p.idx), s0 = e.s0.has(p.idx); if (!h && !s0) continue; let d = (e.ap[p.idx] || 0) * ESC.apanha; if (h) d += h.ap ? ESC.nada : ESC.vivo; else if (todos && e.h.size) d += ESC.todos; p.prof.st.jogos++; if ((h && !h.ap) || (s0 && todos && e.h.size)) venceu(p.prof); pay.push({ i: p.idx, d, b: 0, v: h ? (h.ap ? 0 : 1) : 2 }); this.money(p, d); }
    this.res = { esc: 1, todos: todos ? 1 : 0, pay }; this.go('fimesc', ESC.fim); this.players(); for (const p of this.pl) this.sendProf(p);
  },
  fechaEsc() { this.esc = null; this.env.R = WORLD_R; for (const p of this.pl) { p.bs = {}; p.lastAct = false; this.seat(p); } this.goFree(); },
  botEsc(p) {
    const e = this.esc, s = p.bs, b = p.body, i = p.inp, now = this.now; if ((s.t = (s.t || 0) - 1) > 0) return; s.t = 3; i.b = 0; const h = e.h.get(p.idx), busca = e.s.has(p.idx); if (busca && this.phase === 'esconde') return;
    const anda = (x, z) => { let y = Math.atan2(x - b.x, z - b.z); const r = Math.hypot(b.x, b.z); if (r < 9) { const c = b.x * Math.cos(y) - b.z * Math.sin(y); if (Math.sin(y) * b.x + Math.cos(y) * b.z < 0 && Math.abs(c) < 6.5) y += c > 0 ? 1 : -1; } if (s.lx !== undefined && Math.hypot(b.x - s.lx, b.z - s.lz) < 0.15) { if (++s.k > 3) { s.dv = now + 700; s.ds = Math.random() < 0.5 ? 1.3 : -1.3; s.k = 0; i.b |= BTN.JUMP; } } else s.k = 0; s.lx = b.x; s.lz = b.z; if (now < (s.dv || 0)) y += s.ds; i.y = y; i.b |= BTN.F; };
    if (h && !h.ap) { if (!s.w) { const c = Math.random(), o = c < 0.5 ? pick(SHOPS) : pick([...TREES, ...BENCHES, ...CRATES, ...PADS].filter((q) => Math.hypot(q.x, q.z) < 44)), a = Math.random() * 6.3, r = c < 0.5 ? 1 : 1.6 + Math.random() * 1.5; s.w = c < 0.5 ? { x: o.x - Math.sin(o.yaw) * 3.6 + Math.cos(o.yaw) * (Math.random() * 6 - 3), z: o.z - Math.cos(o.yaw) * 3.6 - Math.sin(o.yaw) * (Math.random() * 6 - 3) } : { x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r }; s.dq = 1 + ri(DISF.length); s.ate = now + 15000; } if (Math.hypot(s.w.x - b.x, s.w.z - b.z) > 0.6 && now < s.ate) return anda(s.w.x, s.w.z); if (h.d !== s.dq) { h.d = s.dq; this.ev(['disf', p.idx]); this.escSync(); } return; }
    if (!busca) return; let q = null, bd = 99; for (const o of this.pl) { const g = e.h.get(o.idx); if (!g || g.ap) continue; const d = Math.hypot(o.body.x - b.x, o.body.z - b.z), mex = Math.hypot(o.body.vx, o.body.vz) > 1, v = g.d && !mex ? 3 : 10; if (d < v && d < bd) { bd = d; q = o; } }
    if (q) { anda(q.body.x, q.body.z); if (bd < 2 && now > (s.ta || 0)) { s.ta = now + 1100; i.b |= BTN.ACT; } return; } if (!s.w || now > s.wt || Math.hypot(s.w.x - b.x, s.w.z - b.z) < 1.5) { const a = Math.random() * 6.3, r = 12 + Math.random() * 32; s.w = { x: Math.sin(a) * r, z: Math.cos(a) * r }; s.wt = now + 9000; } anda(s.w.x, s.w.z);
  },
  // ---------- 6-7: o primeiro a fazê-lo acaba o jogo ----------
  final(p) {
    const q = p.prof, i = q.items.indexOf(SEIS7); if (i < 0) return; if (p.body.arena || this.phase !== 'livre') return this.err(p, 'O 6-7 só vale no intervalo entre rondas.');
    q.items.splice(i, 1); q.st.finais = (q.st.finais || 0) + 1; const rank = this.pl.map((o) => ({ i: o.idx, n: o.prof.name, v: vf(o.prof), m: o.prof.money })).sort((a, b) => (b.i === p.idx) - (a.i === p.idx) || b.v - a.v || b.m - a.m);
    for (const o of this.pl) { o.prof.st.vf = 0; this.seat(o); if (!o.bot) save_(o.prof); } Object.assign(p.body, { x: 0, y: TABLE_H + 0.05, z: 0, face: 0, yaw: 0 }); this.round = 0; this.rolled = 0; this.feitas = 0; this.res = { fin: 1, w: p.idx, n: q.name, rank }; this.go('final', 25); this.players(); for (const o of this.pl) this.sendProf(o); this.say(null, `${q.name} fez o 6-7 e ganhou o jogo!`);
  },
};
let save_ = () => {}; export const usaSave = (f) => (save_ = f);

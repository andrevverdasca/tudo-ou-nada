import { stepBody, separate, stepBall, rayCols, rayBody, raySphere, dirOf, BTN, DT, clamp, angDiff } from '../shared/sim.js';
import { newCar, baterCarros } from '../shared/sim.js';
import { DISF, HIDE, procuraT } from '../shared/casino.js';
import { novos, juntaNovos } from './novos.js';
import { passoCarro, perto, N as PN, VOLTAS } from '../shared/pista.js';
import { CARROS } from '../shared/carros.js';
import { GAMES, makeEnv, laserAngs, laserOn, bolasR, lavaY, hoopPos, goalZ, TG, tileAt, tilePos, inDisc, gameMul, PED, RRAD, sumoR } from '../shared/games.js';

const PI = Math.PI, rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), ri = (n) => Math.floor(Math.random() * n), pick = (a) => a[ri(a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const E = { bola: 1, oval: 2, alvo: 3, pato: 4, granada: 5, dardo: 6, bala: 7, moeda: 8, cesto: 9, ouro: 10, obus: 11, mina: 12, bonus: 13, fogo: 14, missil: 15, carta: 16, guarda: 17, coracao: 18 };

export class Game {
  constructor(room, id, sides, seed) {
    this.room = room; this.id = id; this.def = GAMES[id]; this.sides = sides; this.seed = seed;
    this.S = {}; this.t = -3.6; this.score = sides.map(() => 0); this.ents = new Map(); this.eid = 1; this.gone = [];
    this.ps = sides.flatMap((s) => s.ps); this.size = sides[0].ps.length; this.done = null; this.limit = this.def.time; this.goal = this.def.goal || Infinity; this.hist = []; this.dirty = true;
    const L = (this.L = LOGIC[id] || {});
    if (this.def.tiles === undefined) { const e0 = this.def.make(seed); if (e0.tiles === 'pintar') this.S.tiles = Array.from({ length: 256 }, (_, i) => (inDisc(TG.pintar, i, 18.6) ? 9 : 8)); if (e0.tiles === 'placas') this.S.tiles = new Array(288).fill(0); if (e0.tiles === 'cor') { this.S.map = newMap(); this.S.safe = -1; this.S.c = -1; } }
    this.env = makeEnv(id, seed, this.S);
    sides.forEach((s, si) => s.ps.forEach((p, pi) => {
      p.side = si; p.pi = pi; p.alive = true; p.slip = 0; p.noP = 0; p.hp = this.def.hp || 1; p.cd = 0; p.pcd = 0; p.pts = 0; p.outT = 0; p.dead = 0; p.pressed = false; p.bt = 0; p.bs = {}; p.lastAct = false; p.lastJump = false; p.lastAlt = false; p.body.en = undefined; p.body.bateu = 0;
      const sp = this.env.spawn(si, pi, sides.length, this.size); this.place(p, sp);
      const b = p.body; b.r = this.def.body?.r || 0.42; b.h = this.def.body?.h || 1.7; b.arena = true;
    }));
    L.init?.call(this);
  }
  place(p, s) { const b = p.body; Object.assign(b, { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, yaw: s.yaw, face: s.yaw, stun: 0, gr: true, coy: 0, jb: 0, jh: false }); b.ep = ((b.ep || 0) + 1) % 100; p.inp = { ...p.inp, b: 0, y: s.yaw, p: 0 }; if (p.queue) p.queue.length = 0; this.ev('tp', p.idx, r2(s.yaw)); }
  ev(...a) { this.room.ev(a); }
  spawn(type, o) { const e = { id: this.eid++, type, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0.5, a: 0, born: this.t, ...o }; this.ents.set(e.id, e); return e; }
  del(e) { if (this.ents.delete(e.id)) this.gone.push(e.id); }
  live() { return (this.ord || this.ps).filter((p) => p.alive && !p.dead); }
  foes(p) { return this.ps.filter((q) => q.side !== p.side && q.alive && !q.dead); }
  near(p, list) { let b = null, d = 1e9; for (const q of list) { const k = dist(p.body, q.body || q); if (k < d) { d = k; b = q; } } return b && { q: b, d }; }
  add(p, n = 1) { this.score[p.side] += n; p.pts += n; this.dirty = true; if (this.score[p.side] >= this.goal) this.finish(p.side); }
  finish(side) { if (this.done === null) { this.done = side; this.endT = this.t + 1.3; if (this.def.kind !== 'elim') { this.S.fr = 1e9; this.dirty = true; } } }
  out(p, why) {
    if (!p.alive || this.done !== null && this.def.kind !== 'elim') return;
    p.alive = false; p.outT = this.t; const b = p.body; this.ev('out', p.idx, r2(b.x), r2(b.y), r2(b.z), why);
    if (this.S.h === p.idx) { if (this.L.drop) this.L.drop.call(this, p, 0, 4, 0); else this.S.h = -1; }
    this.dirty = true;
  }
  knock(q, dx, dz, pow, up = 4.4, stun = 0.85) { if (q.slip > this.t) return; const b = q.body, k = b.mod.kb; b.vx = dx * pow * k; b.vz = dz * pow * k; b.vy = up; b.gr = false; b.stun = Math.max(b.stun, stun); this.L.onKnock?.call(this, q); }
  push(p) {
    if (p.pcd > this.t) return; p.pcd = this.t + 0.75;
    this.room.doPush(p, this.live(), (this.env.pushK || 1), this.env.reach || 2.2, (q, dx, dz, pw) => { q.lastHit = p; const ok = q.slip <= this.t; this.knock(q, dx, dz, pw); if (ok && this.id === 'sumo') q.slip = this.t + 1.2; });
  }
  // tiro instantâneo com compensação de latência
  shoot(p, cb) {
    if (p.cd > this.t) return; p.cd = this.t + this.def.gun.cd;
    const b = p.body, sp = this.def.gun.spread, [dx, dy, dz] = dirOf(p.inp.y + rnd(-sp, sp), p.inp.p + rnd(-sp, sp));
    const ox = b.x, oy = b.y + (this.env.olho || 1.42), oz = b.z; let best = rayCols(ox, oy, oz, dx, dy, dz, this.env, 60), hit = null;
    const back = p.bot ? 0 : clamp(this.room.now - (p.inp.rt || this.room.now), 0, 450) / 1000, h = this.hist[Math.max(0, this.hist.length - 1 - Math.round(back / DT))];
    if (this.def.hp) for (const q of this.foes(p)) { const o = h?.get(q.idx) || q.body, d = rayBody(ox, oy, oz, dx, dy, dz, { x: o.x, y: o.y, z: o.z, r: q.body.r, h: q.body.h }, this.id === 'avioes' ? (p.bot ? 0.1 : 0.45) : 0.06); if (d < best) { best = d; hit = q; } }
    const at = p.bot ? 0 : 0.045; // quem joga já vê os alvos na posição em que o tiro chega, só falta o alisar do desenho
    if (!this.def.hp) for (const e of this.ents.values()) { if (e.type !== E.alvo && e.type !== E.pato) continue; const d = raySphere(ox, oy, oz, dx, dy, dz, { x: e.x - e.vx * at, y: e.y - e.vy * at, z: e.z }, e.r + (p.bot ? 0 : 0.28)); if (d < best) { best = d; hit = e; } }
    this.ev('tiro', p.idx, r2(ox + dx * best), r2(oy + dy * best), r2(oz + dz * best), hit?.body ? hit.idx : -1);
    if (hit) cb(hit, dx, dz);
  }
  boom(x, y, z, R, pow, except) {
    this.ev('bum', r2(x), r2(y), r2(z), R);
    for (const q of this.live()) { if (q === except) continue; const b = q.body, dx = b.x - x, dz = b.z - z, dy = b.y + 0.8 - y, d = Math.hypot(dx, dy, dz); if (d > R) continue; const l = Math.hypot(dx, dz) || 1; this.knock(q, dx / l, dz / l, pow * (1 - (d / R) * 0.6), 6.5, 0.95); }
  }
  tick() {
    this.t += DT; const t = this.t, env = this.env; env.t = Math.max(0, t); env.frozen = t < 0 || t < (this.S.fr || 0) || (this.done !== null && this.def.kind !== 'elim');
    const L = this.L; this.ord = this.ps.map((p) => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map((o) => o[1]);
    for (const p of this.ord) {
      if (p.dead) { if (t >= p.dead) { p.dead = 0; p.hp = this.def.hp || 1; const fo = this.foes(p); let s = null, sd = -1; for (let i = 0; i < this.ps.length; i++) { const c = this.env.spawn(i % this.sides.length, Math.floor(i / this.sides.length), this.sides.length, this.size), d = fo.length ? Math.min(...fo.map((q) => dist(q.body, c))) : rnd(); if (d + rnd(3) > sd) { sd = d; s = c; } } this.place(p, s); this.ev('volta', p.idx); } continue; }
      if (!p.alive) continue;
      let ins;
      if (p.bot) { p.bt -= DT; if (p.bt <= 0) { p.bt = 0.09; p.inp.b = 0; if (!env.frozen) L.bot?.call(this, p, p.body); } ins = [p.inp]; } else ins = this.room.takeInputs(p);
      const b = p.body;
      for (const inp of ins) {
        p.inp = inp; const btn = inp.b; b.gm = gameMul(this.id, this.S, p.idx);
        if (p.gc) { if (!env.frozen && passoCarro(p.gc, btn, env, DT) && !p.tb0) { p.tb0 = 1; this.ev('turbo', p.idx); } if (!p.gc.tb) p.tb0 = 0; if (p.gc.hit > 3 && t > (p.bat || 0)) { p.bat = t + 0.35; this.ev('bate', p.idx, Math.round(p.gc.hit)); } this.doCarro(p); b.pitch = inp.p; b.yaw = inp.y; continue; }
        b.pitch = inp.p; stepBody(b, L.preso?.call(this, p) ? 0 : btn, inp.y, env); if (b.wasHit) { b.wasHit = false; this.ev('pancada', p.idx); }
        const act = !!(btn & BTN.ACT), jmp = !!(btn & BTN.JUMP); p.press = act && !p.lastAct; p.jpress = jmp && !p.lastJump; p.lastAct = act; p.lastJump = jmp; p.held = act; { const al = !!(btn & BTN.ALT); p.apress = al && !p.lastAlt; p.lastAlt = al; }
        if (!env.frozen && this.done === null && b.stun <= 0) {
          if (L.act) { if (act || p.jpress || p.apress) L.act.call(this, p, b); } else if (this.def.act === 'push' && p.press) this.push(p);
        }
        if (p.dead || !p.alive) break;
      }
      if (p.dead || !p.alive) continue;
      if (env.fallY && b.y < env.fallY) { if (this.def.kind === 'corrida') L.fell.call(this, p, b); else if (this.def.lives && p.hp > 1) { p.hp--; this.dirty = true; this.ev('splash', r2(b.x), r2(b.z)); this.ev('dano', p.idx, p.idx, p.hp); const s = env.spawn(p.side, p.pi, this.sides.length, this.size); this.place(p, { ...s, x: s.x * 0.6, z: s.z * 0.6, y: s.y + 1.5 }); } else if (this.def.kind === 'elim') this.out(p, env.below); }
    }
    const lv = this.live(); if (this.id === 'gp') { for (let i = 0; i < lv.length; i++) for (let j = 0; j < i; j++) { const a = lv[i].gc, c = lv[j].gc, f = baterCarros(a, c, CARROS[a.k].m, CARROS[c.k].m); if (f > 3 && t > (lv[i].bat || 0)) { lv[i].bat = t + 0.35; this.ev('bate', lv[i].idx, Math.round(f)); } } for (const p of lv) this.doCarro(p); } else
    if (this.def.veic !== 'mota' && this.def.veic !== 'aviao') for (let i = 0; i < lv.length; i++) for (let j = 0; j < i; j++) { const v = separate(lv[i].body, lv[j].body, env); if (v > 5 && env.bump) this.ev('toque', lv[i].idx, lv[j].idx, Math.round(v)); }
    if (this.def.gun && this.def.hp) { const m = new Map(); for (const p of lv) m.set(p.idx, { x: p.body.x, y: p.body.y, z: p.body.z }); this.hist.push(m); if (this.hist.length > 18) this.hist.shift(); }
    if (t >= 0 && !(this.done !== null && this.def.kind !== 'elim')) L.tick?.call(this, t);
    if (this.done === null && t > 0) {
      if (this.def.kind === 'elim') {
        const al = new Set(this.ps.filter((p) => p.alive).map((p) => p.side));
        if (al.size === 1) this.finish([...al][0]); else if (al.size === 0) { const last = Math.max(...this.ps.map((p) => p.outT)), w = new Set(this.ps.filter((p) => p.outT >= last - 0.001).map((p) => p.side)); this.finish(w.size === 1 ? [...w][0] : -1); }
      }
      if (this.def.kind !== 'elim') { const al = new Set(this.ps.filter((p) => p.alive).map((p) => p.side)); if (al.size < 2 && this.done === null) this.finish(al.size ? [...al][0] : -1); }
      if (t > this.limit && this.done === null) this.timeUp();
    }
    return this.done !== null && t > this.endT;
  }
  doCarro(p) { const b = p.body, c = p.gc; b.x = c.x; b.y = c.y; b.z = c.z; b.vx = c.vx; b.vy = c.vy; b.vz = c.vz; b.face = c.yw; b.gr = c.gr; }
  timeUp() {
    if (this.L.fimTempo) return this.L.fimTempo.call(this);
    let v = this.score;
    if (this.def.kind === 'elim') v = this.sides.map((s) => s.ps.reduce((a, p) => a + (p.alive ? 10 + p.hp : 0), 0));
    if (this.def.kind === 'corrida') v = this.sides.map((s) => Math.max(...s.ps.map((p) => p.u || 0)));
    const m = Math.max(...v), w = v.map((x, i) => (x === m ? i : -1)).filter((i) => i >= 0);
    if (w.length === 1) return this.finish(w[0]);
    if (!this.extra) { this.extra = true; this.limit += this.id === 'moeda' ? 0 : 12; this.ev('prolonga'); return; }
    this.finish(-1);
  }
}
const r2 = (v) => Math.round(v * 100) / 100;

// ---------- ajuda para bots ----------
const go = (p, x, z, stop = 0.4) => { const b = p.body, d = Math.hypot(x - b.x, z - b.z); p.inp.y = Math.atan2(x - b.x, z - b.z); if (d > stop) p.inp.b |= BTN.F; return d; };
const hop = (p) => { p.inp.b |= p.lastJump ? 0 : BTN.JUMP; };
const act = (p) => { if (!p.lastAct) p.inp.b |= BTN.ACT; };
const wander = (g, p, R) => { const s = p.bs; if (!s.w || Math.hypot(s.w.x - p.body.x, s.w.z - p.body.z) < 1 || g.t > s.wt) { const a = rnd(PI * 2), r = Math.sqrt(rnd()) * R; s.w = { x: Math.sin(a) * r, z: Math.cos(a) * r }; s.wt = g.t + 2.5; } go(p, s.w.x, s.w.z); };
function brawl(g, p, R, zf = 1) { // luta perto do centro sem cair
  const b = p.body, d = Math.hypot(b.x, b.z / zf);
  if (d > R) return go(p, 0, 0);
  const n = g.near(p, g.foes(p)); if (!n) return go(p, 0, 0, 2);
  if (n.d < 2 && Math.random() < 0.35) { p.inp.y = Math.atan2(n.q.body.x - b.x, n.q.body.z - b.z); act(p); } else if (Math.random() < 0.85) go(p, n.q.body.x, n.q.body.z, 1.1);
}
function aimAt(p, x, y, z, err = 0) { const b = p.body, dx = x - b.x, dy = y - (b.y + 1.42), dz = z - b.z; p.inp.y = Math.atan2(dx, dz) + rnd(-err, err); p.inp.p = Math.atan2(dy, Math.hypot(dx, dz)) + rnd(-err, err); }
function lob(p, x, y, z, v, G, up, err) { // resolve o ângulo de lançamento
  const b = p.body, dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz), h = y - (b.y + 1.5); let best = 0.3, be = 1e9;
  for (let a = -0.3; a < 1.2; a += 0.04) { const vx = Math.cos(a) * v, vy = Math.sin(a) * v + up, T = d / vx, e = Math.abs(vy * T - (G * T * T) / 2 - h) + a * 0.05; if (vy - G * T < 0 && e < be) { be = e; best = a; } }
  p.inp.y = Math.atan2(dx, dz) + rnd(-err, err); p.inp.p = best + rnd(-err, err);
}
function gunBot(g, p, b, err, miss) {
  const s = p.bs, vis = g.foes(p).filter((q) => { const o = q.body, dx = o.x - b.x, dy = o.y + 1.1 - b.y - 1.42, dz = o.z - b.z, l = Math.hypot(dx, dy, dz); return rayCols(b.x, b.y + 1.42, b.z, dx / l, dy / l, dz / l, g.env, l) >= l - 0.5; });
  const n = g.near(p, vis);
  if (n) { if (s.q !== n.q) { s.q = n.q; s.rt = g.t + rnd(0.35, 0.8); } const o = n.q.body; aimAt(p, o.x, o.y + 1, o.z, Math.random() < miss ? err * 4 : err); if (g.t > s.rt) p.inp.b |= BTN.ACT; if (g.t > (s.st || 0)) { s.st = g.t + rnd(0.4, 1); s.dir = pick([BTN.L, BTN.R, 0]); } p.inp.b |= s.dir; } else { s.q = null; return false; }
  return true;
}
const newMap = () => { const m = new Array(64); for (;;) { const blk = Array.from({ length: 16 }, () => ri(4)); if ([0, 1, 2, 3].some((c) => blk.filter((x) => x === c).length < 2)) continue; for (let i = 0; i < 64; i++) m[i] = Math.random() < 0.15 ? ri(4) : blk[(i >> 4) * 4 + ((i & 7) >> 1)]; return m; } };

juntaNovos(Game);
const LOGIC = novos({ E, go, act, hop, wander, aimAt, r2, rnd, ri, pick, dist });
function ballGame(type) { return function () { this.ball = this.spawn(type, { x: 0, y: 3, z: 0, r: type === 1 ? 0.7 : 0.5 }); this.S.fr = 0; if (type === 2) this.S.h = -1; }; }
function kickoff(g) { g.S.fr = g.t + 2.1; g.dirty = true; g.sides.forEach((s, si) => s.ps.forEach((p, pi) => g.place(p, g.env.spawn(si, pi, 2, g.size)))); if (g.S.h !== undefined) g.S.h = -1; if (g.ball) g.del(g.ball); g.ball = g.spawn(g.ballType, { x: 0, y: 3, z: 0, r: g.ballType === 1 ? 0.7 : 0.5 }); }

Object.assign(LOGIC, {
  // um procura, os outros escondem-se; basta um escapar para ganharem os escondidos
  escondidas: {
    init() { this.S.q = this.sides[0].ps[0].idx; this.S.d = {}; this.S.hide = HIDE; this.limit = this.S.lim = HIDE + procuraT(this.sides[1].ps.length); this.ass = HIDE + 9; this.dirty = true; },
    preso(p) { return p.side === 0 && this.t < HIDE; },
    act(p, b) {
      if (!p.press) return; const t = this.t; if (p.side) { if (t < (p.dcd || 0)) return; p.dcd = t + 0.22; const d = ((this.S.d[p.idx] || 0) + 1) % (DISF.length + 1); if (d) this.S.d[p.idx] = d; else delete this.S.d[p.idx]; this.dirty = true; return this.ev('disf', p.idx); }
      if (t < HIDE || p.pcd > t) return; p.pcd = t + 0.7; const y = p.inp.y; b.face = y; this.ev('push', p.idx); let q = null, bd = 2.35; for (const o of this.foes(p)) { const x = o.body.x - b.x, z = o.body.z - b.z, d = Math.hypot(x, z); if (d > bd || Math.abs(o.body.y - b.y) > 1.9 || (d > 0.8 && Math.abs(angDiff(Math.atan2(x, z), y)) > 0.8)) continue; const l = Math.max(0.01, d); if (rayCols(b.x, b.y + 0.7, b.z, x / l, 0, z / l, this.env, l) < l - 0.35) continue; bd = d; q = o; }
      if (q) { delete this.S.d[q.idx]; p.pts++; this.ev('apanhou', p.idx, q.idx); this.out(q, 'apanhado'); }
    },
    tick(t) { if (t > this.ass) { const f = this.limit - t; this.ass = t + (f < 16 ? 5 : 11); for (const q of this.live()) if (q.side) this.ev('assobio', q.idx); } },
    fimTempo() { this.finish(1); },
    bot(p, b) {
      const s = p.bs, t = this.t, anda = (x, z) => { if (s.lx !== undefined && Math.hypot(b.x - s.lx, b.z - s.lz) < 0.2) { if (++s.k > 2) { s.dv = t + 0.6 + rnd(0.5); s.ds = pick([1.2, -1.2, 2]); s.k = 0; } } else s.k = 0; s.lx = b.x; s.lz = b.z; go(p, x, z, 0.35); if (t < (s.dv || 0)) p.inp.y += s.ds; };
      if (p.side) { const cz = this.sides[0].ps[0].body, dq = dist(b, cz); if (!s.w || (t > HIDE && dq < 2.6 && !this.S.d[p.idx] && t > (s.fg || 0))) { s.fg = t + 4; const L = this.env.casino.spots.filter((q) => dist(q, cz) > (t > HIDE ? 7 : 0)); s.w = pick(L.length ? L : this.env.casino.spots); s.ate = t + 11; s.dq = 1 + ri(DISF.length); } if (dist(b, s.w) > 0.7 && t < s.ate) { if (this.S.d[p.idx] && t > HIDE) act(p); return anda(s.w.x, s.w.z); } if (t < HIDE + 30 && (this.S.d[p.idx] || 0) !== s.dq) act(p); return; }
      if (t < HIDE) return; let q = null, bd = 99; for (const o of this.foes(p)) { const x = o.body.x - b.x, z = o.body.z - b.z, d = Math.hypot(x, z) || 0.01, mex = Math.hypot(o.body.vx, o.body.vz) > 0.6, al = this.S.d[o.idx] && !mex ? 2.3 : 11; if (d < al && d < bd && rayCols(b.x, b.y + 1.4, b.z, x / d, -0.6 / Math.max(d, 1), z / d, this.env, d) >= d - 0.7) { q = o; bd = d; } }
      if (q) { anda(q.body.x, q.body.z); if (bd < 2.1) act(p); return; } const L = this.env.casino.spots; if (s.i === undefined) s.i = ri(L.length); if (!s.w || t > s.wt || dist(b, s.w) < 1.4) { s.vis ??= new Set(); let m = null, md = 99; L.forEach((o, i) => { if (s.vis.has(i)) return; const d = dist(o, b) + rnd(5); if (d < md) { md = d; m = i; } }); if (m === null) { s.vis.clear(); return; } s.vis.add(m); s.w = L[m]; s.wt = t + 4; } anda(s.w.x, s.w.z);
    },
  },
  // corrida com os carros que cada um comprou
  gp: {
    init() { this.S.ks = {}; const L = this.env.pista; for (const p of this.ps) { const k = this.room.carroDe(p) || 'chaco', b = p.body; this.S.ks[p.idx] = k; p.gc = newCar(k, b.x, 0, b.z, b.yaw); b.r = 1.05; b.face = b.yaw; p.iu = perto(L, b.x, b.z) - PN; p.u = 0; this.doCarro(p); } this.dirty = true; },
    tick() { const L = this.env.pista; for (const p of this.live()) { const i = perto(L, p.gc.x, p.gc.z); let d = i - (((p.iu % PN) + PN) % PN); if (d > PN / 2) d -= PN; if (d < -PN / 2) d += PN; const v0 = Math.floor(p.iu / PN); if (Math.abs(d) < 14) p.iu += d; p.u = Math.max(0, p.iu) / (VOLTAS * PN); const v = Math.floor(p.iu / PN), s = Math.min(100, Math.floor(p.u * 100)); if (v > v0 && v > (p.vt || 0) && v < VOLTAS) { p.vt = v; this.ev('volta1', p.idx, v + 1); } if (s !== this.score[p.side]) { this.score[p.side] = s; this.dirty = true; } if (p.u >= 1 && this.done === null) { this.ev('chegou', p.idx); this.finish(p.side); } } },
    bot(p) { const L = this.env.pista, c = p.gc, i = perto(L, c.x, c.z), v = Math.hypot(c.vx, c.vz), a = L.P[(i + 4 + Math.round(v * 0.25)) % PN], e = angDiff(Math.atan2(a.x - c.x, a.z - c.z), c.yw); p.inp.b = (Math.abs(e) > 0.9 && v > 6 ? BTN.B : BTN.F) | (e > 0.05 ? BTN.L : e < -0.05 ? BTN.R : 0); },
  },
  sumo: { bot(p, b) { brawl(this, p, sumoR(this.t) - 1.7); } },
  futebol: {
    init() { this.ballType = 1; ballGame(1).call(this); },
    act(p, b) { if (!p.held || p.cd > this.t) return; const o = this.ball; if (Math.hypot(o.x - b.x, o.z - b.z) > 2.1 || Math.abs(o.y - b.y) > 2.6) { if (p.press) this.push(p); return; } p.cd = this.t + 0.4; const d = dirOf(p.inp.y, 0); o.vx = d[0] * 18 * b.mod.push2; o.vz = d[2] * 18 * b.mod.push2; o.vy = 3.4 + clamp(p.inp.p + 0.25, 0, 0.6) * 9; o.last = p; this.ev('chuto', p.idx); },
    tick(t) {
      const o = this.ball; if (this.env.frozen) { o.vx = o.vz = 0; return stepBall(o, this.env); }
      for (const p of this.live()) { const b = p.body, dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz) || 1, R = o.r + b.r; if (d < R && o.y - o.r < b.y + b.h && o.y + o.r > b.y) { const nx = dx / d, nz = dz / d; o.x = b.x + nx * R; o.z = b.z + nz * R; const rv = (b.vx - o.vx) * nx + (b.vz - o.vz) * nz; if (rv > 0) { o.vx += nx * rv * 1.25; o.vz += nz * rv * 1.25; if (rv > 3) { o.vy = Math.max(o.vy, rv * 0.16); o.last = p; this.ev('toca', Math.round(rv)); } } } }
      const h = stepBall(o, this.env, DT, 0.62, 0.55); if (h > 5) this.ev('ressalto', Math.round(h));
      if (Math.abs(o.x) > 15.75 && Math.abs(o.z - goalZ(this.env.t)) < 2.75 && o.y < 2.3) { const s = o.x > 0 ? 0 : 1; this.score[s]++; if (o.last?.side === s) o.last.pts++; this.dirty = true; this.ev('golo', s, o.last?.idx ?? -1, r2(o.x), r2(o.z)); if (this.score[s] >= this.goal || this.extra) this.finish(s); else kickoff(this); }
    },
    bot(p, b) {
      const o = this.ball, dir = p.side ? -1 : 1, gx = dir * 16.5, gz = goalZ(this.env.t + 0.6), mates = this.sides[p.side].ps, first = [...mates].sort((a, c) => dist(a.body, o) - dist(c.body, o))[0];
      if (first !== p) { const f = 0.35 + p.pi * 0.17; return go(p, o.x * (1 - f) - dir * 15 * f, o.z * (1 - f) + (p.pi % 2 ? 2.5 : -2.5), 1); }
      const ux = gx - o.x, uz = gz - o.z, l = Math.hypot(ux, uz) || 1, tx = o.x - (ux / l) * 1.25, tz = o.z - (uz / l) * 1.25, beh = (b.x - o.x) * ux + (b.z - o.z) * uz < 0;
      if (beh && dist(b, o) < 1.9 && l < 15 && Math.random() < 0.6) { p.inp.y = Math.atan2(gx - b.x, gz - b.z) + rnd(-0.12, 0.12); p.inp.p = 0; p.inp.b |= BTN.ACT; return; }
      if (beh && dist(b, { x: tx, z: tz }) < 0.7) go(p, o.x, o.z, 0); else if (!beh) go(p, tx, tz + (Math.abs(b.z - o.z) < 1.3 ? (b.z > o.z ? 1.8 : -1.8) : 0)); else go(p, tx, tz, 0.1);
    },
  },
  raguebi: {
    init() { this.ballType = 2; ballGame(2).call(this); },
    onKnock(q) { if (this.S.h === q.idx) this.L.drop.call(this, q, q.body.vx * 0.8, 6, q.body.vz * 0.8); },
    drop(p, vx, vy, vz) { const b = p.body; this.S.h = -1; p.noP = this.t + 0.6; this.dirty = true; this.ball = this.spawn(2, { x: b.x, y: b.y + 1.5, z: b.z, vx, vy, vz, r: 0.5, last: p }); },
    act(p, b) { if (!p.press) return; if (this.S.h === p.idx) { const d = dirOf(p.inp.y, 0); this.L.drop.call(this, p, d[0] * 14 + b.vx * 0.4, 5.5, d[2] * 14 + b.vz * 0.4); this.ev('passe', p.idx); } else this.push(p); },
    tick() {
      if (this.S.h >= 0) {
        const p = this.ps.find((q) => q.idx === this.S.h), dir = p.side ? -1 : 1;
        if (p.body.x * dir > 14.6 && !this.env.frozen) { this.score[p.side]++; p.pts++; this.dirty = true; this.ev('golo', p.side, p.idx, r2(p.body.x), r2(p.body.z)); if (this.score[p.side] >= this.goal || this.extra) this.finish(p.side); else kickoff(this); }
        return;
      }
      const o = this.ball; stepBall(o, this.env, DT, 0.55, 1.1); if (this.env.frozen) return;
      for (const p of this.live().sort((a, c) => dist(a.body, o) - dist(c.body, o) + rnd(-0.05, 0.05))) { const b = p.body; if (b.stun > 0 || p.noP > this.t) continue; if (Math.hypot(o.x - b.x, o.z - b.z) < 1.15 && o.y < b.y + 2.4) { this.S.h = p.idx; p.slip = this.t + 0.45; this.dirty = true; this.del(o); this.ball = null; this.ev('apanha', p.idx); break; } }
    },
    bot(p, b) {
      const dir = p.side ? -1 : 1, h = this.S.h >= 0 ? this.ps.find((q) => q.idx === this.S.h) : null;
      if (h === p) { let tz = b.z; const n = this.near(p, this.foes(p)); if (n && n.d < 5 && (n.q.body.x - b.x) * dir > -1) tz += b.z > n.q.body.z ? 4 : -4; return go(p, b.x + dir * 5, clamp(tz, -9.5, 9.5)); }
      if (h && h.side === p.side) return go(p, h.body.x + dir * 2, h.body.z + (p.pi % 2 ? 4 : -4));
      if (h) { const d = dist(b, h.body); if (d < 2.4) { p.inp.y = Math.atan2(h.body.x - b.x, h.body.z - b.z); p.inp.b |= BTN.F; if (h.slip <= this.t && Math.random() < 0.6) act(p); } else go(p, h.body.x - dir * Math.min(3, d * 0.3), h.body.z); return; }
      const o = this.ball; if (o) { if (p.pi % 2 && this.size > 1 && Math.random() < 0.5) go(p, o.x - dir * 3, o.z + 2); else go(p, o.x, o.z, 0.2); }
    },
  },
  alvos: {
    act(p) { if (p.held) this.shoot(p, (e) => { this.ev('acerto', p.idx, e.a, r2(e.x), r2(e.y), r2(e.z)); this.del(e); this.score[p.side] = Math.max(0, this.score[p.side] + [1, 3, -2][e.a]); p.pts += [1, 3, -2][e.a]; this.dirty = true; }); },
    tick(t) {
      this.nx ??= 0.3; if (t > this.nx) { this.nx = t + rnd(0.18, 0.5) * (this.ps.length > 3 ? 0.6 : 1); if (this.ents.size < 6 + this.ps.length) { const k = Math.random(); this.spawn(3, { x: rnd(-12, 12), y: rnd(1.3, 6.8), z: rnd(5, 16), vx: Math.random() < 0.45 ? rnd(-4, 4) : 0, r: 0.95, a: k < 0.13 ? 1 : k < 0.33 ? 2 : 0, life: rnd(1.7, 3) }); } }
      for (const e of [...this.ents.values()]) { e.x += e.vx * DT; if (Math.abs(e.x) > 13) e.vx = -Math.sign(e.x) * Math.abs(e.vx); if (t - e.born > e.life) this.del(e); }
    },
    bot(p) { const s = p.bs; if (!s.e || !this.ents.has(s.e.id)) { const c = [...this.ents.values()].filter((e) => e.a !== 2 || Math.random() < 0.04); s.e = c.length ? pick(c) : null; s.at = this.t + rnd(0.45, 1); } if (s.e) { aimAt(p, s.e.x, s.e.y, s.e.z, 0.035); if (this.t > s.at) { p.inp.b |= BTN.ACT; s.at = this.t + 0.3; } } },
  },
  patos: {
    act(p) { LOGIC.alvos.act.call(this, p); },
    tick(t) {
      this.nx ??= 0.3; if (t > this.nx) { this.nx = t + rnd(0.35, 0.8) * (this.ps.length > 3 ? 0.65 : 1); const s = pick([-1, 1]), au = Math.random() < 0.14; this.spawn(4, { x: -s * 19, y: rnd(3, 9), z: rnd(3, 15), vx: s * (au ? 13 : rnd(6, 9.5)), vy: 0, r: au ? 0.8 : 1, a: au ? 1 : 0, w: rnd(1.5, 3), ph: rnd(6), y0: 0 }); }
      for (const e of [...this.ents.values()]) { e.vy = Math.cos((t - e.born) * e.w + e.ph) * 2.2; e.x += e.vx * DT; e.y = clamp(e.y + e.vy * DT, 1.5, 11); if (Math.abs(e.x) > 20) this.del(e); }
    },
    bot(p) { const s = p.bs; if (!s.e || !this.ents.has(s.e.id)) { const c = [...this.ents.values()].filter((e) => Math.abs(e.x) < 15); s.e = c.length ? pick(c) : null; s.at = this.t + rnd(0.5, 1.1); } if (s.e) { aimAt(p, s.e.x, s.e.y, s.e.z, 0.05); if (this.t > s.at) { p.inp.b |= BTN.ACT; s.at = this.t + 0.4; } } },
  },
  tiroteio: {
    init() { this.goal = 3 + this.size * (this.sides.length > 2 ? 2 : 3); },
    act(p) { if (p.held) this.shoot(p, (q) => { q.hp--; this.ev('dano', q.idx, p.idx, q.hp); if (q.hp <= 0) { q.dead = this.t + this.def.respawn; const b = q.body; this.ev('out', q.idx, r2(b.x), r2(b.y), r2(b.z), 'tinta'); this.add(p); } }); },
    bot(p, b) { if (!gunBot(this, p, b, 0.03, 0.45)) { const n = this.near(p, this.foes(p)); if (n) { const s = p.bs; if (s.lx !== undefined && Math.hypot(b.x - s.lx, b.z - s.lz) < 0.12) s.av = this.t + 0.8; s.lx = b.x; s.lz = b.z; if (s.av > this.t) { wander(this, p, 15); if (Math.random() < 0.3) hop(p); } else go(p, n.q.body.x, n.q.body.z); p.inp.p = 0; } } },
  },
  snipers: {
    act(p) { if (p.press) this.shoot(p, (q) => { this.out(q, 'tinta'); this.ev('dano', q.idx, p.idx, 0); }); },
    bot(p, b) { const s = p.bs; if (gunBot(this, p, b, 0.01, 0.75)) { if (this.t < (s.nx || 5)) p.inp.b &= ~BTN.ACT; else if (p.inp.b & BTN.ACT) { p.lastAct = false; s.nx = this.t + rnd(2, 4); } } else if (this.t > 18 && this.foes(p).length) { const n = this.near(p, this.foes(p)).q.body; if (s.lx !== undefined && Math.hypot(b.x - s.lx, b.z - s.lz) < 0.15) s.av = this.t + 0.9; s.lx = b.x; s.lz = b.z; if (s.av > this.t) { go(p, n.x, b.z + (p.idx % 2 ? 6 : -6)); hop(p); } else go(p, n.x, n.z); return; } else { p.inp.y = p.side ? -PI / 2 : PI / 2; if (this.t > (s.st || 0)) { s.st = this.t + rnd(0.5, 1.3); s.dir = pick([BTN.L, BTN.R]); } if (Math.abs(b.z) > 7.6) s.dir = (b.z > 0) === (p.side === 0) ? BTN.L : BTN.R; p.inp.b |= s.dir; } if (Math.abs(b.z) > 8) { p.inp.b &= ~(BTN.L | BTN.R); p.inp.b |= (b.z > 0) === (Math.sin(p.inp.y) > 0) ? BTN.L : BTN.R; } },
  },
  granadas: {
    act(p, b) { if (!p.held || p.cd > this.t) return; p.cd = this.t + this.def.cd; const d = dirOf(p.inp.y, clamp(p.inp.p, -0.8, 1.2)); this.spawn(5, { x: b.x + d[0] * 0.7, y: b.y + 1.5, z: b.z + d[2] * 0.7, vx: d[0] * 15 + b.vx * 0.3, vy: d[1] * 15 + 3, vz: d[2] * 15 + b.vz * 0.3, r: 0.28, own: p }); this.ev('lanca', p.idx); },
    tick(t) { for (const e of [...this.ents.values()]) { stepBall(e, this.env, DT, 0.45, 1.6); if (e.y < 0) this.del(e); else if (t - e.born > 1.35 || this.live().some((q) => q !== e.own && Math.hypot(q.body.x - e.x, q.body.y + 0.9 - e.y, q.body.z - e.z) < 0.85)) { this.del(e); this.boom(e.x, e.y, e.z, 4.2, 12); } } },
    bot(p, b) { const s = p.bs, d = Math.hypot(b.x, b.z), n = this.near(p, this.foes(p)); const g = [...this.ents.values()].find((e) => Math.hypot(e.x - b.x, e.z - b.z) < 3.2); if (d > 6.3) go(p, 0, 0); else if (g && Math.random() < 0.6) go(p, b.x * 2 - g.x, b.z * 2 - g.z); else if (n && this.t > (s.th || 1)) { s.th = this.t + rnd(0.9, 1.8); lob(p, n.q.body.x + rnd(-1.6, 1.6), n.q.body.y + 0.3, n.q.body.z + rnd(-1.6, 1.6), 15, 22, 3, 0.05); p.inp.b |= BTN.ACT; } else wander(this, p, 5.5); },
  },
  dardos: {
    act(p, b) { if (!p.held || p.cd > this.t) return; p.cd = this.t + this.def.cd; const d = dirOf(p.inp.y, clamp(p.inp.p, -1, 1.2)); this.spawn(6, { x: b.x + d[0] * 0.5, y: b.y + 1.5, z: b.z + d[2] * 0.5, vx: d[0] * 27, vy: d[1] * 27 + 1.2, vz: d[2] * 27, r: 0.1, own: p }); this.ev('lanca', p.idx); },
    tick(t) {
      for (const e of [...this.ents.values()]) {
        if (e.st) { if (t > e.st) this.del(e); continue; }
        e.vy -= 9 * DT; const v = Math.hypot(e.vx, e.vy, e.vz), dx = e.vx / v, dy = e.vy / v, dz = e.vz / v, L = v * DT; let best = rayCols(e.x, e.y, e.z, dx, dy, dz, this.env, L + 0.01), hit = null;
        for (const q of this.live()) if (q.side !== e.own.side) { const d = rayBody(e.x, e.y, e.z, dx, dy, dz, q.body, 0.16); if (d < Math.min(best, L)) { best = d; hit = q; } }
        const m = Math.min(best, L); e.x += dx * m; e.y += dy * m; e.z += dz * m;
        if (hit) { hit.hp--; this.ev('dano', hit.idx, e.own.idx, hit.hp); this.del(e); this.knock(hit, dx, dz, 7, 4, 0.6); if (hit.hp <= 0) this.out(hit, 'dardo'); this.dirty = true; } else if (best < L || e.y < 0.02) { e.st = t + 2.5; e.a = 1; e.y = Math.max(0, e.y); e.fx = dx; e.vx = dx; e.vy = dy; e.vz = dz; this.ev('espeta', r2(e.x), r2(e.y), r2(e.z)); } else if (Math.hypot(e.x, e.z) > 24) this.del(e);
      }
    },
    bot(p, b) { const s = p.bs, n = this.near(p, this.foes(p)); if (n && this.t > (s.th || 1) && n.d < 24) { s.th = this.t + rnd(1.1, 2.2); const q = n.q.body, T = n.d / 27; aimAt(p, q.x + q.vx * T, q.y + 0.9 + 4.5 * T * T, q.z + q.vz * T, Math.random() < 0.45 ? 0.02 : 0.12); p.inp.b |= BTN.ACT; } else { wander(this, p, 15); if (Math.random() < 0.04) hop(p); } },
  },
  pintar: {
    tick() { const T = this.S.tiles; let ch = false; for (const p of this.live()) { const b = p.body; if (!b.gr) continue; const i = tileAt(TG.pintar, b.x, b.z); if (i >= 0 && T[i] !== 8 && T[i] !== p.side) { T[i] = p.side; p.pts++; this.ev('t', i, p.side); ch = true; } } if (ch) { this.score = this.sides.map((_, s) => T.reduce((a, v) => a + (v === s ? 1 : 0), 0)); this.dirty = true; } },
    bot(p, b) { const s = p.bs, T = this.S.tiles; if (s.i === undefined || T[s.i] === p.side || this.t > s.wt) { let best = -1, bd = 1e9; for (let k = 0; k < 40; k++) { const i = ri(256); if (T[i] === 8 || T[i] === p.side) continue; const q = tilePos(TG.pintar, i), d = Math.hypot(q.x - b.x, q.z - b.z) + rnd(4) - (T[i] !== 9 ? 1.5 : 0); if (d < bd) { bd = d; best = i; } } s.i = best < 0 ? 100 : best; s.wt = this.t + 2.5; } const q = tilePos(TG.pintar, s.i); go(p, q.x, q.z, 0.1); const n = this.near(p, this.foes(p)); if (n && n.d < 1.8 && Math.random() < 0.12) { p.inp.y = Math.atan2(n.q.body.x - b.x, n.q.body.z - b.z); act(p); } },
  },
  lasers: {
    tick(t) { const A = laserAngs(t); for (const p of this.live()) { const b = p.body; if (b.y > 0.62) continue; const r = Math.hypot(b.x, b.z), a = Math.atan2(b.x, b.z); if (A.some((l, k) => { if (!laserOn(t, k)) return false; const d = angDiff(a, l); return Math.cos(d) > 0 && Math.abs(Math.sin(d)) * r < 0.36; })) this.out(p, 'laser'); } },
    bot(p, b) { const r = Math.hypot(b.x, b.z), a = Math.atan2(b.x, b.z), t = this.t; for (const k of [0, 1, 2, 3]) { const l0 = laserAngs(t)[k], l1 = laserAngs(t + 0.05)[k]; if (l0 === undefined || l1 === undefined || !laserOn(t + 0.2, k)) continue; const w = (l1 - l0) / 0.05, d = angDiff(a, l0) * Math.sign(w), tt = d / Math.abs(w); if (tt > 0 && tt < 0.34 && Math.random() < 0.8 - t * 0.006) return hop(p); } if (r > 14 || r < 7) go(p, Math.sin(a) * 10, Math.cos(a) * 10); else { const n = this.near(p, this.foes(p)); if (n && n.d < 2 && Math.random() < 0.15) { p.inp.y = Math.atan2(n.q.body.x - b.x, n.q.body.z - b.z); act(p); } } },
  },
  batata: {
    init() { this.S.h = -1; this.nh = 0.8; },
    tick(t) {
      const S = this.S;
      if (S.h < 0) { if (t > this.nh && this.done === null) { const p = pick(this.live()); S.h = p.idx; S.t0 = r2(t); this.fuse = t + rnd(9, 16) * [1, 1, 1, 0.9, 0.8, 0.65, 0.55, 0.5, 0.5][this.live().length]; this.imm = null; this.dirty = true; this.ev('batata', p.idx); } return; }
      const p = this.ps.find((q) => q.idx === S.h), b = p.body;
      if (t > this.fuse) { this.ev('bum', r2(b.x), r2(b.y + 1), r2(b.z), 3.5); this.out(p, 'batata'); S.h = -1; this.nh = t + 1.6; for (const q of this.live()) if (dist(q.body, b) < 3.5) { const d = dist(q.body, b) || 1; this.knock(q, (q.body.x - b.x) / d, (q.body.z - b.z) / d, 8); } this.dirty = true; return; }
      if (b.stun > 0) return;
      for (const q of this.live()) if (q.side !== p.side && !(q === this.imm && t < this.immT) && dist(q.body, b) < 1.25 && Math.abs(q.body.y - b.y) < 1.8) { S.h = q.idx; this.imm = p; this.immT = t + 0.9; q.body.stun = 0.25; this.dirty = true; this.ev('batata', q.idx); break; }
    },
    bot(p, b) { const h = this.ps.find((q) => q.idx === this.S.h); if (h === p) { const n = this.near(p, this.foes(p).filter((q) => !(q === this.imm && this.t < this.immT))); if (n) go(p, n.q.body.x + n.q.body.vx * 0.2, n.q.body.z + n.q.body.vz * 0.2, 0); return; } if (h && h.side !== p.side) { const d = dist(b, h.body); if (d < 2 && Math.random() < 0.2) { p.inp.y = Math.atan2(h.body.x - b.x, h.body.z - b.z); return act(p); } if (d < 8) { let x = b.x + (b.x - h.body.x) / d * 6, z = b.z + (b.z - h.body.z) / d * 6; const r = Math.hypot(x, z); if (r > 14) { const a = Math.atan2(b.x, b.z) + (p.idx % 2 ? 0.7 : -0.7); x = Math.sin(a) * 12; z = Math.cos(a) * 12; } return go(p, x, z); } } wander(this, p, 12); },
  },
  corrida: {
    init() { this.o = this.env.obby; for (const p of this.ps) { p.cp = -1; p.u = 0; p.ri = 0; } },
    uOf(b) { let u = Math.atan2(b.x, b.z) * RRAD; if (u < -5) u += PI * 2 * RRAD; return u; },
    fell(p, b) { const c = p.cp >= 0 ? this.o.check[p.cp] : null, s = c || this.env.spawn(p.side, p.pi, this.sides.length, this.size); this.ev('splash', r2(b.x), r2(b.z)); this.place(p, { x: s.x + (c ? rnd(-0.5, 0.5) : 0), y: s.y, z: s.z + (c ? rnd(-0.5, 0.5) : 0), yaw: s.yaw }); p.ri = 0; while (p.ri < this.o.route.length - 1 && this.o.route[p.ri].u < (c ? c.u : -1)) p.ri++; },
    tick() { for (const p of this.live()) { const b = p.body; if (!b.gr) continue; const u = this.L.uOf(b); if (u > p.u && u < p.u + 25) p.u = u; this.o.check.forEach((c, i) => { if (i > p.cp && Math.hypot(b.x - c.x, b.z - c.z) < 4 && Math.abs(b.y - c.y) < 1.2) { p.cp = i; this.ev('check', p.idx); } }); if (p.u > this.o.finish && Math.abs(b.y - (this.o.fin.y + 0.4)) < 0.3) { this.ev('meta', p.idx); p.pts++; this.finish(p.side); break; } } const k = this.sides.map((s) => Math.round((Math.max(...s.ps.map((p) => p.u)) / this.o.finish) * 100)); if (k.some((v, i) => v !== this.score[i])) { this.score = k.map((v) => clamp(v, 0, 100)); this.dirty = true; } },
    bot(p, b) {
      const R = this.o.route, u = this.L.uOf(b); if (b.gr) while (p.ri < R.length - 1 && R[p.ri].u < u + 0.9) p.ri++; let w = R[p.ri]; let wx = w.x, wz = w.z; const D = this.env.dyn(this.env.t);
      const skill = p.bs.k ??= rnd(0.5, 1);
      if (w.dyn !== undefined) { const c = D[w.dyn]; wx = c.x + c.vx * 0.35; wz = c.z + c.vz * 0.35; if (b.gr && w.u - u > 2.2 && Math.abs(Math.hypot(c.x, c.z) - Math.hypot(b.x, b.z)) > 1.9) { const nx = this.L.uOf(b); return; } }
      const d = go(p, wx, wz, b.gr ? 0.1 : 0.9);
      // há chão à frente?
      const f = { x: b.x + Math.sin(p.inp.y) * 0.75, z: b.z + Math.cos(p.inp.y) * 0.75 }; let floor = false, near = false;
      for (const c of [...this.env.cols, ...D]) { if (c.k === 1) continue; const dx = f.x - c.x, dz = f.z - c.z, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), lx = Math.abs(dx * cs - dz * sn), lz = Math.abs(dx * sn + dz * cs), top = c.y + c.hy; if (!c.hit && lx < c.hx && lz < c.hz && top > b.y - 0.6 && top < b.y + 0.3) floor = true; if (c.hit && Math.hypot(c.x - b.x, c.z - b.z) < 4.3) { const bx = b.x - c.x, bz = b.z - c.z, px = Math.abs(bx * sn + bz * cs); if (c.hx > 2 ? px < 1.25 : Math.hypot(bx, bz) < 2) near = true; } }
      if (b.gr && !floor && b.gr) hop(p); else if (near && Math.random() < skill * 0.75) hop(p);
      if (Math.random() < 0.05 * (1 - skill)) p.inp.b = 0;
    },
  },
  lava: {
    tick(t) { const y = lavaY(t); for (const p of this.live()) if (p.body.y < y) this.out(p, 'lava'); },
    bot(p, b) { const s = p.bs; if (s.arm === undefined || (b.y < 0.2 && b.gr && s.i > 1)) { let bd = 1e9; this.env.arms.forEach((a, k) => { const d = Math.hypot(a[0].x - b.x, a[0].z - b.z) + rnd(5); if (d < bd) { bd = d; s.arm = k; } }); s.i = 0; } const arm = this.env.arms[s.arm]; if (b.gr && b.y > 13.6) return brawl(this, p, clamp(2.9 - Math.max(0, this.t - 44) * 0.13, 0.7, 2.9)); while (b.gr && s.i < arm.length - 1 && b.y > arm[s.i].y - 0.15 && Math.hypot(arm[s.i].x - b.x, arm[s.i].z - b.z) < 1.2) s.i++; while (s.i > 0 && b.gr && b.y < arm[s.i].y - 1.4) s.i--; const w = arm[s.i], d = Math.hypot(w.x - b.x, w.z - b.z); if (s.i === 0 && d < 4 && b.y < 0.5) { const o = Math.hypot(w.x, w.z), k = (o + 3.2) / o; if (!s.ap && Math.hypot(w.x * k - b.x, w.z * k - b.z) > 0.9) return go(p, w.x * k, w.z * k); s.ap = true; } go(p, w.x, w.z, b.gr ? 0.2 : 0.7); const fx = b.x + Math.sin(p.inp.y) * 0.8, fz = b.z + Math.cos(p.inp.y) * 0.8, on = this.env.cols.some((c) => c.k === 0 && Math.abs(c.y + c.hy - b.y) < 0.2 && Math.hypot(fx - c.x, fz - c.z) < 1.5 + b.mod.limp * 0.35); if (b.gr && w.y > b.y + 0.3 && (b.y < 0.5 ? d < 3.6 : !on || d < 3.1)) hop(p); },
  },
  bolas: { bot(p, b) { const d = Math.hypot(b.x, b.z), out = (b.x * b.vx + b.z * b.vz) / (d || 1); if (d + out * 0.75 > bolasR(this.t) - 2.1) return go(p, 0, 0); const n = this.near(p, this.foes(p)); if (n) { const s = p.bs; if (this.t > (s.nt || 0)) { s.nt = this.t + rnd(0.3, 0.8); s.ld = rnd(0, 0.55); s.ox = rnd(-0.9, 0.9); s.oz = rnd(-0.9, 0.9); } go(p, n.q.body.x + n.q.body.vx * s.ld + s.ox, n.q.body.z + n.q.body.vz * s.ld + s.oz, 0); } } },
  canhoes: {
    tick(t) {
      this.nx ??= 0.8; if (t > this.nx) { this.nx = t + clamp(1.5 - t * 0.022, 0.6, 1.5); const n = 1 + ri(Math.min(5, 2 + Math.floor(t / 9))), ls = [...Array(9).keys()].sort(() => Math.random() - 0.5).slice(0, n); for (const l of ls) { this.spawn(7, { x: (l - 4) * 2.6, y: 4.05, z: 16.5, r: 1.05, a: 1, go: t + 0.6 }); this.ev('mecha', l); } }
      for (const e of [...this.ents.values()]) { if (e.a) { if (t > e.go) { e.a = 0; e.vz = -(13 + t * 0.2); this.ev('canhao', r2(e.x)); } continue; } e.z += e.vz * DT; if (e.z < -20) { this.del(e); continue; } for (const p of this.live()) { const b = p.body; if (Math.abs(b.x - e.x) < 1.3 && Math.abs(b.z - e.z) < 1.3 && b.y < e.y + 0.9 && dist(b, e) < 1.36) { this.knock(p, 0, -1, 15, 8); this.out(p, 'bala'); } } }
    },
    bot(p, b) { const s = p.bs, th = [...this.ents.values()].filter((e) => e.z > b.z - 1 && Math.abs(e.x - b.x) < 1.75 && (e.a || (e.z - b.z) / -e.vz < 1.1)); if (th.length && (s.ok ??= Math.random() < 0.93)) { const e = th[0]; let dir = b.x >= e.x ? 1 : -1; if (b.x > 9.5) dir = -1; if (b.x < -9.5) dir = 1; const nx = b.x + dir * 2; if ([...this.ents.values()].some((o) => o !== e && Math.abs(o.x - nx) < 1.3 && o.z > b.z) && Math.abs(b.x - dir * 2) < 10) dir = -dir; return go(p, b.x + dir * 3, clamp(b.z, -9, 5)); } if (!th.length) s.ok = undefined; if (Math.abs(b.x) > 9 || b.z > 4 || b.z < -9.5) return go(p, 0, -3); const n = this.near(p, this.foes(p)); if (n && n.d < 2.1 && Math.random() < 0.08) { p.inp.y = Math.atan2(n.q.body.x - b.x, n.q.body.z - b.z); act(p); } },
  },
  corda: {
    init() { this.S.pos = 0; this.base = new Map(this.ps.map((p) => [p, p.body.x])); this.rate = new Map(); },
    act(p) { if (!(p.press || p.jpress)) return; const l = this.rate.get(p) || 0; if (this.t - l < 0.065) return; this.rate.set(p, this.t); p.pts++; this.S.pos = clamp(this.S.pos + (p.side ? 1 : -1) * 0.024 * p.body.mod.push2 / this.size, -1, 1); this.dirty = true; this.ev('puxa', p.idx); },
    tick() { for (const p of this.ps) p.body.x = this.base.get(p) + this.S.pos * 3.6; if (Math.abs(this.S.pos) >= 1) this.finish(this.S.pos > 0 ? 1 : 0); this.score = [Math.round(50 - this.S.pos * 50), Math.round(50 + this.S.pos * 50)]; },
    bot(p) { p.inp.y = p.side ? -PI / 2 : PI / 2; const s = p.bs; s.r ??= rnd(4, 7.5); p.bt = 0.045; if (this.t > (s.n || 0)) { s.n = this.t + 1 / s.r + rnd(-0.03, 0.03); if (!p.lastJump) p.inp.b |= BTN.JUMP; else s.n = this.t; } },
  },
  moedas: {
    onKnock(q) { const n = Math.min(3, this.score[q.side], q.pts); if (n > 0) { this.score[q.side] -= n; q.pts -= n; this.dirty = true; for (let i = 0; i < n; i++) this.spawn(8, { x: q.body.x + rnd(-2, 2), y: 3, z: q.body.z + rnd(-2, 2), r: 0.5, a: 1, born: this.t - 0.3 }); } },
    tick(t) { this.nx ??= 0.1; if (t > this.nx) { this.nx = t + 0.42 / Math.sqrt(this.ps.length / 2); if (this.ents.size < 26) { const a = rnd(PI * 2), r = Math.sqrt(rnd()) * 16; this.spawn(8, { x: Math.sin(a) * r, y: 11, z: Math.cos(a) * r, r: 0.5, a: Math.random() < 0.1 ? 5 : 1 }); } } for (const e of [...this.ents.values()]) { if (e.y > 0.7) { e.vy = -9; e.y = Math.max(0.7, e.y - 9 * DT); } else e.vy = 0; if (t - e.born > 11) { this.del(e); continue; } for (const p of this.live()) { const b = p.body; if (b.stun <= 0 && Math.hypot(e.x - b.x, e.z - b.z) < 1.1 && e.y < b.y + 2) { this.del(e); this.ev('moeda', p.idx, e.a); this.add(p, e.a); break; } } } },
    bot(p, b) { const s = p.bs; if (!s.e || !this.ents.has(s.e.id)) { let bd = 1e9; s.e = null; for (const e of this.ents.values()) { const d = dist(b, e) - (e.a === 5 ? 8 : 0) + rnd(3); if (d < bd) { bd = d; s.e = e; } } } if (s.e) go(p, s.e.x, s.e.z, 0.1); const n = this.near(p, this.foes(p)); if (n && n.d < 1.8 && Math.random() < 0.15) { p.inp.y = Math.atan2(n.q.body.x - b.x, n.q.body.z - b.z); act(p); } },
  },
  cadeiras: {
    init() { this.S.on = 1; this.S.ch = []; this.nx = rnd(4, 7.5); },
    tick(t) {
      const S = this.S; if (t < this.nx || this.done !== null) return;
      if (S.on) { const lv = this.live(); S.on = 0; S.ch = []; while (S.ch.length < Math.max(1, lv.length - 1)) { const a = rnd(PI * 2), r = rnd(2, 15), c = [r2(Math.sin(a) * r), r2(Math.cos(a) * r)]; if (S.ch.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) > 3.2) && lv.every((p) => Math.hypot(p.body.x - c[0], p.body.z - c[1]) > 2.5)) S.ch.push(c); } S.tc = r2(t + 4.6); this.nx = S.tc; this.ev('parou'); } else {
        const ok = new Set(), lv = this.live(); for (const c of S.ch) { let b = null, bd = 1.35; for (const p of lv) { if (ok.has(p)) continue; const d = Math.hypot(p.body.x - c[0], p.body.z - c[1]); if (d < bd) { bd = d; b = p; } } if (b) ok.add(b); }
        if (ok.size) for (const p of lv) if (!ok.has(p)) this.out(p, 'ficha'); S.on = 1; S.ch = []; this.nx = t + rnd(3.4, 6.5); this.ev('musica');
      }
      this.dirty = true;
    },
    bot(p, b) { const S = this.S; if (S.on) { const a = Math.atan2(b.x, b.z) + 0.5; return go(p, Math.sin(a) * 11, Math.cos(a) * 11); } if (p.bs.rd !== S.tc) { p.bs.rd = S.tc; p.bs.go = this.t + rnd(0.25, 0.8); } if (this.t < p.bs.go) return; let best = null, bd = 1e9; for (const c of S.ch) { const occ = this.live().some((q) => q !== p && Math.hypot(q.body.x - c[0], q.body.z - c[1]) < 0.9), d = Math.hypot(b.x - c[0], b.z - c[1]) + (occ ? 7 : 0); if (d < bd) { bd = d; best = c; } } if (best) { const n = this.near(p, this.live().filter((q) => q !== p && q.side !== p.side)); if (n && n.d < 1.7 && Math.random() < 0.3) { p.inp.y = Math.atan2(n.q.body.x - b.x, n.q.body.z - b.z); act(p); } else go(p, best[0], best[1], 0.25); } },
  },
  ppt: {
    init() { this.S.tc = 5.5; this.S.rv = null; this.S.rd = 1; this.goal = 2; for (const p of this.ps) p.pick = undefined; },
    choose(p, v) { if (this.S.rv || ![0, 1, 2].includes(v)) return; p.pick = v; this.ev('escolheu', p.idx); },
    tick(t) { const S = this.S, [a, b] = this.ps; if (!S.rv) { for (const p of this.ps) if (p.bot && p.pick === undefined && t > S.tc - 3.5 + p.idx * 0.1) { p.pick = ri(3); this.ev('escolheu', p.idx); } if (t > S.tc || (a.pick !== undefined && b.pick !== undefined && t > S.tc - 4)) { const x = a.pick ?? ri(3), y = b.pick ?? ri(3); S.rv = [x, y]; this.nx = t + 3.2; const w = (3 + x - y) % 3; this.pw = w; this.wt = t + 1.4; this.dirty = true; } } else { if (this.pw !== undefined && t > this.wt) { if (this.pw === 1) this.add(a); if (this.pw === 2) this.add(b); this.ev('ronda', this.pw === 0 ? -1 : this.pw - 1); this.pw = undefined; } if (t > this.nx) { S.rv = null; S.rd++; S.tc = r2(t + 5); a.pick = b.pick = undefined; this.dirty = true; } } },
  },
  moeda: { init() { this.S.r = -1; }, tick(t) { if (this.S.r < 0 && t > 1.6) { this.S.r = ri(2); this.S.t0 = r2(t); this.dirty = true; this.ev('atira'); } else if (this.S.r >= 0 && t > this.S.t0 + 3.4) { this.score[this.S.r] = 1; this.dirty = true; this.finish(this.S.r); } } },
  canhao: {
    init() { this.S.ph = 0; this.S.k = 0; this.S.tp = 0; this.S.d = 3.6; this.S.n = 0; },
    tick(t) {
      const S = this.S; if (t < S.tp + S.d || this.done !== null) return; const f = clamp(1 - S.n * 0.055, 0.42, 1);
      if (S.ph === 0) { S.ph = 1; const occ = this.live().map((p) => ped(p.body)).filter((k) => k >= 0); S.k = Math.random() < 0.7 && occ.length ? pick(occ) : ri(8); S.d = 0.5 + 0.55 * f; this.ev('mira', S.k); } else if (S.ph === 1) { S.ph = 2; S.d = 0.9; const q = PED(S.k); this.ev('bum', r2(q.x), 3.8, r2(q.z), 2.6); for (const p of this.live()) if (ped(p.body) === S.k && p.body.y < 6) { this.knock(p, Math.sin(q.a), Math.cos(q.a), 15, 8, 2); this.out(p, 'bala'); } } else { S.ph = 0; S.n++; S.d = 1.2 + 2.2 * f; }
      S.tp = r2(t); this.dirty = true;
    },
    bot(p, b) { const S = this.S, s = p.bs, k = ped(b); if (s.to !== undefined && k === s.to && b.gr) s.to = undefined; if (s.to === undefined && k >= 0 && b.gr) { if (S.ph === 1 && S.k === k && !(s.pan === S.n)) { s.pan = S.n; if (Math.random() < 0.6) s.to = (k + pick([1, 7])) % 8; } else if (S.ph === 0 && Math.random() < 0.035) s.to = (k + pick([1, 7])) % 8; else { const n = this.near(p, this.foes(p)); if (n && n.d < 1.9 && Math.random() < 0.15) { p.inp.y = Math.atan2(n.q.body.x - b.x, n.q.body.z - b.z); return act(p); } } } if (s.to !== undefined) { const q = PED(s.to), d = go(p, q.x, q.z, 0.3), me = k >= 0 ? PED(k) : null; if (b.gr && me && Math.hypot(b.x - me.x, b.z - me.z) > 1.5 && d < 5.4) hop(p); } else if (k >= 0) { const me = PED(k); if (Math.hypot(b.x - me.x, b.z - me.z) > 1.2) go(p, me.x, me.z); } },
  },
  placas: {
    init() { this.q = []; },
    tick(t) { const T = this.S.tiles, g = TG.placas; for (const p of this.live()) { const b = p.body; if (!b.gr) continue; const l = b.y > 4 ? 0 : 1, i = tileAt(g, b.x, b.z); if (i >= 0) { const k = l * 144 + i; if (T[k] === 0) { T[k] = 1; this.ev('t', k, 1); this.q.push([t + clamp(0.62 - t * 0.004, 0.36, 0.62), k]); } } } while (this.q.length && this.q[0][0] < t) { const k = this.q.shift()[1]; T[k] = 2; this.ev('t', k, 2); } if (t > 30 && Math.random() < 0.12) { const k = ri(288); if (T[k] === 0) { T[k] = 1; this.ev('t', k, 1); this.q.push([t + 0.6, k]); this.q.sort((a, b) => a[0] - b[0]); } } },
    bot(p, b) { const T = this.S.tiles, g = TG.placas, l = b.y > 4 ? 0 : 1; let best = null, bs = -1e9; for (let k = 0; k < 8; k++) { const a = (k / 8) * PI * 2 + rnd(0.3); let sc = rnd(1.4) - Math.abs(angDiff(a, b.face)) * 0.35; for (const d of [1.6, 3.2, 4.8]) { const x = b.x + Math.sin(a) * d, z = b.z + Math.cos(a) * d, i = tileAt(g, x, z); if (i >= 0 && inDisc(g, i, 12.2) && T[l * 144 + i] === 0) sc += 2 / d + 0.6; else if (d < 2) sc -= 1.4; } if (sc > bs) { bs = sc; best = a; } } p.inp.y = best; p.inp.b |= BTN.F; const i = tileAt(g, b.x + Math.sin(best) * 1.3, b.z + Math.cos(best) * 1.3); if (b.gr && (i < 0 || T[l * 144 + i] === 2)) hop(p); },
  },
  cor: {
    init() { this.S.tc = 1.6; this.nx = 1.6; this.rd = 0; },
    tick(t) { const S = this.S; if (t < this.nx || this.done !== null) return; if (S.c < 0) { S.c = ri(4); this.nx = t + clamp(3.4 - this.rd * 0.22, 1.35, 3.4); S.tc = r2(this.nx); this.ev('cor', S.c); } else if (S.safe < 0) { S.safe = S.c; this.nx = t + 1.7; this.ev('cai'); } else { S.safe = -1; S.c = -1; S.map = newMap(); this.rd++; this.nx = t + 1.1; this.ev('sobe'); } this.dirty = true; },
    bot(p, b) { const S = this.S, g = TG.cor, s = p.bs; if (S.c >= 0) { if (s.rd !== this.rd) { s.rd = this.rd; s.go = this.t + rnd(0.3, 1); s.i = undefined; } if (this.t < s.go) return; const cur = tileAt(g, b.x, b.z); if (s.i === undefined) { let bd = 1e9; S.map.forEach((c, i) => { if (c !== S.c) return; const q = tilePos(g, i), d = Math.hypot(q.x - b.x, q.z - b.z) + rnd(2); if (d < bd) { bd = d; s.i = i; } }); } if (cur >= 0 && S.map[cur] === S.c) { const n = this.near(p, this.foes(p)); if (n && n.d < 1.9 && Math.random() < 0.2) { p.inp.y = Math.atan2(n.q.body.x - b.x, n.q.body.z - b.z); return act(p); } } const q = tilePos(g, s.i); go(p, q.x, q.z, 0.35); } else if (Math.hypot(b.x, b.z) > 7) go(p, 0, 0); },
  },
  para: {
    init() { this.S.gr = 1; this.nx = rnd(1.8, 3); },
    fell() {},
    tick(t) { const S = this.S; if (t > this.nx) { if (S.gr === 1) { S.gr = 2; this.nx = t + 0.55; } else if (S.gr === 2) { S.gr = 0; this.nx = t + rnd(1.4, 2.5); this.red = t + 0.42; this.ev('vermelho'); } else { S.gr = 1; this.nx = t + rnd(1.3, 3.2); this.ev('verde'); } this.dirty = true; } for (const p of this.live()) { const b = p.body; p.u = b.z + 17; if (S.gr === 0 && t > this.red && b.stun <= 0 && Math.hypot(b.vx, b.vz) > 0.8) { this.ev('apanhado', p.idx, r2(b.x), r2(b.z)); const s = this.env.spawn(p.side, p.pi, this.sides.length, this.size); this.place(p, s); b.stun = 0.5; } if (b.z > 16.4) { this.ev('meta', p.idx); p.pts++; this.finish(p.side); break; } } const k = this.sides.map((s) => clamp(Math.round((Math.max(...s.ps.map((p) => p.u || 0)) / 33.4) * 100), 0, 100)); if (k.some((v, i) => v !== this.score[i])) { this.score = k; this.dirty = true; } },
    bot(p, b) { const s = p.bs; s.k ??= rnd(0.03, 0.2); if (this.S.gr !== s.lg) { s.lg = this.S.gr; s.gt = this.t + rnd(0.1, 0.32); } if (this.S.gr === 1) { if (this.t < s.gt) return; s.slip = Math.random() < s.k; const o = this.env.cols.find((c) => c.hz < 1 && c.z > b.z && c.z - b.z < 1.6 && Math.abs(c.x - b.x) < c.hx + 0.6); if (s.nx === undefined || Math.abs(s.nx - b.x) < 0.3) s.nx = clamp(b.x + rnd(-1, 1), -9, 9); if (o) hop(p); go(p, o ? b.x : s.nx, b.z + 6); } else if (this.S.gr === 2 ? this.t < s.gt : s.slip) { go(p, b.x, b.z + 5); if (this.S.gr === 0) s.slip = false; } },
  },
  rei: {
    init() { this.S.zx = 0; this.S.zz = 0; this.nx = 11; this.fr = this.sides.map(() => 0); },
    tick(t) { const S = this.S; if (t > this.nx) { this.nx = t + 9; const a = rnd(PI * 2), r = rnd(4, 12); S.zx = r2(Math.sin(a) * r); S.zz = r2(Math.cos(a) * r); this.dirty = true; this.ev('zona'); } for (const p of this.live()) { const b = p.body; if (b.stun <= 0 && Math.hypot(b.x - S.zx, b.z - S.zz) < 3.6) { this.fr[p.side] += DT / this.size; p.fr = (p.fr || 0) + DT; } } this.fr.forEach((v, i) => { const f = Math.floor(v); if (f !== this.score[i]) { this.score[i] = f; this.dirty = true; if (f >= this.goal) this.finish(i); } }); },
    bot(p, b) { const S = this.S, n = this.near(p, this.foes(p)); if (n && n.d < 2 && Math.random() < 0.3) { p.inp.y = Math.atan2(n.q.body.x - b.x, n.q.body.z - b.z); return act(p); } go(p, S.zx + Math.sin(p.idx * 2) * 1.5, S.zz + Math.cos(p.idx * 2) * 1.5, 0.6); },
  },
  cestos: {
    act(p, b) { if (!p.held || p.cd > this.t) return; p.cd = this.t + this.def.cd; const d = dirOf(p.inp.y, clamp(p.inp.p, -0.4, 1.3)); this.spawn(9, { x: b.x + d[0] * 0.6, y: b.y + 1.8, z: b.z + d[2] * 0.6, vx: d[0] * 14.5, vy: d[1] * 14.5 + 4.5, vz: d[2] * 14.5, r: 0.42, own: p, G: 18 }); this.ev('lanca', p.idx); },
    tick(t) { for (const e of [...this.ents.values()]) { const py = e.y; stepBall(e, this.env, DT, 0.7, 0.4); if (!e.ok) for (let i = 0; i < 3; i++) { const h = hoopPos(t, i); if (py > h.y && e.y <= h.y && Math.hypot(e.x - h.x, e.z - h.z) < 1.15) { e.ok = true; this.ev('cesto', e.own.idx, h.p, r2(h.x), r2(h.y), r2(h.z)); this.add(e.own, h.p); } } if (t - e.born > 3.2) this.del(e); } },
    bot(p, b) { const s = p.bs; if (this.t > (s.th || 0.8)) { s.th = this.t + rnd(1, 2); const i = pick([0, 0, 1, 2]), h = hoopPos(this.env.t + 1.35, i); lob(p, h.x, h.y - 0.1, h.z, 14.5, 18, 4.5, 0.035); p.inp.p += 0.0; p.inp.b |= BTN.ACT; } },
  },
  arcos: {
    init() { this.S.rings = Array.from({ length: 5 + (this.ps.length > 3 ? 2 : 0) }, () => this.L.nr()); },
    nr() { const a = rnd(PI * 2), r = rnd(2, 16); return [r2(Math.sin(a) * r), r2(rnd(2, 11.5)), r2(Math.cos(a) * r), r2(rnd(PI))]; },
    tick() { for (const p of this.live()) { const b = p.body; this.S.rings.forEach((R, i) => { if (Math.hypot(b.x - R[0], b.y + 0.9 - R[1], b.z - R[2]) < 1.75) { this.ev('arco', p.idx, ...R.slice(0, 3)); this.S.rings[i] = this.L.nr(); this.add(p); } }); } },
    bot(p, b) { const s = p.bs; if (!s.R || !this.S.rings.includes(s.R)) { let bd = 1e9; for (const R of this.S.rings) { const d = Math.hypot(b.x - R[0], b.y - R[1], b.z - R[2]) + rnd(5); if (d < bd) { bd = d; s.R = R; } } } go(p, s.R[0], s.R[2], 0.5); if (b.y + 0.9 + b.vy * 0.25 < s.R[1]) p.inp.b |= BTN.JUMP; },
  },
});
const ped = (b) => { if (b.y < 2.5) return -1; for (let i = 0; i < 8; i++) { const q = PED(i); if (Math.hypot(b.x - q.x, b.z - q.z) < 2.65) return i; } return -1; };

import { stepBody, separate, stepBall, newBody, modsOf, angDiff, BTN, DT, PARTS, PART_IDS, sellPrice, fixPrice, partState } from '../shared/sim.js';
import { WORLD_ENV, SHOPS, seatOf } from '../shared/world.js';
import { GAMES, GAME_IDS, SIDE_NAMES, SIDE_COLORS, FFA_COLORS } from '../shared/games.js';
import { ITEMS, bySlot, resale, colorOf } from '../shared/items.js';
import { Game } from './minigames.js';
import { save, backupOf } from './store.js';

const ri = (n) => Math.floor(Math.random() * n), pick = (a) => a[ri(a.length)], R = Math.round;
const BOT_NAMES = ['Zé Trapo', 'Tia Lã', 'Botões', 'Novelo', 'Dona Linha', 'Alfinete', 'Croché', 'Pantufa', 'Feltro', 'Dedal', 'Tricô', 'Fiapo'];
const T = { livre: 30, aposta: 16, fim: 7.5, roleta: 20, gira: 8.5, fimroleta: 5 };
export const MAX = 12, PREMIO = 40, PARTICIPA = 10;

export class Room {
  constructor(code) {
    this.code = code; this.t0 = Date.now(); this.now = 0; this.pl = []; this.phase = 'espera'; this.until = 0; this.round = 0; this.game = null; this.evs = []; this.tickN = 0; this.bag = []; this.hist = [];
    this.cfg = { livre: 30, roleta: 4, off: {}, next: null }; this.wb = { x: 0, y: 0.6, z: 38, vx: 0, vy: 0, vz: 0, r: 0.55 }; this.emptyAt = 0; this.last = new Map();
  }
  ev(a) { this.evs.push(a); }
  send(p, o) { if (p.ws?.readyState === 1) p.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); }
  all(o) { const s = JSON.stringify(o); for (const p of this.pl) if (!p.bot) this.send(p, s); }
  humans() { return this.pl.filter((p) => !p.bot && p.on); }
  slot() { for (let i = 0; i < MAX; i++) if (!this.pl.some((p) => p.idx === i)) return i; return -1; }
  avail(p) { return p.prof.money - (p.bet?.amt || 0) - (p.rb ? p.rb.v + p.rb.p + p.rb.z : 0); }

  add(prof, ws) {
    let p = this.pl.find((q) => !q.bot && q.prof.k === prof.k);
    if (p) { if (p.ws && p.ws !== ws) { this.send(p, { t: 'fora', m: 'Entraste com este perfil noutro sítio.' }); p.ws.room = null; } p.ws = ws; p.on = true; p.prof = prof; p.queue = []; } else {
      if (this.pl.length >= MAX) { const b = this.pl.find((q) => q.bot && !this.game?.ps.includes(q)); if (!b) return null; this.remove(b); }
      p = this.mk(prof, false); p.ws = ws; this.pl.push(p); this.seat(p);
    }
    this.fixHost(); this.emptyAt = 0;
    this.send(p, { t: 'sala', me: p.idx, code: this.code, now: this.now }); this.sendProf(p); this.players(); this.send(p, this.phaseMsg()); this.last.clear();
    this.say(null, p.prof.name + ' chegou à mesa');
    return p;
  }
  mk(prof, bot) { const idx = this.slot(); const p = { idx, prof, bot, on: true, ws: null, body: newBody(), inp: { b: 0, y: 0, p: 0, s: 0 }, queue: [], ack: 0, starve: 0, bet: null, rb: this.phase === 'roleta' ? { v: 0, p: 0, z: 0 } : null, plays: Math.min(...this.pl.map((q) => q.plays), 99) % 99, ready: false, pcd: 0, bs: {} }; this.mods(p); return p; }
  mods(p) { const m = modsOf(p.prof.parts); m.push2 = m.push; p.body.mod = m; }
  addBot() { if (this.pl.length >= MAX) return; const name = BOT_NAMES.find((n) => !this.pl.some((p) => p.prof.name === n)) || 'Bot'; const eq = { col: pick(bySlot('col')).k }; for (const s of ['hat', 'face', 'hair', 'top', 'shoes', 'back', 'pat']) if (Math.random() < 0.45) eq[s] = pick(bySlot(s)).k; const p = this.mk({ k: 'bot:' + name, name, money: 200 + ri(20) * 20, items: [], eq, parts: {}, st: { vit: 0, jogos: 0 } }, true); this.pl.push(p); this.seat(p); }
  remove(p) { const i = this.pl.indexOf(p); if (i < 0) return; if (this.game && p.alive && this.game.ps.includes(p) && this.phase === 'jogo') this.game.out(p, 'saiu'); this.pl.splice(i, 1); this.last.delete(p.idx); this.ev(['saiu', p.idx]); this.fixHost(); this.players(); }
  leave(ws) { const p = this.pl.find((q) => q.ws === ws); if (!p) return; p.on = false; p.ws = null; p.offAt = this.now; p.inp = { ...p.inp, b: 0 }; save(p.prof); this.fixHost(); this.players(); }
  // quem sai com dinheiro em jogo fica como ausente até as contas serem feitas
  deve(p) { return ((this.phase === 'jogo') && !!(p.bet || this.game?.ps.includes(p))) || (this.phase === 'gira' && p.rb && p.rb.v + p.rb.p + p.rb.z > 0); }
  quit(ws) { const p = this.pl.find((q) => q.ws === ws); if (!p) return; p.ws = null; if (this.deve(p)) { p.on = false; p.offAt = this.now - 80000; p.inp = { ...p.inp, b: 0 }; this.fixHost(); this.players(); } else this.remove(p); }
  fixHost() { const h = this.humans(); if (!h.includes(this.host)) this.host = h[0] || null; }
  seat(p) { const n = Math.max(this.pl.length, 1), i = Math.max(0, this.pl.indexOf(p)), s = seatOf(i, n), b = p.body; Object.assign(b, { x: s.x, y: 0, z: s.z, vx: 0, vy: 0, vz: 0, yaw: s.yaw, face: s.yaw, stun: 0, gr: true, arena: false, r: 0.42, h: 1.7, lock: false, gm: 1, ep: ((b.ep || 0) + 1) % 100 }); p.inp.y = s.yaw; p.queue.length = 0; this.ev(['tp', p.idx, R(s.yaw * 100) / 100]); }
  players() { this.all({ t: 'js', j: this.pl.map((p) => ({ i: p.idx, n: p.prof.name, eq: p.prof.eq, pt: p.prof.parts, m: p.prof.money, b: p.bot ? 1 : 0, h: p === this.host ? 1 : 0, on: p.on ? 1 : 0, v: p.prof.st.vit, r: p.ready ? 1 : 0, bet: p.bet ? 1 : 0 })), cfg: this.cfg }); }
  sendProf(p) { if (p.bot) return; this.send(p, { t: 'perfil', p: { name: p.prof.name, money: p.prof.money, av: this.avail(p), items: p.prof.items, eq: p.prof.eq, parts: p.prof.parts, st: p.prof.st }, bk: backupOf(p.prof) }); }
  say(p, m) { this.all({ t: 'chat', i: p ? p.idx : -1, m }); }
  phaseMsg() {
    const o = { t: 'fase', f: this.phase, u: Math.round(this.until), r: this.round, now: this.now };
    if (this.pending && (this.phase === 'aposta')) o.g = this.pubGame(this.pending);
    if (this.game && (this.phase === 'jogo' || this.phase === 'fim')) { o.g = this.pubGame(this.game); o.g.t0 = Math.round(this.now - this.game.t * 1000); o.g.S = this.game.S; o.g.sc = this.game.score; o.g.out = this.game.ps.filter((p) => !p.alive).map((p) => p.idx); }
    if (this.phase === 'aposta' || this.phase === 'jogo') o.bets = this.pl.filter((p) => p.bet).map((p) => [p.idx, p.bet.on, p.bet.amt]);
    if (this.phase === 'roleta' || this.phase === 'gira') o.rbs = this.pl.filter((p) => p.rb).map((p) => [p.idx, p.rb]);
    if (this.phase === 'fim' || this.phase === 'fimroleta') o.res = this.res;
    if (this.phase === 'gira' || this.phase === 'fimroleta') o.n = this.num;
    o.rn = this.cfg.roleta - (this.round % this.cfg.roleta);
    return o;
  }
  pubGame(g) { return { id: g.id, seed: g.seed, size: g.size, sides: g.sides.map((s) => ({ n: s.name, c: s.color, p: s.ps.map((p) => p.idx) })) }; }
  go(f, secs) { this.phase = f; this.until = this.now + secs * 1000; for (const p of this.pl) p.ready = false; this.all(this.phaseMsg()); }

  setup() {
    const ok = this.pl.filter((p) => p.on), n = ok.length; if (n < 2) return false;
    let id = this.cfg.next && GAMES[this.cfg.next] ? this.cfg.next : null; this.cfg.next = null;
    const can = (g) => !this.cfg.off[g];
    if (!id) { for (let k = 0; k < 2 && !id; k++) { const i = this.bag.findIndex(can); if (i >= 0) id = this.bag.splice(i, 1)[0]; else this.bag = [...GAME_IDS].sort(() => Math.random() - 0.5); } id ||= pick(GAME_IDS); }
    const d = GAMES[id], sizes = d.sizes.filter((s) => s * 2 <= n), ffa = d.ffa && n >= 3 && Math.random() < 0.38;
    const order = [...ok].map((p) => ({ p, w: p.plays + Math.random() * 1.3 + (p.bot ? 0.9 : process.env.TESTE ? -99 : 0) })).sort((a, b) => a.w - b.w).map((o) => o.p);
    let sides;
    if (ffa) { const m = 3 + ri(Math.min(d.ffa, n) - 2); const hue = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255], far = (a, b) => { const x = hue(a), y = hue(b); return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]); }, left = [...FFA_COLORS]; sides = order.slice(0, m).map((p) => { const c = colorOf(p.prof.eq); left.sort((a, b) => far(a, c) - far(b, c)); return { name: p.prof.name, color: left.shift(), ps: [p] }; }); } else {
      const k = pick(sizes), ch = order.slice(0, k * 2).sort(() => Math.random() - 0.5);
      sides = [0, 1].map((s) => ({ name: k === 1 ? ch[s].prof.name : 'Equipa ' + SIDE_NAMES[s], color: SIDE_COLORS[s], ps: ch.filter((_, i) => i % 2 === s) }));
    }
    this.pending = { id, seed: ri(1e6), size: sides[0].ps.length, sides };
    return true;
  }
  startBets() {
    if (!this.setup()) { this.say(null, 'São precisos pelo menos 2 jogadores. O anfitrião pode juntar bots.'); this.phase = 'espera'; this.all(this.phaseMsg()); return; }
    this.round++; for (const p of this.pl) { p.bet = null; this.seat(p); }
    this.go('aposta', T.aposta); this.players();
    for (const p of this.pl) if (p.bot) p.bs.betAt = this.now + 1500 + ri(7000);
  }
  startGame() {
    const q = this.pending; this.pending = null; q.sides.forEach((s) => (s.ps = s.ps.filter((p) => this.pl.includes(p))));
    if (q.sides.some((s) => !s.ps.length)) { for (const p of this.pl) p.bet = null; this.say(null, 'Um jogador saiu, ronda anulada.'); return this.go('livre', 8); }
    this.game = new Game(this, q.id, q.sides, q.seed); for (const p of this.game.ps) { p.plays++; p.queue.length = 0; }
    this.last.clear(); this.go('jogo', 3.6 + GAMES[q.id].time); this.players();
  }
  endGame() {
    const g = this.game, w = g.done, n = g.sides.length, pay = [];
    for (const p of this.pl) {
      let d = 0; const inG = g.ps.includes(p), won = inG && p.side === w;
      if (p.bet && w >= 0) d += p.bet.on === w ? p.bet.amt * (n - 1) : -p.bet.amt;
      if (inG) { d += won ? PREMIO : PARTICIPA; p.prof.st.jogos++; if (won) p.prof.st.vit++; }
      if (d || p.bet) pay.push({ i: p.idx, d, b: p.bet ? p.bet.amt : 0, k: p.bet?.on }); this.money(p, d); p.bet = null;
    }
    for (const p of g.ps) { p.ending = true; }
    const mvp = [...g.ps].sort((a, b) => b.pts - a.pts)[0];
    this.res = { w, sc: g.score, pay, mvp: g.def.kind === 'pontos' && mvp?.pts > 0 ? mvp.idx : -1 };
    this.go('fim', T.fim); this.players(); for (const p of this.pl) this.sendProf(p);
  }
  money(p, d) { if (!d) return; const q = p.prof; q.money = Math.max(0, q.money + d); if (d > 0) q.st.ganho += d; else q.st.perdido -= d; q.st.max = Math.max(q.st.max || 0, q.money); if (!p.bot) save(q); }
  endFim() { const g = this.game; this.game = null; for (const p of g.ps) if (this.pl.includes(p)) this.seat(p); this.last.clear(); for (const p of this.pl) if (p.bot) this.botShop(p); this.goFree(); }
  goFree() { if (this.round > 0 && this.round % this.cfg.roleta === 0 && this.rolled !== this.round) { this.rolled = this.round; for (const p of this.pl) { p.rb = { v: 0, p: 0, z: 0 }; this.seat(p); if (p.bot) p.bs.betAt = this.now + 1500 + ri(9000); } this.go('roleta', T.roleta); } else this.go('livre', this.cfg.livre); this.players(); }
  spin() { this.num = ri(37); this.go('gira', T.gira); }
  endRoulette() {
    const n = this.num, red = RED.has(n), pay = [];
    for (const p of this.pl) { const b = p.rb; p.rb = null; if (!b || !(b.v + b.p + b.z)) continue; const d = (n === 0 ? b.z * 36 : red ? b.v * 2 : b.p * 2) - (b.v + b.p + b.z); pay.push({ i: p.idx, d, b: b.v + b.p + b.z }); this.money(p, d); }
    this.res = { n, pay }; this.go('fimroleta', T.fimroleta); this.players(); for (const p of this.pl) this.sendProf(p);
  }
  botShop(p) {
    const q = p.prof; if (q.money < 40) { const c = PART_IDS.filter((k) => !partState(q.parts, k)); if (c.length) { const k = pick(c); q.parts[k] = [1]; q.money += PARTS[k].p; this.mods(p); this.say(null, `${q.name} vendeu: ${PARTS[k].n.toLowerCase()}`); } else q.money += 100; } else if (q.money > 500 && Math.random() < 0.5) { const it = pick(Object.values(ITEMS).filter((i) => i.slot !== 'emote' && i.p > 0 && i.p < q.money * 0.6)); if (it) { q.money -= it.p; q.eq[it.slot] = it.k; } }
  }

  takeInputs(p) {
    const q = p.queue; p.cred = Math.min(10, (p.cred ?? 10) + 1.05); if (!q.length) { if (++p.starve > 8) return [{ ...p.inp, b: 0 }]; return []; }
    p.starve = 0; while (q.length > 8) { const o = q.shift(); q[0].b |= o.b & (BTN.ACT | BTN.JUMP); }
    const n = Math.min(q.length > 2 ? 2 : 1, Math.floor(p.cred)); if (n < 1) return []; p.cred -= n; const o = q.splice(0, n); p.ack = o[o.length - 1].s; return o;
  }
  doPush(p, list, k, reach, cb) {
    const b = p.body, y = p.inp.y, dx = Math.sin(y), dz = Math.cos(y), hit = []; b.face = y;
    for (const q of list) { if (q === p) continue; const o = q.body, x = o.x - b.x, z = o.z - b.z, d = Math.hypot(x, z); if (d > reach + o.r - 0.42 || Math.abs(o.y - b.y) > 1.6) continue; if (d > 0.6 && Math.abs(angDiff(Math.atan2(x, z), y)) > 1.05) continue; hit.push(q.idx); cb(q, dx, dz, 10.5 * k * b.mod.push); }
    this.ev(['push', p.idx, ...hit]);
  }
  tick() {
    this.now = Date.now() - this.t0; this.tickN++;
    const now = this.now, w = [];
    for (const p of [...this.pl]) {
      if (!p.on && !p.bot && now - p.offAt > 75000 && !(this.game && this.game.ps.includes(p)) && !this.deve(p)) { this.remove(p); continue; }
      const b = p.body; if (b.arena) continue; w.push(p);
      let ins; if (p.bot) { this.botWorld(p); ins = [p.inp]; } else ins = this.takeInputs(p);
      for (const inp of ins) {
        p.inp = inp; stepBody(b, inp.b, inp.y, WORLD_ENV); b.pitch = inp.p; if (b.bounced) { b.bounced = false; this.ev(['mola', p.idx]); }
        const a = !!(inp.b & BTN.ACT); if (a && !p.lastAct && b.stun <= 0 && now > p.pcd) { p.pcd = now + 750; const o = this.wb; if (Math.hypot(o.x - b.x, o.z - b.z) < 2 && Math.abs(o.y - b.y) < 2) { o.vx = Math.sin(inp.y) * 17; o.vz = Math.cos(inp.y) * 17; o.vy = 5; this.ev(['chuto', p.idx]); } else this.doPush(p, this.pl.filter((q) => !q.body.arena), 1, 2.2, (q, dx, dz, pw) => { const k = pw * q.body.mod.kb; q.body.vx = dx * k; q.body.vz = dz * k; q.body.vy = 4.6; q.body.gr = false; q.body.stun = 1; }); } p.lastAct = a;
      }
    }
    for (let i = 0; i < w.length; i++) for (let j = 0; j < i; j++) separate(w[i].body, w[j].body);
    const o = this.wb; if (Math.abs(o.vx) + Math.abs(o.vz) + Math.abs(o.vy) > 0.06 || o.y > 0.6 || w.some((p) => Math.abs(p.body.x - o.x) < 2 && Math.abs(p.body.z - o.z) < 2)) {
      for (const p of w) { const b = p.body, dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz) || 1, L = o.r + b.r; if (d < L && o.y - o.r < b.y + b.h && o.y + o.r > b.y) { const nx = dx / d, nz = dz / d, rv = (b.vx - o.vx) * nx + (b.vz - o.vz) * nz; o.x = b.x + nx * L; o.z = b.z + nz * L; if (rv > 0) { o.vx += nx * rv * 1.3; o.vz += nz * rv * 1.3; o.vy = Math.max(o.vy, rv * 0.2); } } }
      stepBall(o, WORLD_ENV, DT, 0.65, 0.6);
    }
    if (this.game && (this.phase === 'jogo' || this.phase === 'fim')) {
      const end = this.game.tick(), g = this.game;
      for (const p of g.ps) if (this.pl.includes(p) && !p.alive && p.body.arena && g.t > p.outT + 1.6 && this.phase === 'jogo') this.seat(p);
      if (this.phase === 'jogo') for (const p of g.ps) if (!p.on && !p.bot && p.alive && now - p.offAt > 8000) g.out(p, 'saiu');
      if (end && this.phase === 'jogo') this.endGame();
    }
    this.machine(now);
    if (this.tickN % 2 === 0) this.snap();
  }
  machine(now) {
    const hs = this.humans(); if (!hs.length) { this.emptyAt ||= now; if (this.phase !== 'gira' && this.phase !== 'fim') return; }
    const f = this.phase, skip = hs.length && hs.every((p) => p.ready);
    if (f === 'aposta') for (const p of this.pl) if (p.bot && p.bs.betAt && now > p.bs.betAt) { p.bs.betAt = 0; const m = p.prof.money, a = Math.random() < 0.08 ? m : Math.min(m, 10 * (1 + ri(8))); if (a > 0) { const me = this.pending.sides.findIndex((s) => s.ps.includes(p)); p.bet = { on: me >= 0 ? me : ri(this.pending.sides.length), amt: a }; this.betEv(p); } }
    if (f === 'roleta') for (const p of this.pl) if (p.bot && p.bs.betAt && now > p.bs.betAt && p.rb) { p.bs.betAt = 0; const a = Math.min(p.prof.money, 10 * (1 + ri(10))), k = pick(['v', 'p', 'v', 'p', 'z']); if (a > 0) { p.rb[k] = k === 'z' ? Math.min(10, a) : a; this.all({ t: 'rb', i: p.idx, rb: p.rb }); } }
    if ((f === 'livre' && (now > this.until || skip))) return this.startBets();
    if (f === 'aposta' && (now > this.until || (skip && this.pl.every((p) => !p.bot || !p.bs.betAt || (p.bs.betAt = Math.min(p.bs.betAt, now + 300)) < 0)))) return this.startGame();
    if (f === 'fim' && now > this.until) return this.endFim();
    if (f === 'roleta' && (now > this.until || skip)) return this.spin();
    if (f === 'gira' && now > this.until) return this.endRoulette();
    if (f === 'fimroleta' && now > this.until) return this.goFree();
  }
  betEv(p) { this.all({ t: 'bet', i: p.idx, on: p.bet?.on ?? -1, a: p.bet?.amt || 0 }); }
  botWorld(p) {
    const s = p.bs, b = p.body, i = p.inp; if ((s.t = (s.t || 0) - 1) > 0) return; s.t = 4; i.b = 0;
    if (this.phase !== 'livre' && this.phase !== 'espera') { if (Math.random() < 0.01) this.ev(['em', p.idx, pick(['acenar', 'rir', 'danca1'])]); return; }
    if (!s.w || this.now > s.wt || Math.hypot(s.w.x - b.x, s.w.z - b.z) < 1.2) { if (s.w && this.now < s.wt && !s.p) { s.p = this.now + 1500 + ri(3500); if (Math.random() < 0.3) this.ev(['em', p.idx, pick(['acenar', 'rir', 'danca1'])]); } if (s.p && this.now < s.p) return; s.p = 0; const c = Math.random(); const h = pick(SHOPS); s.w = c < 0.6 ? { x: h.ix, z: h.iz } : { x: (Math.random() - 0.5) * 40, z: (Math.random() - 0.5) * 40 }; s.wt = this.now + 12000; }
    let y = Math.atan2(s.w.x - b.x, s.w.z - b.z); const d0 = Math.hypot(b.x, b.z); if (d0 < 9) { const cross = b.x * Math.cos(y) - b.z * Math.sin(y); if (Math.sin(y) * b.x + Math.cos(y) * b.z < 0 && Math.abs(cross) < 6.5) y += (cross > 0 ? 1 : -1) * 1.0; }
    if (s.lx !== undefined && Math.hypot(b.x - s.lx, b.z - s.lz) < 0.2) { s.k = (s.k || 0) + 1; if (s.k > 3) { s.w = null; s.k = 0; i.b |= BTN.JUMP; } } else s.k = 0; s.lx = b.x; s.lz = b.z;
    i.y = y; i.b |= BTN.F; if (Math.random() < 0.012) i.b |= BTN.ACT;
  }
  snap() {
    const key = this.tickN % 30 === 0, ps = [];
    for (const p of this.pl) {
      const b = p.body, fl = (b.gr ? 1 : 0) | (b.stun > 0 ? 2 : 0) | (b.arena && (!p.alive || p.dead) ? 4 : 0) | (b.arena ? 8 : 0) | (p.inp.b & BTN.JUMP ? 16 : 0) | (p.inp.b & BTN.ALT ? 32 : 0);
      const a = [p.idx, R(b.x * 500), R(b.y * 500), R(b.z * 500), R(b.vx * 100), R(b.vy * 100), R(b.vz * 100), R(b.face * 100) % 628, R(b.yaw * 100) % 628, R((b.pitch || 0) * 100), fl, R(b.stun * 100), b.ep || 0], k = a.join();
      if (key || this.last.get(p.idx) !== k) { this.last.set(p.idx, k); a.push(p.ack); ps.push(a); }
    }
    const o = { t: 's', s: this.now }; if (ps.length) o.p = ps;
    const w = this.wb, wk = [R(w.x * 100), R(w.y * 100), R(w.z * 100), R(w.vx * 100), R(w.vy * 100), R(w.vz * 100)]; if (key || wk.join() !== this.wk) { this.wk = wk.join(); o.w = wk; }
    const g = this.game; if (g) { o.gt = R(g.t * 1000);
      const es = []; for (const e of g.ents.values()) { const a = [e.id, e.type, R(e.x * 100), R(e.y * 100), R(e.z * 100), R(e.vx * 100), R(e.vy * 100), R(e.vz * 100), e.a || 0], k = a.join(); if (key || e.k !== k) { e.k = k; es.push(a); } }
      if (es.length) o.e = es; if (g.gone.length) { o.x = g.gone; g.gone = []; }
      if (g.dirty || key) { g.dirty = false; const { tiles, ...S } = g.S; o.g = { S, sc: g.score }; const hp = {}; if (g.def.hp > 1) { for (const p of g.ps) hp[p.idx] = p.hp; o.g.hp = hp; } }
    }
    if (this.evs.length) { o.ev = this.evs; this.evs = []; }
    this.all(o);
  }

  msg(ws, m) {
    const p = this.pl.find((q) => q.ws === ws); if (!p) return; const q = p.prof;
    switch (m.t) {
      case 'i': { // entradas: [seq, botões, yaw*1000, pitch*1000, rt]
        for (const a of m.a || []) if (Array.isArray(a) && a.length >= 4 && a.every(Number.isFinite) && p.queue.length < 40) p.queue.push({ s: a[0], b: a[1] & 127, y: a[2] / 1000, p: Math.max(-1.5, Math.min(1.5, a[3] / 1000)), rt: a[4] || 0 }); return;
      }
      case 'bet': { if (this.phase !== 'aposta' || !this.pending) return; const on = m.on | 0, S = this.pending.sides; if (on < 0 || on >= S.length) return; const me = S.findIndex((s) => s.ps.includes(p)); if (me >= 0 && me !== on) return this.err(p, 'Estás a jogar: só podes apostar em ti ou na tua equipa.'); const a = Math.max(0, Math.min(q.money, Math.floor(+m.a || 0))); p.bet = a > 0 ? { on, amt: a } : null; this.betEv(p); return this.sendProf(p); }
      case 'rb': { if (this.phase !== 'roleta' || !p.rb || !['v', 'p', 'z'].includes(m.k)) return; const o = p.rb.v + p.rb.p + p.rb.z - p.rb[m.k]; p.rb[m.k] = Math.max(0, Math.min(q.money - o, Math.floor(+m.a || 0))); this.all({ t: 'rb', i: p.idx, rb: p.rb }); return this.sendProf(p); }
      case 'pronto': p.ready = !p.ready; return this.players();
      case 'esc': if (this.game?.L.choose && this.game.ps.includes(p)) this.game.L.choose.call(this.game, p, m.v); return;
      case 'em': if (typeof m.k === 'string' && ITEMS['emote:' + m.k] && (ITEMS['emote:' + m.k].p === 0 || q.items.includes('emote:' + m.k))) this.ev(['em', p.idx, m.k]); return;
      case 'chat': { const s = String(m.m || '').trim().slice(0, 120); if (s && this.now > (p.chatT || 0)) { p.chatT = this.now + 500; this.say(p, s); } return; }
      case 'mesa': if (!p.body.arena) this.seat(p); return;
      case 'comprar': { const it = ITEMS[m.id]; if (!it || it.p === 0 || q.items.includes(m.id)) return; if (this.avail(p) < it.p) return this.err(p, 'Não tens moedas que cheguem.'); q.money -= it.p; q.items.push(m.id); if (it.slot !== 'emote') q.eq[it.slot] = it.k; return this.upd(p, 'compra'); }
      case 'equipar': { const it = ITEMS[m.id]; if (!it || it.slot === 'emote' || (it.p > 0 && !q.items.includes(m.id))) return; if (q.eq[it.slot] === it.k && it.slot !== 'col') delete q.eq[it.slot]; else q.eq[it.slot] = it.k; return this.upd(p, 'veste'); }
      case 'vender': { const it = ITEMS[m.id], i = q.items.indexOf(m.id); if (!it || i < 0) return; q.items.splice(i, 1); if (q.eq[it.slot] === it.k) delete q.eq[it.slot]; q.money += resale(m.id); return this.upd(p, 'moedas'); }
      case 'cortar': { if (!PARTS[m.id] || partState(q.parts, m.id) === 1) return; q.money += sellPrice(m.id, partState(q.parts, m.id)); q.parts[m.id] = [1]; this.mods(p); this.ev(['corte', p.idx]); this.say(null, `${q.name} vendeu: ${PARTS[m.id].n.toLowerCase()}`); return this.upd(p, 'corte'); }
      case 'operar': { if (!PARTS[m.id] || partState(q.parts, m.id) !== 1) return; const c = fixPrice(m.id); if (this.avail(p) < c) return this.err(p, 'A operação custa ' + c + ' moedas.'); q.money -= c; q.parts[m.id] = [2, ri(5)]; q.st.ops++; this.mods(p); return this.upd(p, 'opera'); }
      case 'host': if (p !== this.host) return; return this.hostCmd(p, m);
    }
  }
  upd(p, som) { save(p.prof); this.sendProf(p); this.players(); this.send(p, { t: 'som', s: som }); }
  err(p, m) { this.send(p, { t: 'erro', m }); }
  hostCmd(p, m) {
    const c = this.cfg;
    if (m.c === 'comecar' && this.phase === 'espera') { if (this.pl.filter((q) => q.on).length < 2) return this.err(p, 'Junta pelo menos um amigo ou um bot.'); return this.startBets(); }
    if (m.c === 'saltar' && this.phase === 'livre') return this.startBets();
    if (process.env.TESTE && m.c === 'acabar' && this.game) return this.game.finish(0);
    if (m.c === 'bot+') { this.addBot(); return this.players(); }
    if (m.c === 'bot-') { const b = this.pl.filter((q) => q.bot && !(this.game?.ps.includes(q)) && !(this.pending?.sides.some((s) => s.ps.includes(q)))).pop(); if (b) this.remove(b); else this.err(p, 'Os bots estão a jogar, espera pelo fim da ronda.'); return; }
    if (m.c === 'livre') c.livre = [10, 20, 30, 45, 60, 90].includes(m.v) ? m.v : 30;
    if (m.c === 'roleta') c.roleta = Math.max(1, Math.min(10, m.v | 0)) || 4;
    if (m.c === 'jogo' && GAMES[m.v]) { if (c.off[m.v]) delete c.off[m.v]; else if (Object.keys(c.off).length < GAME_IDS.length - 1) c.off[m.v] = 1; }
    if (m.c === 'proximo') c.next = GAMES[m.v] ? m.v : null;
    if (m.c === 'expulsar') { const q = this.pl.find((x) => x.idx === m.v && !x.bot && x !== p); if (q) { this.send(q, { t: 'fora', m: 'O anfitrião tirou-te da sala.' }); if (q.ws) { q.ws.room = null; this.quit(q.ws); } } }
    this.players();
  }
}
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

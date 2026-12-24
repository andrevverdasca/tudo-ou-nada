// Regras e bots dos tanques, aviões, motas de néon, feiticeiros e assalto ao cofre
import { stepBody, stepBall, rayCols, rayBody, newBody, dirOf, angDiff, clamp, BTN, DT } from '../shared/sim.js';
import { raioM, zonaT, OBUS, passoObus, TETO, RASTO, cruza, discoR, cofreP, COFRE_R } from '../shared/novos.js';
const PI = Math.PI;
export const novos = ({ E, go, act, hop, wander, r2, rnd, ri, pick, dist }) => {
  const alt = (p) => { if (!p.lastAlt) p.inp.b |= BTN.ALT; };
  const preso = (g, p, b, x, z, stop) => { const s = p.bs; if (s.lx !== undefined && Math.hypot(b.x - s.lx, b.z - s.lz) < 0.16) { if (++s.k > 2) { s.dv = g.t + 0.5 + rnd(0.5); s.ds = pick([1.2, -1.2, 2.2]); s.k = 0; } } else s.k = 0; s.lx = b.x; s.lz = b.z; go(p, x, z, stop); if (g.t < (s.dv || 0)) p.inp.y += s.ds; };
  const fere = (g, q, own, n, why) => { if (!q.alive || q.dead) return false; q.hp -= n; g.dirty = true; g.ev('dano', q.idx, own ? own.idx : q.idx, Math.max(0, q.hp)); if (q.hp > 0) return false; if (own && own !== q) own.pts++; if (g.def.kind === 'elim') { if (own && own !== q) g.ev('abate', own.idx, q.idx); g.out(q, why); } return true; };
  return {
    tanques: {
      init() { const n = this.env.caixas.length; this.S.cx = new Array(n).fill(0); this.S.esc = {}; this.S.tb = {}; this.boomT = (x, z, R, except, own) => { this.ev('bum', r2(x), 0.8, r2(z), R); this.partir(x, z, R); if (R > 2) for (const q of this.live()) { const d = Math.hypot(q.body.x - x, q.body.z - z); if (d < R + 0.5 && q !== except) this.leva(q, own, (q.body.x - x) / (d || 1), (q.body.z - z) / (d || 1)); } }; for (const p of this.ps) Object.assign(p, { triplo: 0, rico: 0, minas: 2, mt: 0, tbt: 0, qt: 0 }); this.dirty = true; },
      act(p, b) {
        const t = this.t; if (p.apress && p.minas > 0) { p.minas--; p.mt = t + 11; const m = this.spawn(E.mina, { x: b.x - Math.sin(b.face) * 1.2, y: 0, z: b.z - Math.cos(b.face) * 1.2, r: 0.6, a: p.side * 2, own: p }); this.ev('poemina', p.idx); }
        if (!p.held || p.cd > t) return; let n = 0; for (const e of this.ents.values()) if (e.type === E.obus && e.own === p) n++; if (n >= (p.triplo ? 9 : 4)) return; p.cd = t + 0.5; const L = p.triplo > 0 ? [-0.2, 0, 0.2] : [0]; if (p.triplo > 0) p.triplo--;
        for (const d of L) { const y = p.inp.y + d, sx = Math.sin(y), sz = Math.cos(y); if (rayCols(b.x, OBUS.y, b.z, sx, 0, sz, this.env, 1.5) < 1.45) { this.boomT(b.x + sx, b.z + sz, 1.2, null, p); continue; } this.spawn(E.obus, { x: b.x + sx * 1.5, y: OBUS.y, z: b.z + sz * 1.5, vx: sx * OBUS.v, vz: sz * OBUS.v, r: OBUS.r, own: p, n: p.rico > 0 ? 4 : 1, a: p.side }); } if (p.rico > 0) p.rico--; b.vx -= Math.sin(p.inp.y) * 2.2; b.vz -= Math.cos(p.inp.y) * 2.2; this.ev('disparo', p.idx);
      },
      tick(t) {
        const Z = zonaT(t); for (const p of this.live()) { if (p.minas < 2 && t > p.mt) { p.minas++; p.mt = t + 11; } if (this.S.tb[p.idx] && t > p.tbt) { delete this.S.tb[p.idx]; this.dirty = true; } if (Math.hypot(p.body.x, p.body.z) > Z + 0.3) { p.qt += DT; if (p.qt > 1.5) { p.qt = 0; this.ev('queima', p.idx); fere(this, p, null, 1, 'zona'); } } else p.qt = Math.max(0, p.qt - DT); }
        const OB = []; for (const e of [...this.ents.values()]) {
          if (e.type === E.obus) {
            let morto = false; for (let k = 0; k < 2 && !morto; k++) { const h = passoObus(e, this.env, DT / 2); if (h) { const i = h.idc; if (i !== undefined) { this.partir(h.x, h.z, 0.3); morto = true; } else if (e.n-- <= 0) morto = true; else this.ev('rico', r2(e.x), r2(e.z)); } }
            for (const q of this.live()) { if (morto) break; if (q === e.own && t - e.born < 0.3) continue; if (q.side === e.own.side && q !== e.own) continue; if (Math.hypot(q.body.x - e.x, q.body.z - e.z) < q.body.r + e.r) { morto = true; const v = Math.hypot(e.vx, e.vz); this.leva(q, e.own, e.vx / v, e.vz / v); } }
            if (!morto) for (const m of this.ents.values()) if (m.type === E.mina && Math.hypot(m.x - e.x, m.z - e.z) < 0.8) { morto = true; m.vai = 1; break; }
            if (!morto) for (const o of OB) if (Math.hypot(o.x - e.x, o.z - e.z) < 0.55 && o.own !== e.own) { morto = true; this.fimObus(o); break; }
            if (morto || t - e.born > 5) this.fimObus(e); else OB.push(e);
          } else if (e.type === E.mina) {
            const arm = t - e.born > 1.1; if (arm && !(e.a & 1)) e.a |= 1; if (e.vai || t - e.born > 25 || (arm && this.live().some((q) => (q !== e.own || t - e.born > 2.5) && Math.hypot(q.body.x - e.x, q.body.z - e.z) < 1.55))) { this.del(e); this.boomT(e.x, e.z, 3.1, null, e.own); for (const m of this.ents.values()) if (m.type === E.mina && Math.hypot(m.x - e.x, m.z - e.z) < 3.4) m.vai = 1; }
          } else if (e.type === E.bonus) { const p = this.live().find((q) => Math.hypot(q.body.x - e.x, q.body.z - e.z) < 1.5); if (p) { this.del(e); this.ev('bonus', p.idx, e.a); if (e.a === 0) this.S.esc[p.idx] = 1; else if (e.a === 1) p.triplo = 5; else if (e.a === 2) p.rico = 8; else if (e.a === 3) { this.S.tb[p.idx] = 1; p.tbt = t + 7; } else p.hp = Math.min(4, p.hp + 1); this.dirty = true; } else if (t - e.born > 16) this.del(e); }
        }
      },
      bot(p, b) {
        const s = p.bs, t = this.t, n = this.near(p, this.foes(p)); if (!n) return; const q = n.q.body, Z = zonaT(t + 3);
        for (const e of this.ents.values()) if (e.type === E.obus && (e.own !== p || t - e.born > 0.5)) { const rx = b.x - e.x, rz = b.z - e.z, v = Math.hypot(e.vx, e.vz), ux = e.vx / v, uz = e.vz / v, al = rx * ux + rz * uz, la = rx * uz - rz * ux; if (al > 0 && al < 9 && Math.abs(la) < 1.6 && Math.random() < 0.8) { p.inp.y = Math.atan2(uz * Math.sign(la || 1), -ux * Math.sign(la || 1)); p.inp.b |= BTN.F; return; } }
        const T = n.d / OBUS.v, ax = q.x + q.vx * T * 0.7, az = q.z + q.vz * T * 0.7, dx = ax - b.x, dz = az - b.z, d = Math.hypot(dx, dz) || 1, ve = rayCols(b.x, OBUS.y, b.z, dx / d, 0, dz / d, this.env, d) > d - 1.2;
        if (ve && d < 17) { p.inp.y = Math.atan2(dx, dz) + rnd(-0.13, 0.13); if (t > (s.at || 1)) { p.inp.b |= BTN.ACT; s.at = t + rnd(0.7, 1.7); } if (t > (s.st || 0)) { s.st = t + rnd(0.6, 1.4); s.dir = pick([BTN.L, BTN.R, BTN.F, 0]); } p.inp.b |= Math.hypot(b.x, b.z) > Z - 1 ? 0 : s.dir; if (Math.hypot(b.x, b.z) > Z - 1) go(p, 0, 0); return; }
        if (p.minas && n.d < 7 && Math.random() < 0.03) alt(p); let al = null; for (const e of this.ents.values()) if (e.type === E.bonus && Math.hypot(e.x - b.x, e.z - b.z) < 9) al = e;
        if (Math.hypot(b.x, b.z) > Z - 1.5) preso(this, p, b, 0, 0, 2); else if (al) preso(this, p, b, al.x, al.z, 0.2); else preso(this, p, b, q.x, q.z, 4); if (Math.random() < 0.05) p.inp.b |= BTN.ACT;
      },
    },
    avioes: {
      init() { this.goal = 3 + this.size * (this.sides.length > 2 ? 2 : 3); this.S.mi = {}; this.limpaAv = (p) => { p.mis = 1; p.mrec = 0; }; for (const p of this.ps) this.limpaAv(p); this.nc = 7; },
      act(p, b) {
        const t = this.t; if (p.apress && p.mis > 0 && b.stun <= 0) { let q = null, m = 0.62; for (const o of this.foes(p)) { const dx = o.body.x - b.x, dy = o.body.y - b.y, dz = o.body.z - b.z, d = Math.hypot(dx, dy, dz); if (d > 30) continue; const f = dirOf(p.inp.y, p.inp.p), a = Math.acos(clamp((dx * f[0] + dy * f[1] + dz * f[2]) / (d || 1), -1, 1)); if (a < m) { m = a; q = o; } } p.mis = 0; p.mrec = t + 8; const v = Math.hypot(b.vx, b.vy, b.vz) || 1; this.spawn(E.missil, { x: b.x, y: b.y - 0.2, z: b.z, vx: b.vx / v * 15, vy: b.vy / v * 15, vz: b.vz / v * 15, own: p, q, a: p.side }); this.ev('missil', p.idx, q ? q.idx : -1); }
        if (!p.held) return; const v = Math.hypot(b.vx, b.vy, b.vz) || 1, f = dirOf(p.inp.y, p.inp.p), a = (f[0] * b.vx + f[1] * b.vy + f[2] * b.vz) / v; if (a < 0.72) { const y0 = p.inp.y, p0 = p.inp.p; p.inp = { ...p.inp, y: Math.atan2(b.vx, b.vz), p: Math.asin(clamp(b.vy / v, -1, 1)) }; this.shoot(p, (q) => this.tomba(q, p, 1)); p.inp.y = y0; p.inp.p = p0; } else this.shoot(p, (q) => this.tomba(q, p, 1));
      },
      tick(t) {
        for (const p of this.live()) { const b = p.body; if (!p.mis && t > p.mrec) { p.mis = 1; this.ev('missilpronto', p.idx); } if (b.bateu) { b.bateu = 0; if (b.stun <= 0) { b.stun = 0.3; this.ev('raspa', p.idx); this.tomba(p, p.lastHit && t - p.lht < 4 ? p.lastHit : null, 2); } } }
        const mi = {}; for (const e of [...this.ents.values()]) {
          if (e.type === E.missil) {
            let v = 16.5, ux = e.vx, uy = e.vy, uz = e.vz, l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l; const q = e.q; if (q && q.alive && !q.dead) { mi[q.idx] = 1; const o = q.body; let dx = o.x + o.vx * 0.12 - e.x, dy = o.y + 0.4 - e.y, dz = o.z + o.vz * 0.12 - e.z, d = Math.hypot(dx, dy, dz) || 1; const k = 2.35 * DT; ux += (dx / d - ux) * k * 1.3; uy += (dy / d - uy) * k * 1.3; uz += (dz / d - uz) * k * 1.3; l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; }
            const L = v * DT, h = rayCols(e.x, e.y, e.z, ux, uy, uz, this.env, L + 0.2); e.vx = ux * v; e.vy = uy * v; e.vz = uz * v; e.x += ux * L; e.y += uy * L; e.z += uz * L; let fim = h < L + 0.2 || e.y < 0.2 || e.y > TETO + 1 || Math.hypot(e.x, e.z) > this.env.R || t - e.born > 3.4; for (const o of this.foes(e.own)) if (Math.hypot(o.body.x - e.x, o.body.y + 0.4 - e.y, o.body.z - e.z) < 1.35) { this.tomba(o, e.own, 5); if (o.alive && !o.dead) o.body.stun = Math.max(o.body.stun, 0.5); fim = true; break; }
            if (fim) { this.del(e); this.ev('bum', r2(e.x), r2(e.y), r2(e.z), 2); }
          } else if (e.type === E.coracao) { e.y += Math.sin(t * 2 + e.id) * 0.004; const p = this.live().find((q) => Math.hypot(q.body.x - e.x, q.body.y + 0.4 - e.y, q.body.z - e.z) < 1.8); if (p) { this.del(e); p.hp = Math.min(10, p.hp + 5); p.mis = 1; this.dirty = true; this.ev('bonus', p.idx, 4); } }
        }
        if (Object.keys(mi).join() !== Object.keys(this.S.mi).join()) { this.S.mi = mi; this.dirty = true; } if (t > this.nc) { this.nc = t + 7; let n = 0; for (const e of this.ents.values()) if (e.type === E.coracao) n++; if (n < 3) { const a = rnd(PI * 2), r = rnd(4, 15); this.spawn(E.coracao, { x: Math.sin(a) * r, y: rnd(3, 11), z: Math.cos(a) * r, r: 0.8 }); } }
      },
      bot(p, b) {
        const s = p.bs, t = this.t, v = Math.hypot(b.vx, b.vy, b.vz) || 1, n = this.near(p, this.foes(p)); let y = Math.atan2(b.vx, b.vz), pi = 0; if (!s.q || !s.q.alive || s.q.dead || t > s.tq) { s.q = n && (Math.random() < 0.6 ? n.q : pick(this.foes(p))); s.tq = t + rnd(3, 7); }
        const fuga = this.S.mi[p.idx]; if (fuga) { s.fy ??= pick([1.6, -1.6]); y += s.fy; pi = Math.sin(t * 3) * 0.7; p.inp.b |= BTN.F; } else { s.fy = undefined; if (s.q) { const o = s.q.body, dx = o.x + o.vx * 0.2 - b.x, dy = o.y - b.y, dz = o.z + o.vz * 0.2 - b.z, d = Math.hypot(dx, dy, dz) || 1, a = Math.acos(clamp((dx * b.vx + dy * b.vy + dz * b.vz) / d / v, -1, 1)); y = Math.atan2(dx, dz) + rnd(-0.05, 0.05); pi = Math.asin(clamp(dy / d, -1, 1)) + rnd(-0.04, 0.04); if (d < 5 && a > 0.6) { y = Math.atan2(b.vx, b.vz) + 0.4; } if (a < 0.16 && d < 20 && Math.random() < 0.5) p.inp.b |= BTN.ACT; if (a < 0.4 && d > 6 && d < 22 && p.mis && Math.random() < 0.12) alt(p); p.inp.b |= d > 13 ? BTN.F : d < 6 ? BTN.B : 0; } }
        for (const of of [0, 0.7, -0.7, 1.4, -1.4]) { const q = Math.atan2(b.vx, b.vz) + of; if (rayCols(b.x, b.y + 0.4, b.z, Math.sin(q), b.vy / v, Math.cos(q), this.env, 8) > 7.5) { if (of) { y = q; p.inp.b &= ~(BTN.F | BTN.ACT); p.inp.b |= BTN.B; } break; } } p.inp.y = y; p.inp.p = clamp(pi, -0.9, 0.9);
      },
    },
    rastos: {
      init() { this.R_ = new Map(); for (const p of this.ps) { this.R_.set(p.idx, []); p.lp = null; } this.nb = 5; this.k = 0; },
      tick(t) {
        const vida = RASTO.vida(t); this.k ^= 1; const lv = this.live(), choque = new Map();
        for (const p of lv) { const b = p.body, L = this.R_.get(p.idx), a = p.lp || { x: b.x, z: b.z }; if (b.bateu) choque.set(p, -1); const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1, fx = b.x + (dx / d) * 0.45, fz = b.z + (dz / d) * 0.45;
          if (b.y < RASTO.h - 0.1) for (const [i, R] of this.R_) { const own = i === p.idx, n = R.length; for (let j = 1; j < n; j++) { const q = R[j], r = R[j - 1]; if (q.c || t - q.t > vida || (own && t - q.t < 0.45)) continue; if (Math.abs(q.x - b.x) > 2.2 || Math.abs(q.z - b.z) > 2.2) continue; if (cruza(a.x, a.z, fx, fz, r, q) >= 0) { choque.set(p, i); break; } } if (choque.has(p)) break; }
          p.lp = { x: b.x, z: b.z }; }
        for (let i = 0; i < lv.length; i++) for (let j = 0; j < i; j++) { const a = lv[i].body, c = lv[j].body; if (Math.hypot(a.x - c.x, a.z - c.z) < 0.8 && Math.abs(a.y - c.y) < 1) { choque.set(lv[i], lv[j].idx); choque.set(lv[j], lv[i].idx); } }
        if (this.k) for (const p of lv) { const b = p.body, L = this.R_.get(p.idx), sa = b.y > 0.35, u = L[L.length - 1]; L.push({ x: b.x, z: b.z, t, c: sa || (u && u.s) ? 1 : 0, s: sa }); while (L.length && t - L[0].t > vida) L.shift(); }
        for (const [p, i] of choque) { const o = this.ps.find((q) => q.idx === i); if (o && o !== p) o.pts++; this.ev('choque', p.idx, i); this.out(p, 'rasto'); }
        for (const e of [...this.ents.values()]) { const p = this.live().find((q) => q.body.y < 1.4 && Math.hypot(q.body.x - e.x, q.body.z - e.z) < 1.25); if (!p) continue; this.del(e); if (e.a === 5) { p.body.en = 1; this.ev('energia', p.idx); } else { for (const L of this.R_.values()) L.length = 0; this.ev('apaga', p.idx); } }
        if (t > this.nb) { this.nb = t + rnd(4, 7); if (this.ents.size < 3) { const a = rnd(PI * 2), r = rnd(2, raioM(t) - 3); this.spawn(E.bonus, { x: Math.sin(a) * r, y: 0.8, z: Math.cos(a) * r, r: 0.6, a: t > 14 && Math.random() < 0.3 ? 6 : 5 }); } }
      },
      bot(p, b) {
        const t = this.t, vida = RASTO.vida(t), h = Math.atan2(b.vx, b.vz), n = this.near(p, this.foes(p)); let best = -1e9, by = h, fr = 0; const s = p.bs; s.r ??= rnd(0.5, 1.3);
        const livre = (y) => { const L = 13, sx = Math.sin(y), sz = Math.cos(y), qx = b.x + sx * L, qz = b.z + sz * L; let m = 1; for (const c of this.env.cols) { const ox = c.x - b.x, oz = c.z - b.z, al = ox * sx + oz * sz, la = Math.abs(ox * sz - oz * sx), q = c.r + 0.75; if (al > 0 && la < q) m = Math.min(m, Math.max(0, al - Math.sqrt(q * q - la * la)) / L); } const B = b.x * sx + b.z * sz, C = b.x * b.x + b.z * b.z - (raioM(t + 1) - 1) ** 2, D = B * B - C; if (D > 0) m = Math.min(m, (-B + Math.sqrt(D)) / L); for (const [i, R] of this.R_) for (let j = 2; j < R.length; j += 2) { const q = R[j]; if (q.c || t - q.t > vida - 0.8 || (i === p.idx && t - q.t < 0.6)) continue; const k = cruza(b.x, b.z, qx, qz, R[j - 2], q); if (k >= 0 && k < m) m = k; } for (const o of this.foes(p)) { const v = 0.55, x = o.body.x + o.body.vx * v, z = o.body.z + o.body.vz * v, k = cruza(b.x, b.z, qx, qz, o.body, { x, z }); if (k >= 0 && k < m) m = k; } return m * L; };
        for (const of of [0, 0.35, -0.35, 0.8, -0.8, 1.35, -1.35, 2.1, -2.1]) { const l = livre(h + of); if (!of) fr = l; const l2 = Math.min(l, livre(h + of * 0.6 + 0.09) + 0.6, livre(h + of * 0.6 - 0.09) + 0.6); let v = Math.min(l2, 11) - Math.abs(of) * 0.9 + rnd(0.9); if (n && n.d < 16) { const o = n.q.body, a = Math.atan2(o.x + o.vx * 0.9 - b.x, o.z + o.vz * 0.9 - b.z); v += Math.cos(a - h - of) * 1.3 * s.r; } if (v > best) { best = v; by = h + of; } }
        p.inp.y = by; if (fr < 2.1 && best < 3.4 && b.en >= RASTO.salta && b.gr) hop(p); if (fr > 9 && n && n.d < 9 && b.en > 0.5 && Math.random() < 0.6) p.inp.b |= BTN.F; else if (best < 3) p.inp.b |= BTN.B;
      },
    },
    magos: {
      init() { this.S.ct = {}; this.S.gl = {}; for (const p of this.ps) { this.S.ct[p.idx] = ri(5); p.glt = 0; } this.nc = 4; this.qm = []; this.dirty = true; },
      act(p, b) {
        const t = this.t; if (p.apress && this.S.ct[p.idx] !== undefined) this.feitico(p, b, this.S.ct[p.idx]); if (!p.held || p.cd > t || b.stun > 0) return; p.cd = t + 0.72; b.face = p.inp.y; const d = dirOf(p.inp.y, clamp(p.inp.p, -0.35, 0.35)); this.spawn(E.fogo, { x: b.x + d[0] * 0.8, y: b.y + 1.05, z: b.z + d[2] * 0.8, vx: d[0] * 16, vy: 0, vz: d[2] * 16, r: 0.36, own: p, a: 0 }); this.ev('fogo', p.idx, 0);
      },
      tick(t) {
        for (const p of this.live()) { const b = p.body; if (this.S.gl[p.idx] && t > p.glt) { delete this.S.gl[p.idx]; this.dirty = true; } if (b.y < 0.35 && Math.hypot(b.x, b.z) > discoR(t) - 0.2 && t > (p.lvt || 0) && (b.bounced || b.gr || b.y < 0.1)) { p.lvt = t + 0.45; this.ev('queima', p.idx); fere(this, p, p.lastHit && t - p.lht < 3.5 ? p.lastHit : null, 2, 'lava'); } b.bounced = false; }
        for (const e of [...this.ents.values()]) {
          if (e.type === E.fogo) { const L = 1; let h = null, v = Math.hypot(e.vx, e.vz) || 1; if (rayCols(e.x, e.y, e.z, e.vx / v, 0, e.vz / v, this.env, v * DT + 0.1) < v * DT + 0.1) h = 1; e.x += e.vx * DT; e.z += e.vz * DT; for (const q of this.live()) { if (q.side === e.own.side) continue; const o = q.body; if (Math.hypot(o.x - e.x, o.z - e.z) < o.r + e.r + 0.08 && e.y > o.y - 0.2 && e.y < o.y + o.h + 0.2) { h = q; break; } } if (h || t - e.born > 1.7 || Math.hypot(e.x, e.z) > 20.5) { this.del(e); if (h) this.ev('estoura', r2(e.x), r2(e.y), r2(e.z), e.a); if (h && h.body) { const dx = e.vx / v, dz = e.vz / v; h.lastHit = e.own; h.lht = t; if (e.a) { this.knock(h, dx, dz, 5, 2.5, 1.7); h.glt = t + 1.7; this.S.gl[h.idx] = 1; fere(this, h, e.own, 1, 'magia'); } else { this.knock(h, dx, dz, 8.5 + (8 - h.hp) * 1.15, 4.6, 0.55); fere(this, h, e.own, 1, 'magia'); } this.dirty = true; } } }
          else if (e.type === E.carta) { const p = this.live().find((q) => Math.hypot(q.body.x - e.x, q.body.z - e.z) < 1.3 && Math.abs(q.body.y - 0.8) < 2.2); if (p) { this.del(e); this.S.ct[p.idx] = e.a; this.dirty = true; this.ev('carta', p.idx, e.a); } else if (Math.hypot(e.x, e.z) > discoR(t) - 0.3) this.del(e); }
        }
        for (const m of this.qm) if (!m.f && t >= m.t) { m.f = 1; this.ev('bum', r2(m.x), 0.9, r2(m.z), 4); for (const q of this.live()) { const o = q.body, dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz) || 0.1; if (d > 3.9 || o.y > 5) continue; if (q.side === m.own.side && q !== m.own) continue; q.lastHit = m.own; q.lht = t; this.knock(q, dx / d, dz / d, 15 - d * 1.6, 8, 0.9); fere(this, q, m.own, d < 2 ? 3 : 2, 'magia'); } }
        if (t > this.nc) { this.nc = t + clamp(5 - this.ps.length * 0.3, 2.2, 5); let n = 0; for (const e of this.ents.values()) if (e.type === E.carta) n++; if (n < 2 + this.ps.length / 2) { const a = rnd(PI * 2), r = Math.sqrt(rnd()) * (discoR(t) - 1.5); this.spawn(E.carta, { x: Math.sin(a) * r, y: 1.7, z: Math.cos(a) * r, r: 0.6, a: ri(5) }); } }
      },
      bot(p, b) {
        const s = p.bs, t = this.t, D = discoR(t), n = this.near(p, this.foes(p)), r = Math.hypot(b.x, b.z), c = this.S.ct[p.idx]; if (r > D - 1.6 || b.y < 0.5) { go(p, 0, 0); if (b.y < 0.6 || r > D - 0.5) hop(p); if (r > D - 1) return; }
        for (const e of this.ents.values()) if (e.type === E.fogo && e.own.side !== p.side) { const rx = b.x - e.x, rz = b.z - e.z, v = Math.hypot(e.vx, e.vz), al = (rx * e.vx + rz * e.vz) / v, la = (rx * e.vz - rz * e.vx) / v; if (al > 0 && al < 6 && Math.abs(la) < 1.1 && !s.ig && Math.random() < 0.35) { const k = Math.sign(la || 1); p.inp.y = Math.atan2(e.vz * k, -e.vx * k); p.inp.b |= BTN.F; return; } }
        if (!n) return; const o = n.q.body, T = n.d / 16; const mira = () => { p.inp.y = Math.atan2(o.x + o.vx * T * 0.8 - b.x, o.z + o.vz * T * 0.8 - b.z) + rnd(-0.1, 0.1); p.inp.p = 0; };
        if (c !== undefined && t > (s.ct || 2)) { s.ct = t + 0.5; const usa = c === 0 ? n.d < 12 : c === 1 ? n.d < 13 : c === 2 ? n.d < 4.5 : c === 3 ? p.hp < 6 : Math.hypot(o.x, o.z) < r - 2.5; if (usa) { mira(); if (c === 0) { p.inp.p = Math.atan2(-1.5, n.d); } alt(p); return; } }
        if (t > (s.at || 1.2) && n.d < 15) { mira(); act(p); p.inp.b |= BTN.ACT; s.at = t + rnd(0.75, 1.5); return; } let al = null, ad = 7; for (const e of this.ents.values()) if (e.type === E.carta) { const d = Math.hypot(e.x - b.x, e.z - b.z); if (d < ad) { ad = d; al = e; } } if (al && c === undefined) go(p, al.x, al.z, 0.2); else wander(this, p, Math.max(2, D - 3));
      },
    },
    assalto: {
      init() { this.S.c = {}; this.nx = 0.2; this.gd = null; const n = 3 + this.ps.length; for (let i = 0; i < n; i++) this.L.barra.call(this, 0); this.dirty = true; },
      barra(a, x = 0, y = 2, z = 0, v = 1) { const k = rnd(PI * 2), f = rnd(3.5, 9) * v; return this.spawn(E.ouro, { x, y, z, vx: Math.sin(k) * f, vy: rnd(7, 11) * (v < 1 ? 0.65 : 1), vz: Math.cos(k) * f, r: 0.35, a, ok: this.t + 0.5 }); },
      onKnock(q) { const n = this.S.c[q.idx] || 0; if (!n) return; delete this.S.c[q.idx]; q.noP = this.t + 0.9; const b = q.body, g = q.dia || 0; q.dia = 0; for (let i = 0; i < Math.max(g ? 1 : 0, n - (g ? 1 : 0)) + (g && n > 1 ? 1 : 0) && i < n; i++) this.L.barra.call(this, g && i === 0 ? 1 : 0, b.x, b.y + 1.3, b.z, 0.55); this.dirty = true; this.ev('larga', q.idx); },
      tick(t) {
        const nS = this.sides.length, mx = 3;
        if (t > this.nx) { this.nx = t + clamp(3 - this.ps.length * 0.25, 1, 3); let n = 0; for (const e of this.ents.values()) if (e.type === E.ouro) n++; if (n < 5 + this.ps.length) { this.L.barra.call(this, 0); this.ev('cospe'); } } if (t > 34 && !this.dm) { this.dm = 1; this.L.barra.call(this, 1); this.ev('diamante'); }
        for (const e of [...this.ents.values()]) { if (e.type !== E.ouro) continue; stepBall(e, this.env, DT, 0.35, 2.4); const rr = Math.hypot(e.x, e.z); if (rr < 2.6 && e.y > 1.2 && Math.hypot(e.vx, e.vz) < 0.6) { e.vx = e.x * 2 + rnd(-1, 1); e.vz = e.z * 2 + rnd(-1, 1); e.vy = 3; } if (t < e.ok) continue; for (const p of this.live()) { const b = p.body, w = e.a ? 1 : 1; if (b.stun > 0 || t < p.noP || (this.S.c[p.idx] || 0) >= mx) continue; if (Math.hypot(b.x - e.x, b.z - e.z) < 1.05 && Math.abs(e.y - b.y) < 1.7) { this.del(e); this.S.c[p.idx] = (this.S.c[p.idx] || 0) + w; if (e.a) p.dia = 1; this.dirty = true; this.ev('pega', p.idx, e.a); break; } } }
        for (const p of this.live()) { const b = p.body; let em = -1; for (let s = 0; s < nS; s++) { const c = cofreP(s, nS); if (Math.hypot(b.x - c.x, b.z - c.z) < COFRE_R) em = s; } const n = this.S.c[p.idx] || 0; if (em === p.side && n) { const v = n + (p.dia ? 2 : 0); delete this.S.c[p.idx]; p.dia = 0; this.ev('guarda', p.idx, v); this.add(p, v); p.rb = 0; } else if (em >= 0 && em !== p.side && this.score[em] > 0 && n < mx && b.stun <= 0) { p.rb = (p.rb || 0) + DT; if (p.rb > 0.7) { p.rb = 0; this.score[em]--; this.S.c[p.idx] = n + 1; this.dirty = true; this.ev('rouba', p.idx, em); } } else p.rb = 0; }
        if (t > 9) { if (!this.gd) { const g = newBody(0, 1.6, 0, 0); g.mod = { spd: 1, jmp: 1, acc: 1, kb: 1, push2: 1, push: 1, reach: 1 }; g.r = 0.55; this.gd = this.spawn(E.guarda, { body: g, r: 0.6, y: 1.6 }); this.ev('seguranca'); this.genv = { ...this.env, spd: 6.35, acc: 30, dyn: null }; }
          const e = this.gd, g = e.body; this.genv.t = t; let al = null, md = 1e9; for (const p of this.live()) { const n = this.S.c[p.idx] || 0, d = dist(p.body, g); if (!n && !p.rb) continue; const k = d - n * 3 - (p.rb ? 4 : 0); if (k < md) { md = k; al = p; } } let btn = 0, y = g.face; if (t > (this.gc || 0)) { let x, z; if (al) { x = al.body.x; z = al.body.z; } else { const a = t * 0.5; x = Math.sin(a) * 5; z = Math.cos(a) * 5; } y = Math.atan2(x - g.x, z - g.z); btn = BTN.F; if (e.lx !== undefined && Math.hypot(g.x - e.lx, g.z - e.lz) < 0.05) { if (++e.k > 5) { e.dv = t + 0.7; e.ds = pick([1.3, -1.3]); e.k = 0; btn |= BTN.JUMP; } } else e.k = 0; e.lx = g.x; e.lz = g.z; if (t < (e.dv || 0)) y += e.ds; if (al && dist(al.body, g) < 1.45 && Math.abs(al.body.y - g.y) < 1.6) { this.gc = t + 1.5; const dx = al.body.x - g.x, dz = al.body.z - g.z, d = Math.hypot(dx, dz) || 1; this.ev('algema', al.idx); this.knock(al, dx / d, dz / d, 12, 6, 1.25); } }
          stepBody(g, btn, y, this.genv); e.x = g.x; e.y = g.y; e.z = g.z; e.vx = g.vx; e.vy = 0; e.vz = g.vz; }
      },
      bot(p, b) {
        const s = p.bs, t = this.t, nS = this.sides.length, n = this.S.c[p.idx] || 0, c = cofreP(p.side, nS), g = this.gd?.body; s.q ??= 1 + ri(3); const pv = this.near(p, this.foes(p).filter((q) => this.S.c[q.idx] || q.rb)); if (pv && pv.d < 2.1 && Math.random() < 0.5) { p.inp.y = Math.atan2(pv.q.body.x - b.x, pv.q.body.z - b.z); act(p); return; }
        if (n && g && Math.hypot(g.x - b.x, g.z - b.z) < 3.2 && Math.hypot(b.x - c.x, b.z - c.z) > 4) { preso(this, p, b, b.x * 2 - g.x + (c.x - b.x) * 0.5, b.z * 2 - g.z + (c.z - b.z) * 0.5, 0); return; }
        if (n >= s.q || (n && this.limit - t < 9)) { preso(this, p, b, c.x, c.z, 0.3); if (Math.hypot(b.x - c.x, b.z - c.z) < 1) s.q = 1 + ri(3); return; } let al = null, m = 1e9; for (const e of this.ents.values()) if (e.type === E.ouro && e.y < 1.9) { const d = Math.hypot(e.x - b.x, e.z - b.z) - (e.a ? 6 : 0); if (d < m) { m = d; al = e; } } let ro = -1, rs = 1; this.score.forEach((v, i) => { if (i !== p.side && v > rs) { rs = v; ro = i; } });
        if (ro >= 0 && (p.idx % 3 === 0 || m > 11) && rs > 2) { const k = cofreP(ro, nS); preso(this, p, b, k.x, k.z, 0.5); } else if (al) preso(this, p, b, al.x, al.z, 0.1); else if (pv) preso(this, p, b, pv.q.body.x, pv.q.body.z, 1); else wander(this, p, 9);
      },
    },
  };
};
// ajudas partilhadas, ligadas ao Game
export function juntaNovos(G) {
  Object.assign(G.prototype, {
    leva(q, own, dx, dz) { if (q.slip > this.t) return; if (this.S.esc[q.idx]) { delete this.S.esc[q.idx]; q.slip = this.t + 0.5; this.dirty = true; return this.ev('escudo', q.idx); } q.slip = this.t + 0.7; q.body.vx += dx * 7; q.body.vz += dz * 7; q.hp--; this.dirty = true; this.ev('dano', q.idx, own ? own.idx : q.idx, Math.max(0, q.hp)); if (q.hp <= 0) { const b = q.body; this.ev('bum', r2_(b.x), 1, r2_(b.z), 3); if (own && own !== q) { own.pts++; this.ev('abate', own.idx, q.idx); } this.out(q, 'obus'); } },
    partir(x, z, R) { this.env.caixas.forEach((c, i) => { if (this.S.cx[i] || Math.hypot(c.x - x, c.z - z) > R + 0.75) return; this.S.cx[i] = 1; this.dirty = true; this.ev('caixa', r2_(c.x), r2_(c.z)); if (Math.random() < 0.45) this.spawn(13, { x: c.x, y: 0.75, z: c.z, r: 0.6, a: Math.floor(Math.random() * 5) }); }); },
    fimObus(e) { if (!this.ents.has(e.id)) return; this.del(e); this.ev('puf', r2_(e.x), r2_(e.z)); },
    tomba(q, own, n) { if (q.dead || !q.alive) return; q.hp -= n; if (own && own !== q) { q.lastHit = own; q.lht = this.t; } this.dirty = true; this.ev('dano', q.idx, own ? own.idx : q.idx, Math.max(0, q.hp)); if (q.hp > 0) return; const b = q.body; q.dead = this.t + this.def.respawn; this.limpaAv(q); this.ev('out', q.idx, r2_(b.x), r2_(b.y), r2_(b.z), 'aviao'); this.ev('bum', r2_(b.x), r2_(b.y), r2_(b.z), 2); if (own && own !== q) this.add(own); },
    feitico(p, b, c) { const t = this.t; delete this.S.ct[p.idx]; this.dirty = true; b.face = p.inp.y; this.ev('feitico', p.idx, c, r2_(b.x), r2_(b.z));
      if (c === 0) { const q = clamp(p.inp.p, -1.2, -0.06), d = Math.min(13, (b.y + 1.5 - 0.8) / Math.tan(-q)), x = b.x + Math.sin(p.inp.y) * d, z = b.z + Math.cos(p.inp.y) * d; this.qm.push({ x, z, t: t + 1.15, own: p }); this.ev('meteoro', r2_(x), r2_(z), 1.15); }
      else if (c === 1) { const d = dirOf(p.inp.y, 0); this.spawn(14, { x: b.x + d[0] * 0.8, y: b.y + 1.05, z: b.z + d[2] * 0.8, vx: d[0] * 20, vz: d[2] * 20, r: 0.5, own: p, a: 1 }); }
      else if (c === 2) { for (const q of this.foes(p)) { const dx = q.body.x - b.x, dz = q.body.z - b.z, d = Math.hypot(dx, dz) || 0.1; if (d < 6.5) { q.lastHit = p; q.lht = t; this.knock(q, dx / d, dz / d, 15 - d, 6, 0.8); } } for (const e of this.ents.values()) if (e.type === 14 && e.own !== p && Math.hypot(e.x - b.x, e.z - b.z) < 7) { e.vx *= -1.2; e.vz *= -1.2; e.own = p; e.born = t; } }
      else if (c === 3) { p.hp = Math.min(8, p.hp + 3); }
      else { let q = null, m = 9; for (const o of this.foes(p)) { const a = Math.abs(angDiff(Math.atan2(o.body.x - b.x, o.body.z - b.z), p.inp.y)) + Math.hypot(o.body.x - b.x, o.body.z - b.z) * 0.04; if (a < m) { m = a; q = o; } } if (q) { const A = { x: b.x, y: Math.max(0.9, b.y), z: b.z, yaw: p.inp.y }, C = { x: q.body.x, y: Math.max(0.9, q.body.y), z: q.body.z, yaw: p.inp.y }; this.place(p, C); this.place(q, { ...A, yaw: q.inp.y }); q.lastHit = p; q.lht = t; this.ev('troca', p.idx, q.idx); } }
    },
  });
}
const r2_ = (v) => Math.round(v * 100) / 100;

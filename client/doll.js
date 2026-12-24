import { THREE as V, B, geo as g, mats, shade, textSprite, knitGray, knitBump } from './gfx.js';
import { BODY, bodyR, COS, SHOES, VESTE, TACAO, CHAPEU, ALTO, ALTO0, PEL, METAL, FELT, skinMat, membro, achata } from './cosmetics.js';
import { partState as ps } from '../shared/sim.js';
import { colorOf } from '../shared/items.js';

const RING = 11, SEG = 9, PI = Math.PI;
export const BASE = 0.88; // escala interna para o boneco ficar com 1.75 de altura
const UP = 0.24; // pernas compridas
const REM = [0xd96c5f, 0x6fa8c9, 0xd9b84a, 0x8fae5d, 0xb08ac4]; // tecidos dos remendos
const X = (b, x, y, z, ry = 0, rx = 0, s = 1, c = 0x2a1e2b) => { for (const k of [-1, 1]) b.add(g.box(0.075, 0.014, 0.012), c, x, y, z, rx, ry, k * 0.78, s, s, s); };
let limbMat; const semSombra = (o) => o.traverse((m) => { if (!m.geometry) return; m.geometry.computeBoundingSphere(); if (m.material === mats.glow || m.geometry.boundingSphere.radius < 0.13) m.castShadow = false; }), QA = new V.Quaternion(), QB = new V.Quaternion(), EIXO = new V.Vector3(0, 1, 0);
const v = () => new V.Vector3(), a1 = v(), a2 = v(), a3 = v(), a4 = v(), a5 = v(), a6 = v();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = (t) => t * t * (3 - 2 * t);

export class Doll {
  constructor(look, name, opts = {}) {
    this.root = new V.Group(); this.tilt = new V.Group(); this.hip = new V.Group(); this.torso = new V.Group(); this.root.add(this.tilt); this.tilt.add(this.hip); this.hip.add(this.torso);
    limbMat ??= new V.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, map: knitGray(), bumpMap: knitBump(), bumpScale: 1.5, side: V.DoubleSide });
    const n = RING * SEG * 4, G = new V.BufferGeometry(); this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); this.col = new Float32Array(n * 3); const uv = new Float32Array(n * 2), ix = [];
    for (let l = 0; l < 4; l++) for (let r = 0; r < RING; r++) for (let s = 0; s < SEG; s++) { const i = l * RING * SEG + r * SEG + s; uv[i * 2] = s / (SEG - 1); uv[i * 2 + 1] = (r / (RING - 1)) * 1.3; if (r < RING - 1 && s < SEG - 1) ix.push(i, i + 1, i + SEG, i + 1, i + SEG + 1, i + SEG); }
    G.setAttribute('position', new V.BufferAttribute(this.pos, 3).setUsage(V.DynamicDrawUsage)); G.setAttribute('normal', new V.BufferAttribute(this.nor, 3).setUsage(V.DynamicDrawUsage)); G.setAttribute('uv', new V.BufferAttribute(uv, 2)); G.setAttribute('color', new V.BufferAttribute(this.col, 3)); G.setIndex(ix);
    this.limbs = new V.Mesh(G, limbMat); this.limbs.frustumCulled = false; this.limbs.castShadow = this.limbs.receiveShadow = true; this.root.add(this.limbs);
    this.ends = [0, 1, 2, 3].map(() => { const o = new V.Group(); this.root.add(o); return o; }); // mãoE mãoD péE péD
    this.pt = [0, 1, 2, 3].map(() => ({ p: v(), v: v(), init: false }));
    this.mv = []; this.mg = [null, null, null, null]; this.cano = [null, null]; this.an = { dt: 0, t: 0, run: 0, sp: 0, ph: 0, air: 0, vy: 0, fk: 0 }; this.t = Math.random() * 9; this.ph = 0; this.lean = 0; this.roll = 0; this.fall = 0; this.fallV = 0; this.fallDir = 0; this.sq = 1; this.sqv = 0; this.alt = this.ab = 0; this.eye = [0, 0, 0, 0]; this.mouth = 0; this.act = null; this.em = null; this.wasGr = true; this.lookKey = '';
    this.last = v(); this.vel = v(); this.nameTag = null; if (name) this.setName(name);
    this.setLook(look || {}); this.setScale(1);
  }
  setScale(k) { this.root.scale.setScalar(k * BASE); }
  setName(n, c) { const k = n + (c || ''); if (this.nk === k) return; this.nk = k; if (this.nameTag) { this.root.remove(this.nameTag); this.nameTag.material.map.dispose(); this.nameTag.material.dispose(); } this.nameTag = textSprite(n, { h: 0.27, color: c || '#fff8e8' }); this.nameTag.position.y = 2.5; this.root.add(this.nameTag); }
  setLook({ eq = {}, parts = {} } = {}) {
    const key = JSON.stringify([eq, parts]); if (key === this.lookKey) return; this.lookKey = key; this.eq = eq; this.parts = parts;
    const c0 = colorOf(eq), pel = PEL[eq.pat], c = pel?.c ? pel.c(c0) : c0, cm = pel?.h ? pel.h(c0) : c, km = pel?.m || (METAL.has(c0) ? 'metal' : 'knit'), vt = VESTE[eq.top]; this.mv = []; this.topo = 0; this.alt = TACAO[eq.shoes] || 0; this.ab = vt?.ab || 0; const dk = shade(c, c === 0x34323a ? 1.6 : 0.72), lt = shade(c, 1.22), S = (k) => ps(parts, k), VV = (k) => (parts[k]?.[1] ?? 0);
    for (const o of [...this.torso.children]) { this.torso.remove(o); o.traverse((m) => m.geometry && !m.userData.shared && m.geometry.dispose()); }
    const t = this.torso; t.position.y = -0.7;
    const bodyG = new V.LatheGeometry(BODY.map((p) => new V.Vector2(...p)), 32); bodyG.rotateY(PI); bodyG.computeVertexNormals(); const bm = new V.Mesh(bodyG, skinMat(c0, eq.pat || 'liso')); bm.castShadow = bm.receiveShadow = true; const fat = S('enchimento'); bm.scale.set(1, 1, 1); t.add(bm);
    t.scale.set(fat === 1 ? 0.7 : fat === 2 ? 0.92 : 1, 1, fat === 1 ? 0.62 : fat === 2 ? 1.06 : 1); this.thin = fat;
    const b = new B();
    // costura da frente e remendo no peito
    if (!eq.top && !pel?.s) { b.add(g.heart(0.075, 0.02), 0xe2433b, 0.1, 0.98, 0.232, -0.1, 0.4, 0.1); for (let i = 0; i < 5; i++) b.add(g.box(0.012, 0.03, 0.012), 0xfff1d6, 0, 0.66 + i * 0.055, bodyR(0.66 + i * 0.055) + 0.002); }
    if (fat === 2 && !vt?.t) { X(b, -0.1, 0.8, 0.285, -0.3); X(b, 0.02, 0.76, 0.3); X(b, 0.14, 0.8, 0.27, 0.4); b.add(g.sph(0.13), REM[VV('enchimento')], 0.2, 0.74, 0.12, 0, 0, 0, 1, 1.1, 1, 'knit'); }
    // boca
    this.mouthO = new V.Group(); this.mouthO.position.set(0, 1.335, 0.292); this.mouthO.rotation.x = 0.12; const mo = new B().add(g.sph(0.115), 0x4a1420, 0, 0, 0, 0, 0, 0, 1.35, 1, 0.3).add(g.sph(0.07), 0xe8607a, 0, -0.045, 0.018, 0, 0, 0, 1.2, 0.6, 0.35); mo.add(g.box(0.05, 0.035, 0.02), 0xfff6e2, 0.03, 0.075, 0.03, 0, 0, 0, 1, 1, 1, 'plain'); this.mouthO.add(mo.build({ cast: false })); t.add(this.mouthO);
    this.smile = new B().add(g.tor(0.16, 0.013, 6, 18, 1.9), 0x3a1a26, 0, 1.475, 0.272, 0.16, 0, PI + 0.62).build({ cast: false }); t.add(this.smile); X(b, 0.15, 1.375, 0.265, 0.5, 0, 0.7); X(b, -0.15, 1.375, 0.265, -0.5, 0, 0.7);
    // olhos
    this.eyes = []; for (const s of [1, -1]) {
      const id = s < 0 ? 'olho' : null, st = id ? S(id) : 0; if (st === 1) { X(b, s * 0.135, 1.53, 0.305, s * 0.35, 0, 1.6); continue; }
      const e = new V.Group(); e.position.set(s * 0.135, 1.53, 0.265); e.rotation.y = s * 0.24; const q = new B();
      if (st === 2) { q.add(g.cyl(0.12, 0.12, 0.04, 20), [0x7a4a2a, 0x2f7d6b, 0xe5b23a, 0xb23a48, 0x4c5fa8][VV(id)], 0, 0, 0.05, PI / 2, 0, 0, 1, 1, 1, 'shiny'); for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) q.add(g.cyl(0.018, 0.018, 0.05, 8), 0x1d181c, x * 0.035, y * 0.035, 0.055, PI / 2); q.add(g.box(0.1, 0.012, 0.01), 0xf7efe0, 0, 0, 0.078, 0, 0, 0.78).add(g.box(0.1, 0.012, 0.01), 0xf7efe0, 0, 0, 0.078, 0, 0, -0.78); e.add(q.build({ cast: false })); t.add(e); continue; }
      q.add(g.sph(0.125), 0xfffdf6, 0, 0, 0, 0, 0, 0, 1, 1, 0.72, 'shiny'); e.add(q.build({ cast: false })); const pu = new B().add(g.sph(0.058), 0x17131a, 0, 0, 0, 0, 0, 0, 1, 1, 0.4, 'shiny').add(g.sph(0.017), 0xffffff, 0.02, 0.024, 0.02, 0, 0, 0, 1, 1, 0.5, 'glow').build({ cast: false }); pu.position.z = 0.08; e.add(pu); const lid = new B().add(g.hemi(0.134, 0.5), lt, 0, 0, 0, 0, 0, 0, 1, 1, 0.8, 'knit').build({ cast: false }); lid.rotation.x = -0.75; e.add(lid); this.eyes.push({ pu, lid, s }); t.add(e);
    }
    // nariz
    const nz = S('nariz'); if (nz === 0) b.add(g.sph(0.085), dk, 0, 1.425, 0.365, 0, 0, 0, 1.15, 0.95, 1.1, km); else if (nz === 1) { X(b, 0, 1.43, 0.325, 0, 0, 1.2); } else {
      const k = VV('nariz'); if (k === 0) b.add(g.cone(0.06, 0.34), 0xf08a2c, 0, 1.42, 0.48, PI / 2 + 0.1).add(g.sph(0.03), 0x3f9a48, 0, 1.42, 0.32); else if (k === 1) b.add(g.cyl(0.09, 0.09, 0.04, 18), 0x3d6fd0, 0, 1.43, 0.345, PI / 2 - 0.1, 0, 0, 1, 1, 1, 'shiny').add(g.cyl(0.014, 0.014, 0.05, 6), 0x111111, 0.03, 1.43, 0.35, PI / 2).add(g.cyl(0.014, 0.014, 0.05, 6), 0x111111, -0.03, 1.43, 0.35, PI / 2); else if (k === 2) b.add(g.cyl(0.05, 0.062, 0.13, 14), 0xc99a62, 0, 1.43, 0.38, PI / 2); else if (k === 3) b.add(g.cyl(0.07, 0.07, 0.08, 6), 0x9aa3ab, 0, 1.43, 0.36, PI / 2, 0, 0, 1, 1, 1, 'metal').add(g.cyl(0.035, 0.035, 0.18, 10), 0x7d868e, 0, 1.43, 0.41, PI / 2, 0, 0, 1, 1, 1, 'metal'); else b.add(g.sph(0.1), REM[2], 0.03, 1.41, 0.37, 0, 0, 0, 1.1, 0.8, 1, 'knit'); X(b, 0.1, 1.45, 0.31, 0.35, 0, 0.8); X(b, -0.1, 1.41, 0.31, -0.35, 0, 0.8);
    }
    // orelhas
    this.ears = []; for (const s of [1, -1]) {
      const id = s > 0 ? 'orelhaE' : 'orelhaD', st = S(id); if (st === 1) { X(b, s * 0.31, 1.52, 0, s * PI / 2, 0, 1.4); continue; }
      const e = new V.Group(); e.position.set(s * 0.29, 1.56, -0.02); const q = new B(), k = VV(id);
      if (st === 0) q.add(g.sph(0.15), c, s * 0.12, 0.02, 0, 0, 0, s * -0.2, 1, 1.12, 0.42, km).add(g.sph(0.1), lt, s * 0.125, 0.015, 0.045, 0, 0, s * -0.2, 1, 1.12, 0.3);
      else if (k === 0) q.add(g.sph(0.09), REM[0], s * 0.07, 0.22, 0, 0, 0, s * -0.25, 1, 2.8, 0.5, 'knit').add(g.sph(0.055), 0xf7cdd4, s * 0.075, 0.22, 0.035, 0, 0, s * -0.25, 1, 2.8, 0.35); else if (k === 1) q.add(g.cone(0.13, 0.26, 4), REM[1], s * 0.1, 0.1, 0, 0, 0, s * -0.7, 1, 1, 0.5, 'knit'); else if (k === 2) q.add(g.sph(0.11), 0xb9c2ca, s * 0.2, 0.02, 0, 0, 0, 0, 1.2, 0.85, 0.25, 'metal').add(g.cyl(0.016, 0.016, 0.16, 8), 0xb9c2ca, s * 0.06, 0.01, 0, 0, 0, PI / 2, 1, 1, 1, 'metal'); else if (k === 3) q.add(g.sph(0.1), REM[3], s * 0.09, -0.16, 0, 0, 0, s * 0.25, 1, 2.1, 0.45, 'knit'); else q.add(g.box(0.24, 0.24, 0.04), REM[4], s * 0.13, 0.02, 0, 0, 0, 0.3, 1, 1, 1, 'knit');
      if (st === 2) X(q, s * 0.03, 0, 0.09, s * 0.4, 0, 1); e.add(q.build()); t.add(e); this.ears.push({ e, s, a: 0, v: 0 });
    }
    if (S('braco') === 1) X(b, 0.25, 1.09, 0.03, PI / 2, 0, 1.4);
    // roupa e acessórios
    // chapéu e cabelo: os chapéus abertos (0) pousam no cabelo, os normais (1) sobem se for muito alto, e o que sobra fica achatado por baixo
    const ch = eq.hat ? CHAPEU[eq.hat] ?? 1 : -1, sobe = ch >= 0 && ch < 2 ? ALTO[eq.hair] || (ch ? 0 : ALTO0[eq.hair]) || 0 : 0;
    this.tras = null; for (const sl of ['hat', 'face', 'hair', 'top', 'back']) { const f = eq[sl] && COS[sl + ':' + eq[sl]]; if (!f) continue; const q = new B(); if (sl === 'hat' && sobe) q.at(0, sobe, 0); f(q, c, parts); const o = q.build(); if (sl === 'hair' && ch > 0 && !sobe) achata(o); if (o.userData.mv) this.mv.push(...o.userData.mv); semSombra(o); if (sl === 'hat' || sl === 'hair') this.topo = Math.max(this.topo, new V.Box3().setFromObject(o).max.y); if (sl === 'back') this.tras = o; t.add(o); }
    t.add(b.build({ cast: false }));
    // mãos e pés
    const bw = (n) => { const o = this.ends[n]; for (const m of [...o.children]) { o.remove(m); m.traverse((q) => q.geometry?.dispose()); } return o; };
    for (let h = 0; h < 2; h++) {
      const o = bw(h); this.hasArm = [S('braco') !== 1, true]; if (!this.hasArm[h]) continue; const s = h ? -1 : 1, q = new B(), cc = h === 0 && S('braco') === 2 ? REM[VV('braco')] : cm, kh = cc === cm ? km : 'knit'; q.add(g.sph(0.085), cc, 0, -0.02, 0, 0, 0, 0, 0.8, 1.05, 1, kh);
      for (let f = 0; f < 4; f++) { const id = 'dedo' + (h * 4 + f + 1), st = S(id), th = f === 3, x = 0, z = th ? 0.07 : (f - 1) * -0.052, y = th ? -0.02 : -0.105, rx = th ? -1.0 : (f - 1) * 0.16;
        if (st === 1) { q.add(g.sph(0.026), 0xd9a59a, x, y + 0.03, z * 0.9, 0, 0, 0, 1, 0.5, 1); continue; }
        if (st === 2) { const k = VV(id); if (k === 0) q.add(g.box(0.035, 0.13, 0.035), 0xd8b077, x, y - 0.02, z, rx, 0, 0, 1, 1, 1, 'wood'); else if (k === 1) q.add(g.cyl(0.017, 0.017, 0.13, 8), 0xa9b2ba, x, y - 0.02, z, rx, 0, 0, 1, 1, 1, 'metal').add(g.cyl(0.032, 0.032, 0.02, 6), 0xa9b2ba, x, y - 0.085, z, rx, 0, 0, 1, 1, 1, 'metal'); else q.add(g.cap(0.03, 0.07), REM[k], x, y - 0.01, z, rx + 0.2, 0, 0, 1.15, 1, 1.15, 'knit'); continue; }
        q.add(g.cap(0.027, 0.065), cc, x, y, z, rx, 0, 0, 1, 1, 1, kh); }
      o.add(q.build());
    }
    this.leg = [S('pernaE'), S('pernaD')]; for (let l = 0; l < 2; l++) { const o = bw(2 + l), st = this.leg[l]; this.cano[l] = null; if (st === 1) continue; const q = new B(), k = VV(l ? 'pernaD' : 'pernaE'); if (st === 2 && k < 2) { q.add(g.cyl(0.05, k ? 0.075 : 0.035, 0.13 + this.alt, 12), k ? 0x5e3a1e : 0xc79a5e, 0, -0.03 - this.alt / 2, 0, 0, 0, 0, 1, 1, 1, 'wood'); } else if (eq.shoes && SHOES[eq.shoes]) SHOES[eq.shoes](q, l ? -1 : 1, st === 2 ? REM[k] : cm); else q.add(g.sph(0.1), st === 2 ? REM[k] : cm, 0, -0.03, 0.06, 0, 0, 0, 0.85, 0.62, 1.7, st === 2 ? 'knit' : km).add(g.sph(0.05), dk, 0, -0.045, 0.2, 0, 0, 0, 1, 0.7, 0.6, 'knit'); const u = q.build(); if (u.userData.mv) for (const m of u.userData.mv) if (m.userData.cano) this.cano[l] = m; else this.mv.push(m); semSombra(u); o.add(u); }
    // membros: cada um tem até dois troços (manga ou calça, e pele), cada troço com a sua cor e o seu material
    const pm = pel || METAL.has(c0) || (eq.pat && eq.pat !== 'liso') ? membro(c0, eq.pat || 'liso') : null, MT = [], TR = [], q = new V.Color(), q2 = new V.Color(0x2a1e2b), LN = (SEG - 1) * 6; this.peg = [0, 1].map((l) => this.leg[l] === 2 && VV(l ? 'pernaD' : 'pernaE') < 2);
    for (let l = 0; l < 4; l++) {
      const rem = l === 0 ? S('braco') === 2 : l > 1 && this.leg[l - 2] === 2, cr = l === 0 ? REM[VV('braco')] : [0xc79a5e, 0x5e3a1e, REM[2], REM[3], REM[4]][VV(l === 3 ? 'pernaD' : 'pernaE')], w = vt && (l < 2 ? vt.a : vt.l), mg = (this.mg[l] = w ? { n: Math.max(2, Math.min(RING - 3, Math.round((RING - 2) * w[0]))), f: w[0], k: w[2] || 1.3 } : null);
      const ms = w?.[3] === 'couro' ? FELT.couro : w?.[3] ? membro(w[1], w[3]) : limbMat, mp = !rem && pm ? pm : limbMat, cs = w?.[3] && w[3] !== 'couro' ? 0xffffff : w?.[1], cp = rem ? cr : pm ? 0xffffff : c;
      for (let i = 0; i < RING * SEG; i++) { const r = Math.floor(i / SEG), k = (l * RING * SEG + i) * 3, sl = mg && r <= mg.n; q.set(sl ? cs : cp); const u = rem && !sl && r === (mg ? mg.n + 2 : 1) && i % 2 ? q2 : q; this.col[k] = u.r; this.col[k + 1] = u.g; this.col[k + 2] = u.b; }
      const L0 = l * (RING - 1) * LN, nm = mg ? (mg.n + 1) * LN : 0; if (nm) TR.push([L0, nm, ms]); TR.push([L0 + nm, (RING - 1) * LN - nm, mp]);
    }
    const G = this.limbs.geometry; G.clearGroups(); for (const [a, n, m] of TR) { const u = G.groups[G.groups.length - 1]; let k = MT.indexOf(m); if (k < 0) k = MT.push(m) - 1; if (u && u.materialIndex === k && u.start + u.count === a) u.count += n; else G.addGroup(a, n, k); }
    if (MT.length === 1) { G.clearGroups(); this.limbs.material = MT[0]; } else this.limbs.material = MT;
    this.limbs.geometry.attributes.color.needsUpdate = true; this.oneLeg = this.leg.filter((l) => l === 1).length;
  }
  tube(l, p0, c, p2, r0, r1) {
    const P = this.pos, N = this.nor, mg = this.mg[l]; let o = l * RING * SEG * 3; const T = a4, Sd = a5, U = a6;
    for (let r = 0; r < RING; r++) {
      const t = !mg ? r / (RING - 1) : r <= mg.n ? (r * mg.f) / mg.n : mg.f + ((r - mg.n - 1) * (1 - mg.f)) / (RING - 2 - mg.n), m = 1 - t, x = m * m * p0.x + 2 * m * t * c.x + t * t * p2.x, y = m * m * p0.y + 2 * m * t * c.y + t * t * p2.y, z = m * m * p0.z + 2 * m * t * c.z + t * t * p2.z;
      T.set(m * (c.x - p0.x) + t * (p2.x - c.x), m * (c.y - p0.y) + t * (p2.y - c.y), m * (c.z - p0.z) + t * (p2.z - c.z)).normalize();
      if (r === 0) { if (Math.abs(T.z) < 0.8) Sd.set(0, 0, 1); else Sd.set(1, 0, 0); } Sd.addScaledVector(T, -Sd.dot(T)).normalize(); U.crossVectors(T, Sd); const R = (r0 + (r1 - r0) * t) * (mg && r <= mg.n ? mg.k : 1);
      for (let s = 0; s < SEG; s++) { const a = (s / (SEG - 1)) * PI * 2, cs = Math.cos(a), sn = Math.sin(a), nx = Sd.x * cs + U.x * sn, ny = Sd.y * cs + U.y * sn, nz = Sd.z * cs + U.z * sn; P[o] = x + nx * R; P[o + 1] = y + ny * R; P[o + 2] = z + nz * R; N[o] = nx; N[o + 1] = ny; N[o + 2] = nz; o += 3; }
    }
  }
  hide(l) { this.pos.fill(0, l * RING * SEG * 3, (l + 1) * RING * SEG * 3); }
  play(a, d = 0.35) { this.act = { a, t: 0, d }; }
  emote(k) { this.em = { k, t: 0 }; }
  reset() { for (const q of this.pt) q.init = false; this.last.copy(this.root.position); this.fall = this.fallV = 0; }
  // s: {vx,vz,vy,gr,stun,face,pitch,hold,aim,ball,jet,cheer}
  update(dt, s) {
    dt = Math.min(dt, 0.05); this.t += dt; const t = this.t, sp = Math.hypot(s.vx, s.vz), run = s.sit ? 0 : Math.min(1, sp / 6), one = this.oneLeg, R = this.root; if (s.sit) { s = { ...s, gr: true, stun: 0 }; } if (this.tras) this.tras.visible = !s.sit;
    if ((sp > 1 && !s.sit) || s.stun > 0 || !s.gr) this.em = null;
    if (this.em) { this.em.t += dt; if (this.em.t > (EMD[this.em.k] || 3)) this.em = null; }
    if (this.act) { this.act.t += dt; if (this.act.t > this.act.d) this.act = null; }
    const fy = R.rotation.y, sf = Math.sin(fy), cf = Math.cos(fy), lf = (s.vx * sf + s.vz * cf) / 7, lr = (s.vx * cf - s.vz * sf) / 7; // frente / lado
    // queda (boneco de trapo)
    if (s.stun > 0 && !this.down) { this.down = true; this.fallDir = sp > 0.5 ? Math.atan2(lr, lf) : 0; this.fallV = 9; this.mouth = 1; }
    if (s.stun <= 0.22) this.down = false; const tgt = this.down ? 1.5 : 0; this.fallV += ((tgt - this.fall) * (this.down ? 90 : 130) - this.fallV * 13) * dt; this.fall += this.fallV * dt; const f = Math.max(0, Math.min(1.7, this.fall)), fk = Math.min(1, f / 1.4);
    // passo
    const cad = 3.1 + run * 1.2; this.ph += (s.gr ? sp : 2) * dt * (one ? 1.15 : 1) * (cad / 2.4); const ph = this.ph, air = !s.gr && !s.ball;
    if (s.gr && !this.wasGr) this.sqv -= 5; if (!s.gr && this.wasGr && s.vy > 3) this.sqv += 4; this.wasGr = s.gr; this.sqv += ((1 - this.sq) * 210 - this.sqv * 14) * dt; this.sq = Math.max(0.6, Math.min(1.35, this.sq + this.sqv * dt));
    if (!s.sit) this.lean = damp(this.lean, s.stun > 0 ? 0 : Math.max(-0.35, Math.min(0.42, lf * 0.34)) + (air ? -0.06 : 0), 9, dt); if (!s.sit) this.roll = damp(this.roll, Math.max(-0.3, Math.min(0.3, lr * -0.25)), 9, dt);
    const alt = one === 2 || s.sit ? 0 : this.alt; let hipY = 0.7 + UP + alt, bob = 0, tw = 0, bx = 0; if (s.sit) hipY = 0.02; if (s.sit) { this.lean = damp(this.lean, -0.1 - (s.ac || 0) * 0.1, 8, dt); this.roll = damp(this.roll, (s.st || 0) * 0.16, 7, dt); } else if (one === 2) hipY = 0.13; else if (run > 0.05 && s.gr) { bob = Math.abs(Math.sin(ph)) * 0.075 * run; tw = Math.sin(ph) * 0.2 * run; } if (one === 1) { bob += Math.max(0, Math.sin(ph * 1.3)) * 0.2 * run; bx = (this.leg[0] === 1 ? -1 : 1) * 0.12; }
    const breath = Math.sin(t * 2.2) * 0.012; let em = this.em && EM[this.em.k] ? EM[this.em.k](this.em.t, t) : null;
    this.tilt.position.y = 0; this.hip.position.set(0, hipY * this.sq * (1 - fk * 0.78) + bob + breath + (em?.y || 0), 0);
    this.hip.rotation.set(0, 0, 0); this.hip.rotation.order = 'YXZ'; const fd = this.fallDir;
    this.hip.rotation.x = this.lean * (1 - fk) + f * Math.cos(fd) + (em?.rx || 0); this.hip.rotation.z = (this.roll + bx + Math.sin(ph) * 0.06 * run) * (1 - fk) - f * Math.sin(fd) + (em?.rz || 0); this.hip.rotation.y = tw + (em?.ry || 0);
    this.hip.scale.set(1 + (1 - this.sq) * 0.6, this.sq, 1 + (1 - this.sq) * 0.6);
    if (one === 2) this.hip.rotation.z += Math.sin(t * 9) * 0.12 * run;
    this.hip.updateMatrix(); this.torso.updateMatrix(); a1.copy(R.position); a2.copy(this.last); if (s.sit) for (const q of this.pt) if (q.init) q.p.add(a3.copy(a1).sub(a2)); const jump = a1.distanceToSquared(a2) > 9 * R.scale.x ** 2; this.last.copy(R.position); if (jump) for (const q of this.pt) q.init = false;
    R.updateMatrix(); const M = R.matrix, sc = R.scale.x, inv = this.inv ??= new V.Matrix4(); inv.copy(M).invert(); const HM = this.hm ??= new V.Matrix4(); HM.multiplyMatrices(this.hip.matrix, this.torso.matrix);
    const act = this.act, ak = act ? act.t / act.d : 0;
    for (let i = 0; i < 4; i++) {
      const arm = i < 2, side = i % 2 ? -1 : 1, q = this.pt[i], leg = i - 2; if (arm ? !this.hasArm[i] : this.leg[leg] === 1) { this.hide(i); this.ends[i].visible = false; continue; } this.ends[i].visible = true;
      const anc = arm ? a1.set(side * 0.2, 1.1, 0).applyMatrix4(HM) : a1.set(side * 0.115, 0.6, 0).applyMatrix4(HM), L = arm ? 0.84 : 0.66 + UP, tg = a2; let k = 260, d = 20;
      if (arm) {
        // braços moles: baloiçam ao contrário das pernas
        const sw = Math.sin(ph + (side > 0 ? 0 : PI)); tg.set(side * (0.34 + run * 0.1 + this.ab), 0.46 + run * (0.14 + Math.max(0, sw) * 0.3), sw * 0.42 * run + 0.04); k = 150; d = 13;
        if (air) { tg.set(side * 0.62, 1.35 + Math.sin(t * 16 + side) * 0.16, 0.05); k = 170; }
        if (s.jet) tg.set(side * 0.42, 0.62, 0.1);
        if (s.ball) tg.set(side * 0.68, 1.12 + Math.sin(t * 7 + side) * 0.2, Math.cos(t * 6) * 0.1);
        if (s.sit) { tg.set(side * 0.15, 0.42 + UP * 0 + side * (s.st || 0) * 0.09, 0.44); k = 500; d = 34; } if (s.hold === 'cabeca') { tg.set(side * 0.24, 1.98, 0.08); k = 400; d = 30; } if (s.hold === 'frente') { tg.set(side * 0.17, 1.05, 0.5); k = 420; d = 30; }
        if (s.hold === 'arma') { const pi = s.pitch || 0; tg.set(side > 0 ? 0.1 : -0.12, 1.2 + Math.sin(pi) * 0.5, 0.42 + Math.cos(pi) * 0.16); k = 600; d = 38; } if (s.hold === 'atira' && side < 0) { tg.set(-0.34, 1.62, -0.28); k = 300; d = 26; }
        if (act?.a === 'empurra') { const e = Math.sin(Math.min(1, ak * 1.6) * PI); tg.set(side * 0.16, 1.12, 0.15 + e * 0.75); k = 900; d = 44; } if (act?.a === 'lanca' && side < 0) { const e = ak < 0.45 ? 1 : 0; tg.set(-0.2, e ? 1.75 : 1.0, e ? 0.35 : 0.65); k = 900; d = 40; } if (act?.a === 'puxa') { tg.set(side * 0.1, 0.95, 0.35 - Math.sin(ak * PI) * 0.35); k = 700; d = 40; } if (act?.a === 'chuta') { tg.set(side * 0.6, 1.2, -0.2); k = 300; }
        if (!s.sit) tg.y += UP + alt - (one === 2 ? 0.8 : 0); if (em?.h && !s.sit) { const e = em.h[i]; if (e) { tg.set(e[0], e[1] + (e[1] > 0.3 ? UP : 0) - (one === 2 ? 0.6 : 0), e[2]); k = 320; d = 24; } } if (this.down) { k = 22; d = 3.2; tg.set(side * 0.55, 0.12, 0.3); }
      } else {
        const p = ph + (side > 0 ? PI : 0), st = Math.sin(p), cy = Math.cos(p); if (one) { tg.set(side * 0.05, Math.max(0, Math.sin(ph * 1.3)) * 0.16 * run, 0.04 + lf * 0.05); } else { const w = run * 0.6; tg.set(side * 0.13 + lr * st * w, 0.09 + Math.max(0, cy) * 0.36 * run, st * w * (lf >= -0.05 ? 1 : -1) * (Math.abs(lf) > 0.1 ? 1 : 0.4)); }
        tg.y = Math.max(tg.y, 0.09); if (s.sit) tg.set(side * 0.13, 0.1, 0.62); k = 1500; d = 60; if (air) { tg.set(side * 0.17, 0.22 + (side > 0 ? 0.24 : 0), side > 0 ? 0.28 : -0.34); k = 300; d = 24; } if (s.jet) { tg.set(side * 0.12, 0.05, -0.12 + Math.sin(t * 9 + i) * 0.08); k = 200; d = 18; } if (s.ball) { tg.set(side * 0.16, 0.09 + Math.max(0, Math.sin(ph * 2.2 + (side > 0 ? 0 : PI))) * 0.16, 0.05); k = 900; d = 50; }
        if (act?.a === 'chuta' && side < 0) { tg.set(-0.08, 0.35 + ak * 0.25, -0.35 + Math.min(1, ak * 2.2) * 1.05); k = 1500; } if (em?.f) { const e = em.f[leg]; if (e) { tg.set(e[0], e[1], e[2]); k = 500; d = 32; } } if (this.down) { k = 34; d = 4; tg.set(side * 0.2, 0.12, -0.2); } tg.y += alt;
      }
      tg.applyMatrix4(M); if (!q.init) { q.p.copy(tg); q.v.set(0, 0, 0); q.init = true; }
      const n = dt > 0.022 ? 2 : 1, h = dt / n; for (let z = 0; z < n; z++) { q.v.x += ((tg.x - q.p.x) * k - q.v.x * d) * h; q.v.y += ((tg.y - q.p.y) * k - q.v.y * d - (arm && k < 200 ? 9 * sc : 0)) * h; q.v.z += ((tg.z - q.p.z) * k - q.v.z * d) * h; q.p.addScaledVector(q.v, h); }
      const e = a3.copy(q.p).applyMatrix4(inv); let dx = e.x - anc.x, dy = e.y - anc.y, dz = e.z - anc.z, D = Math.hypot(dx, dy, dz); if (D > L * 1.12) { const m = (L * 1.12) / D; e.set(anc.x + dx * m, anc.y + dy * m, anc.z + dz * m); q.p.copy(e).applyMatrix4(M); D = L * 1.12; } if (e.y < 0.08 + (arm ? 0 : alt) && s.gr && !s.sit) e.y = 0.08 + (arm ? 0 : alt);
      let fx = 0; if (!arm) { fx = (air ? 0.5 : Math.max(-0.5, Math.min(0.7, -e.z * 0.5 + (e.y - 0.09 - alt) * 1.6))) * (this.down ? 0 : 1); if (s.gr && fx > 0 && !s.sit && em?.pe === undefined) e.y = Math.max(e.y, 0.07 + alt * Math.cos(fx) + Math.sin(fx) * 0.23); }
      const sl = Math.sqrt(Math.max(0, L * L - D * D)) * 0.62, c = this.tc ??= v(); c.set((anc.x + e.x) / 2, (anc.y + e.y) / 2, (anc.z + e.z) / 2); if (arm) { c.x += side * sl * 0.55; c.z -= sl * 0.55; c.y -= sl * 0.35 + 0.03; } else if (!this.peg[leg]) { const kj = this.cano[leg] ? 0.68 : 1; c.z += sl * 0.95 * kj + 0.02; c.x += side * sl * 0.12; }
      this.tube(i, anc, c, e, arm ? 0.058 : this.peg[leg] ? 0.055 : 0.074, arm ? 0.044 : this.peg[leg] ? 0.042 : 0.056);
      const o = this.ends[i]; o.position.copy(e); if (arm) { a5.set(e.x - c.x, e.y - c.y, e.z - c.z).normalize(); o.quaternion.setFromUnitVectors(a6.set(0, -1, 0), a5); } else { o.rotation.set(em?.pe ?? fx, side * 0.14, 0); const cn = this.cano[leg]; if (cn) { a5.set(0.1024 * anc.x + 0.4352 * c.x - 0.5376 * e.x, 0.1024 * anc.y + 0.4352 * c.y - 0.5376 * e.y, 0.1024 * anc.z + 0.4352 * c.z - 0.5376 * e.z).normalize(); cn.quaternion.copy(QA.copy(o.quaternion).invert()).multiply(QB.setFromUnitVectors(EIXO, a5)); } }
    }
    this.limbs.geometry.attributes.position.needsUpdate = true; this.limbs.geometry.attributes.normal.needsUpdate = true;
    // cara
    const E = this.eye, ax = -lr * 0.5 + Math.sin(t * 0.7) * 0.2, ay = (s.pitch || 0) * 0.6 + Math.sin(t * 1.1) * 0.12 - s.vy * 0.03; E[2] += ((ax - E[0]) * 160 - E[2] * 9) * dt; E[3] += ((ay - E[1]) * 160 - E[3] * 9) * dt; E[0] += E[2] * dt; E[1] += E[3] * dt; const el = Math.hypot(E[0], E[1]); if (el > 1) { E[0] /= el; E[1] /= el; E[2] *= -0.4; E[3] *= -0.4; }
    const bl = Math.sin(t * 0.9 + this.t * 0.01) > 0.985 || em?.blink; for (const e of this.eyes) { e.pu.position.x = E[0] * 0.05 + (this.down ? Math.sin(t * 22 + e.s) * 0.045 : 0); e.pu.position.y = E[1] * 0.05 + (this.down ? Math.cos(t * 22 + e.s) * 0.045 : 0); e.lid.rotation.x = damp(e.lid.rotation.x, bl ? 0.75 : s.cheer ? -1.25 : -0.8 + (em?.lid || 0), 26, dt); }
    this.mouth = damp(this.mouth, Math.max(em?.m || 0, this.down ? 0.95 : 0, act ? 0.5 : 0, air ? 0.45 : 0, s.cheer ? 0.6 + Math.sin(t * 13) * 0.3 : 0, run * 0.22), 12, dt); this.mouthO.visible = this.mouth > 0.08; this.mouthO.scale.y = Math.max(0.05, this.mouth); this.smile.visible = !this.mouthO.visible;
    for (const e of this.ears) { const tg = -Math.min(0.9, run * 0.5) + (air ? Math.max(-0.6, Math.min(0.9, -s.vy * 0.07)) : 0); e.v += ((tg - e.a) * 120 - e.v * 8) * dt; e.a += e.v * dt; e.e.rotation.z = e.s * -e.a * -0.8; e.e.rotation.y = e.s * (run * 0.5 + Math.sin(ph * 2) * 0.12 * run); }
    if (this.mv.length) { const A = this.an; A.dt = dt; A.t = t; A.run = run; A.sp = sp; A.ph = ph; A.air = air ? 1 : 0; A.vy = s.vy || 0; A.fk = fk; for (const m of this.mv) m.userData.a(m, t, A); }
    if (this.nameTag) this.nameTag.position.y = Math.max(2.52, this.topo + 0.44) - fk * 1.4 - (one === 2 ? 0.8 : 0) + alt;
  }
  hand(out) { return out.copy(this.ends[1].position); }
  free() { this.root.parent?.remove(this.root); this.root.traverse((m) => { if (m.geometry && m.parent) m.geometry.dispose?.(); }); if (this.nameTag) { this.nameTag.material.map.dispose(); this.nameTag.material.dispose(); } }
}
const S = Math.sin, C = Math.cos;
export const EMD = { acenar: 2, rir: 2.2, danca1: 3, chorar: 3, danca2: 5, danca3: 5, roda: 2.2, vira: 6, flexoes: 5, minhoca: 4, vitoria: 9, implorar: 5, galinha: 5, morto: 6, moinho: 4, aranha: 6, pino: 5, seis7: 6 };
const EM = {
  acenar: (e) => ({ h: [null, [-0.42 - S(e * 14) * 0.18, 1.78, 0.12]], m: 0.5 }),
  rir: (e) => ({ rx: -0.18 + S(e * 22) * 0.06, y: Math.abs(S(e * 11)) * 0.05, h: [[0.12, 0.9, 0.36], [-0.12, 0.9, 0.36]], m: 0.7 + S(e * 22) * 0.3, blink: 1 }),
  danca1: (e) => { const k = Math.abs(S(e * 8)); return { h: [[0.05 + k * 0.28, 1.25, 0.42], [-0.05 - k * 0.28, 1.25, 0.42]], rz: S(e * 4) * 0.14, y: k * 0.04, m: 0.4 }; },
  chorar: (e) => ({ rx: 0.3, h: [[0.14, 1.52, 0.36], [-0.14, 1.52, 0.36]], y: -Math.abs(S(e * 12)) * 0.05, rz: S(e * 9) * 0.1, m: 0.9, blink: 1, f: [[0.13, 0.09 + Math.max(0, S(e * 14)) * 0.2, 0.05], [-0.13, 0.09 + Math.max(0, -S(e * 14)) * 0.2, 0.05]] }),
  // as mãos sobem e descem à vez, palmas para cima, como quem pesa dois números
  seis7: (e) => { const k = S(e * 8.5); return { h: [[0.4, 1.12 + k * 0.3, 0.46], [-0.4, 1.12 - k * 0.3, 0.46]], rz: k * 0.09, ry: S(e * 1.7) * 0.18, y: Math.abs(k) * 0.05, m: 0.35 + Math.abs(k) * 0.4, lid: -0.3 }; },
  danca2: (e) => { const q = Math.floor(e * 3) % 4; return { h: [[0.5, q % 2 ? 1.5 : 0.75, 0.3], [-0.5, q % 2 ? 0.75 : 1.5, 0.3]], ry: (q - 1.5) * 0.35, rz: q < 2 ? 0.1 : -0.1, lid: -0.3 }; },
  danca3: (e) => { const k = e * 9; return { ry: S(k / 2) * 0.35, y: Math.abs(S(k)) * 0.1, h: [[0.35, 1.0 + S(k) * 0.25, 0.32], [-0.35, 1.0 - S(k) * 0.25, 0.32]], f: [[0.15, 0.09 + Math.max(0, S(k)) * 0.3, 0.2 * S(k)], [-0.15, 0.09 + Math.max(0, -S(k)) * 0.3, -0.2 * S(k)]], m: 0.5 }; },
  roda: (e) => ({ ry: e * 13, h: [[0.65, 1.15, 0], [-0.65, 1.15, 0]], y: 0.05, m: 0.8 }),
  vira: (e) => { const k = e * 7; return { ry: e * 2.4, y: Math.abs(S(k)) * 0.13, h: [[0.35, 1.85 + S(k * 2) * 0.05, 0.1], [-0.35, 1.85 - S(k * 2) * 0.05, 0.1]], f: [[0.12, 0.09 + Math.max(0, S(k)) * 0.35, Math.max(0, S(k)) * 0.35], [-0.12, 0.09 + Math.max(0, -S(k)) * 0.35, Math.max(0, -S(k)) * 0.35]], m: 0.6 }; },
  flexoes: (e) => { const k = (S(e * 5) + 1) / 2; return { rx: 1.42, y: -0.74 + k * 0.26, h: [[0.3, 0.1, 0.62], [-0.3, 0.1, 0.62]], f: [[0.1, 0.1, -0.6], [-0.1, 0.1, -0.6]], m: k * 0.5 }; },
  minhoca: (e) => ({ rx: 1.45 + S(e * 7) * 0.35, y: -0.72 + Math.max(0, S(e * 7)) * 0.2, h: [[0.3, 0.1, 0.4], [-0.3, 0.1, 0.4]], f: [[0.1, 0.1 + Math.max(0, S(e * 7 + 2)) * 0.6, -0.6], [-0.1, 0.1 + Math.max(0, S(e * 7 + 2)) * 0.6, -0.6]], m: 0.4 }),
  vitoria: (e) => { const k = e * 8; return { y: Math.abs(S(k)) * 0.28, ry: S(e * 2) * 0.5, h: [[0.35 + S(k) * 0.12, 1.9, 0], [-0.35 + S(k) * 0.12, 1.9, 0]], m: 0.9 }; },
  // de joelhos, mãos juntas, a pedir mais uma ficha
  implorar: (e) => { const k = S(e * 9); return { y: -0.52 + Math.abs(S(e * 4.5)) * 0.04, rx: 0.1 + k * 0.05, h: [[0.05, 0.62 + k * 0.07, 0.42], [-0.05, 0.62 + k * 0.07, 0.42]], f: [[0.15, 0.1, -0.42], [-0.15, 0.1, -0.42]], pe: 1.35, m: 0.45 + k * 0.4, lid: 0.25 }; },
  galinha: (e) => { const k = Math.abs(S(e * 9)), p = Math.floor(e * 1.6) % 2; return { y: -0.17 + k * 0.05, rx: 0.3 + (e % 1.25 > 0.95 ? 0.45 : 0), ry: p ? 0.45 : -0.45, h: [[0.34 + k * 0.24, 0.72 + k * 0.3, -0.05], [-0.34 - k * 0.24, 0.72 + k * 0.3, -0.05]], f: [[0.24, 0.09 + (p ? k * 0.22 : 0), 0.08], [-0.24, 0.09 + (p ? 0 : k * 0.22), 0.08]], m: k * 0.8 }; },
  morto: (e) => { const c = Math.min(1, e / 0.35), q = c * c, x = e > 3.1 && e < 3.6 ? Math.abs(S(e * 25)) : 0; return { rx: -1.5 * q, y: -0.7 * q, h: [[0.75, 0.06, -0.55], [-0.75, 0.06, -0.55]], f: [[0.3, 0.12 + x * 0.45, 0.7], [-0.3, 0.12, 0.7]], pe: -1.1 * q, blink: 1, m: 0.75 }; },
  moinho: (e) => { const k = e * 11, c = Math.min(1, e / 0.3) * Math.min(1, (4 - e) / 0.35); return { rx: -1.35 * c, ry: k * c, y: -0.62 * c, h: [[0.6, 0.08, -0.35], [-0.6, 0.08, -0.35]].map(([x, y, z]) => gira(x, y, z, k * c)), f: [[0.62, 0.55 + S(k * 0.5) * 0.3, 0.62], [-0.62, 0.55 - S(k * 0.5) * 0.3, 0.62]].map(([x, y, z]) => gira(x, y, z, k * c)), pe: 0, m: 0.7 }; },
  // ponte ao contrário, a andar como uma aranha
  aranha: (e) => { const k = e * 10, c = Math.min(1, e / 0.4), a = Math.max(0, S(k)) * 0.16, b = Math.max(0, -S(k)) * 0.16; return { rx: -1.75 * c, y: -0.36 * c, rz: S(k) * 0.07, ry: S(e * 1.4) * 0.5, h: [[0.36, 0.08 + a, -0.62 + S(k) * 0.1], [-0.36, 0.08 + b, -0.62 - S(k) * 0.1]], f: [[0.26, 0.09 + b, 0.42 - S(k) * 0.1], [-0.26, 0.09 + a, 0.42 + S(k) * 0.1]], pe: 0, m: 0.9, lid: -0.4 }; },
  pino: (e) => { const c = Math.min(1, e / 0.45) * Math.min(1, (5 - e) / 0.4), q = c * c * (3 - 2 * c), k = S(e * 6); return { rx: PI * q, y: 0.3 * q, rz: S(e * 3) * 0.07 * q, h: [[0.3, q > 0.4 ? 0.07 + Math.max(0, k) * 0.1 : 0.5, 0.1 * q], [-0.3, q > 0.4 ? 0.07 + Math.max(0, -k) * 0.1 : 0.5, 0.1 * q]], f: q > 0.4 ? [[0.16, 2.0, k * 0.4], [-0.16, 2.0, -k * 0.4]] : null, pe: q > 0.4 ? 2.6 : 0, m: 0.5 }; },
};
const gira = (x, y, z, a) => [x * C(a) + z * S(a), y, z * C(a) - x * S(a)];

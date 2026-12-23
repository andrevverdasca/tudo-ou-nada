import { THREE as V, B, geo as g, textSprite } from './gfx.js';
import { TABLE_H, SEAT_R } from '../shared/world.js';
import { play } from './audio.js';
// Fichas de póquer atiradas para a mesa e o robô voador que as recolhe, guarda na barriga de vidro e paga no fim.
const PI = Math.PI, DEN = [[500, 0x8f5be0], [100, 0x2a2530], [50, 0x2f6fd0], [10, 0xd9362b], [1, 0xf3ead6]], RAD = 0.15, TH = 0.05, MAX = 190;
const O = new V.Object3D(), a = new V.Vector3(), b = new V.Vector3(), ez = (t) => t * t * (3 - 2 * t);
const chipG = (c) => { const q = new B(), s = c === 0xf3ead6 ? 0x3f9a48 : 0xfff6e2; q.add(g.cyl(RAD, RAD, TH, 26), c, 0, 0, 0, 0, 0, 0, 1, 1, 1, 'plain').add(g.cyl(RAD * 0.62, RAD * 0.62, TH + 0.006, 22), s, 0, 0, 0, 0, 0, 0, 1, 1, 1, 'plain').add(g.cyl(RAD * 0.5, RAD * 0.5, TH + 0.01, 22), c, 0, 0, 0, 0, 0, 0, 1, 1, 1, 'plain'); for (let i = 0; i < 6; i++) { const t = (i / 6) * PI * 2; q.add(g.box(0.055, TH + 0.004, 0.04), s, Math.sin(t) * (RAD - 0.017), 0, Math.cos(t) * (RAD - 0.017), 0, t, 0, 1, 1, 1, 'plain'); } return q.build().children[0]; };
const split = (n) => { const o = []; for (let i = 0; i < 5 && o.length < 16; i++) { while (n >= DEN[i][0] && o.length < 16) { o.push(i); n -= DEN[i][0]; } } return o; };

export class Fichas {
  constructor(scene, fx) {
    this.fx = fx; this.scene = scene; this.im = DEN.map(([, c]) => { const m = chipG(c), im = new V.InstancedMesh(m.geometry, m.material, MAX); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; scene.add(im); return im; });
    this.c = []; this.st = 'fora'; this.t = 0; this.total = 0; this.ang = 0; this.p = new V.Vector3(0, 14, 0); this.v = new V.Vector3(); this.tg = new V.Vector3(0, 14, 0); this.robot = this.build(); scene.add(this.robot); this.robot.visible = false;
  }
  build() {
    const r = new V.Group(), q = new B(), M = 0xe85a2a, C = 0xfff1d6;
    // cinta metálica, base, braços e olho
    q.add(g.tor(0.72, 0.09, 12, 40), M, 0, 0, 0, PI / 2, 0, 0, 1, 1, 1, 'shiny').add(g.cyl(0.74, 0.5, 0.3, 32), C, 0, -0.62, 0, 0, 0, 0, 1, 1, 1, 'shiny').add(g.cyl(0.3, 0.42, 0.26, 24), 0x4a4654, 0, -0.86, 0, 0, 0, 0, 1, 1, 1, 'metal').add(g.tor(0.3, 0.05, 8, 24), M, 0, -0.98, 0, PI / 2, 0, 0, 1, 1, 1, 'shiny').add(g.cyl(0.46, 0.7, 0.2, 32), C, 0, 0.72, 0, 0, 0, 0, 1, 1, 1, 'shiny').add(g.cyl(0.05, 0.05, 0.34, 10), 0x4a4654, 0, 0.98, 0, 0, 0, 0, 1, 1, 1, 'metal');
    for (let i = 0; i < 4; i++) { const t = i * PI / 2 + PI / 4; q.add(g.cyl(0.035, 0.035, 1.3, 8), M, Math.sin(t) * 0.72, 0.03, Math.cos(t) * 0.72, 0, 0, 0, 1, 1, 1, 'shiny'); }
    for (const s of [-1, 1]) q.add(g.cyl(0.05, 0.05, 0.42, 10), 0x4a4654, s * 0.92, -0.18, 0.05, 0, 0, s * 0.9, 1, 1, 1, 'metal').add(g.sph(0.09), M, s * 1.08, -0.32, 0.06, 0, 0, 0, 1, 1, 1, 'shiny').add(g.cone(0.06, 0.2), C, s * 1.04, -0.46, 0.12, PI, 0, 0.3, 1, 1, 1, 'shiny').add(g.cone(0.06, 0.2), C, s * 1.15, -0.45, 0.02, PI, 0, -0.3, 1, 1, 1, 'shiny');
    q.add(g.sph(0.27), 0xfffdf6, 0, 0.42, 0.63, 0, 0, 0, 1, 1, 0.7, 'shiny').add(g.tor(0.27, 0.045, 8, 26), M, 0, 0.42, 0.66, 0, 0, 0, 1, 1, 1, 'shiny'); r.add(q.build());
    this.pu = new B().add(g.sph(0.12), 0x17131a, 0, 0, 0, 0, 0, 0, 1, 1, 0.5, 'shiny').add(g.sph(0.035), 0xffffff, 0.04, 0.05, 0.05, 0, 0, 0, 1, 1, 1, 'glow').build({ cast: false }); this.pu.position.set(0, 0.42, 0.8); r.add(this.pu);
    const gl = new V.Mesh(new V.SphereGeometry(0.72, 32, 22), new V.MeshStandardMaterial({ color: 0xcfeef8, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.1, depthWrite: false })); gl.scale.y = 0.95; gl.renderOrder = 3; r.add(gl);
    this.hel = new B().add(g.box(1.5, 0.03, 0.17), 0xf4c32c, 0, 0, 0, 0.18, 0, 0, 1, 1, 1, 'plain').add(g.box(0.17, 0.03, 1.5), 0xf4c32c, 0, 0, 0, 0, 0, 0.18, 1, 1, 1, 'plain').add(g.sph(0.09), M, 0, 0.03, 0, 0, 0, 0, 1, 1, 1, 'shiny').build(); this.hel.position.y = 1.16; r.add(this.hel);
    this.ray = new V.Mesh(new V.CylinderGeometry(0.24, 1.15, 1, 28, 1, true).translate(0, -0.5, 0), new V.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.25, side: V.DoubleSide, depthWrite: false, blending: V.AdditiveBlending })); this.ray.position.y = -0.98; this.ray.visible = false; r.add(this.ray); return r;
  }
  label() { if (this.tag) { this.robot.remove(this.tag); this.tag.material.map.dispose(); this.tag.material.dispose(); this.tag = null; } if (this.total > 0) { this.tag = textSprite(String(this.total), { h: 0.55, color: '#ffd84a', size: 64 }); this.tag.position.y = 1.75; this.robot.add(this.tag); } }
  // o jogador i tem agora n moedas apostadas
  aposta(i, n, pos, doll, wide) {
    const want = split(n), have = this.c.filter((q) => q.i === i && (q.s === 'voa' || q.s === 'mesa')), l = Math.hypot(pos.x, pos.z) || 1, R = wide ? 3.98 : 3.72, bx = (pos.x / l) * R, bz = (pos.z / l) * R; const left = [...want]; let k = 0;
    for (const q of have) { const j = left.indexOf(q.d); if (j >= 0) left.splice(j, 1); else { q.s = 'volta'; q.t = 0; q.D = 0.45; q.f = q.p.clone(); q.to = new V.Vector3(pos.x, 1.1, pos.z); } }
    const keep = have.filter((q) => q.s !== 'volta').sort((x, y) => x.k - y.k); keep.forEach((q, z) => { if (q.k !== z) { q.k = z; this.slot(q, bx, bz); if (q.s === 'mesa') q.y = q.to.y; } }); k = keep.length;
    left.forEach((d, z) => { if (this.c.length > 420) return; const q = { i, d, k: k + z, s: 'voa', t: -z * 0.07, D: 0.62 + Math.random() * 0.12, f: new V.Vector3(pos.x * 0.95, 1.25, pos.z * 0.95), p: new V.Vector3(0, -9, 0), sp: 9 + Math.random() * 9, rx: 0, ry: Math.random() * 6 }; this.slot(q, bx, bz); this.c.push(q); }); if (left.length) doll?.play('lanca');
  }
  slot(q, bx, bz) { const col = Math.floor(q.k / 6), l = Math.hypot(bx, bz), tx = -bz / l, tz = bx / l, o = [0, 0.34, -0.34][col % 3], h = q.k % 6, jx = Math.sin(q.k * 7 + q.i) * 0.018, jz = Math.cos(q.k * 5 + q.i) * 0.018; q.to = new V.Vector3(bx + tx * o + jx, TABLE_H + 0.05 + TH * (h + 0.5), bz + tz * o + jz); }
  recolhe() { const L = this.c.filter((q) => q.s === 'voa' || q.s === 'mesa'); this.total = 0; this.label(); if (!L.length) { this.st = 'ronda'; this.robot.visible = true; if (this.p.y > 9) this.p.set(6, 11, -6); return; } this.st = 'recolhe'; this.t = 0; this.robot.visible = true; this.p.set(7, 10, -7); this.ang = Math.atan2(L[0].to.x, L[0].to.z); play('encolhe', 0.4); }
  // pagamentos: [{i,d,b}] com as posições dos jogadores
  paga(pay, posOf, amount) {
    this.st = 'paga'; this.t = 0; this.robot.visible = true; const inn = this.c.filter((q) => q.s === 'dentro' || q.s === 'suga' || q.s === 'mesa' || q.s === 'voa'); let n = 0;
    for (const w of pay) { const v = amount(w); if (v <= 0) continue; const P = posOf(w.i); if (!P) continue; split(v).forEach((d, z) => { let q = inn.pop(); if (!q) { if (this.c.length > 420) return; q = { p: this.p.clone(), rx: 0, ry: 0 }; this.c.push(q); } Object.assign(q, { d, i: w.i, s: 'paga', t: -0.9 - n * 0.035 - z * 0.05, D: 0.8, f: null, to: P.clone().setY(P.y + 1.2), sp: 14 }); }); n += 5; } for (const q of inn) if (q.s !== 'paga') q.fim = 1; this.total = 0; this.label();
  }
  foge() { this.st = 'foge'; this.t = 0; for (const q of this.c) if (q.s === 'mesa' || q.s === 'voa') { q.s = 'volta'; q.t = 0; q.D = 0.4; q.f = q.p.clone(); q.to.y = 3; } }
  update(dt, pot, cam = null) {
    this.t += dt; const T = performance.now() / 1000, R = this.robot, tg = this.tg; if (R.visible) {
      let k = 4; this.ray.visible = false;
      if (this.st === 'recolhe') { const L = this.c.filter((q) => q.s === 'mesa' || q.s === 'voa'); if (L.length) { let n = L[0], bd = 9; for (const q of L) { let d = Math.atan2(q.to.x, q.to.z) - this.ang; d = ((d % (PI * 2)) + PI * 2) % (PI * 2); if (d < bd) { bd = d; n = q; } } const na = Math.atan2(n.to.x, n.to.z); tg.set(Math.sin(na) * 3.6, 3.15, Math.cos(na) * 3.6); k = 10; this.ray.visible = true; this.ray.material.opacity = 0.2 + Math.sin(T * 30) * 0.06; for (const q of L) if (Math.hypot(q.to.x - this.p.x, q.to.z - this.p.z) < 1.25 || this.t > 4) { q.s = 'suga'; q.t = -Math.random() * 0.12; q.D = 0.4; q.f = q.p.y < 0 ? q.to.clone() : q.p.clone(); this.ang = na; } } else if (!this.c.some((q) => q.s === 'suga')) { this.st = 'ronda'; this.total = pot; this.label(); play('compra', 0.5); this.ang = Math.atan2(this.p.x, this.p.z); } }
      if (this.st === 'ronda') { if (cam === null) this.ang += dt * 0.42; else this.ang = cam + PI + Math.sin(T * 0.4) * 1.7; tg.set(Math.sin(this.ang) * 5.6, 3.7 + Math.sin(T * 1.3) * 0.28, Math.cos(this.ang) * 5.6); k = 2.4; }
      if (this.st === 'paga') { tg.set(0, 4.1 + Math.sin(T * 3) * 0.1, 0); k = 4; } if (this.st === 'foge') { tg.set(9, 15, -9); k = 1.3; if (this.t > 3.5) { R.visible = false; this.c = this.c.filter((q) => q.s !== 'dentro' && q.s !== 'suga'); } }
      const e = 1 - Math.exp(-k * dt); a.copy(this.p); this.p.lerp(tg, e); b.subVectors(this.p, a).divideScalar(Math.max(dt, 0.001)); this.v.lerp(b, 1 - Math.exp(-8 * dt)); R.position.copy(this.p); R.position.y += Math.sin(T * 5) * 0.035;
      const look = this.st === 'ronda' || this.st === 'recolhe' ? Math.atan2(-this.p.x, -this.p.z) : T * 1.6; let d = (look - R.rotation.y) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; R.rotation.y += d * (1 - Math.exp(-6 * dt)); const cs = Math.cos(R.rotation.y), sn = Math.sin(R.rotation.y); R.rotation.x = Math.max(-0.35, Math.min(0.35, (this.v.x * sn + this.v.z * cs) * 0.05)); R.rotation.z = Math.max(-0.35, Math.min(0.35, (this.v.x * cs - this.v.z * sn) * -0.05)); this.hel.rotation.y += dt * 26; this.pu.position.x = Math.sin(T * 1.7) * 0.07; this.pu.position.y = 0.42 - 0.06 + Math.sin(T * 2.3) * 0.04; if (this.ray.visible) this.ray.scale.set(1, Math.max(0.5, this.p.y - 0.98 - TABLE_H), 1); R.updateMatrix();
    }
    const cnt = [0, 0, 0, 0, 0]; let idx = 0; const out = [];
    for (const q of this.c) {
      q.t += dt; let s = 1; O.rotation.set(0, q.ry || 0, 0);
      if (q.s === 'voa') { if (q.t < 0) { q.p.set(0, -9, 0); out.push(q); continue; } const k = Math.min(1, q.t / q.D); q.p.lerpVectors(q.f, q.to, k); q.p.y += Math.sin(k * PI) * 0.95; O.rotation.set((1 - k) * q.sp, q.ry, (1 - k) * q.sp * 0.6); if (k >= 1) { q.s = 'mesa'; q.y = q.to.y; play('ficha', 0.5); } }
      else if (q.s === 'mesa') { q.p.x += (q.to.x - q.p.x) * 0.3; q.p.z += (q.to.z - q.p.z) * 0.3; q.p.y += (q.to.y - q.p.y) * 0.3; }
      else if (q.s === 'volta') { const k = Math.min(1, q.t / q.D); q.p.lerpVectors(q.f, q.to, k); q.p.y += Math.sin(k * PI) * 0.7; s = 1 - k * 0.7; O.rotation.x = k * 9; if (k >= 1) continue; }
      else if (q.s === 'suga') { const k = Math.max(0, Math.min(1, q.t / q.D)), e = k * k; a.set(this.p.x, this.p.y - 0.7, this.p.z); q.p.lerpVectors(q.f, a, e); q.p.x += Math.sin(k * 14 + q.d) * 0.18 * (1 - k) * k * 3; q.p.z += Math.cos(k * 14 + q.d) * 0.18 * (1 - k) * k * 3; O.rotation.set(k * 12, k * 9, 0); if (k >= 1) { q.s = 'dentro'; play('ficha', 0.3); } }
      else if (q.s === 'dentro') { if (q.fim && this.st === 'foge') s = 1; const n = idx++; if (n > 74) { out.push(q); continue; } const ly = Math.floor(n / 9), m = n % 9, rr = m === 0 ? 0 : 0.33 + (ly % 2) * 0.05, an = m * 0.785 + ly * 0.4, w = Math.sqrt(Math.max(0.1, 1 - ((-0.42 + ly * 0.09) / 0.7) ** 2)); a.set(Math.sin(an) * rr * w, -0.44 + ly * 0.085 + Math.abs(Math.sin(T * 7 + n * 1.7)) * 0.02 * Math.min(2, this.v.length()), Math.cos(an) * rr * w).applyMatrix4(R.matrix); q.p.copy(a); O.rotation.set(Math.sin(n * 5.3) * 0.5, n + R.rotation.y, Math.cos(n * 3.1) * 0.5); s = 0.95; if (!R.visible) continue; }
      else if (q.s === 'paga') { if (q.t < 0) { a.copy(this.p); a.x += Math.sin(q.t * 9 + q.d) * 0.3; a.z += Math.cos(q.t * 9 + q.d) * 0.3; a.y -= 0.25; q.p.copy(a); } else { q.f ??= q.p.clone(); const k = Math.min(1, q.t / q.D); q.p.lerpVectors(q.f, q.to, k); q.p.y += Math.sin(k * PI) * 1.1; O.rotation.set(k * q.sp, k * 5, 0); if (k >= 1) { play('ficha', 0.4); continue; } } }
      out.push(q); const m = this.im[q.d]; if (cnt[q.d] >= MAX) continue; O.position.copy(q.p); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(cnt[q.d]++, O.matrix);
    }
    this.c = out; this.im.forEach((m, i) => { m.count = cnt[i]; if (cnt[i]) m.instanceMatrix.needsUpdate = true; });
  }
}

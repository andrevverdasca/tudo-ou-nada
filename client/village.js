import { THREE as V, B, geo as g, mats, canvasTex, textPlane, shade, feltBump, woodTex, knitGray, knitBump } from './gfx.js';
import { SHOPS, TREES, BENCHES, LAMPS, PADS, CRATES, GOALS, TABLE_R, TABLE_H, WORLD_R } from '../shared/world.js';
import { rng } from '../shared/sim.js';
import { Doll } from './doll.js';
import { pokerTable } from './props.js';
const PI = Math.PI;

export function buildVillage(scene, q) {
  const root = new V.Group(); scene.add(root); const R = rng(5), up = [];
  // céu ao fim da tarde
  const sky = new V.Mesh(new V.SphereGeometry(320, 32, 18), new V.MeshBasicMaterial({ side: V.BackSide, fog: false, depthWrite: false, map: canvasTex(16, 512, (c, w, h) => { const G = c.createLinearGradient(0, 0, 0, h); G.addColorStop(0, '#2f86d6'); G.addColorStop(0.3, '#6cc0ee'); G.addColorStop(0.44, '#cfeaf2'); G.addColorStop(0.5, '#ffe9c2'); G.addColorStop(1, '#ffe9c2'); c.fillStyle = G; c.fillRect(0, 0, w, h); }) })); root.add(sky);
  scene.fog = new V.Fog(0xd8ecec, 85, 330);
  // relva em manta de retalhos
  const grass = canvasTex(1024, 1024, (c, w, h) => { c.fillStyle = '#8fb858'; c.fillRect(0, 0, w, h); const P = ['#95bd5c', '#88b053', '#9cc263', '#83aa50']; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = P[Math.floor(R() * 4)]; c.fillRect(i * 128, j * 128, 128, 128); c.strokeStyle = 'rgba(255,248,220,.42)'; c.lineWidth = 4; c.setLineDash([15, 11]); c.strokeRect(i * 128 + 5, j * 128 + 5, 118, 118); } }, 9);
  const gm = new V.MeshStandardMaterial({ map: grass, roughness: 1, bumpMap: feltBump(), bumpScale: 0.4 }); const ground = new V.Mesh(new V.CircleGeometry(170, 48), gm); ground.rotation.x = -PI / 2; ground.position.y = -0.03; ground.receiveShadow = true; root.add(ground);
  // calçada portuguesa
  const calc = canvasTex(1024, 1024, (c, w, h) => {
    const n = 64, s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const wv = Math.sin((x / n) * PI * 4) * 5, d = (((y + wv) % 16) + 16) % 16 < 5.5, k = 0.93 + R() * 0.1; const v = d ? 74 : 226; c.fillStyle = `rgb(${v * k},${(v - (d ? 0 : 7)) * k},${(v - (d ? -4 : 24)) * k})`; c.fillRect(x * s, y * s, s, s); c.strokeStyle = 'rgba(120,100,70,.35)'; c.lineWidth = 1.4; c.strokeRect(x * s + 0.5, y * s + 0.5, s - 1, s - 1); }
  }, 1); const pl = new V.Mesh(new V.RingGeometry(0, 24.6, 72), new V.MeshStandardMaterial({ map: calc, roughness: 0.9 })); { const p = pl.geometry.attributes.position, u = pl.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 9, p.getY(i) / 9); } pl.rotation.x = -PI / 2; pl.receiveShadow = true; root.add(pl);
  const b = new B(); b.add(g.tor(24.7, 0.22, 6, 90), 0xe9dcc0, 0, 0, 0, PI / 2, 0, 0, 1, 1, 0.8, 'plain');
  for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2, x = Math.sin(a), z = Math.cos(a); b.add(g.box(3, 0.04, 20), 0xd8c79f, x * 34.5, 0.0, z * 34.5, 0, a, 0, 1, 1, 1, 'plain'); }
  // lojas
  const keepers = [];
  for (const s of SHOPS) {
    b.at(s.x, 0, s.z, s.yaw); const W = 0xfbf6ea, C = s.c, D = shade(C, 0.75), T = 0xd0693c;
    b.add(g.box(9.2, 4.6, 0.3), W, 0, 2.3, -2.2).add(g.box(0.3, 4.6, 4.6), W, 4.45, 2.3, 0).add(g.box(0.3, 4.6, 4.6), W, -4.45, 2.3, 0).add(g.box(9.2, 1.3, 0.3), W, 0, 4.3, 2.2).add(g.box(1.3, 4, 0.3), W, 3.95, 2, 2.2).add(g.box(1.3, 4, 0.3), W, -3.95, 2, 2.2).add(g.box(9, 0.1, 4.6), 0xb98a57, 0, 0.05, 0, 0, 0, 0, 1, 1, 1, 'wood');
    // barra colorida alentejana
    for (const x of [-3.95, 3.95]) b.add(g.box(1.36, 0.9, 0.36), C, x, 0.45, 2.2).add(g.box(0.2, 4.0, 0.36), C, x * 0.83, 2, 2.21); b.add(g.box(6.7, 0.2, 0.36), C, 0, 3.75, 2.21); for (const x of [-4.45, 4.45]) b.add(g.box(0.36, 0.9, 4.66), C, x, 0.45, 0); b.add(g.box(9.26, 0.9, 0.36), C, 0, 0.45, -2.2);
    b.add(g.box(8.7, 3.2, 0.1), shade(C, 1.5), 0, 2.4, -2.0); for (let k = 0; k < 3; k++) b.add(g.box(7.6, 0.1, 0.6), 0xb07a45, 0, 1.55 + k * 0.85, -1.7, 0, 0, 0, 1, 1, 1, 'wood');
    // telhado de canudo
    for (let k = 0; k < 15; k++) for (const z of [-1, 1]) b.add(g.cyl(0.36, 0.36, 3.25, 8), k % 2 ? T : 0xc25c33, -4.75 + k * 0.68, 5.42, z * 1.38, z * -1.18, 0, 0, 1, 1, 0.6); b.add(g.cyl(0.24, 0.24, 10.2, 10), 0xb5522c, 0, 6.05, 0, 0, 0, PI / 2);
    for (const x of [-4.45, 4.45]) b.add(g.gable(4.6, 1.3, 0.3), W, x, 4.6, 0, 0, PI / 2, 0);
    b.add(g.box(0.7, 1.4, 0.7), W, 2.9, 6.1, -0.8).add(g.box(0.85, 0.2, 0.85), C, 2.9, 6.85, -0.8);
    // toldo às riscas
    for (let k = 0; k < 9; k++) b.add(g.box(0.75, 0.08, 2.3), k % 2 ? 0xfff6e4 : C, -3 + k * 0.75, 3.42, 3.25, 0.36).add(g.sph(0.375, 12, 8), k % 2 ? 0xfff6e4 : C, -3 + k * 0.75, 3.0, 4.32, 0, 0, 0, 1, 0.75, 0.16);
    for (const x of [-3.2, 3.2]) b.add(g.cyl(0.05, 0.05, 3.0, 8), D, x, 1.5, 4.25);
    // balcão
    b.add(g.box(5.8, 1.0, 0.8), 0xa66f3d, 0, 0.5, 4.4, 0, 0, 0, 1, 1, 1, 'wood').add(g.box(6.1, 0.12, 1.05), 0xc48d54, 0, 1.06, 4.4, 0, 0, 0, 1, 1, 1, 'wood'); for (let k = 0; k < 7; k++) b.add(g.box(0.5, 0.7, 0.06), k % 2 ? C : W, -2.4 + k * 0.8, 0.52, 4.82);
    // vasos
    for (const x of [-4.1, 4.1]) { b.add(g.cyl(0.36, 0.26, 0.55, 14), 0xc8653a, x, 0.28, 3.1); for (let k = 0; k < 7; k++) b.add(g.sph(0.17, 10, 8), k % 3 ? 0x5e9c46 : [0xe2433b, 0xf4c32c, 0xf07bb0][s.name.length % 3], x + Math.sin(k * 2.4) * 0.25, 0.68 + (k % 3) * 0.13, 3.1 + Math.cos(k * 2.4) * 0.25); }
    decor(b, s);
    const sg = textPlane(s.name, { w: 7.4, h: 1.25, bg: '#' + new V.Color(shade(C, 0.62)).getHexString(), sub: s.sub, size: 120 }); const h = new V.Group(); h.position.set(s.x, 0, s.z); h.rotation.y = s.yaw; sg.position.set(0, 4.42, 3.02); h.add(sg); root.add(h);
    const K = KEEP[s.id], d = new Doll(K, null); d.root.position.set(s.x + Math.sin(s.yaw) * 3.2, 0.1, s.z + Math.cos(s.yaw) * 3.2); d.root.rotation.y = s.yaw; root.add(d.root); keepers.push({ d, s, n: R() * 9 });
  }
  b.pre = null;
  // árvores de feltro
  for (const t of TREES) {
    b.at(t.x, 0, t.z, t.r, t.s); if (t.pot) b.add(g.cyl(0.95, 0.75, 0.95, 18), 0xc8653a, 0, 0.47, 0).add(g.tor(0.95, 0.08, 6, 20), 0xb5552e, 0, 0.95, 0, PI / 2);
    const y0 = t.pot ? 0.6 : 0; if (t.k === 2) { b.add(g.cyl(0.16, 0.22, 1, 8), 0x7a5232, 0, 0.5, 0); for (let k = 0; k < 4; k++) b.add(g.cone(1.15 - k * 0.2, 2.1), k % 2 ? 0x3f7c4a : 0x478a52, 0, 1.7 + k * 1.15, 0); } else {
      const L = t.k === 0 ? [0x5f8f43, 0x6b9c4a, 0x547f3b] : [0x9ab26d, 0x8aa55f, 0xa9bf7c]; b.add(g.cyl(0.2, 0.32, 2.5, 10), t.k ? 0x8d7355 : 0xb0592f, 0, 1.25 + y0, 0, 0, 0, 0.06).add(g.cyl(0.1, 0.16, 1.4, 8), 0x7a5a3a, 0.45, 2.5 + y0, 0, 0, 0, -0.7); for (let k = 0; k < 7; k++) b.add(g.sph(1, 14, 10), L[k % 3], k ? Math.sin(k * 1.05) * 1.0 : 0, 3.3 + y0 + (k ? (k % 2) * 0.45 : 0.8), k ? Math.cos(k * 1.05) * 1.0 : 0, 0, k, 0, 0.92, 0.74, 0.92); }
  }
  b.pre = null;
  for (const o of BENCHES) { b.at(o.x, 0, o.z, o.yaw); for (const z of [-0.2, 0, 0.2]) b.add(g.box(2.2, 0.07, 0.16), 0xb5793f, 0, 0.5, z, 0, 0, 0, 1, 1, 1, 'wood'); for (const x of [-0.85, 0.85]) b.add(g.box(0.12, 0.5, 0.55), 0x3c5a4a, x, 0.25, 0); for (const y of [0.75, 0.97]) b.add(g.box(2.2, 0.14, 0.06), 0xb5793f, 0, y, -0.3, 0, 0, 0, 1, 1, 1, 'wood'); }
  b.pre = null; const lampPos = [];
  for (const l of LAMPS) { b.add(g.cyl(0.07, 0.11, 4.2, 10), 0x2f4a40, l.x, 2.1, l.z).add(g.sph(0.18, 10, 8), 0x2f4a40, l.x, 0.12, l.z).add(g.sph(0.27, 14, 10), 0xffe9b0, l.x, 4.4, l.z, 0, 0, 0, 1, 1, 1, 'glow').add(g.cone(0.33, 0.25), 0x2f4a40, l.x, 4.72, l.z); lampPos.push(new V.Vector3(l.x, 4.15, l.z)); }
  // bandeirolas de festa popular
  const F = [0xe2433b, 0xf4c32c, 0x3a7be0, 0x43b04d, 0xf28a2a, 0xf07bb0]; const bf = new B(), flag = (x, y, z, yaw, c) => bf.add(g.cone(0.24, 0.42, 3), c, x, y - 0.22, z, PI, yaw, 0, 1, 1, 0.1);
  const line = (p, q, sag, n) => { const u = (t) => new V.Vector3().lerpVectors(p, q, t).add(new V.Vector3(0, -sag * 4 * t * (1 - t), 0)); for (let i = 0; i < n; i++) { const a = u(i / n), c = u((i + 1) / n), m = a.clone().add(c).multiplyScalar(0.5), d = c.clone().sub(a), yw = Math.atan2(d.x, d.z); bf.seg(a, c, 0.014, 0xfff4dc, 'felt', 4); flag(m.x, m.y, m.z, yw + PI / 2, F[i % 6]); } };
  for (let i = 0; i < 10; i++) { line(lampPos[i], lampPos[(i + 1) % 10], 0.7, 14); if (i < 5) line(lampPos[i], lampPos[i + 5], -2.6, 40); }
  // trampolins, caixas de parkour, balizas
  for (const p of PADS) { b.add(g.cyl(1.5, 1.35, 0.42, 26), 0x3a7be0, p.x, 0.21, p.z).add(g.tor(1.45, 0.14, 8, 30), 0xf4c32c, p.x, 0.46, p.z, PI / 2).add(g.cyl(1.32, 1.32, 0.04, 26), 0x2a2a34, p.x, 0.47, p.z); }
  CRATES.forEach((c, i) => { b.at(c.x, 0, c.z, c.yaw); b.add(g.box(2, 1, 2), F[i % 6], 0, c.h / 2, 0, 0, 0, 0, 1, c.h, 1, 'knit').add(g.box(2.08, 0.1, 2.08), 0xfff1d6, 0, c.h - 0.04, 0); }); b.pre = null;
  for (const o of GOALS) { b.at(o.x, 0, o.z, o.yaw); for (const x of [-1.8, 1.8]) b.add(g.cyl(0.07, 0.07, 2.1, 10), 0xffffff, x, 1.05, 0, 0, 0, 0, 1, 1, 1, 'plain'); b.add(g.cyl(0.07, 0.07, 3.7, 10), 0xffffff, 0, 2.1, 0, 0, 0, PI / 2, 1, 1, 1, 'plain'); for (let k = 0; k < 9; k++) b.add(g.cyl(0.012, 0.012, 2.4, 4), 0xffffff, -1.8 + k * 0.45, 1.05, -0.55, 0.5, 0, 0, 1, 1, 1, 'plain'); for (let k = 0; k < 5; k++) b.add(g.cyl(0.012, 0.012, 3.6, 4), 0xffffff, 0, 0.1 + k * 0.45, -1.05 + k * 0.24, 0, 0, PI / 2, 1, 1, 1, 'plain'); } b.pre = null;
  b.add(g.box(22, 0.02, 0.14), 0xffffff, 0, 0.0, 34, 0, 0, 0, 1, 1, 1, 'plain').add(g.box(0.14, 0.02, 8), 0xffffff, 0, 0.0, 38, 0, 0, 0, 1, 1, 1, 'plain').add(g.tor(1.6, 0.06, 4, 30), 0xffffff, 0, -0.02, 38, PI / 2, 0, 0, 1, 1, 1, 'plain');
  // muro baixo à volta
  for (let i = 0; i < 60; i++) { const a = (i / 60) * PI * 2, r = WORLD_R + 0.8; b.add(g.box(4.95, 1.1, 0.6), 0xfbf6ea, Math.sin(a) * r, 0.55, Math.cos(a) * r, 0, a).add(g.box(5.0, 0.24, 0.72), i % 2 ? 0x3a7be0 : 0xf4c32c, Math.sin(a) * r, 1.18, Math.cos(a) * r, 0, a); }
  const near = b.build(); root.add(near, bf.build({ cast: false, recv: false }));
  // monte ao longe com castelo, moinhos e nuvens de algodão
  const f = new B(); for (let i = 0; i < 20; i++) { const a = (i / 20) * PI * 2 + R() * 0.2, r = 92 + R() * 45, s = 20 + R() * 22; f.add(g.sph(1, 22, 12), [0x86a84f, 0x9ab85a, 0xc2b25e, 0x7a9c4a][i % 4], Math.sin(a) * r, -3, Math.cos(a) * r, 0, R() * 6, 0, s, 7 + R() * 13, s * 0.9); if (i % 3 === 0) for (let k = 0; k < 5; k++) f.add(g.sph(1, 10, 8), 0x5f8040, Math.sin(a + k * 0.05) * (r - s * 0.55), 6 + R() * 2, Math.cos(a + k * 0.05) * (r - s * 0.55), 0, 0, 0, 2.2); }
  { const cx = -62, cz = -88; f.add(g.sph(1, 22, 14), 0x9ab85a, cx, -4, cz, 0, 0, 0, 30, 22, 28); for (const [x, z, h] of [[-9, 0, 13], [9, 0, 13], [0, -7, 17]]) { f.add(g.cyl(3, 3.2, h, 16), 0xd9c7a0, cx + x, 15 + h / 2, cz + z); for (let k = 0; k < 8; k++) f.add(g.box(1.3, 1.6, 1), 0xd9c7a0, cx + x + Math.sin(k * 0.785) * 2.8, 15.8 + h, cz + z + Math.cos(k * 0.785) * 2.8, 0, k * 0.785); } f.add(g.box(18, 8, 2), 0xcdb98f, cx, 19, cz + 1).add(g.box(4, 5, 2.4), 0x6b4a2e, cx, 17.5, cz + 1.2); }
  for (let i = 0; i < 26; i++) { const a = R() * PI * 2, r = 58 + R() * 26, x = Math.sin(a) * r, z = Math.cos(a) * r, s = 1 + R() * 0.9; f.add(g.cyl(0.25 * s, 0.36 * s, 2.4 * s, 8), 0x96602f, x, 1.2 * s, z); for (let k = 0; k < 4; k++) f.add(g.sph(1, 12, 9), [0x6d9a49, 0x5f8f43, 0x7aa655][k % 3], x + Math.sin(k * 1.6) * s * 0.9, 3.2 * s + (k % 2) * 0.5, z + Math.cos(k * 1.6) * s * 0.9, 0, 0, 0, 1.25 * s, s, 1.25 * s); }
  root.add(f.build({ cast: false, recv: false }));
  const cl = new B(); for (let i = 0; i < 11; i++) { const a = i * 0.57 + R() * 0.3, r = 110 + R() * 50, y = 42 + R() * 24, s = 5 + R() * 5; for (let k = 0; k < 5; k++) cl.add(g.sph(1, 14, 10), 0xfff8ec, Math.sin(a) * r + (k - 2) * s * 0.85, y + (k % 2) * s * 0.35, Math.cos(a) * r, 0, 0, 0, s * (1 - Math.abs(k - 2) * 0.2), s * 0.62, s * 0.8); } const clouds = cl.build({ cast: false, recv: false }); clouds.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.emissive.set(0xffe6bf); m.material.emissiveIntensity = 0.45; m.material.fog = false; } }); root.add(clouds);
  const mill = new V.Group(); mill.position.set(56, 0, -40); mill.scale.setScalar(1.7); mill.add(new B().add(g.cyl(2.2, 2.7, 6, 20), 0xfbf6ea, 0, 3, 0).add(g.cyl(2.72, 2.78, 0.9, 20), 0x3a7be0, 0, 0.45, 0).add(g.cone(2.6, 2, 20), 0x7a4a2a, 0, 7, 0).build()); const sails = new V.Group(); sails.position.set(-2.1, 5.9, 1.6); sails.rotation.y = -0.95; const sb = new B(); for (let k = 0; k < 4; k++) { const a = k * PI / 2; sb.add(g.box(0.12, 4.4, 0.1), 0x7a4a2a, Math.sin(a) * 2.2, Math.cos(a) * 2.2, 0, 0, 0, -a, 1, 1, 1, 'wood').add(g.cone(1.2, 2.8, 3), 0xfff4dc, Math.sin(a + 0.25) * 2.7, Math.cos(a + 0.25) * 2.7, 0, 0, 0, -a + PI, 0.75, 1, 0.05); } sails.add(sb.build()); mill.add(sails); root.add(mill);

  // mesa
  const mesa = pokerTable(TABLE_R, TABLE_H); root.add(mesa);

  up.push((dt, t, cam) => { clouds.rotation.y += dt * 0.004; sails.rotation.z += dt * 0.5; for (const k of keepers) { const d2 = (cam.x - k.s.x) ** 2 + (cam.z - k.s.z) ** 2; k.d.root.visible = d2 < 1700; if (!k.d.root.visible) continue; k.n -= dt; if (k.n < 0) { k.n = 6 + Math.random() * 9; k.d.emote(['acenar', 'rir', 'danca1', 'danca3'][Math.floor(Math.random() * 4)]); } k.d.update(dt, { vx: 0, vz: 0, vy: 0, gr: true, stun: 0, pitch: 0 }); } });
  return { root, smoke: mesa.userData.smoke, update: (dt, t, cam) => up.forEach((u) => u(dt, t, cam)) };
}
const KEEP = {
  chapeus: { eq: { col: 'bordo', hat: 'cartola', hair: 'bigode', top: 'colete' } }, oculos: { eq: { col: 'ciano', face: 'redondos', hair: 'topete', top: 'camisola' } }, clinica: { eq: { col: 'menta', hair: 'careca', face: 'monoculo', top: 'avental' }, parts: { nariz: [2, 1], orelhaE: [2, 2], dedo5: [2, 1] } }, roupa: { eq: { col: 'laranja', top: 'fato', hair: 'bigodefino' } }, sapatos: { eq: { col: 'castanho', hat: 'boina', top: 'avental', hair: 'barba' } }, cabelo: { eq: { col: 'rosa', hair: 'arcoiris', top: 'tshirt' } }, penhores: { eq: { col: 'verde', hat: 'cowboy', face: 'monoculo', top: 'ouro' } }, tinta: { eq: { col: 'lima', pat: 'arlequim', hat: 'gorro' } }, costas: { eq: { col: 'azul', back: 'guitarra', hat: 'palha', top: 'suspensorios' } }, danca: { eq: { col: 'roxo', hair: 'rabo', pat: 'estrelas', top: 'cachecol' } },
};
function decor(b, s) { // artigos nas prateleiras e no balcão
  const C = [0xe2433b, 0xf4c32c, 0x3a7be0, 0x43b04d, 0xf28a2a, 0xf07bb0, 0x8f5be0], n = 7;
  for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) {
    const x = -3.2 + i * 1.07, y = 1.62 + k * 0.85, z = -1.62, c = C[(i * 3 + k * 2 + s.name.length) % 7];
    switch (s.id) {
      case 'chapeus': if ((i + k) % 2) b.add(g.cyl(0.36, 0.36, 0.03, 18), c, x, y, z).add(g.cyl(0.2, 0.22, 0.3, 16), c, x, y + 0.15, z).add(g.cyl(0.225, 0.225, 0.06, 16), 0xfff4dc, x, y + 0.05, z); else b.add(g.cone(0.24, 0.5), c, x, y + 0.25, z).add(g.sph(0.07, 8, 6), 0xfff4dc, x, y + 0.5, z); break;
      case 'oculos': for (const q of [-0.14, 0.14]) b.add(g.tor(0.12, 0.025, 6, 16), c, x + q, y + 0.2, z + 0.1); b.add(g.box(0.1, 0.03, 0.03), c, x, y + 0.2, z + 0.1); break;
      case 'clinica': if ((i + k) % 3 === 0) b.add(g.cyl(0.17, 0.17, 0.42, 14), 0xbfe8e0, x, y + 0.21, z, 0, 0, 0, 1, 1, 1, 'glass').add(g.sph(0.09, 10, 8), c, x, y + 0.16, z); else if ((i + k) % 3 === 1) b.add(g.sph(0.14, 12, 10), c, x, y + 0.16, z, 0, 0, 0, 1, 1.2, 0.5, 'knit'); else b.add(g.cyl(0.05, 0.06, 0.5, 10), c, x, y + 0.25, z, 0, 0, 0, 1, 1, 1, 'knit').add(g.sph(0.08, 10, 8), c, x, y + 0.04, z + 0.08, 0, 0, 0, 1, 0.7, 1.7, 'knit'); break;
      case 'roupa': b.add(g.box(0.5, 0.1, 0.42), c, x, y + 0.05, z).add(g.box(0.48, 0.1, 0.4), C[(i + k) % 7], x, y + 0.16, z).add(g.box(0.46, 0.1, 0.4), 0xfff4dc, x, y + 0.27, z); break;
      case 'sapatos': for (const q of [-0.12, 0.12]) b.add(g.sph(0.11, 12, 8), c, x + q, y + 0.09, z + 0.1, 0, 0, 0, 0.8, 0.7, 1.7).add(g.cyl(0.075, 0.08, 0.16, 10), c, x + q, y + 0.17, z - 0.02); break;
      case 'cabelo': b.add(g.sph(0.17, 12, 10), 0xe8c9a8, x, y + 0.17, z).add(g.sph(0.2, 12, 10), c, x, y + 0.25, z - 0.03, 0, 0, 0, 1, 0.9, 1); break;
      case 'penhores': if ((i + k) % 2) b.add(g.cyl(0.16, 0.16, 0.05, 16), 0xe3a71c, x, y + 0.16, z, PI / 2 - 0.2, 0, 0, 1, 1, 1, 'metal'); else b.add(g.box(0.36, 0.3, 0.3), 0x7d5030, x, y + 0.15, z, 0, i, 0, 1, 1, 1, 'wood'); break;
      case 'tinta': b.add(g.cyl(0.18, 0.18, 0.34, 14), 0xd5dbe0, x, y + 0.17, z, 0, 0, 0, 1, 1, 1, 'metal').add(g.cyl(0.165, 0.165, 0.03, 14), c, x, y + 0.34, z, 0, 0, 0, 1, 1, 1, 'shiny').add(g.box(0.12, 0.2, 0.02), c, x + 0.02, y + 0.2, z + 0.18); break;
      case 'costas': b.add(g.rbox(0.38, 0.42, 0.24, 0.08), c, x, y + 0.22, z).add(g.rbox(0.26, 0.17, 0.1, 0.04), shade(c, 0.7), x, y + 0.14, z + 0.14); break;
      default: b.add(g.cyl(0.21, 0.21, 0.02, 20), 0x1d181c, x, y + 0.2, z, PI / 2 - 0.15, 0, 0, 1, 1, 1, 'shiny').add(g.cyl(0.08, 0.08, 0.03, 14), c, x, y + 0.2, z + 0.005, PI / 2 - 0.15);
    }
  }
}

import { box, cyl, rng } from './sim.js';
export const TABLE_R = 4.5, TABLE_H = 0.95, ARENA_S = 0.2, ARENA_R = 22, SEAT_R = 6.3, WORLD_R = 47;
export const SHOPS = [
  { id: 'chapeus', name: 'Chapelaria', sub: 'chapéus para todas as cabeças', slot: 'hat', c: 0xd9483b },
  { id: 'oculos', name: 'Ótica Zarolho', sub: 'óculos e coisas para a cara', slot: 'face', c: 0x2f8fd0 },
  { id: 'clinica', name: 'Clínica Dr. Remendo', sub: 'vende peças, faz plásticas', slot: 'parts', c: 0x37b39a },
  { id: 'roupa', name: 'Alfaiate', sub: 'roupa por medida, mais ou menos', slot: 'top', c: 0xe39a2d },
  { id: 'sapatos', name: 'Sapataria', sub: 'para quem ainda tem pernas', slot: 'shoes', c: 0x7a5bd0 },
  { id: 'cabelo', name: 'Barbearia', sub: 'cabelos, barbas e bigodes', slot: 'hair', c: 0xd9577f },
  { id: 'penhores', name: 'Casa de Penhores', sub: 'compramos tudo, pagamos pouco', slot: 'sell', c: 0x8a6a3c },
  { id: 'tinta', name: 'Tinturaria', sub: 'cores e padrões de tecido', slot: 'skin', c: 0x4aa84a },
  { id: 'costas', name: 'Bazar das Costas', sub: 'capas, asas e mochilas', slot: 'back', c: 0x3f6fd6 },
  { id: 'danca', name: 'Escola de Dança', sub: 'gestos e danças', slot: 'emote', c: 0xc23fb0 },
];
SHOPS.forEach((s, i) => {
  const a = (i / SHOPS.length) * Math.PI * 2 + Math.PI / 10;
  s.a = a; s.yaw = a + Math.PI; // virada para o centro
  s.x = Math.sin(a) * 28; s.z = Math.cos(a) * 28;
  s.cx = Math.sin(a) * 23.6; s.cz = Math.cos(a) * 23.6; // balcão
  s.ix = Math.sin(a) * 21.8; s.iz = Math.cos(a) * 21.8; // ponto de interação
});
const at = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
export const TREES = [], BENCHES = [], LAMPS = [], PADS = [], CRATES = [];
{
  const R = rng(77);
  for (let i = 0; i < 46; i++) {
    const a = R() * Math.PI * 2, r = 34.5 + R() * 11;
    const [x, z] = at(a, r);
    if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 3.4)) continue;
    if (z > 30 && Math.abs(x) < 12) continue;
    TREES.push({ x, z, s: 0.8 + R() * 0.7, k: R() < 0.5 ? 0 : R() < 0.7 ? 1 : 2, r: R() * 6 });
  }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const [x, z] = at(a, 14.5); if (i % 2 === 0) BENCHES.push({ x, z, yaw: a + Math.PI }); else { const [u, v] = at(a, 16); TREES.push({ x: u, z: v, s: 0.75, k: 1, r: i, pot: true }); } LAMPS.push({ x: at(a, 19.5)[0], z: at(a, 19.5)[1] }); }
  PADS.push({ x: -14, z: 36, b: 17 }, { x: 13, z: -37, b: 17 }, { x: 38, z: 8, b: 22 });
  // torre de parkour
  const T = [[33, 24], [35.4, 26.4], [34, 29.6], [30.8, 30.4], [28.6, 32.8], [30, 36], [33.4, 36.4], [35.4, 33.4]];
  T.forEach(([x, z], i) => CRATES.push({ x, z, hx: 1, hz: 1, h: 1.1 + i * 1.15, yaw: i * 0.35 }));
}
export const GOALS = [{ x: -9, z: 38, yaw: Math.PI / 2 }, { x: 9, z: 38, yaw: -Math.PI / 2 }];
export const WCOLS = [cyl(0, 0, TABLE_R + 0.35, 0, 9)];
for (const s of SHOPS) {
  WCOLS.push(box(s.x, 2.6, s.z, 4.6, 2.6, 2.4, s.yaw), box(s.cx, 0.55, s.cz, 2.9, 0.55, 0.45, s.yaw));
}
for (const t of TREES) WCOLS.push(cyl(t.x, t.z, t.pot ? 0.75 : 0.45 * t.s, 0, t.pot ? 0.8 : 3), ...(t.pot ? [cyl(t.x, t.z, 0.3, 0, 3)] : []));
for (const b of BENCHES) WCOLS.push(box(b.x, 0.26, b.z, 1.1, 0.26, 0.32, b.yaw));
for (const l of LAMPS) WCOLS.push(cyl(l.x, l.z, 0.16, 0, 4));
for (const p of PADS) WCOLS.push(cyl(p.x, p.z, 1.5, 0, 0.5, { bounce: p.b }));
for (const c of CRATES) WCOLS.push(box(c.x, c.h / 2, c.z, c.hx, c.h / 2, c.hz, c.yaw));
// telhados com a inclinação das telhas, chaminés, toldos que fazem de trampolim e copas onde se salta
export const TEL = 0.4115, CUME = 6.24;
for (const s of SHOPS) {
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw), P = (u, v) => [s.x + c * u + n * v, s.z - n * u + c * v], [hx, hz] = P(2.9, -0.8), [tx, tz] = P(0, 3.25);
  WCOLS.push(box(s.x, CUME - 0.75, s.z, 5.1, 0.75, 2.9, s.yaw, { tel: TEL, ghost: true }), box(hx, 6.2, hz, 0.42, 0.75, 0.42, s.yaw), box(tx, 3.4, tz, 3.4, 0.07, 1.12, s.yaw, { ramp: 0.376, bounce: 11, ghost: true }));
}
for (const t of TREES) { const y = t.pot ? 0.6 : 0, s = t.s; if (t.k === 2) WCOLS.push(cyl(t.x, t.z, 0.8 * s, 0.4 * s, 3.4 * s), cyl(t.x, t.z, 0.5 * s, 3 * s, 5.3 * s, { bounce: 9 })); else WCOLS.push(cyl(t.x, t.z, 1.55 * s, y + 2.6 * s, y + 4.35 * s, { bounce: 9 })); }
export const telhadoY = (x, z) => { for (const s of SHOPS) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), u = (x - s.x) * c - (z - s.z) * n, v = (x - s.x) * n + (z - s.z) * c; if (Math.abs(u) < 5.3 && Math.abs(v) < 3.1) return CUME - TEL * Math.abs(v); } return 0; };
export const WORLD_ENV = { cols: WCOLS, R: WORLD_R, spd: 7.2 };
export const seatOf = (i, n) => { const a = (i / Math.max(n, 1)) * Math.PI * 2; return { x: Math.sin(a) * SEAT_R, z: Math.cos(a) * SEAT_R, yaw: a + Math.PI }; };

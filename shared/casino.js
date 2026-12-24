// Cenário das escondidas em cima da mesa: máquinas, cabines de cartas, torres de fichas, garrafas e objetos soltos
import { box, cyl, rng } from './sim.js';
const PI = Math.PI;
export const DISF = ['dado', 'fichas', 'baralho', 'copo', 'isqueiro', 'cinzeiro', 'charutos'];
export const DISF_N = { dado: 'Dado', fichas: 'Fichas', baralho: 'Baralho', copo: 'Copo', isqueiro: 'Isqueiro', cinzeiro: 'Cinzeiro', charutos: 'Lata de charutos' };
const D = { dado: [0.62, 1.24], fichas: [0.62, 1.3], baralho: [0.62, 1.3], copo: [0.6, 1.35], isqueiro: [0.5, 1.5], cinzeiro: [0.85, 0.5], charutos: [0.5, 1.45] };
export const HIDE = 12; // segundos para se esconder
export const procuraT = (n) => 23 + n * 6;
export function casino(seed) {
  const R = rng(seed + 77), cols = [cyl(0, 0, 2.9, 0, 0.95, { m: 'none' })], pecas = [{ k: 'roda', x: 0, z: 0, yaw: 0 }], spots = [], usados = [[0, 0, 3.6]], livre = (x, z, r) => usados.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + r), P = (x, z, yaw, u, v) => [x + Math.cos(yaw) * u + Math.sin(yaw) * v, z - Math.sin(yaw) * u + Math.cos(yaw) * v];
  const poe = (k, r, r0, r1, f, n = 60) => { for (let i = 0; i < n; i++) { const a = R() * PI * 2, d = r0 + R() * (r1 - r0), x = Math.sin(a) * d, z = Math.cos(a) * d; if (!livre(x, z, r)) continue; usados.push([x, z, r]); const yaw = Math.round((a + (R() - 0.5) * 0.9) * 100) / 100; f(x, z, yaw, R); return true; } return false; }, junta = (x, z, yaw, u, v) => { const [a, b] = P(x, z, yaw, u, v); if (Math.hypot(a, b) < 19.4) spots.push({ x: a, z: b }); };
  // fila de slot machines: esconde-se atrás ou nos lados
  for (let i = 0; i < 3; i++) poe('slots', 3.1, 6.5, 15.5, (x, z, yaw, R) => { pecas.push({ k: 'slots', x, z, yaw, s: Math.floor(R() * 99) }); cols.push(box(x, 1.55, z, 2.35, 1.55, 0.62, yaw, { m: 'none' })); junta(x, z, yaw, -1.2, -1.25); junta(x, z, yaw, 1.2, -1.25); });
  // cabine de cartas: três paredes e um teto, entra-se por um lado
  for (let i = 0; i < 5; i++) poe('cabine', 2.5, 6, 17, (x, z, yaw, R) => { pecas.push({ k: 'cabine', x, z, yaw, s: Math.floor(R() * 99) }); for (const [u, v, w, d] of [[0, -1.35, 1.5, 0.09], [-1.45, 0, 0.09, 1.35], [1.45, 0, 0.09, 1.35]]) { const [a, b] = P(x, z, yaw, u, v); cols.push(box(a, 1.25, b, w, 1.25, d, yaw, { m: 'none' })); } cols.push(box(x, 2.58, z, 1.7, 0.08, 1.6, yaw, { m: 'none' })); junta(x, z, yaw, 0, -0.5); });
  // túnel de baralhos
  for (let i = 0; i < 2; i++) poe('tunel', 3.3, 7, 15, (x, z, yaw, R) => { pecas.push({ k: 'tunel', x, z, yaw, s: Math.floor(R() * 99) }); for (const s of [-1, 1]) { const [a, b] = P(x, z, yaw, s * 1.35, 0); cols.push(box(a, 1.05, b, 0.45, 1.05, 2.6, yaw, { m: 'none' })); } cols.push(box(x, 2.25, z, 1.9, 0.15, 2.7, yaw, { m: 'none' })); junta(x, z, yaw, 0, 0); });
  for (let i = 0; i < 5; i++) poe('torre', 1.75, 5.5, 18, (x, z, yaw, R) => { const h = [2.6, 1.5, 0.9].map((v) => v + R() * 0.7), q = [[0, 0], [1.25, 0.35], [-0.35, 1.25]].map(([u, v], j) => { const [a, b] = P(x, z, yaw, u - 0.3, v - 0.3); cols.push(cyl(a, b, 0.66, 0, h[j], { m: 'none' })); return [a, b, h[j]]; }); pecas.push({ k: 'torre', x, z, yaw, q, s: Math.floor(R() * 99) }); junta(x, z, yaw, -1.1, -1.1); });
  for (let i = 0; i < 4; i++) poe('garrafa', 1.3, 6, 18.2, (x, z, yaw, R) => { pecas.push({ k: 'garrafa', x, z, yaw, s: i }); cols.push(cyl(x, z, 0.95, 0, 2.9, { m: 'none' }), cyl(x, z, 0.36, 2.9, 4.6, { m: 'none' })); junta(x, z, yaw, 0, -1.5); });
  for (let i = 0; i < 3; i++) poe('candeeiro', 1.7, 6, 17, (x, z, yaw) => { pecas.push({ k: 'candeeiro', x, z, yaw }); cols.push(cyl(x, z, 0.85, 0, 0.3, { m: 'none' }), cyl(x, z, 0.16, 0.3, 2.6, { m: 'none' }), box(x, 2.95, z, 2.0, 0.36, 0.85, yaw, { m: 'none' })); });
  for (let i = 0; i < 4; i++) poe('caixa', 1.9, 6, 18, (x, z, yaw, R) => { const h = 0.85 + R() * 0.5; pecas.push({ k: 'caixa', x, z, yaw, h, s: Math.floor(R() * 99) }); cols.push(box(x, h, z, 1.5, h, 0.95, yaw, { m: 'none' })); junta(x, z, yaw, 0, -1.55); });
  // objetos soltos iguais aos disfarces, para baralhar quem procura
  for (let i = 0; i < 24; i++) { const k = DISF[i % DISF.length], [r, h] = D[k]; poe(k, r + 0.25, 4.2, 19, (x, z, yaw, R) => { pecas.push({ k, x, z, yaw, solto: 1 }); cols.push(cyl(x, z, r, 0, h, { m: 'none' })); if (R() < 0.8) junta(x, z, yaw, r + 0.75, 0); }, 40); }
  return { cols, pecas, spots };
}

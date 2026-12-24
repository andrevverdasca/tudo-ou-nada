// Corrida de carros em cima da mesa: circuito fechado que muda com a semente
import { box, rng, stepCar, clamp } from './sim.js';
import { CARROS } from './carros.js';
export const LARG = 2.75, VOLTAS = 5, N = 96;
const cache = new Map();
export function pista(seed) {
  if (cache.has(seed)) return cache.get(seed); const R = rng(seed * 3 + 11); let L = null;
  for (let tent = 0; tent < 400; tent++) {
    const h = [2, 3, 4, 5].map((k) => [k, (R() - 0.3) * [3.6, 3.4, 1.6, 1.1][k - 2], R() * 6.283]), f = (a) => 12.6 + h.reduce((s, [k, m, q]) => s + m * Math.sin(k * a + q), 0), M = 720, raw = Array.from({ length: M }, (_, i) => { const a = i / M * 2 * Math.PI, r = f(a); return [Math.sin(a) * r, Math.cos(a) * r, r]; });
    if (raw.some((p) => p[2] > 17.6 || p[2] < 6.2)) continue; const ac = [0]; for (let i = 1; i <= M; i++) ac.push(ac[i - 1] + Math.hypot(raw[i % M][0] - raw[i - 1][0], raw[i % M][1] - raw[i - 1][1])); const tot = ac[M], P = []; let j = 0; for (let i = 0; i < N; i++) { const s = i / N * tot; while (ac[j + 1] < s) j++; const k = (s - ac[j]) / (ac[j + 1] - ac[j]), a = raw[j % M], b = raw[(j + 1) % M]; P.push({ x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k }); }
    let ok = true, torto = 0; const st = tot / N; P.forEach((p, i) => { const n = P[(i + 1) % N], q = P[(i + N - 1) % N]; p.yaw = Math.atan2(n.x - q.x, n.z - q.z); }); P.forEach((p, i) => { const n = P[(i + 1) % N]; let d = n.yaw - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.k = d / st; torto += Math.abs(d); if (Math.abs(p.k) > 0.235) ok = false; }); if (!ok || torto < 8.6) continue;
    for (let i = 0; i < N && ok; i++) for (let k = i + 12; k < N && ok; k++) if (N - (k - i) >= 12 && Math.hypot(P[i].x - P[k].x, P[i].z - P[k].z) < LARG * 2 + 1.2) ok = false; if (!ok) continue;
    // partida na zona mais direita
    let bi = 0, bm = 9; for (let i = 0; i < N; i++) { let s = 0; for (let k = -12; k <= 5; k++) s += Math.abs(P[(i + k + N) % N].k); if (s < bm) { bm = s; bi = i; } } L = { P: [...P.slice(bi), ...P.slice(0, bi)], tot }; break;
  }
  if (!L) { L = pista(seed + 1); cache.set(seed, L); return L; }
  const { P, tot } = L, cols = [], lado = (p, u) => ({ x: p.x + Math.cos(p.yaw) * u, z: p.z - Math.sin(p.yaw) * u }); L.lado = lado; L.muros = [[], []];
  for (const [w, s] of [[0, 1], [1, -1]]) for (let i = 0; i < N; i++) { const a = lado(P[i], s * (LARG + 0.2)), b = lado(P[(i + 1) % N], s * (LARG + 0.2)), l = Math.hypot(b.x - a.x, b.z - a.z); L.muros[w].push(a); if (l > 0.12) cols.push(box((a.x + b.x) / 2, 0.45, (a.z + b.z) / 2, 0.2, 0.45, l / 2 + 0.08, Math.atan2(b.x - a.x, b.z - a.z), { m: 'none' })); }
  const V = rng(seed + 5); L.turbo = [0.3, 0.55, 0.8].map((f) => { const i = Math.floor((f + (V() - 0.5) * 0.1) * N) % N, q = lado(P[i], (V() - 0.5) * 2.4); return { ...q, yaw: P[i].yaw }; }); L.oleo = [0.42, 0.68].map((f) => { const i = Math.floor((f + (V() - 0.5) * 0.1) * N) % N; return lado(P[i], (V() - 0.5) * 3); });
  L.cols = cols; if (cache.size > 40) cache.clear(); cache.set(seed, L); return L;
}
export const grelha = (L, i) => { const p = L.P[(N - 3 - Math.floor(i / 2) * 3 - (i % 2) + N) % N], q = L.lado(p, i % 2 ? -1.25 : 1.25); return { x: q.x, y: 0, z: q.z, yaw: p.yaw }; };
export const perto = (L, x, z) => { let b = 0, d = 1e9; for (let i = 0; i < N; i++) { const p = L.P[i], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; b = i; } } return b; };
// a ficha do carro na mesa: mais lento em número, mas os melhores continuam a ser melhores
const F = {}; export const ficha = (k) => (F[k] ??= (() => { const S = CARROS[k] || CARROS.chaco, q = (S.v - 11) / 13; return { ...S, v: 9.2 + q * 4.6, a: 6.5 + (S.a - 7) / 16 * 6, t: 3.35 + (S.t - 2) * 0.35, g: 6 + (S.g - 5) * 0.45 }; })());
export function passoCarro(c, btn, env, dt) {
  const L = env.pista, S = ficha(c.k), t = c.y < 0.2 && L.turbo.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 1.35), o = !t && c.y < 0.2 && L.oleo.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < 1.15); if (t) c.tb = 0.55; if (o) c.ol = 0.5; c.tb = Math.max(0, (c.tb || 0) - 1 / 30); c.ol = Math.max(0, (c.ol || 0) - 1 / 30);
  stepCar(c, btn, c.tb || c.ol ? { ...S, v: S.v * (c.tb ? 1.4 : 1), a: S.a * (c.tb ? 3 : 1), g: c.ol ? 0.9 : S.g, t: c.ol ? S.t * 1.35 : S.t } : S, env, dt); return t;
}

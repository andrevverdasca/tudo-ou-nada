// Cinco jogos com física própria: tanques, aviões, motas de néon, feiticeiros e assalto ao cofre
import { box, cyl, rng, clamp, angDiff, toca, BTN } from './sim.js';
const PI = Math.PI;
const longe = (L, x, z, d) => L.every((q) => Math.hypot(q.x - x, q.z - z) > d + (q.q || 0));
const tuds = (env) => (env.dyn ? [...(env.cols || []), ...env.dyn(env.t, env.S)] : env.cols || []);

// ---------- tanques ----------
export const zonaT = (t) => clamp(20.5 - Math.max(0, t - 32) * 0.42, 6.5, 20.5);
export const OBUS = { v: 13, r: 0.27, y: 0.95 };
export function mapaT(seed) {
  const R = rng(seed * 7 + 3), cols = [cyl(0, 0, 1.7, 0, 2.2, { m: 'pedra' })], P = [{ x: 0, z: 0, q: 2.4 }], cx = [];
  for (let k = 0, n = 0; k < 400 && n < 6; k++) { const a = R() * PI, r = 4.6 + R() * 9, x = Math.sin(a) * r, z = Math.cos(a) * r, w = 1.5 + R() * 1.4, yaw = Math.round(R() * 4) * PI / 4 + a; if (!longe(P, x, z, 2.3 + w)) continue; n++; for (const s of [1, -1]) { P.push({ x: x * s, z: z * s, q: w }); cols.push(box(x * s, 0.7, z * s, w, 0.7, 0.42, yaw, { m: n % 2 ? 'caixa' : 'espuma' })); } }
  for (let k = 0, n = 0; k < 400 && n < 8; k++) { const a = R() * PI, r = 3.6 + R() * 11, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!longe(P, x, z, 1.5)) continue; n++; for (const s of [1, -1]) { P.push({ x: x * s, z: z * s, q: 0.8 }); cx.push(box(x * s, 0.65, z * s, 0.72, 0.65, 0.72, R() * 0.6, { m: 'none', idc: cx.length })); } }
  return { cols, cx };
}
export function passoObus(o, env, dt) { // devolve o colisor em que bateu, ou 1 se foi a borda; muda a direção como uma bola de bilhar
  o.x += o.vx * dt; o.z += o.vz * dt; let hit = null; const b = { x: o.x, z: o.z, r: o.r };
  for (const c of tuds(env)) { if (c.ghost) continue; const n = toca(b, c); if (!n || o.y > n.top || o.y < n.bot) continue; const v = o.vx * n.nx + o.vz * n.nz; o.x += n.nx * n.pen; o.z += n.nz * n.pen; b.x = o.x; b.z = o.z; if (v < 0) { o.vx -= 2 * v * n.nx; o.vz -= 2 * v * n.nz; hit = c; } }
  const d = Math.hypot(o.x, o.z), L = env.R - o.r; if (d > L) { const nx = o.x / d, nz = o.z / d, v = o.vx * nx + o.vz * nz; o.x = nx * L; o.z = nz * L; if (v > 0) { o.vx -= 2 * v * nx; o.vz -= 2 * v * nz; hit = 1; } }
  return hit;
}

// ---------- aviões de papel ----------
export const TETO = 14.5;
export function mapaA(seed) { const R = rng(seed * 5 + 1), cols = [], P = []; for (let k = 0; k < 300 && cols.length < 6; k++) { const a = R() * PI * 2, r = 3 + R() * 12, x = Math.sin(a) * r, z = Math.cos(a) * r; if (!longe(P, x, z, 7)) continue; P.push({ x, z }); cols.push(cyl(x, z, 1.15 + R() * 0.5, 0, 4 + R() * 6, { m: 'torre' })); } return cols; }
export function passoAviao(b, btn, yaw, env, dt) {
  if (b.stun > 0) b.stun = Math.max(0, b.stun - dt); b.yaw = yaw; b.gr = false; if (env.frozen) { b.vx = b.vy = b.vz = 0; return; }
  let sp = Math.hypot(b.vx, b.vy, b.vz), dx, dy, dz; if (sp < 0.5) { dx = Math.sin(b.face); dy = 0; dz = Math.cos(b.face); sp = 9; } else { dx = b.vx / sp; dy = b.vy / sp; dz = b.vz / sp; }
  if (b.stun > 0) { sp *= 1 - 0.5 * dt; dy -= 0.8 * dt; } else {
    let p = clamp(b.pitch || 0, -1.15, 1.15); if (b.y > TETO - 1.5) p = Math.min(p, (TETO - b.y) * 0.4); if (b.y < 3.4) p = Math.max(p, (2.1 - b.y) * 0.6); let tx = Math.sin(yaw) * Math.cos(p), ty = Math.sin(p), tz = Math.cos(yaw) * Math.cos(p); const rr = Math.hypot(b.x, b.z), f = (rr - (env.R - 4)) / 3.4; if (f > 0 && dx * b.x + dz * b.z > 0) { const k = Math.min(1.6, f * 1.6); tx -= b.x / rr * k; tz -= b.z / rr * k; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; }
    const c = clamp(dx * tx + dy * ty + dz * tz, -1, 1), an = Math.acos(c), w = 2.75 * Math.sqrt(10 / sp) * dt; if (an > 1e-4) { const k = Math.min(1, w / an); if (an > 3) { tx = dz; ty = 0.1; tz = -dx; } const s = Math.sin(Math.min(an, 3)); const A = Math.sin((1 - k) * Math.min(an, 3)) / s, B = Math.sin(k * Math.min(an, 3)) / s; dx = dx * A + tx * B; dy = dy * A + ty * B; dz = dz * A + tz * B; }
    const want = (btn & BTN.F ? 14.5 : btn & BTN.B ? 7 : 10.5) - dy * 2.2; sp += (want - sp) * (1 - Math.exp(-2.4 * dt));
  }
  const l = Math.hypot(dx, dy, dz) || 1; b.vx = dx / l * sp; b.vy = dy / l * sp; b.vz = dz / l * sp; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.y < 0.55) { b.y = 0.55; if (b.vy < -4.5) b.bateu = 1; b.vy = Math.max(1.5, -b.vy * 0.6); } if (b.y > TETO) { b.y = TETO; b.vy = Math.min(0, b.vy); }
  const d = Math.hypot(b.x, b.z); if (d > env.R - 0.6) { const nx = b.x / d, nz = b.z / d, v = b.vx * nx + b.vz * nz; b.x = nx * (env.R - 0.6); b.z = nz * (env.R - 0.6); if (v > 0) { b.vx -= 1.4 * v * nx; b.vz -= 1.4 * v * nz; } }
  for (const c of env.cols) { const n = toca(b, c); if (!n || b.y > n.top || b.y + 0.8 < n.bot) continue; b.x += n.nx * n.pen; b.z += n.nz * n.pen; const v = b.vx * n.nx + b.vz * n.nz; if (v < 0) { b.vx -= 1.7 * v * n.nx; b.vz -= 1.7 * v * n.nz; if (v < -5) b.bateu = 1; } }
  b.face = Math.atan2(b.vx, b.vz);
}

// ---------- motas de néon ----------
export const RASTO = { h: 1.05, vida: (t) => Math.min(24, 9 + t * 0.28), salta: 0.3 };
export const raioM = (t) => clamp(20.6 - Math.max(0, t - 28) * 0.22, 8, 20.6);
export function mapaM(seed) { const R = rng(seed * 11 + 5), cols = []; for (let i = 0; i < 2; i++) { const a = 0.4 + i * 1.57 + R() * 0.9, r = 5 + R() * 4.5, q = 0.8 + R() * 0.5; for (const s of [1, -1]) cols.push(cyl(Math.sin(a) * r * s, Math.cos(a) * r * s, q, 0, 1.6, { m: 'fichas' })); } return cols; }
export function passoMota(b, btn, yaw, env, dt) {
  b.yaw = yaw; b.en ??= 0.6; const jp = !!(btn & BTN.JUMP), je = jp && !b.jh; b.jh = jp; if (env.frozen) { b.vx = b.vy = b.vz = 0; b.gr = true; return; }
  let sp = Math.hypot(b.vx, b.vz), h = sp > 0.5 ? Math.atan2(b.vx, b.vz) : b.face; if (sp < 0.5) sp = 6; const w = (b.gr ? 3.7 : 1.3) * dt; h += clamp(angDiff(yaw, h), -w, w);
  const tb = btn & BTN.F && b.en > 0; b.en = clamp(b.en + (tb ? -0.4 : 0.085) * dt, 0, 1); b.tb = !!tb; const want = (tb ? 14 : btn & BTN.B ? 6.4 : 9.4) * Math.min(1, 0.5 + env.t * 0.17); sp += (want - sp) * (1 - Math.exp(-(want > sp ? 3.4 : 2.6) * dt));
  if (je && b.gr && b.en >= RASTO.salta) { b.en -= RASTO.salta; b.vy = 7.8; b.gr = false; b.jumped = true; } b.vy = b.gr ? 0 : b.vy - 22 * dt; b.vx = Math.sin(h) * sp; b.vz = Math.cos(h) * sp; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; if (b.y <= 0 && !b.gr) { b.y = 0; b.vy = 0; b.gr = true; }
  const d = Math.hypot(b.x, b.z), L = raioM(env.t) - 0.5; if (d > L) { const nx = b.x / d, nz = b.z / d; b.x = nx * L; b.z = nz * L; const s = b.vx * nz - b.vz * nx >= 0 ? 1 : -1; b.vx = nz * s * sp; b.vz = -nx * s * sp; }
  for (const c of env.cols) { const n = toca({ x: b.x, z: b.z, r: 0.34 }, c); if (n && b.y < n.top) b.bateu = 1; } b.face = Math.atan2(b.vx, b.vz);
}
// distância de um segmento (p para q) a outro (a para b); 0 quando se cruzam
export function cruza(px, pz, qx, qz, a, b) { const rx = qx - px, rz = qz - pz, sx = b.x - a.x, sz = b.z - a.z, D = rx * sz - rz * sx; if (Math.abs(D) < 1e-9) return -1; const t = ((a.x - px) * sz - (a.z - pz) * sx) / D, u = ((a.x - px) * rz - (a.z - pz) * rx) / D; return t >= 0 && t <= 1 && u >= -0.02 && u <= 1.02 ? t : -1; }

// ---------- feiticeiros ----------
export const discoR = (t) => clamp(14.5 - Math.max(0, t - 10) * 0.17, 4.2, 14.5);
export const CARTAS = [['♠', 'Meteoro'], ['♦', 'Gelo'], ['♣', 'Ventania'], ['♥', 'Cura'], ['★', 'Joker, troca de lugar']];
export function mapaF(seed) { const R = rng(seed * 3 + 7), cols = []; for (let i = 0; i < 2; i++) { const a = 0.5 + i * 1.5 + R() * 0.7, r = 5 + R() * 3; for (const s of [1, -1]) cols.push(box(Math.sin(a) * r * s, 1.45, Math.cos(a) * r * s, 0.9, 0.65, 0.5, R() * PI, { m: 'caixa' })); } return cols; }

// ---------- assalto ----------
export const cofreP = (si, nS) => { const a = nS > 2 ? (si / nS) * PI * 2 : -PI / 2 + si * PI; return { x: Math.sin(a) * 15.6, z: Math.cos(a) * 15.6, a }; };
export const COFRE_R = 2.7;
export function mapaC(seed) { const R = rng(seed * 13 + 1), cols = [cyl(0, 0, 2.1, 0, 1.5, { m: 'none' })]; for (let i = 0; i < 3; i++) { const a = 0.35 + i * 1.05 + R() * 0.35, r = 7.2 + R() * 2.4; for (const s of [1, -1]) cols.push(box(Math.sin(a) * r * s, 0.62, Math.cos(a) * r * s, 1.3 + R() * 0.7, 0.62, 0.6, a + PI / 2 + (R() - 0.5), { m: i % 2 ? 'caixa' : 'espuma' })); } return cols; }

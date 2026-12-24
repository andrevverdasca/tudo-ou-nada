// Física partilhada entre servidor (autoridade) e cliente (previsão).
export const DT = 1 / 30;
export const BTN = { F: 1, B: 2, L: 4, R: 8, JUMP: 16, ACT: 32, ALT: 64 };
export const STEP = 0.38;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const angDiff = (a, b) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export const box = (x, y, z, hx, hy, hz, yaw = 0, o) => ({ k: 0, x, y, z, hx, hy, hz, yaw, ...o });
export const cyl = (x, z, r, y0, y1, o) => ({ k: 1, x, z, r, y0, y1, ...o });

export function newBody(x = 0, y = 0, z = 0, yaw = 0) {
  return { x, y, z, vx: 0, vy: 0, vz: 0, yaw, face: yaw, pitch: 0, r: 0.42, h: 1.7, gr: true, stun: 0, coy: 0, jb: 0, jh: false, mod: { spd: 1, jmp: 1, acc: 1, kb: 1 } };
}

const tmp = { top: 0, bot: 0, over: false, inside: false, nx: 0, nz: 0, pen: 0 };
// relação horizontal entre cilindro do corpo e colisor
function relate(b, c) {
  if (c.k === 1) {
    const dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot(dx, dz);
    if (d >= c.r + b.r) return false;
    tmp.top = c.y1; tmp.bot = c.y0;
    tmp.over = d < c.r + b.r * 0.35;
    tmp.inside = d < c.r;
    tmp.pen = c.r + b.r - d;
    if (d > 1e-5) { tmp.nx = dx / d; tmp.nz = dz / d; } else { tmp.nx = 1; tmp.nz = 0; }
    return true;
  }
  const dx = b.x - c.x, dz = b.z - c.z;
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
  const ax = Math.abs(lx), az = Math.abs(lz);
  if (ax >= c.hx + b.r || az >= c.hz + b.r) return false;
  tmp.top = c.y + c.hy; tmp.bot = c.y - c.hy;
  if (c.tel || c.ramp) { const q = clamp(lz, -c.hz, c.hz), d = (c.ramp || 0) * q; tmp.top -= (c.tel || 0) * Math.abs(q) + d; tmp.bot -= d; } // telhado de duas águas ou toldo
  let nlx, nlz, pen;
  const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
  const ex = lx - qx, ez = lz - qz, ed = Math.hypot(ex, ez);
  if (ed > 1e-6) {
    if (ed >= b.r) return false;
    nlx = ex / ed; nlz = ez / ed; pen = b.r - ed;
    tmp.inside = false; tmp.over = ed < b.r * 0.35;
  } else {
    const px = c.hx - ax, pz = c.hz - az;
    if (px < pz) { nlx = Math.sign(lx) || 1; nlz = 0; pen = px + b.r; } else { nlx = 0; nlz = Math.sign(lz) || 1; pen = pz + b.r; }
    tmp.inside = true; tmp.over = true;
  }
  tmp.nx = nlx * cs + nlz * sn; tmp.nz = -nlx * sn + nlz * cs; tmp.pen = pen;
  return true;
}

// env: { cols, dyn(t,S), S, t, R, rimH, floor(x,z,S), G, spd, acc, fric, jump, jet, frozen, lock }
export function stepBody(b, btn, yaw, env, dt = DT) {
  const m = b.mod;
  if (b.stun > 0) b.stun = Math.max(0, b.stun - dt);
  b.yaw = yaw;
  let ix = 0, iz = 0;
  const free = b.stun <= 0 && !env.frozen && !env.lock;
  if (free) {
    const f = (btn & BTN.F ? 1 : 0) - (btn & BTN.B ? 1 : 0), r = (btn & BTN.R ? 1 : 0) - (btn & BTN.L ? 1 : 0);
    if (f || r) {
      const s = Math.sin(yaw), c = Math.cos(yaw);
      ix = s * f - c * r; iz = c * f + s * r;
      const l = Math.hypot(ix, iz); ix /= l; iz /= l;
    }
  }
  const spd = (env.spd ?? 7) * m.spd * (b.gm ?? 1);
  if (b.stun > 0) {
    const k = Math.exp(-(b.gr ? env.sfric ?? 2.6 : 0.4) * dt);
    b.vx *= k; b.vz *= k;
  } else {
    let acc = (b.gr ? env.acc ?? 62 : env.air ?? 24) * m.acc * dt;
    const tx = ix * spd - b.vx, tz = iz * spd - b.vz, tl = Math.hypot(tx, tz);
    if (env.glide && !ix && !iz) acc *= env.glide;
    if (tl > acc) { b.vx += (tx / tl) * acc; b.vz += (tz / tl) * acc; } else { b.vx += tx; b.vz += tz; }
    if (ix || iz) b.face = Math.atan2(ix, iz);
  }
  const jp = !!(btn & BTN.JUMP);
  if (jp && !b.jh) b.jb = 0.13;
  b.jh = jp;
  b.jb -= dt;
  b.coy = b.gr ? 0.1 : b.coy - dt;
  const G = env.G ?? 24;
  if (free && env.jet) {
    if (jp) b.vy = Math.min(b.vy + 46 * dt, 7.5);
  } else if (free && b.jb > 0 && b.coy > 0 && env.jump !== 0) {
    b.vy = (env.jump ?? 9.4) * m.jmp; b.jb = 0; b.coy = 0; b.gr = false; b.jumped = true;
  }
  b.vy -= G * dt;
  if (b.vy < -26) b.vy = -26;
  const py = b.y;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  let gy = env.floor ? env.floor(b.x, b.z, env.S, b) : 0, gc = null;
  if (!(py >= gy - STEP)) gy = -Infinity;
  const test = (c) => {
    if (!relate(b, c)) return;
    if (py >= tmp.top - STEP) {
      if (tmp.over && tmp.top > gy) { gy = tmp.top; gc = c; }
    } else if (b.y + b.h > tmp.bot && b.y < tmp.top) {
      if (b.vy > 0 && py + b.h <= tmp.bot + 0.12) { if (tmp.over) { b.y = tmp.bot - b.h; b.vy = 0; } return; }
      if (py + b.h <= tmp.bot + 0.12) return;
      b.x += tmp.nx * tmp.pen; b.z += tmp.nz * tmp.pen;
      const vn = b.vx * tmp.nx + b.vz * tmp.nz;
      if (vn < 0) { const e = 1 + (env.rest ?? 0); b.vx -= vn * e * tmp.nx; b.vz -= vn * e * tmp.nz; }
      if (c.hit && b.stun <= 0.2) { b.vx = tmp.nx * c.hit; b.vz = tmp.nz * c.hit; b.vy = c.hit * 0.45; b.stun = 0.75; b.gr = false; b.wasHit = true; }
    }
  };
  if (env.cols) for (const c of env.cols) test(c);
  if (env.dyn) for (const c of env.dyn(env.t, env.S)) test(c);
  const wasG = b.gr; b.gr = false;
  if (b.vy <= 0 && b.y <= gy + (wasG ? 0.12 : 0)) {
    b.y = gy;
    if (gc && gc.bounce && b.stun <= 0) { b.vy = gc.bounce; b.bounced = true; } else {
      b.vy = gc?.vy && gc.vy > 0 ? 0 : 0; b.gr = true;
      if (gc) {
        if (gc.vx) b.x += gc.vx * dt; if (gc.vz) b.z += gc.vz * dt;
        if (gc.w) { const a = gc.w * dt, ox = b.x - gc.x, oz = b.z - gc.z, cs = Math.cos(a), sn = Math.sin(a); b.x = gc.x + ox * cs + oz * sn; b.z = gc.z - ox * sn + oz * cs; }
      }
    }
  }
  if (env.top && b.y > env.top) { b.y = env.top; if (b.vy > 0) b.vy = 0; }
  if (env.wall) { const X = env.wall[0] - b.r, Z = env.wall[1] - b.r; if (Math.abs(b.x) > X) { b.x = Math.sign(b.x) * X; b.vx = 0; } if (Math.abs(b.z) > Z) { b.z = Math.sign(b.z) * Z; b.vz = 0; } }
  if (env.R) {
    const d = Math.hypot(b.x, b.z), lim = env.R - b.r;
    if (d > lim && b.y < (env.rimH ?? 99) && b.y > -0.6) {
      const nx = b.x / d, nz = b.z / d; b.x = nx * lim; b.z = nz * lim;
      const vn = b.vx * nx + b.vz * nz; if (vn > 0) { b.vx -= vn * 1.25 * nx; b.vz -= vn * 1.25 * nz; }
    }
  }
}

// separa dois corpos. half: só move o primeiro (previsão do cliente)
export function separate(a, b, env, only) {
  if (a.y > b.y + b.h || b.y > a.y + a.h) return false;
  const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), lim = a.r + b.r;
  if (d >= lim) return false;
  const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0, p = (lim - d) * 0.5;
  a.x += nx * p; a.z += nz * p;
  if (!only) { b.x -= nx * p; b.z -= nz * p; }
  const rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (rv < 0) {
    const e = env?.rest ?? 0, j = -(1 + e) * rv * 0.5 * (env?.bump ?? 1);
    a.vx += j * nx; a.vz += j * nz;
    if (!only) { b.vx -= j * nx; b.vz -= j * nz; }
    return -rv;
  }
  return 0.001;
}

// esfera solta (bolas, granadas). o: {x,y,z,vx,vy,vz,r}
export function stepBall(o, env, dt = DT, rest = 0.62, fric = 0.5) {
  o.vy -= (o.G ?? 22) * dt;
  const py = o.y;
  o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
  let hit = 0;
  const b = { x: o.x, y: o.y - o.r, z: o.z, r: o.r, h: o.r * 2 };
  let gy = env.floor ? env.floor(o.x, o.z, env.S, b) : 0;
  if (py - o.r < gy - 0.5) gy = -Infinity;
  const test = (c) => {
    if (c.soft) return;
    b.x = o.x; b.z = o.z; b.y = o.y - o.r;
    if (!relate(b, c)) return;
    if (py - o.r >= tmp.top - 0.3) { if (tmp.over && tmp.top > gy) gy = tmp.top; } else if (b.y < tmp.top && b.y + b.h > tmp.bot) {
      o.x += tmp.nx * tmp.pen; o.z += tmp.nz * tmp.pen;
      const vn = o.vx * tmp.nx + o.vz * tmp.nz;
      if (vn < 0) { o.vx -= (1 + rest) * vn * tmp.nx; o.vz -= (1 + rest) * vn * tmp.nz; hit = Math.max(hit, -vn); }
    }
  };
  if (env.cols) for (const c of env.cols) test(c);
  if (env.dyn) for (const c of env.dyn(env.t, env.S)) test(c);
  if (o.y - o.r <= gy) {
    o.y = gy + o.r;
    if (o.vy < -1.6) { hit = Math.max(hit, -o.vy); o.vy = -o.vy * rest; } else o.vy = 0;
    const k = Math.exp(-fric * dt); o.vx *= k; o.vz *= k;
    o.gr = true;
  } else o.gr = false;
  if (env.wall) { const X = env.wall[0] - o.r, Z = env.wall[1] - o.r; if (Math.abs(o.x) > X) { o.x = Math.sign(o.x) * X; if (o.vx * o.x > 0) o.vx *= -rest; } if (Math.abs(o.z) > Z) { o.z = Math.sign(o.z) * Z; if (o.vz * o.z > 0) o.vz *= -rest; } }
  if (env.R) {
    const d = Math.hypot(o.x, o.z), lim = env.R - o.r;
    if (d > lim && o.y > -0.5 && o.y < (env.rimH ?? 99)) {
      const nx = o.x / d, nz = o.z / d; o.x = nx * lim; o.z = nz * lim;
      const vn = o.vx * nx + o.vz * nz; if (vn > 0) { o.vx -= (1 + rest) * vn * nx; o.vz -= (1 + rest) * vn * nz; hit = Math.max(hit, vn); }
    }
  }
  return hit;
}

// raio contra colisores: devolve distância ou Infinity
export function rayCols(ox, oy, oz, dx, dy, dz, env, max = 200) {
  let best = max;
  const each = (c) => {
    if (c.ghost) return;
    if (c.k === 1) {
      const px = ox - c.x, pz = oz - c.z, A = dx * dx + dz * dz, B = px * dx + pz * dz, C = px * px + pz * pz - c.r * c.r;
      if (A > 1e-9) {
        const D = B * B - A * C; if (D < 0) return;
        const t = (-B - Math.sqrt(D)) / A;
        if (t > 0 && t < best) { const y = oy + dy * t; if (y > c.y0 && y < c.y1) best = t; }
      }
      if (Math.abs(dy) > 1e-6) { const t = (c.y1 - oy) / dy; if (t > 0 && t < best) { const x = px + dx * t, z = pz + dz * t; if (x * x + z * z < c.r * c.r) best = t; } }
      return;
    }
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), qx = ox - c.x, qz = oz - c.z;
    const lx = qx * cs - qz * sn, lz = qx * sn + qz * cs, ly = oy - c.y;
    const ax = dx * cs - dz * sn, az = dx * sn + dz * cs;
    let t0 = 0, t1 = best;
    for (const [p, d, h] of [[lx, ax, c.hx], [ly, dy, c.hy], [lz, az, c.hz]]) {
      if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return; continue; }
      let a = (-h - p) / d, b = (h - p) / d; if (a > b) { const q = a; a = b; b = q; }
      if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return;
    }
    if (t0 > 0 && t0 < best) best = t0;
  };
  if (env.cols) for (const c of env.cols) each(c);
  if (env.dyn) for (const c of env.dyn(env.t, env.S)) each(c);
  if (dy < -1e-6) { const t = -oy / dy; if (t > 0 && t < best && (!env.floor || env.floor(ox + dx * t, oz + dz * t, env.S, null) === 0)) best = t; }
  return best;
}
// raio contra cápsula vertical simplificada (cilindro + esferas)
export function rayBody(ox, oy, oz, dx, dy, dz, b, grow = 0) {
  const r = b.r + grow, px = ox - b.x, pz = oz - b.z, A = dx * dx + dz * dz, B = px * dx + pz * dz, C = px * px + pz * pz - r * r;
  if (A < 1e-9) return Infinity;
  const D = B * B - A * C; if (D < 0) return Infinity;
  const t = (-B - Math.sqrt(D)) / A; if (t < 0) return Infinity;
  const y = oy + dy * t; return y > b.y - 0.1 - grow && y < b.y + b.h + 0.1 + grow ? t : Infinity;
}
export function raySphere(ox, oy, oz, dx, dy, dz, s, r) {
  const px = ox - s.x, py = oy - s.y, pz = oz - s.z, B = px * dx + py * dy + pz * dz, C = px * px + py * py + pz * pz - r * r, D = B * B - C;
  if (D < 0) return Infinity; const t = -B - Math.sqrt(D); return t > 0 ? t : Infinity;
}
export const dirOf = (yaw, pitch) => { const c = Math.cos(pitch); return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c]; };

// partes do corpo: 0 original, 1 vendida, 2 remendo
export const PARTS = {
  orelhaE: { n: 'Orelha esquerda', p: 120, s: 'orelha' }, orelhaD: { n: 'Orelha direita', p: 120, s: 'orelha' },
  nariz: { n: 'Nariz', p: 150, s: 'nariz' },
  olho: { n: 'Olho esquerdo', p: 220, s: 'olho' },
  dedo1: { n: 'Mindinho esquerdo', p: 45, s: 'dedo' }, dedo2: { n: 'Anelar esquerdo', p: 45, s: 'dedo' }, dedo3: { n: 'Médio esquerdo', p: 55, s: 'dedo' }, dedo4: { n: 'Polegar esquerdo', p: 70, s: 'dedo' },
  dedo5: { n: 'Mindinho direito', p: 45, s: 'dedo' }, dedo6: { n: 'Anelar direito', p: 45, s: 'dedo' }, dedo7: { n: 'Médio direito', p: 55, s: 'dedo' }, dedo8: { n: 'Polegar direito', p: 70, s: 'dedo' },
  braco: { n: 'Braço esquerdo', p: 260, s: 'braco' },
  pernaE: { n: 'Perna esquerda', p: 340, s: 'perna' }, pernaD: { n: 'Perna direita', p: 340, s: 'perna' },
  enchimento: { n: 'Metade do enchimento', p: 200, s: 'enchimento' },
};
Object.setPrototypeOf(PARTS, null);
export const PART_IDS = Object.keys(PARTS);
export const sellPrice = (id, st) => (st === 2 ? Math.round(PARTS[id].p * 0.35 / 5) * 5 : PARTS[id].p);
export const fixPrice = (id) => Math.round((PARTS[id].p * 1.6) / 5) * 5;
const st = (parts, id) => (parts && parts[id] ? parts[id][0] : 0);
export const partState = st;
// efeito das partes no jogo
export function modsOf(parts) {
  const w = (id) => [0, 1, 0.25][st(parts, id)];
  const legs = w('pernaE') + w('pernaD');
  let fingers = 0; for (let i = 1; i <= 8; i++) fingers += w('dedo' + i);
  return {
    spd: 1 - legs * 0.17, jmp: 1 - legs * 0.13, acc: 1 - legs * 0.2 - w('nariz') * 0.04,
    kb: 1 + w('enchimento') * 0.45,
    push: 1 - w('braco') * 0.35,
    sway: fingers * 0.16 + w('olho') * 0.5, deaf: w('orelhaE') * 0.5 + w('orelhaD') * 0.5,
    blind: st(parts, 'olho'), limp: legs,
  };
}

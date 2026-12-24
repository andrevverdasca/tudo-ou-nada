// Definições dos minijogos e arenas. Tudo o que é função do tempo é igual no servidor e no cliente.
import { casino } from './casino.js';
import { pista, grelha } from './pista.js';
import { box, cyl, rng, clamp } from './sim.js';
import { mapaT, zonaT, mapaA, passoAviao, mapaM, passoMota, mapaF, discoR, mapaC, cofreP } from './novos.js';
const PI = Math.PI, NOF = () => -Infinity;
const ring = (r, y = 0) => (si, pi, nS, size) => {
  const a = size === 1 && nS > 2 ? (si / nS) * PI * 2 : -PI / 2 + si * PI + (pi - (size - 1) / 2) * 0.5;
  return { x: Math.sin(a) * r, y, z: Math.cos(a) * r, yaw: a + PI };
};
const lines = (d, gap = 3, y = 0) => (si, pi, nS, size) => ({ x: si ? d : -d, y, z: (pi - (size - 1) / 2) * gap, yaw: si ? -PI / 2 : PI / 2 });
const row = (z, gap = 3.2, y = 0) => (si, pi, nS, size) => { const n = nS * size, i = pi * nS + si; return { x: (i - (n - 1) / 2) * gap, y, z, yaw: 0 }; };

export const laserAngs = (t) => {
  t = Math.max(0, t); const a = 0.85 * t + 0.011 * t * t, o = [a, a + PI];
  if (t > 13.5) { const u = t - 13.5, b = PI / 2 + 0.85 * 13.5 - 0.62 * u; o.push(b); if (t > 30) o.push(b + PI); }
  return o;
};
export const laserOn = (t, k) => (k < 2 && t > 1.5) || (k === 2 ? t > 16 : t > 32.5);
export const bolasR = (t) => clamp(11.5 - Math.max(0, t - 14) * 0.17, 4, 11.5);
export const lavaY = (t) => -0.6 + Math.max(0, t - 8) * 0.25;
export const sumoR = (t) => clamp(9.5 - Math.max(0, t - 8) * 0.16, 3.2, 9.5);
export const hoopPos = (t, i) => (i === 0 ? { x: Math.sin(t * 0.8) * 6, y: 3.6, z: 6, p: 2 } : i === 1 ? { x: -9 + Math.sin(t * 0.5) * 2, y: 4.4, z: 9, p: 2 } : { x: 9 * Math.cos(t * 0.6), y: 5.6, z: 13, p: 3 });
export const goalZ = (t) => Math.sin(t * 0.55) * 5;
export const TG = { pintar: { n: 16, s: 2.2 }, placas: { n: 12, s: 2, y: [7, 2] }, cor: { n: 8, s: 2.6, y: 3 } };
export const tileAt = (g, x, z) => { const ix = Math.floor(x / g.s + g.n / 2), iz = Math.floor(z / g.s + g.n / 2); return ix < 0 || iz < 0 || ix >= g.n || iz >= g.n ? -1 : iz * g.n + ix; };
export const tilePos = (g, i) => ({ x: ((i % g.n) - g.n / 2 + 0.5) * g.s, z: (Math.floor(i / g.n) - g.n / 2 + 0.5) * g.s });
export const inDisc = (g, i, r) => { const p = tilePos(g, i); return Math.hypot(p.x, p.z) < r; };
export const CORES = [['Vermelho', 0xe2433b], ['Azul', 0x3a7be0], ['Amarelo', 0xf4c32c], ['Verde', 0x43b04d]];

const field = (hx, hz, gate) => {
  const w = [box(0, 0.6, hz + 0.4, hx + 0.8, 0.6, 0.4, 0, { m: 'espuma' }), box(0, 0.6, -hz - 0.4, hx + 0.8, 0.6, 0.4, 0, { m: 'espuma' })];
  if (!gate) w.push(box(hx + 0.4, 0.6, 0, 0.4, 0.6, hz, 0, { m: 'espuma' }), box(-hx - 0.4, 0.6, 0, 0.4, 0.6, hz, 0, { m: 'espuma' }));
  return w;
};

// percurso da corrida de obstáculos
const RR = 15.5;
function obby(seed) {
  const R = rng(seed), cols = [], route = [], dyns = [], check = [];
  let u = 0, y = 2;
  const P = (u0, u1, yy, dr = 0, half = 2.1, o) => {
    const a = (u0 + u1) / 2 / RR, r = RR + dr;
    const c = box(Math.sin(a) * r, yy - 0.4, Math.cos(a) * r, (u1 - u0) / 2, 0.4, half, a, { m: 'madeira', ...o });
    cols.push(c); route.push({ x: c.x, y: yy, z: c.z, u: (u0 + u1) / 2 }); return c;
  };
  const cp = () => check.push({ u, x: route[route.length - 1].x, y: y + 0.1, z: route[route.length - 1].z, yaw: u / RR + PI / 2 });
  P(-3, 3.4, y, 0, 3); u = 3.4; check.push({ u: 0, x: 0, y: y + 0.1, z: RR, yaw: PI / 2 });
  const pads = () => { for (let i = 0; i < 3; i++) { const dr = (R() - 0.5) * 2.4; y += 0.45; P(u + 1.8, u + 4.4, y, dr, 1.5); u += 4.4; } P(u + 1.6, u + 5, y); u += 5; cp(); };
  const bars = () => {
    P(u + 1.6, u + 9.2, y); const a1 = (u + 5.4) / RR, sp = 1.5 + R() * 0.7, yy = y, s = R() < 0.5 ? 1 : -1;
    cols.push(cyl(Math.sin(a1) * RR, Math.cos(a1) * RR, 0.35, y, y + 1.2, { m: 'metal' }));
    dyns.push((t) => box(Math.sin(a1) * RR, yy + 0.35, Math.cos(a1) * RR, 3.3, 0.16, 0.16, a1 + t * sp * s, { m: 'perigo', hit: 8, ghost: 1 }));
    u += 9.2; P(u, u + 3, y); u += 3; cp();
  };
  const movers = () => {
    for (let i = 0; i < 2; i++) {
      const a = (u + 4) / RR, yy = y, w = 1.1 + R() * 0.3, ph = i * 1.7, amp = 2.4;
      dyns.push((t) => { const r = RR + Math.sin(t * w + ph) * amp, v = Math.cos(t * w + ph) * amp * w; return box(Math.sin(a) * r, yy - 0.3, Math.cos(a) * r, 1.7, 0.3, 1.5, a, { m: 'movel', vx: Math.sin(a) * v, vz: Math.cos(a) * v }); });
      route.push({ x: Math.sin(a) * RR, y, z: Math.cos(a) * RR, u: u + 4, dyn: dyns.length - 1 });
      u += 5.6;
    }
    P(u + 1.9, u + 5.4, y); u += 5.4; cp();
  };
  const hammers = () => {
    P(u + 1.6, u + 9.8, y); const yy = y;
    for (let i = 0; i < 2; i++) { const a = (u + 3.6 + i * 3.9) / RR, w = 1.7 + R() * 0.6, ph = i * PI * 0.7; dyns.push((t) => { const r = RR + Math.sin(t * w + ph) * 3.2; return box(Math.sin(a) * r, yy + 0.95, Math.cos(a) * r, 0.55, 0.6, 0.7, a, { m: 'martelo', hit: 9, ghost: 1 }); }); }
    u += 9.8; P(u, u + 2.6, y); u += 2.6; cp();
  };
  const beam = () => { for (let i = 0; i < 3; i++) { y += 0.6; P(u + (i ? 0 : 1.5), u + 2.8, y, 0, 1.6); u += 2.8; } P(u + 0.2, u + 6.4, y, 0, 0.45, { m: 'perigo2' }); u += 6.4; P(u, u + 3, y); u += 3; cp(); };
  const parts = [pads, bars, movers, hammers, beam];
  for (let i = parts.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [parts[i], parts[j]] = [parts[j], parts[i]]; }
  for (const f of parts) f();
  const fin = P(u + 1.4, u + 7, y, 0, 3, { m: 'meta' }); u += 1.4;
  return { cols, route, check, finish: u, fin, dyn: (t) => dyns.map((f) => f(t)) };
}

function tower() {
  const cols = [cyl(0, 0, 1.1, 0, 13.2, { m: 'pedra' })], arms = [];
  for (let k = 0; k < 3; k++) {
    const arm = [];
    for (let i = 0; i < 16; i++) {
      const a = (k * PI * 2) / 3 + i * 0.36, r = 14.5 - i * 0.6, y = (i + 1) * 0.83;
      const c = box(Math.sin(a) * r, y - 0.25, Math.cos(a) * r, 1.6, 0.25, 1.4, a, { m: i % 3 === 2 ? 'espuma' : 'madeira' });
      cols.push(c); arm.push({ x: c.x, y, z: c.z });
    }
    arm.push({ x: 0, y: 13.8, z: 0 }); arms.push(arm);
  }
  return { cols, arms };
}

const covers = (seed, n, clear = 15.7) => {
  const R = rng(seed), c = [];
  for (let i = 0; i < n; i++) {
    const a = 0.3 + (i / n) * PI + R() * 0.25, r = 4.5 + R() * Math.min(9, clear - 6.7), x = Math.sin(a) * r, z = Math.cos(a) * r, big = R() < 0.45, w = big ? 1.6 : 0.9, h = big ? 1.1 : 0.75, yaw = R() * PI;
    for (const s of [1, -1]) c.push(box(x * s, h, z * s, w, h, 0.7, yaw, { m: big ? 'caixa' : 'espuma' }));
  }
  c.push(cyl(0, 0, 1.3, 0, 2.6, { m: 'pedra' }));
  return c;
};

// kind: 'elim' (último lado de pé) ou 'pontos'
export const GAMES = {
  sumo: { name: 'Sumo', desc: 'Empurra os outros para fora do ringue. Ele vai encolhendo!', ctl: 'Rato: empurrar', act: 'push', kind: 'elim', time: 50, ffa: 8, sizes: [1, 2, 3, 4], ic: '🥋',
    make: () => ({ floor: NOF, fallY: 1.2, below: 'agua', pushK: 1.25, dyn: (t) => [cyl(0, 0, sumoR(t), 2, 3, { m: 'ringue' })], spawn: ring(6, 3) }) },
  futebol: { name: 'Futebol', desc: 'Mete a bola na baliza adversária. As balizas mexem-se!', ctl: 'Rato: chutar', act: 'kick', kind: 'pontos', goal: 3, time: 75, sizes: [1, 2, 3, 4], ic: '⚽',
    make: () => ({ R: 0, wall: [17, 11], cols: field(17, 11), dyn: (t) => { const z = goalZ(t), v = Math.cos(t * 0.55) * 2.75; return [-1, 1].flatMap((s) => [box(s * 16.2, 1.1, z + 3, 0.8, 1.1, 0.14, 0, { m: 'poste', vz: v }), box(s * 16.2, 1.1, z - 3, 0.8, 1.1, 0.14, 0, { m: 'poste', vz: v })]); }, spawn: lines(8), mark: 'futebol' }) },
  raguebi: { name: 'Râguebi', desc: 'Leva a bola até à zona de ensaio do outro lado. Placa quem a tiver!', ctl: 'Rato: placar, ou passar se tiveres a bola', act: 'push', kind: 'pontos', goal: 3, time: 75, sizes: [1, 2, 3, 4], ic: '🏉',
    make: () => ({ wall: [18, 10.5], cols: field(18, 10.5), pushK: 1.1, reach: 2.7, spawn: lines(9), mark: 'raguebi' }) },
  alvos: { name: 'Tiro ao Alvo', desc: 'Acerta nos alvos. O dourado vale 3, a carta do Azar tira 2!', ctl: 'Rato: disparar', act: 'gun', view: 'fp', lock: true, kind: 'pontos', time: 35, ffa: 6, sizes: [1, 2, 3, 4], ic: '🎯', gun: { cd: 0.24, spread: 0 },
    make: () => ({ cols: [box(0, 0.45, -12.4, 15, 0.45, 0.35, 0, { m: 'madeira' }), box(0, 4, 17.4, 14, 4, 0.4, 0, { m: 'pano' })], spawn: row(-14), mark: 'relva' }) },
  patos: { name: 'Caça ao Pato', desc: 'Os patos de borracha voam. Abate mais do que os outros!', ctl: 'Rato: disparar', act: 'gun', view: 'fp', lock: true, kind: 'pontos', time: 35, ffa: 6, sizes: [1, 2, 3, 4], ic: '🦆', gun: { cd: 0.34, spread: 0 },
    make: () => ({ cols: [box(0, 0.45, -12.4, 15, 0.45, 0.35, 0, { m: 'madeira' })], spawn: row(-14), mark: 'relva' }) },
  tiroteio: { name: 'Tiroteio de Tinta', desc: 'Quatro tiros e o boneco rebenta. Mais eliminações ganha!', ctl: 'Rato: disparar, Espaço: saltar', act: 'gun', view: 'fp', kind: 'pontos', time: 60, ffa: 6, sizes: [1, 2, 3, 4], ic: '🔫', gun: { cd: 0.17, spread: 0.018 }, hp: 4, respawn: 2.2,
    make: (seed) => ({ R: 21, cols: covers(seed, 7), spd: 6.2, spawn: ring(17), mark: 'bordo' }) },
  snipers: { name: 'Duelo de Snipers', desc: 'Um tiro, uma cabeça a menos. Não há segunda vida!', ctl: 'Rato: disparar, botão direito: mira', act: 'gun', view: 'fp', scope: true, kind: 'elim', time: 60, sizes: [1, 2, 3, 4], ic: '🔭', gun: { cd: 1.5, spread: 0 }, hp: 1,
    make: (seed) => { const R = rng(seed), c = []; for (const s of [-1, 1]) { c.push(box(s * 17.5, 0.9, 0, 2.6, 0.9, 9, 0, { m: 'madeira' }), box(s * 14, 0.45, 0, 0.9, 0.45, 3, 0, { m: 'madeira' })); for (let i = -1; i <= 1; i++) c.push(box(s * 15.4, 2.7, i * 5.4 + (R() - 0.5) * 1.6, 0.35, 0.9, 1.35, 0, { m: 'caixa' })); } for (let i = 0; i < 4; i++) { const z = -9 + i * 6 + R() * 2; c.push(box((R() - 0.5) * 12, 1.1, z, 0.5 + R(), 1.1, 1 + R(), R() * 3, { m: 'espuma' })); } return { R: 21.5, cols: c, spd: 6, spawn: lines(18, 3.6, 1.8), mark: 'bordo' }; } },
  granadas: { name: 'Chuva de Granadas', desc: 'Atira granadas e manda os outros borda fora! Três vidas cada um.', ctl: 'Rato: atirar granada', act: 'throw', kind: 'elim', time: 60, ffa: 6, sizes: [1, 2, 3, 4], ic: '💣', cd: 0.75, hp: 3, lives: true,
    make: (seed) => { const c = [cyl(0, 0, 7.5, 2, 3, { m: 'pedra' })]; for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2 + (seed % 7); c.push(cyl(Math.sin(a) * 12.2, Math.cos(a) * 12.2, 2.9, 2, 3 + (i % 2) * 0.35, { m: 'madeira' })); } return { floor: NOF, fallY: 1.2, below: 'agua', cols: c, spawn: ring(5.5, 3) }; } },
  dardos: { name: 'Guerra de Dardos', desc: 'Espeta os outros com dardos. Dois e estão fora!', ctl: 'Rato: lançar dardo', act: 'throw', kind: 'elim', time: 60, ffa: 6, sizes: [1, 2, 3, 4], ic: '🏹', cd: 0.95, hp: 2,
    make: (seed) => ({ R: 20, cols: covers(seed + 3, 4, 15), spawn: ring(15), mark: 'feltro' }) },
  pintar: { name: 'Pintar a Manta', desc: 'Pinta o chão a correr. Quem tiver mais quadrados ganha!', ctl: 'Rato: empurrar', act: 'push', kind: 'pontos', time: 40, ffa: 6, sizes: [1, 2, 3, 4], ic: '🎨',
    make: () => ({ R: 19, spd: 7.6, spawn: ring(13), tiles: 'pintar' }) },
  lasers: { name: 'Salta Lasers', desc: 'Salta por cima dos raios. Cada vez mais depressa!', ctl: 'Espaço: saltar, Rato: empurrar', act: 'push', kind: 'elim', time: 60, ffa: 8, sizes: [1, 2, 3, 4], ic: '⚡',
    make: (seed) => { const q = ring(11); return { R: 21, cols: [cyl(0, 0, 1.9, 0, 2.2, { m: 'metal' })], spawn: (si, pi, nS, size) => q((si + seed) % nS, pi, nS, size), mark: 'escuro' }; } },
  batata: { name: 'Batata Quente', desc: 'Passa a batata antes que rebente. Quem a tiver fica sem cabeça!', ctl: 'Toca noutro para passar, Rato: empurrar', act: 'push', kind: 'elim', time: 120, ffa: 8, sizes: [1, 2, 3, 4], ic: '🥔',
    make: (seed) => ({ R: 17, cols: covers(seed + 9, 3, 11), spawn: ring(11), mark: 'feltro' }) },
  corrida: { name: 'Corrida de Obstáculos', desc: 'O primeiro a chegar à meta ganha!', ctl: 'Espaço: saltar, Rato: empurrar', act: 'push', kind: 'corrida', time: 90, ffa: 8, sizes: [1, 2, 3, 4], ic: '🏁',
    make: (seed) => { const o = obby(seed); return { floor: NOF, fallY: 0.4, below: 'agua', cols: o.cols, dyn: o.dyn, obby: o, spawn: (si, pi, nS, size) => { const n = nS * size, i = pi * nS + si; return { x: -1.6 - (i >> 2) * 1.1, y: 2, z: RR - 2.1 + (i & 3) * 1.4, yaw: PI / 2 }; } }; } },
  lava: { name: 'Lava a Subir', desc: 'A lava sobe. Trepa e não te deixes empurrar!', ctl: 'Espaço: saltar, Rato: empurrar', act: 'push', kind: 'elim', time: 80, ffa: 8, sizes: [1, 2, 3, 4], ic: '🌋',
    make: () => { const o = tower(); return { R: 21, cols: o.cols, arms: o.arms, dyn: (t) => [cyl(0, 0, clamp(3.6 - Math.max(0, t - 44) * 0.13, 1.3, 3.6), 13.2, 13.8, { m: 'meta' })], below: 'lavasobe', spawn: ring(17), mark: 'pedra' }; } },
  bolas: { name: 'Bolas aos Encontrões', desc: 'Em cima de uma bola gigante, atira os outros para fora!', ctl: 'WASD: rolar', act: null, kind: 'elim', time: 60, ffa: 8, sizes: [1, 2, 3, 4], ic: '🎱', body: { r: 1.15, h: 2.3 },
    make: () => ({ floor: NOF, fallY: 1.2, below: 'agua', acc: 15, air: 6, spd: 13, glide: 0.3, rest: 0.85, bump: 1.25, jump: 0, dyn: (t) => [cyl(0, 0, bolasR(t), 2, 3, { m: 'gelo' })], spawn: ring(8, 3) }) },
  canhoes: { name: 'Caos de Canhões', desc: 'Desvia-te das balas de canhão. Uma basta!', ctl: 'WASD: fugir, Rato: empurrar', act: 'push', kind: 'elim', time: 60, ffa: 8, sizes: [1, 2, 3, 4], ic: '💥',
    make: () => ({ floor: NOF, fallY: 1.2, below: 'lava', cols: [box(0, 2.5, -2, 11.5, 0.5, 9.5, 0, { m: 'ringue2' })], spawn: (si, pi, nS, size) => { const n = nS * size, i = pi * nS + si; return { x: ((i % 4) - (Math.min(n, 4) - 1) / 2) * 4.5, y: 3, z: -6 + Math.floor(i / 4) * 5, yaw: 0 }; }, cannons: 9 }) },
  corda: { name: 'Puxa a Corda', desc: 'Carrega o mais depressa que conseguires!', ctl: 'Martela o ESPAÇO', act: 'mash', lock: true, kind: 'pontos', time: 22, sizes: [1, 2, 3, 4], ic: '🪢', cam: 'lado',
    make: () => ({ spawn: (si, pi) => ({ x: (si ? 1 : -1) * (4 + pi * 1.9), y: 0, z: 0, yaw: si ? -PI / 2 : PI / 2 }), mark: 'corda' }) },
  moedas: { name: 'Chuva de Moedas', desc: 'Apanha moedas. Quem é empurrado deixa cair as suas!', ctl: 'Rato: empurrar', act: 'push', kind: 'pontos', time: 40, ffa: 8, sizes: [1, 2, 3, 4], ic: '🪙',
    make: (seed) => ({ R: 18, cols: covers(seed + 5, 3, 12), spawn: ring(12), mark: 'feltro' }) },
  cadeiras: { name: 'Fichas Musicais', desc: 'Quando a música parar, sobe para uma ficha. Não chegam para todos!', ctl: 'WASD: correr, Rato: empurrar', act: 'push', kind: 'elim', time: 120, ffa: 8, sizes: [1, 2, 3, 4], ic: '🎵',
    make: () => ({ R: 19, spawn: ring(12), mark: 'feltro' }) },
  ppt: { name: 'Pedra, Papel, Tesoura', desc: 'À melhor de três. Pura psicologia!', ctl: 'Teclas 1, 2, 3', act: null, lock: true, kind: 'pontos', time: 60, sizes: [1], ic: '✊', cam: 'lado', choose: ['✊ Pedra', '✋ Papel', '✌️ Tesoura'],
    make: () => ({ cols: [cyl(0, 0, 1.4, 0, 1, { m: 'madeira' })], spawn: lines(3.2), mark: 'bordo' }) },
  moeda: { name: 'Moeda ao Ar', desc: 'Azul é cara, laranja é coroa. Sorte, só sorte.', ctl: 'Reza', act: null, lock: true, kind: 'pontos', time: 12, sizes: [1, 2, 3, 4], ic: '🎲', cam: 'lado',
    make: () => ({ spawn: lines(6), mark: 'bordo' }) },
  canhao: { name: 'Canhão Indeciso', desc: 'O canhão roda e dispara contra um pedestal. Não estejas lá!', ctl: 'Espaço: saltar entre pedestais, Rato: empurrar', act: 'push', kind: 'elim', time: 100, ffa: 8, sizes: [1, 2, 3, 4], ic: '🎰',
    make: () => { const c = [cyl(0, 0, 2.6, 0, 3, { m: 'pedra' }), cyl(0, 0, 2.6, 3, 9, { m: 'none' })]; for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; c.push(cyl(Math.sin(a) * 8.6, Math.cos(a) * 8.6, 2.3, 0.2, 3, { m: 'madeira', ped: i })); } return { floor: NOF, fallY: 1.4, below: 'lava', cols: c, spawn: (si, pi, nS, size) => { const n = nS * size, i = pi * nS + si, a = (Math.floor((i * 8) / n) / 8) * PI * 2; return { x: Math.sin(a) * 8.6, y: 3, z: Math.cos(a) * 8.6, yaw: a + PI }; } }; } },
  placas: { name: 'Chão que Cai', desc: 'As placas caem depois de as pisares. Não pares!', ctl: 'WASD: correr, Espaço: saltar', act: 'push', kind: 'elim', time: 75, ffa: 8, sizes: [1, 2, 3, 4], ic: '🧱',
    make: () => ({ floor: (x, z, S, b) => { const g = TG.placas, i = tileAt(g, x, z); if (i < 0 || !S?.tiles || !inDisc(g, i, 12.2)) return -Infinity; for (let l = 0; l < 2; l++) if (S.tiles[l * 144 + i] < 2 && (!b || b.y + 0.95 > g.y[l])) return g.y[l]; return -Infinity; }, fallY: 0.6, below: 'agua', spawn: ring(8, 7), tiles: 'placas' }) },
  cor: { name: 'Cor Certa', desc: 'Corre para a cor anunciada antes que o resto desapareça!', ctl: 'WASD: correr, Rato: empurrar', act: 'push', kind: 'elim', time: 100, ffa: 8, sizes: [1, 2, 3, 4], ic: '🌈',
    make: () => ({ floor: (x, z, S) => { const g = TG.cor, i = tileAt(g, x, z); if (i < 0) return -Infinity; return S && S.safe >= 0 && S.map[i] !== S.safe ? -Infinity : g.y; }, fallY: 1.2, below: 'agua', spawn: ring(6, 3), tiles: 'cor' }) },
  para: { name: '1, 2, 3, Para!', desc: 'Só andas com luz verde. Mexeste no vermelho, voltas ao início!', ctl: 'WASD: andar e PARAR', act: null, kind: 'corrida', time: 80, ffa: 8, sizes: [1, 2, 3, 4], ic: '🚦',
    make: (seed) => { const R = rng(seed), c = [box(-11, 0.6, 0, 0.4, 0.6, 19, 0, { m: 'espuma' }), box(11, 0.6, 0, 0.4, 0.6, 19, 0, { m: 'espuma' })]; for (let i = 0; i < 6; i++) c.push(box((R() - 0.5) * 16, 0.5, -10 + i * 4.2, 1.4 + R(), 0.5, 0.4, 0, { m: 'caixa' })); return { wall: [10.6, 19], cols: c, spd: 3.5, acc: 40, spawn: row(-17, 2.4), mark: 'para' }; } },
  rei: { name: 'Rei da Mesa', desc: 'Fica dentro do círculo para somar pontos. Corre com os outros!', ctl: 'Rato: empurrar', act: 'push', kind: 'pontos', goal: 25, time: 60, ffa: 6, sizes: [1, 2, 3, 4], ic: '👑',
    make: (seed) => ({ R: 18, cols: covers(seed + 1, 3, 13).slice(0, -1), pushK: 1.1, spawn: ring(13), mark: 'feltro' }) },
  cestos: { name: 'Lançamentos ao Cesto', desc: 'Encesta nas tabelas em movimento. A do fundo vale 3!', ctl: 'Rato: lançar (aponta mais alto)', act: 'throw', kind: 'pontos', time: 40, ffa: 6, sizes: [1, 2, 3, 4], ic: '🏀', cd: 0.7,
    make: () => ({ wall: [16, 16], cols: [...field(16, 16), box(0, 0.4, -2.5, 16, 0.4, 0.3, 0, { m: 'madeira' }), box(0, 3, -2.5, 16, 3, 0.2, 0, { m: 'none', soft: 1, ghost: 1 })], spawn: row(-7, 3), mark: 'madeira' }) },
  escondidas: { name: 'Escondidas no Casino', desc: 'Um procura, os outros escondem-se ou disfarçam-se. Se um escapar, ganham os escondidos!', ctl: 'Rato: apanhar, ou mudar de disfarce', act: 'esc', kind: 'elim', time: 90, sizes: [1], esc: true, ic: '🙈',
    make: (seed) => { const c = casino(seed); return { R: 20.6, cols: c.cols, casino: c, spd: 6.4, spawn: (si, pi, nS, size) => { if (!si) return { x: 0, y: 0.95, z: 0, yaw: 0 }; const a = pi * 1.05 + seed; return { x: Math.sin(a) * 4, y: 0, z: Math.cos(a) * 4, yaw: a }; }, mark: 'bordo' }; } },
  gp: { name: 'Grande Prémio da Mesa', desc: 'Cinco voltas com o teu próprio carro. Quem tem melhor carro, tem melhor carro!', ctl: 'WASD: conduzir, Espaço: travão de mão', act: null, kind: 'corrida', time: 110, sizes: [1], carros: true, ic: '🏎️',
    make: (seed) => { const L = pista(seed); return { R: 23, centro: 0, cols: L.cols, pista: L, spawn: (si, pi, nS) => grelha(L, (si + seed) % nS), mark: 'relva' }; } },
  tanques: { name: 'Tanques de Bolso', desc: 'Os tiros fazem ricochete. Quatro acertos e vais pelos ares. A zona encolhe!', ctl: 'Rato: tiro, botão direito: mina', act: 'tanque', kind: 'elim', time: 85, ffa: 6, sizes: [1, 2, 3, 4], ic: '🛡️', hp: 4, body: { r: 0.92, h: 1.5 }, veic: 'tanque', cam: { D: 12.5, H: 1.6, p: -0.72 },
    make: (seed) => { const m = mapaT(seed); return { R: 20.5, spd: 5.4, acc: 30, sfric: 5, jump: 0, cols: m.cols, caixas: m.cx, dyn: (t, S) => m.cx.map((c, i) => (S?.cx?.[i] ? { ...c, y: -40 } : c)), zona: zonaT, spawn: ring(16.6), mark: 'bordo' }; } },
  avioes: { name: 'Combate de Papel', desc: 'Aviões de papel com metralhadora e mísseis. Mais abates ganha!', ctl: 'Rato: tiro, W/S: velocidade, botão direito: míssil', act: 'voo', kind: 'pontos', time: 75, ffa: 6, sizes: [1, 2, 3, 4], ic: '✈️', hp: 10, respawn: 2.2, gun: { cd: 0.11, spread: 0.014 }, body: { r: 0.85, h: 1.1 }, veic: 'aviao', cam: { D: 7.6, H: 1.5, p: -0.05, lado: 0 },
    make: (seed) => ({ R: 21.5, passo: passoAviao, olho: 0.45, cols: mapaA(seed), spawn: (() => { const q = ring(17, 6.5); return (si, pi, nS, size) => { const s = q(si, pi, nS, size); return { ...s, y: 5.5 + ((si + pi) % 3) * 1.5 }; }; })(), mark: 'feltro' }) },
  rastos: { name: 'Rasto de Néon', desc: 'A tua mota deixa uma parede de luz. Fecha os outros e não toques em nenhuma!', ctl: 'Rato: virar, W: turbo, Espaço: saltar', act: null, kind: 'elim', time: 100, ffa: 8, sizes: [1, 2, 3, 4], ic: '🏍️', body: { r: 0.4, h: 1.3 }, veic: 'mota', cam: { D: 8.2, H: 1.7, p: -0.36 },
    make: (seed) => ({ R: 20.6, passo: passoMota, cols: mapaM(seed), spawn: ring(16.5), mark: 'neon' }) },
  magos: { name: 'Duelo de Feiticeiros', desc: 'Bolas de fogo e cartas com feitiços. O chão encolhe para dentro da lava!', ctl: 'Rato: fogo, botão direito: carta', act: 'magia', kind: 'elim', time: 90, ffa: 8, sizes: [1, 2, 3, 4], ic: '🧙', hp: 8, cam: { D: 8.6, H: 1.9, p: -0.32 },
    make: (seed) => { const c = mapaF(seed); return { floor: NOF, R: 21, below: 'lava', cols: c, dyn: (t) => [cyl(0, 0, 30, -2, 0.02, { m: 'none', bounce: 11.5 }), cyl(0, 0, discoR(t), 0, 0.8, { m: 'ringue' })], spawn: ring(9.5, 0.8) }; } },
  assalto: { name: 'Assalto ao Cofre', desc: 'Leva as barras de ouro para o teu cofre. Também dá para roubar o dos outros. Cuidado com o segurança!', ctl: 'Rato: empurrar', act: 'push', kind: 'pontos', time: 65, ffa: 6, sizes: [1, 2, 3, 4], ic: '💰',
    make: (seed) => ({ R: 20.6, cols: mapaC(seed), spawn: (si, pi, nS, size) => { const c = cofreP(si, nS), k = (pi - (size - 1) / 2) * 1.5; return { x: c.x * 0.8 + Math.cos(c.a) * k, y: 0, z: c.z * 0.8 - Math.sin(c.a) * k, yaw: c.a + PI }; }, mark: 'cofre' }) },
  arcos: { name: 'Mochila a Jato', desc: 'Voa pelos arcos dourados. Mais arcos ganha!', ctl: 'Segura ESPAÇO: voar', act: 'push', kind: 'pontos', time: 40, ffa: 8, sizes: [1, 2, 3, 4], ic: '🚀',
    make: () => ({ R: 20, top: 13, jet: true, G: 19, air: 30, spd: 8.5, spawn: ring(12), mark: 'feltro' }) },
};
Object.setPrototypeOf(GAMES, null);
export const GAME_IDS = Object.keys(GAMES);
export const cota = (id, n) => (id === 'gp' ? 2 : n); // quanto paga a casa; no Grande Prémio o melhor carro é quase certo, por isso paga só o dobro
export function makeEnv(id, seed, S) {
  const d = GAMES[id], e = d.make(seed);
  e.S = S; e.t = 0; e.lock = !!d.lock;
  if (e.R === undefined && !e.fallY) e.R = 0;
  return e;
}
export const SIDE_NAMES = ['Azul', 'Laranja'], SIDE_COLORS = [0x3f86ea, 0xf28a2a];

// multiplicador de velocidade específico do jogo
export const gameMul = (id, S, idx) => (id === 'assalto' ? 1 - 0.13 * (S?.c?.[idx] || 0) : id === 'tanques' ? (S?.tb?.[idx] ? 1.5 : 1) : id === 'escondidas' ? (S?.d?.[idx] ? 0.5 : S?.q === idx ? 1.14 : 1) : S && S.h === idx ? (id === 'raguebi' ? 0.87 : id === 'batata' ? 1.12 : 1) : 1);
export const PED = (i) => { const a = (i / 8) * PI * 2; return { x: Math.sin(a) * 8.6, z: Math.cos(a) * 8.6, a }; };
export const RRAD = RR;
export const FFA_COLORS = [0xe2433b, 0x3a7be0, 0xf4c32c, 0x43b04d, 0xf28a2a, 0x8f5be0, 0xf07bb0, 0x35c6d6];

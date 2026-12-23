// Objetos dos minijogos: bolas, alvos, patos, granadas, dardos, balas, moedas e a batata quente.
// Cada modelo é montado uma vez e depois clonado: a geometria é nova em cada chamada, materiais e texturas são partilhados.
import { THREE as V, B, geo as g, mats, canvasTex, feltBump } from './gfx.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const PI = Math.PI, sin = Math.sin, cos = Math.cos, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, passo = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const K = new Map(), memo = (k, f) => { if (!K.has(k)) K.set(k, f()); return K.get(k); };
const molde = (k, f) => { const o = memo('molde ' + k, f).clone(); o.traverse((m) => { if (m.isMesh) m.geometry = m.geometry.clone(); }); return o; };
const css = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0'), rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const TINTA = 0x2a1e2b, CREME = 0xfff1d6, VERM = 0xd9322b;

// ---------- naipes: o mesmo traço serve para canvas e para V.Shape (y para cima, raio cerca de s) ----------
const naipe = (p, i, s) => {
  if (i === 1) { p.moveTo(0, -s); p.bezierCurveTo(-s * 1.6, s * 0.1, -s * 0.9, s * 1.3, 0, s * 0.45); p.bezierCurveTo(s * 0.9, s * 1.3, s * 1.6, s * 0.1, 0, -s); return; }
  if (i === 2) { p.moveTo(0, s); p.quadraticCurveTo(s * 0.3, s * 0.4, s * 0.74, 0); p.quadraticCurveTo(s * 0.3, -s * 0.4, 0, -s); p.quadraticCurveTo(-s * 0.3, -s * 0.4, -s * 0.74, 0); p.quadraticCurveTo(-s * 0.3, s * 0.4, 0, s); return; }
  if (i === 0) { p.moveTo(0, s); p.bezierCurveTo(-s * 0.3, s * 0.45, -s * 0.95, s * 0.2, -s * 0.9, -s * 0.28); p.bezierCurveTo(-s * 0.85, -s * 0.72, -s * 0.25, -s * 0.72, -s * 0.1, -s * 0.36); p.quadraticCurveTo(-s * 0.12, -s * 0.8, -s * 0.4, -s); p.lineTo(s * 0.4, -s); p.quadraticCurveTo(s * 0.12, -s * 0.8, s * 0.1, -s * 0.36); p.bezierCurveTo(s * 0.25, -s * 0.72, s * 0.85, -s * 0.72, s * 0.9, -s * 0.28); p.bezierCurveTo(s * 0.95, s * 0.2, s * 0.3, s * 0.45, 0, s); return; }
  for (const [x, y] of [[0, 0.5], [-0.5, -0.2], [0.5, -0.2]]) { p.moveTo(s * (x + 0.44), s * y); p.arc(s * x, s * y, s * 0.44, 0, PI * 2); } p.moveTo(0, s * 0.2); p.quadraticCurveTo(-s * 0.08, -s * 0.8, -s * 0.4, -s); p.lineTo(s * 0.4, -s); p.quadraticCurveTo(s * 0.08, -s * 0.8, 0, s * 0.2);
};
const pinta = (c, i, x, y, s, cor, r = 0) => { c.save(); c.translate(x, y); c.rotate(r); c.scale(1, -1); c.fillStyle = cor; c.beginPath(); naipe(c, i, s); c.fill('nonzero'); c.restore(); };
const carimbo = (i) => memo('car' + i, () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d', { willReadFrequently: true }); pinta(x, i, 64, 64, 50, '#fff'); const d = x.getImageData(0, 0, 128, 128).data, o = new Uint8Array(16384); for (let k = 0; k < 16384; k++) o[k] = d[k * 4 + 3]; return o; });
const lerCar = (i, u, v) => { const x = ((u + 1) * 64) | 0, y = ((1 - v) * 64) | 0; return x < 0 || y < 0 || x > 127 || y > 127 ? 0 : carimbo(i)[y * 128 + x] / 255; };
const estrela = (c, x, y, r, k = 0.46) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * PI) / 5 - PI / 2, q = i % 2 ? r * k : r; c.lineTo(x + cos(a) * q, y + sin(a) * q); } c.closePath(); };
const grao = (c, w, h, n, a, s = 2) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${a})`; c.fillRect(Math.random() * w, Math.random() * h, s, s); } };

// ---------- texturas de esfera: fn(x, y, z) devolve [r, g, b, altura], em coordenadas da SphereGeometry ----------
const pele = (w, h, fn) => { const A = new ImageData(w, h), H = new ImageData(w, h); for (let j = 0; j < h; j++) { const t = ((j + 0.5) / h) * PI, st = sin(t), y = cos(t); for (let i = 0; i < w; i++) { const p = ((i + 0.5) / w) * PI * 2, q = fn(-cos(p) * st, y, sin(p) * st), k = (j * w + i) * 4; A.data[k] = q[0]; A.data[k + 1] = q[1]; A.data[k + 2] = q[2]; H.data[k] = H.data[k + 1] = H.data[k + 2] = q[3] * 255; A.data[k + 3] = H.data[k + 3] = 255; } } return { map: canvasTex(w, h, (c) => c.putImageData(A, 0, 0)), bumpMap: canvasTex(w, h, (c) => c.putImageData(H, 0, 0), 1, false) }; };
const onda = (x, y, z) => (sin(x * 5.1 + y * 3.3) + sin(y * 6.7 - z * 4.2) + sin(z * 5.9 + x * 2.8) + sin((x + y - z) * 11) * 0.5) / 3.5; // manchas suaves, -1 a 1

// ---------- ambiente falso para os brilhos (céu de aldeia com janelas de luz) ----------
const ceu = () => memo('ceu', () => { const t = canvasTex(256, 128, (c) => { const G = c.createLinearGradient(0, 0, 0, 128); [[0, '#a9cfee'], [0.42, '#fbf0d8'], [0.5, '#d9b98a'], [0.56, '#5d5140'], [1, '#2e4a38']].forEach(([k, q]) => G.addColorStop(k, q)); c.fillStyle = G; c.fillRect(0, 0, 256, 128); c.fillStyle = '#fff'; c.fillRect(30, 14, 34, 26); c.fillRect(140, 10, 22, 32); c.fillRect(204, 20, 26, 14); }); t.mapping = V.EquirectangularReflectionMapping; return t; });
const S = (o) => new V.MeshStandardMaterial({ roughness: 0.6, ...o });
const mt = {
  lustro: () => memo('m1', () => S({ vertexColors: true, roughness: 0.2, envMap: ceu(), envMapIntensity: 0.55 })),
  ouro: () => memo('m2', () => S({ vertexColors: true, metalness: 0.92, roughness: 0.24, envMap: ceu(), envMapIntensity: 1.7 })),
  tosco: () => memo('m3', () => S({ vertexColors: true, roughness: 0.55, bumpMap: feltBump(), bumpScale: 0.5, envMap: ceu(), envMapIntensity: 0.35 })),
  pano: () => mats.felt, madeira: () => mats.wood, brilho: () => mats.glow,
};
// junta as peças do construtor B usando os materiais acima
const monta = (b, extra = [], recv = true) => { const o = new V.Group(); for (const k in b.by) { o.add(new V.Mesh(mergeGeometries(b.by[k]), mt[k]())); for (const q of b.by[k]) q.dispose(); } if (extra.length) o.add(...extra); o.traverse((m) => { if (m.isMesh) { m.castShadow = m.material !== mats.glow; m.receiveShadow = recv; } }); return o; };
const malha = (geo, m) => new V.Mesh(geo, m);

// ---------- geometria ----------
// superfície em grelha tipo esfera: f(u, v) -> [x, y, z], normais por diferenças finitas (sem costura visível)
const sup = (us, vs, f) => { const P = [], N = [], T = [], I = [], a = new V.Vector3(), b = new V.Vector3(), c = new V.Vector3(), e = 0.0015, w = us.length; for (const v0 of vs) { const v = cl(v0, 0.004, 0.996); for (const u of us) { P.push(...f(u, v0)); T.push(u, 1 - v0); a.fromArray(f(u + e, v)).sub(c.fromArray(f(u - e, v))); b.fromArray(f(u, v + e)).sub(c.fromArray(f(u, v - e))); b.cross(a).normalize(); N.push(b.x, b.y, b.z); } } for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < w - 1; i++) { const p = j * w + i + 1, q = p - 1, r = q + w, s = r + 1; if (j) I.push(p, q, s); if (j < vs.length - 2) I.push(q, r, s); } const G = new V.BufferGeometry(); G.setIndex(I); G.setAttribute('position', new V.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new V.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new V.Float32BufferAttribute(T, 2)); return G; };
const div = (n) => Array.from({ length: n + 1 }, (_, i) => i / n), esf = (u, v) => [-cos(u * PI * 2) * sin(v * PI), cos(v * PI), sin(u * PI * 2) * sin(v * PI)];
const solto = (G) => (G.index ? G.toNonIndexed() : G);
const torno = (pts, n = 24) => solto(new V.LatheGeometry(pts.map((p) => new V.Vector2(p[0], p[1])), n));
const tubo = (pts, r, n = 12, k = 6) => solto(new V.TubeGeometry(new V.CatmullRomCurve3(pts.map((p) => new V.Vector3(...p))), n, r, k));
const capa = (r, l) => solto(new V.CapsuleGeometry(r, l, 3, 8));
const placa = (f, d, bz = 0, cs = 6) => { const s = new V.Shape(); f(s); const G = new V.ExtrudeGeometry(s, { depth: d, bevelEnabled: bz > 0, bevelSize: bz, bevelThickness: bz, bevelSegments: 1, curveSegments: cs }); G.translate(0, 0, -d / 2); return solto(G); };

// ---------- bola de futebol: 12 pentágonos com naipes e 20 hexágonos cosidos ----------
const couroBola = () => memo('tBola', () => {
  const F = [], ic = new V.IcosahedronGeometry(1).attributes.position, vis = new Set(), p = new V.Vector3();
  for (let i = 0; i < ic.count; i++) { p.fromBufferAttribute(ic, i); const k = p.toArray().map((v) => v.toFixed(2)).join(); if (!vis.has(k)) { vis.add(k); F.push({ n: p.toArray(), d: 2.32744, s: (vis.size - 1) % 4 }); } }
  for (let i = 0; i < ic.count; i += 3) { p.set(0, 0, 0); for (let k = 0; k < 3; k++) p.add(new V.Vector3().fromBufferAttribute(ic, i + k)); p.normalize(); F.push({ n: p.toArray(), d: 2.26728, s: -1, t: ((i / 3) * 7) % 5 }); }
  for (const f of F) { f.c = rgb(0xfff3da).map((v) => v * (0.94 + (f.t || 0) * 0.014)); const n = new V.Vector3(...f.n), r = new V.Vector3(0, 1, 0).cross(n).normalize(), u = n.clone().cross(r); f.r = r.toArray(); f.u = u.toArray(); f.m = f.n.map((v) => v / f.d); }
  const MM = new Float64Array(F.flatMap((f) => f.m)), esc = rgb(0x33242f), ver = rgb(0xb92a2a), cre = rgb(0xfff3da);
  return S({ roughness: 0.42, bumpScale: 7, envMap: ceu(), envMapIntensity: 0.3, ...pele(1024, 512, (x, y, z) => {
    let a = -9, b = -9, ia = 0, ib = 0; for (let i = 0, k = 0; i < 32; i++, k += 3) { const q = x * MM[k] + y * MM[k + 1] + z * MM[k + 2]; if (q > a) { b = a; ib = ia; a = q; ia = i; } else if (q > b) { b = q; ib = i; } }
    const A = F[ia], C = F[ib], e0 = A.m[0] - C.m[0], e1 = A.m[1] - C.m[1], e2 = A.m[2] - C.m[2], d = (a - b) / Math.sqrt(e0 * e0 + e1 * e1 + e2 * e2); // distância à costura
    let tx = A.n[1] * C.n[2] - A.n[2] * C.n[1], ty = A.n[2] * C.n[0] - A.n[0] * C.n[2], tz = A.n[0] * C.n[1] - A.n[1] * C.n[0]; const lt = Math.sqrt(tx * tx + ty * ty + tz * tz), t = Math.abs((x * tx + y * ty + z * tz) / lt);
    const ponto = d > 0.012 && d < 0.052 && Math.abs(((t / 0.052) % 1) - 0.5) < 0.2 && t < 0.19, su = onda(x, y, z), gr = Math.random();
    let q = A.s < 0 ? A.c : A.s === 1 || A.s === 2 ? ver : esc, h = 0.55 + 0.4 * passo(0, 0.11, d) + (gr - 0.5) * 0.05;
    if (A.s >= 0) { const k = 5.4, i = lerCar(A.s, (x * A.r[0] + y * A.r[1] + z * A.r[2]) * k, (x * A.u[0] + y * A.u[1] + z * A.u[2]) * k); q = q.map((v, j) => mix(v, cre[j], i * 0.95)); h -= i * 0.07; }
    let s = mix(0.42, 1, passo(0.004, 0.035, d)) * (0.965 + su * 0.035 + (gr - 0.5) * 0.05); if (ponto) { q = A.s < 0 ? [150, 96, 60] : [240, 214, 170]; s = 1; h += 0.12; }
    if (su > 0.55) s *= 1 - (su - 0.55) * 0.25; return [q[0] * s, q[1] * s, q[2] * s * 0.99, cl(h)];
  }) });
});
export const bola = () => molde('bola', () => monta(new B(), [malha(new V.SphereGeometry(1, 44, 30), couroBola())]));

// ---------- bola oval: couro castanho, faixas claras e atacadores ----------
const couroOval = () => memo('tOval', () => {
  const w = 1024, h = 512, tx = canvasTex(w, h, (c) => {
    c.fillStyle = '#a84c24'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 60, G = c.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, i % 2 ? 'rgba(70,24,8,.16)' : 'rgba(235,150,80,.14)'); G.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = G; c.fillRect(x - r, y - r, r * 2, r * 2); }
    for (const y of [104, 408]) { c.fillStyle = '#fff1d6'; c.fillRect(0, y - 24, w, 48); c.fillStyle = '#2a1e2b'; c.fillRect(0, y - 31, w, 5); c.fillRect(0, y + 26, w, 5); for (let i = 0; i < 24; i++) pinta(c, i % 4, (i + 0.5) * (w / 24), y, 13, i % 4 === 1 || i % 4 === 2 ? '#c02a28' : '#2a1e2b', PI / 2); }
    c.fillStyle = 'rgba(60,20,8,.45)'; c.fillRect(0, 0, w, 34); c.fillRect(0, h - 34, w, 34);
    for (let k = 0; k < 4; k++) { const x = k * 256; for (const s of [-1, 1, 1023]) { c.fillStyle = 'rgba(45,14,6,.8)'; c.fillRect(x + (s === 1023 ? 1021 : -3), 0, 6, h); } for (const s of [-1, 1]) { c.fillStyle = '#f0cf98'; for (let y = 40; y < h - 40; y += 15) c.fillRect((x + s * 13 - 1.5 + w) % w, y, 4, 9); } }
    c.save(); for (const x of [128, 896]) { c.save(); c.translate(x, h / 2); c.rotate(x < 512 ? -PI / 2 : PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '74px "Bagel Fat One"'; c.fillStyle = 'rgba(50,16,8,.55)'; c.fillText('T&N', 2, 5); c.fillStyle = '#fff1d6'; c.fillText('T&N', 0, 0); c.restore(); } c.restore(); grao(c, w, h, 9000, 0.05);
  });
  const bp = canvasTex(w, h, (c) => { c.fillStyle = '#777'; c.fillRect(0, 0, w, h); for (let j = 0; j < 64; j++) for (let i = 0; i < 128; i++) { c.fillStyle = `rgb(${[0, 0, 0].fill(150 + ((i * 7 + j * 13) % 40))})`; c.beginPath(); c.arc(i * 8 + (j % 2) * 4 + 2, j * 8 + 4, 2.7, 0, 7); c.fill(); } for (let k = 0; k <= 4; k++) { const x = k * 256, G = c.createLinearGradient(x - 16, 0, x + 16, 0); G.addColorStop(0, 'rgba(0,0,0,0)'); G.addColorStop(0.5, 'rgba(0,0,0,1)'); G.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = G; c.fillRect(x - 16, 0, 32, h); } }, 1, false);
  return S({ map: tx, bumpMap: bp, bumpScale: 2.4, roughness: 0.5, envMap: ceu(), envMapIntensity: 0.25 });
});
const ro = (z) => 0.62 * Math.pow(Math.max(0, 1 - z * z), 0.6);
export const oval = () => molde('oval', () => {
  const G = sup(div(38), div(26), (u, v) => { const z = cos(v * PI), r = ro(z), a = u * PI * 2; return [-sin(a) * r, cos(a) * r, z]; }), b = new B();
  // costura no topo (+Y): cordão ao comprido e travessas
  for (const s of [-1, 1]) b.add(tubo([-0.36, -0.18, 0, 0.18, 0.36].map((z) => [s * 0.035, ro(z) + 0.004, z]), 0.016, 10, 5), 0xf6e6c4, 0, 0, 0, 0, 0, 0, 1, 1, 1, 'tosco');
  for (let i = 0; i < 7; i++) { const z = -0.33 + i * 0.11, y = ro(z); b.add(tubo([[-0.115, y - 0.03, z - 0.012], [-0.06, y + 0.022, z], [0, y + 0.034, z], [0.06, y + 0.022, z], [0.115, y - 0.03, z + 0.012]], 0.021, 7, 6), 0xfff4dc, 0, 0, 0, 0, 0, 0, 1, 1, 1, 'tosco'); }
  for (const s of [-1, 1]) b.add(g.sph(0.05, 12, 8), 0x3a2018, 0, 0, s * 0.97, 0, 0, 0, 1.6, 1.6, 0.6, 'tosco');
  return monta(b, [malha(G, couroOval())]);
});

// ---------- alvos: normal (tábuas pintadas), dourado e a carta do azar ----------
const tabuas = (c, w, h, n, f) => { const e = w / n; for (let i = 0; i < n; i++) { c.fillStyle = f(i); c.fillRect(i * e, 0, e, h); for (let k = 0; k < 16; k++) { const x = i * e + Math.random() * e; c.strokeStyle = `rgba(70,35,12,${0.08 + Math.random() * 0.14})`; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 5, h * 0.3, x - 6, h * 0.7, x + 2, h); c.stroke(); } } };
const furos = [[0.31, 0.36], [0.63, 0.27], [0.7, 0.62], [0.42, 0.72], [0.55, 0.45]];
const caraAlvo = () => memo('tAlvo', () => {
  const D = 512, map = canvasTex(D, D, (c) => {
    tabuas(c, D, D, 6, (i) => ['#f3dfb6', '#fff3d8', '#f7e6c2'][i % 3]); const cam = document.createElement('canvas'); cam.width = cam.height = D; const q = cam.getContext('2d'); // tinta gasta por cima das tábuas
    [[256, '#d9322b'], [186, '#fff4dc'], [118, '#d9322b'], [54, '#f4c32c']].forEach(([r, k]) => { q.fillStyle = k; q.beginPath(); q.arc(256, 256, r, 0, 7); q.fill(); }); q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { q.globalAlpha = 0.25 + Math.random() * 0.5; q.fillRect(Math.random() * D, Math.random() * D, 1 + Math.random() * 3, 8 + Math.random() * 34); } c.globalAlpha = 0.95; c.drawImage(cam, 0, 0); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(60,25,20,.55)'; c.lineWidth = 4; for (const r of [186, 118, 54]) { c.beginPath(); c.arc(256, 256, r, 0, 7); c.stroke(); } c.fillStyle = 'rgba(45,20,12,.75)'; for (let i = 1; i < 6; i++) c.fillRect((i * D) / 6 - 1.5, 0, 3.5, D); pinta(c, 0, 256, 256, 32, '#2a1e2b'); for (let i = 0; i < 4; i++) pinta(c, i, 256 + sin((i * PI) / 2 + PI / 4) * 152, 256 - cos((i * PI) / 2 + PI / 4) * 152, 21, i % 3 ? '#d9322b' : '#2a1e2b');
    for (const [x, y] of furos) { c.fillStyle = '#c99a5e'; c.beginPath(); for (let i = 0; i < 9; i++) c.lineTo(x * D + cos(i * 0.7) * (i % 2 ? 9 : 16), y * D + sin(i * 0.7) * (i % 2 ? 9 : 16)); c.fill(); c.fillStyle = '#23130c'; c.beginPath(); c.arc(x * D, y * D, 7.5, 0, 7); c.fill(); } grao(c, D, D, 3500, 0.06);
  }), bumpMap = canvasTex(D, D, (c) => { tabuas(c, D, D, 6, () => '#999'); c.fillStyle = '#111'; for (let i = 1; i < 6; i++) c.fillRect((i * D) / 6 - 3, 0, 6, D); for (const [x, y] of furos) { c.fillStyle = '#ddd'; c.beginPath(); c.arc(x * D, y * D, 14, 0, 7); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(x * D, y * D, 8, 0, 7); c.fill(); } }, 1, false);
  return S({ map, bumpMap, bumpScale: 2, roughness: 0.7 });
});
const caraOuro = () => memo('tOuro', () => {
  const D = 512, des = (c, f, r, e, l) => { c.fillStyle = f; c.fillRect(0, 0, D, D); c.save(); c.translate(256, 256); for (let i = 0; i < 24; i++) { c.rotate(PI / 12); c.fillStyle = r; c.beginPath(); c.moveTo(-9, -124); c.lineTo(9, -124); c.lineTo(24, -196); c.lineTo(-24, -196); c.fill(); } c.restore(); c.strokeStyle = l; c.lineWidth = 9; for (const q of [206, 114]) { c.beginPath(); c.arc(256, 256, q, 0, 7); c.stroke(); } c.fillStyle = e; estrela(c, 256, 256, 98); c.fill(); };
  return S({ metalness: 0.82, roughness: 0.27, envMap: ceu(), envMapIntensity: 1.7, bumpScale: 5, map: canvasTex(D, D, (c) => { des(c, '#f0ad22', '#ffd766', '#fff3b8', '#b4690c'); grao(c, D, D, 5000, 0.05); }), bumpMap: canvasTex(D, D, (c) => des(c, '#666', '#aaa', '#fff', '#ddd'), 1, false) });
});
const caraAzar = () => memo('tAzar', () => S({ roughness: 0.42, envMap: ceu(), envMapIntensity: 0.25, map: canvasTex(384, 560, (c) => {
  c.fillStyle = '#fff6e2'; c.fillRect(0, 0, 384, 560); c.fillStyle = '#4b1f63'; c.beginPath(); c.roundRect(22, 22, 340, 516, 26); c.fill(); c.save(); c.clip(); c.translate(192, 262); for (let i = 0; i < 20; i++) { c.rotate(PI / 10); c.fillStyle = i % 2 ? '#d9322b' : '#6a2d88'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-62, -420); c.lineTo(62, -420); c.fill(); } c.restore(); c.strokeStyle = '#f0c14a'; c.lineWidth = 6; c.beginPath(); c.roundRect(22, 22, 340, 516, 26); c.stroke();
  const E = (x, y, a, b, k, r = 0) => { c.fillStyle = k; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); }; c.lineWidth = 7; c.strokeStyle = '#2a1e2b'; c.lineJoin = 'round';
  const chapeu = (k, d, x2, y2) => { c.fillStyle = k; c.beginPath(); c.moveTo(192, 210); c.bezierCurveTo(192 + d * 10, 90, 192 + d * 90, 60, x2, y2); c.bezierCurveTo(192 + d * 128, 118, 192 + d * 112, 170, 192 + d * 104, 236); c.closePath(); c.fill(); c.stroke(); }; chapeu('#d9322b', -1, 46, 132); chapeu('#2f8f4e', 1, 338, 132); c.fillStyle = '#f4c32c'; c.beginPath(); c.moveTo(130, 200); c.quadraticCurveTo(150, 90, 192, 58); c.quadraticCurveTo(234, 90, 254, 200); c.closePath(); c.fill(); c.stroke();
  for (const [x, y] of [[46, 144], [338, 144], [192, 56]]) { E(x, y, 19, 19, '#2a1e2b'); E(x, y, 14, 14, '#ffd84a'); E(x - 4, y - 5, 5, 4, '#fffbe0'); } E(192, 290, 114, 106, '#2a1e2b'); E(192, 290, 107, 99, '#fff8ea'); E(120, 318, 24, 18, '#f59a9a'); E(264, 318, 24, 18, '#f59a9a'); c.fillStyle = '#f0c14a'; c.beginPath(); for (let i = 0; i <= 10; i++) c.lineTo(84 + i * 21.6, i % 2 ? 226 : 196 + Math.abs(i - 5) * 3); c.lineTo(300, 246); c.quadraticCurveTo(192, 196, 84, 246); c.closePath(); c.fill(); c.stroke();
  pinta(c, 0, 146, 276, 28, '#2a1e2b'); pinta(c, 2, 238, 276, 30, '#d9322b'); c.lineWidth = 9; c.beginPath(); c.moveTo(108, 240); c.lineTo(168, 256); c.moveTo(276, 240); c.lineTo(216, 256); c.stroke(); c.lineWidth = 7; c.fillStyle = '#5a0f1c'; c.beginPath(); c.moveTo(110, 326); c.quadraticCurveTo(192, 360, 274, 326); c.quadraticCurveTo(252, 392, 192, 392); c.quadraticCurveTo(132, 392, 110, 326); c.fill(); c.save(); c.clip(); c.fillStyle = '#fff'; c.fillRect(100, 318, 190, 36); c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(116 + i * 19, 318); c.lineTo(116 + i * 19, 356); c.stroke(); } c.restore(); c.lineWidth = 7; c.stroke();
  c.fillStyle = '#2a1e2b'; c.beginPath(); c.roundRect(58, 418, 268, 98, 20); c.fill(); c.strokeStyle = '#f0c14a'; c.lineWidth = 5; c.stroke(); c.fillStyle = '#ffd84a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '84px "Bagel Fat One"'; c.fillText('AZAR', 192, 472); grao(c, 384, 560, 4000, 0.05);
}) }));
const bloco = (x, y, z, r = 0.02) => placa((s) => { const a = x / 2 - r, b = y / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); }, z - r * 2, r);
const plano = (G, w, h = w) => { const p = G.attributes.position, u = G.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return G; }; // uv visto de frente
export const alvo = (v = 0, a = v === 1 || v === 2 ? v : 0) => molde('alvo' + a, () => { // construído virado para +Z e rodado no fim, para olhar para -Z
  const b = new B().at(0, 0, 0, PI), R = 0.95, ex = [];
  // pé de madeira torneada, com cabeça atrás do alvo
  b.add(torno([[0.001, -9.5], [0.1, -9.5], [0.1, -9.35], [0.05, -9.25], [0.055, -5], [0.05, -3.2], [0.11, -3.05], [0.11, -2.95], [0.055, -2.8], [0.055, -1.75], [0.12, -1.6], [0.07, -1.48], [0.14, -1.3], [0.07, -1.12], [0.06, -0.6], [0.06, 0.42], [0.001, 0.46]], 9), a === 1 ? 0xb0702c : a === 2 ? 0x5a3550 : 0x9a5e2c, 0, 0, -0.13, 0, 0, 0, 1, 1, 1, 'madeira').add(g.rbox(a === 2 ? 1.2 : 1.35, 0.13, 0.05, 0.03), 0x7a4420, 0, 0.28, -0.075, 0, 0, 0, 1, 1, 1, 'madeira').add(g.rbox(a === 2 ? 1.2 : 1.35, 0.13, 0.05, 0.03), 0x7a4420, 0, -0.32, -0.075, 0, 0, 0, 1, 1, 1, 'madeira');
  if (a === 2) { // carta torta e gozona
    const w = 1.32, h = 1.9, r = 0.13, G = placa((s) => { const x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, PI / 2); s.absarc(-x, y, r, PI / 2, PI); s.absarc(-x, -y, r, PI, PI * 1.5); s.absarc(x, -y, r, PI * 1.5, PI * 2); }, 0.07, 0, 5); plano(G, w, h); { const n = G.attributes.normal, u = G.attributes.uv; for (let i = 0; i < n.count; i++) if (n.getZ(i) < -0.5) u.setXY(i, 0.02, 0.5); } G.rotateY(PI); ex.push(malha(G, caraAzar()));
    b.add(g.sph(0.105, 16, 12), 0xe2281f, 0, -0.055, 0.075, 0, 0, 0, 1, 1, 0.9, 'lustro'); for (const s of [-1, 1]) b.add(g.sph(0.07, 14, 10), 0xffcf3a, s * 0.5, 0.46, 0.055, 0, 0, 0, 1, 1, 0.8, 'ouro').add(g.rbox(0.16, 0.24, 0.17, 0.03), 0xe3b04a, s * 0.4, -h / 2 + 0.03, -0.01, 0, 0, 0, 1, 1, 1, 'ouro'); b.add(g.sph(0.07, 14, 10), 0xffcf3a, 0, 0.76, 0.055, 0, 0, 0, 1, 1, 0.8, 'ouro'); return monta(b, ex, false);
  }
  // disco em degraus, com a cara pintada
  const L = a === 1 ? [[0.8, 0.02], [0.36, 0.05]] : [[0.84, 0], [0.61, 0.028], [0.39, 0.056], [0.18, 0.084]], P = []; L.forEach(([r, z], i) => { const c = solto(new V.CircleGeometry(r, 36)); c.translate(0, 0, z); const l = solto(new V.CylinderGeometry(r, r, i ? 0.03 : 0.06, 36, 1, true)); l.rotateX(PI / 2); l.translate(0, 0, z - (i ? 0.015 : 0.03)); P.push(c, l); }); const D = plano(mergeGeometries(P), 1.68); D.rotateY(PI); ex.push(malha(D, a === 1 ? caraOuro() : caraAlvo()));
  b.add(solto(new V.CircleGeometry(0.82, 28)), a === 1 ? 0xb8792c : 0xb98a52, 0, 0, -0.055, 0, PI, 0, 1, 1, 1, 'madeira');
  const aro = torno([[0.79, -0.05], [0.79, 0.05], [0.82, 0.085], [0.88, 0.1], [0.93, 0.07], [R, 0.02], [R, -0.05], [0.79, -0.05]], 40); aro.rotateX(PI / 2);
  if (a === 1) { b.add(aro, 0xf2b52a, 0, 0, 0, 0, 0, 0, 0.97, 0.97, 1, 'ouro'); for (let i = 0; i < 20; i++) { const t = (i / 20) * PI * 2; b.add(g.sph(0.055, 8, 5), i % 5 ? 0xffd45a : 0xe2281f, sin(t) * 0.87, cos(t) * 0.87, 0.085, 0, 0, 0, i % 5 ? 1 : 1.35, i % 5 ? 1 : 1.35, 0.8, i % 5 ? 'ouro' : 'lustro'); } } else { b.add(aro, 0xa8662e, 0, 0, 0, 0, 0, 0, 1, 1, 1, 'madeira'); for (let i = 0; i < 12; i++) { const t = ((i + 0.5) / 12) * PI * 2; b.add(g.sph(0.034, 8, 6), 0xf0c14a, sin(t) * 0.88, cos(t) * 0.88, 0.09, 0, 0, 0, 1, 1, 0.6, 'ouro').add(g.box(0.02, 0.15, 0.02), 0x5a3216, sin(t + 0.26) * 0.88, cos(t + 0.26) * 0.88, 0.09, 0, 0, -t - 0.26, 1, 1, 1, 'madeira'); } }
  return monta(b, ex, false);
});

// ---------- pato de borracha ----------
export const pato = (a = 0) => molde('pato' + (a ? 1 : 0), () => {
  const b = new B(), ou = !!a, m = ou ? 'ouro' : 'lustro', c = ou ? 0xffb91f : 0xffd21f, c2 = ou ? 0xe89a10 : 0xf6b80c;
  const corpo = sup(div(26), div(16), (u, v) => { let [x, y, z] = esf(u, v); const t = passo(-0.25, -1, z); y = y < 0 ? y * 0.92 : y; return [x * 0.57 * (1 - t * 0.55), y * 0.5 * (1 - t * 0.35) + t * 0.36, z * 0.82]; }); b.add(solto(corpo), c, 0, 0, 0, 0, 0, 0, 1, 1, 1, m);
  b.add(g.sph(0.42, 20, 14), c, 0, 0.62, 0.52, 0, 0, 0, 1, 0.97, 1, m).add(g.sph(0.36, 14, 6), c, 0, 0.3, 0.42, 0, 0, 0, 1, 0.8, 1, m);
  // asas com três penas, bico, topete
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add(g.sph(0.4, 10, 6), i % 2 ? c : c2, s * (0.555 - i * 0.012), 0.13 - i * 0.1, -0.1 - i * 0.05 + (i === 0 ? -0.05 : 0), -0.35 + i * 0.16, s * 0.12, s * 0.28, 0.17, 0.36 - i * 0.03, 0.98 - i * 0.17, m);
  const O = ou ? 0xff7a1a : 0xf5781a; b.add(g.sph(0.2, 14, 8), O, 0, 0.6, 0.95, 0.12, 0, 0, 1.08, 0.36, 1.18, 'lustro').add(g.sph(0.17, 12, 6), 0xd85c10, 0, 0.525, 0.91, 0.3, 0, 0, 1.05, 0.34, 1.05, 'lustro'); for (const s of [-1, 1]) b.add(g.sph(0.018, 5, 3), 0x8a3608, s * 0.05, 0.66, 1.06, 0, 0, 0, 1, 1, 1, 'lustro');
  // olhos arregalados, um deles meio fechado
  for (const s of [-1, 1]) { b.add(g.sph(0.115, 12, 8), 0xfffdf6, s * 0.185, 0.76, 0.84, 0, s * 0.4, 0, 1, 1.12, 0.6, 'lustro').add(g.sph(0.062, 10, 5), 0x1d141c, s * 0.18, 0.755, 0.902, 0, s * 0.3, 0, 1, 1.1, 0.5, 'lustro').add(g.sph(0.02, 5, 3), 0xffffff, s * 0.18 + 0.022, 0.785, 0.93, 0, 0, 0, 1, 1, 1, 'lustro'); } b.add(solto(new V.SphereGeometry(0.124, 12, 5, 0, PI * 2, 0, PI / 2)), c, 0.185, 0.775, 0.838, 0.25, 0.4, 0.12, 1, 1, 0.68, m);
  if (ou) { b.add(torno([[0.2, 0], [0.225, 0.02], [0.215, 0.05], [0.235, 0.15], [0.215, 0.15], [0.19, 0.03]], 18), 0xffd34e, 0, 0.98, 0.48, -0.12, 0, 0, 1, 1, 1, 'ouro'); for (let i = 0; i < 6; i++) { const t = (i / 6) * PI * 2; b.add(g.cone(0.085, 0.15, 4), 0xffd34e, sin(t) * 0.223, 1.18 - cos(t) * -0.026, 0.46 + cos(t) * 0.223, -0.12, 0, 0, 1, 1, 0.6, 'ouro').add(g.sph(0.03, 6, 4), i % 2 ? 0xe2281f : 0x2f6fd0, sin(t) * 0.225, 1.27 + cos(t) * 0.026, 0.45 + cos(t) * 0.225, 0, 0, 0, 1, 1, 1, 'lustro'); } } else {
    // cartola torta e penso em cruz
    b.add(torno([[0.001, 0.27], [0.15, 0.27], [0.165, 0.255], [0.145, 0.12], [0.15, 0.025], [0.25, 0.012], [0.262, 0.028], [0.25, -0.012], [0.001, -0.012]].reverse(), 16), 0x33242f, 0.07, 0.99, 0.47, -0.1, 0, -0.26, 1, 1, 1, 'pano').add(g.cyl(0.153, 0.156, 0.06, 16, true), VERM, 0.082, 1.045, 0.463, -0.1, 0, -0.26, 1, 1, 1, 'pano');
    for (const s of [-1, 1]) b.add(bloco(0.27, 0.085, 0.03, 0.01), 0xf0bd92, -0.33, 0.83, 0.4, -0.35, -PI / 2 + 0.35, s * 0.75, 1, 1, 1, 'pano'); b.add(bloco(0.07, 0.07, 0.035, 0.01), 0xfbe3c8, -0.345, 0.838, 0.402, -0.35, -PI / 2 + 0.35, 0.75, 1, 1, 1, 'pano');
  }
  return monta(b);
});

// ---------- granada ananás ----------
const ferro = () => memo('tFerro', () => S({ roughness: 0.48, metalness: 0.15, envMap: ceu(), envMapIntensity: 0.45, map: canvasTex(256, 256, (c) => { c.fillStyle = '#4c8a3f'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? 'rgba(30,60,30,.16)' : 'rgba(160,200,90,.13)'; c.beginPath(); c.ellipse(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 26, 6 + Math.random() * 14, Math.random() * 3, 0, 7); c.fill(); } for (let i = 0; i < 46; i++) { c.fillStyle = i % 3 ? '#8d9a78' : '#5b4630'; c.beginPath(); const x = Math.random() * 256, y = Math.random() * 256; for (let k = 0; k < 6; k++) c.lineTo(x + cos(k) * (1 + Math.random() * 4), y + sin(k) * (1 + Math.random() * 3)); c.fill(); } grao(c, 256, 256, 2500, 0.07); }) }));
export const granada = () => molde('granada', () => {
  const nu = 8, nv = 5, pr = [0, 0.1, 0.24, 0.76, 0.9], us = [], vs = []; for (let i = 0; i < nu; i++) for (const p of pr) us.push((i + p) / nu); us.push(1); for (let j = 0; j < nv; j++) for (const p of pr) vs.push((j + p) / nv); vs.push(1);
  const gomo = (t) => { const q = t - Math.floor(t), d = Math.min(q, 1 - q); return passo(0.02, 0.22, d); }, G = sup(us, vs, (u, v) => { const [x, y, z] = esf(u, v), polo = passo(0.02, 0.12, v) * passo(0.98, 0.9, v), r = 0.258 + 0.044 * mix(1, gomo(u * nu) * gomo(v * nv), polo); return [x * r * 0.96, y * r * 1.02, z * r * 0.96]; });
  const b = new B(); b.add(torno([[0.001, 0.4], [0.05, 0.4], [0.065, 0.385], [0.065, 0.35], [0.095, 0.335], [0.1, 0.3], [0.12, 0.27], [0.1, 0.25]].reverse(), 16), 0xe3b04a, 0, 0, 0, 0, 0, 0, 1, 1, 1, 'ouro');
  // alavanca vermelha dobrada pelo lado -X, cavilha e argola
  const al = placa((s) => { s.moveTo(0.075, 0.395); s.lineTo(-0.1, 0.4); s.bezierCurveTo(-0.27, 0.36, -0.36, 0.2, -0.355, 0.0); s.lineTo(-0.385, -0.11); s.lineTo(-0.36, -0.115); s.lineTo(-0.325, 0.0); s.bezierCurveTo(-0.33, 0.18, -0.24, 0.32, -0.1, 0.365); s.lineTo(0.075, 0.36); s.closePath(); }, 0.075, 0.008, 6); b.add(al, 0xe2372c, 0, 0.02, 0, 0, 0, 0, 1, 1, 1, 'lustro');
  b.add(g.cyl(0.012, 0.012, 0.2, 6), 0xd7dde4, 0, 0.35, 0.0, PI / 2, 0, 0, 1, 1, 1, 'ouro').add(g.tor(0.085, 0.016, 7, 18), 0xffd45a, 0.09, 0.33, 0.12, 0.25, 0.5, 0, 1, 1, 1, 'ouro').add(g.tor(0.02, 0.009, 5, 8), 0xd7dde4, 0.01, 0.35, 0.105, 0, PI / 2, 0, 1, 1, 1, 'ouro');
  // medalhas com naipe à frente e atrás
  for (const s of [1, -1]) { const e = placa((p) => naipe(p, s > 0 ? 0 : 1, 0.068), 0.014, 0, 5); b.add(g.cyl(0.115, 0.13, 0.05, 20), CREME, 0, 0.0, s * 0.285, s * PI / 2, 0, 0, 1, 1, 1, 'lustro').add(g.tor(0.118, 0.013, 6, 22), 0xe3b04a, 0, 0, s * 0.307, 0, 0, 0, 1, 1, 1, 'ouro').add(e, s > 0 ? TINTA : VERM, 0, 0, s * 0.314, 0, s > 0 ? 0 : PI, 0, 1, 1, 1, 'lustro'); }
  return monta(b, [malha(G, ferro())]);
});

// ---------- dardo ----------
const recartilha = () => memo('tRec', () => S({ color: 0xf0b63e, metalness: 0.85, roughness: 0.3, envMap: ceu(), envMapIntensity: 1.6, bumpScale: 1.5, bumpMap: canvasTex(128, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 256); c.strokeStyle = '#000'; c.lineWidth = 3; for (let k = 0; k < 2; k++) { const y0 = 24 + k * 112; c.save(); c.beginPath(); c.rect(0, y0, 128, 88); c.clip(); for (let i = -8; i < 24; i++) { c.beginPath(); c.moveTo(i * 16, y0); c.lineTo(i * 16 + 88, y0 + 88); c.moveTo(i * 16, y0); c.lineTo(i * 16 - 88, y0 + 88); c.stroke(); } c.restore(); c.fillStyle = '#000'; c.fillRect(0, y0 - 9, 128, 6); c.fillRect(0, y0 + 91, 128, 6); } }, 1, false) }));
const penas = () => memo('tPen', () => S({ roughness: 0.35, side: V.DoubleSide, map: canvasTex(512, 128, (c) => { ['#d9322b', '#f4b81f', '#2f6fd0', '#2f8f4e'].forEach((k, i) => { const x = i * 128; c.fillStyle = k; c.fillRect(x, 0, 128, 128); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3; for (let q = 0; q < 11; q++) { c.beginPath(); c.moveTo(x + q * 14 - 20, 128); c.lineTo(x + q * 14 + 14, 0); c.stroke(); } c.fillStyle = 'rgba(255,245,220,.9)'; c.fillRect(x, 0, 128, 7); pinta(c, i, x + 64, 60, 32, '#fff6e0', -PI / 2); }); }) }));
export const dardo = () => molde('dardo', () => {
  const b = new B(); b.add(torno([[0.001, 0.57], [0.006, 0.52], [0.013, 0.36], [0.016, 0.3], [0.03, 0.29], [0.036, 0.25], [0.034, 0.23]].reverse(), 10), 0xe8eef4, 0, 0, 0, PI / 2, 0, 0, 1, 1, 1, 'ouro').add(torno([[0.001, -1.02], [0.02, -1.02], [0.024, -0.8], [0.026, -0.4], [0.034, -0.34], [0.034, -0.24], [0.045, -0.2]], 10), 0x3a2430, 0, 0, 0, PI / 2, 0, 0, 1, 1, 1, 'lustro'); for (const z of [-0.32, -0.27]) b.add(g.tor(0.034, 0.009, 6, 14), CREME, 0, 0, z, 0, 0, 0, 1, 1, 1, 'lustro');
  const c = torno([[0.03, -0.24], [0.046, -0.22], [0.052, -0.16], [0.052, 0.04], [0.06, 0.1], [0.06, 0.16], [0.05, 0.23], [0.034, 0.26]], 16); c.rotateX(PI / 2);
  const P = []; for (let i = 0; i < 4; i++) { const s = new V.Shape(); s.moveTo(0.012, -0.72); s.quadraticCurveTo(0.09, -0.77, 0.13, -0.85); s.lineTo(0.13, -1.0); s.lineTo(0.1, -1.06); s.lineTo(0.012, -1.03); const q = new V.ShapeGeometry(s, 6), p = q.attributes.position, u = q.attributes.uv; for (let k = 0; k < p.count; k++) u.setXY(k, (i + cl((-0.72 - p.getY(k)) / 0.34, 0.01, 0.99)) / 4, cl(p.getX(k) / 0.13, 0, 1)); q.rotateX(PI / 2); q.rotateZ((i * PI) / 2); P.push(solto(q)); }
  return monta(b, [malha(c, recartilha()), malha(mergeGeometries(P), penas())]);
});

// ---------- bala de canhão rabugenta (cara para -Z) ----------
const ferroVelho = () => memo('tBala', () => S({ roughness: 0.42, metalness: 0.35, envMap: ceu(), envMapIntensity: 0.6, bumpScale: 5, ...(() => { const am = Array.from({ length: 34 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 34, r = Math.sqrt(1 - y * y), t = i * 2.4; return [cos(t) * r, y, sin(t) * r, 0.05 + (i % 4) * 0.028]; }); return pele(1024, 512, (x, y, z) => { let h = 0.75, k = 1; for (let i = 0; i < 34; i++) { const m = am[i], d = 1 - (x * m[0] + y * m[1] + z * m[2]), q = d / (m[3] * m[3] * 0.5); if (q < 1.5) { h -= 0.4 * Math.max(0, 1 - q); if (q > 0.8) k += 0.22 * (1 - Math.abs(q - 1.1) / 0.4 > 0 ? 1 - Math.abs(q - 1.1) / 0.4 : 0); else k -= 0.18 * (1 - q); } } const s = onda(x * 1.7, y * 1.7, z * 1.7), g = Math.random(); h += (g - 0.5) * 0.06; const fer = passo(0.42, 0.75, s + (g - 0.5) * 0.22) * 0.55; k *= 0.95 + s * 0.08 + (g - 0.5) * 0.08; return [mix(62, 138, fer) * k, mix(58, 74, fer) * k, mix(76, 42, fer) * k, cl(h)]; }); })() }));
export const bala = () => molde('bala', () => {
  const b = new B(), F = 0x6e6580, pr = (x, y, r) => -Math.sqrt(Math.max(0, r * r - x * x - y * y));
  // cinta com rebites, por trás da cara
  b.add(g.tor(1.03, 0.055, 6, 32), 0xb98434, 0, 0, 0.22, 0, 0, 0, 1, 1, 1.7, 'ouro'); for (let i = 0; i < 10; i++) { const t = (i / 10) * PI * 2; b.add(g.sph(0.058, 6, 4), 0xffd070, sin(t) * 1.07, cos(t) * 1.07, 0.22, 0, 0, 0, 1, 1, 1, 'ouro'); }
  // olhos, pálpebras e sobrancelhas franzidas
  for (const s of [-1, 1]) { const z = pr(0.36, 0.26, 1.05); b.add(g.sph(0.27, 14, 9), CREME, s * 0.36, 0.26, z + 0.06, 0, s * 0.35, 0, 1, 1.02, 0.5, 'lustro').add(g.sph(0.115, 10, 6), 0x1a1118, s * 0.3, 0.23, z - 0.055, 0, s * 0.25, 0, 1, 1.1, 0.4, 'lustro').add(g.sph(0.034, 5, 3), 0xffffff, s * 0.3 - 0.04, 0.275, z - 0.095, 0, 0, 0, 1, 1, 0.6, 'lustro').add(capa(0.095, 0.34), F, s * 0.34, 0.5, pr(0.34, 0.5, 1.05) + 0.01, 0.1, s * 0.35, PI / 2 + s * 0.42, 1, 1, 0.8, 'tosco'); }
  // boca cerrada com dentes tortos e charuto ao canto
  const by = -0.32; b.add(g.sph(0.4, 16, 6), 0x2a0f16, 0, by, pr(0, by, 1.05) + 0.03, -0.31, 0, 0, 1.12, 0.6, 0.3, 'lustro'); for (let i = 0; i < 5; i++) { const x = -0.27 + i * 0.135; for (const s of [1, -1]) b.add(bloco(0.128, 0.138, 0.09, 0.025), i === 3 && s > 0 ? 0xffc94a : 0xfff4dc, x, by + s * 0.072 * (1 - Math.abs(i - 2) * 0.09), pr(x, by, 1.05) - 0.1 + (s < 0 ? 0.045 : 0), -0.31, -x * 0.9, (i % 2 ? 1 : -1) * 0.05, 1, 1 - Math.abs(i - 2) * 0.16, 1, i === 3 && s > 0 ? 'ouro' : 'lustro'); }
  b.pre = new V.Matrix4().compose(new V.Vector3(0.36, -0.36, -0.98), new V.Quaternion().setFromUnitVectors(new V.Vector3(0, 1, 0), new V.Vector3(0.5, -0.12, -0.85).normalize()), new V.Vector3(1, 1, 1)); b.add(g.cyl(0.075, 0.07, 0.34, 10), 0x8a5228, 0, 0.17, 0, 0, 0, 0, 1, 1, 1, 'tosco').add(g.cyl(0.078, 0.078, 0.06, 10), VERM, 0, 0.12, 0, 0, 0, 0, 1, 1, 1, 'tosco').add(g.cyl(0.066, 0.075, 0.07, 10), 0xc9c3ba, 0, 0.37, 0, 0, 0, 0, 1, 1, 1, 'tosco').add(g.sph(0.05, 8, 6), 0xff6a22, 0, 0.405, 0, 0, 0, 0, 1, 0.4, 1, 'lustro'); b.pre = null;
  return monta(b, [malha(new V.SphereGeometry(1.05, 34, 20), ferroVelho())]);
});

// ---------- moedas: a de 1 é ouro, a de 5 é ficha de póquer ----------
const caraMoeda = (a) => memo('tMoe' + a, () => {
  const D = 256, cin = a === 5, des = (c, C) => { c.fillStyle = C.f; c.fillRect(0, 0, D, D); if (cin) for (let i = 0; i < 8; i++) { c.save(); c.translate(128, 128); c.rotate((i * PI) / 4); c.fillStyle = C.p; c.fillRect(-17, -130, 34, 36); pinta(c, i % 4, 0, -112, 11, C.f); c.restore(); } c.strokeStyle = C.l; c.lineWidth = cin ? 5 : 7; c.beginPath(); c.arc(128, 128, cin ? 90 : 96, 0, 7); c.stroke(); if (!cin) { c.fillStyle = C.l; for (let i = 0; i < 28; i++) { c.beginPath(); c.arc(128 + sin(i * PI / 14) * 108, 128 + cos(i * PI / 14) * 108, 4, 0, 7); c.fill(); } } else { c.setLineDash([9, 7]); c.beginPath(); c.arc(128, 128, 80, 0, 7); c.stroke(); c.setLineDash([]); } };
  return S({ roughness: cin ? 0.35 : 0.26, metalness: cin ? 0.05 : 0.88, envMap: ceu(), envMapIntensity: cin ? 0.45 : 1.8, bumpScale: 3, map: canvasTex(D, D, (c) => { des(c, cin ? { f: '#dd3a30', p: '#fff3dc', l: '#fff3dc' } : { f: '#ffc02e', l: '#fff0a0' }); grao(c, D, D, 1500, 0.05); }), bumpMap: canvasTex(D, D, (c) => des(c, { f: '#777', p: '#777', l: '#fff' }), 1, false) });
});
export const moeda = (a = 1) => molde('moeda' + (a === 5 ? 5 : 1), () => {
  const cin = a === 5, r = cin ? 0.62 : 0.42, m = cin ? 'lustro' : 'ouro', b = new B(), n = 32, P = []; for (const s of [1, -1]) { const c = solto(new V.CircleGeometry(r * 0.94, n)); if (s < 0) c.rotateY(PI); c.translate(0, 0, s * 0.045); P.push(c); } const f = plano(mergeGeometries(P), r * 1.88);
  const aro = torno([[r * 0.88, -0.04], [r * 0.9, -0.06], [r * 0.97, -0.06], [r, -0.04], [r, 0.04], [r * 0.97, 0.06], [r * 0.9, 0.06], [r * 0.88, 0.04]], n); aro.rotateX(PI / 2); b.add(aro, cin ? 0xc92f27 : 0xffb21c, 0, 0, 0, 0, 0, 0, 1, 1, 1, m);
  if (cin) for (let i = 0; i < 8; i++) { const t = (i * PI) / 4; b.add(g.box(0.17, 0.045, 0.1), CREME, sin(t) * (r - 0.02), cos(t) * (r - 0.02), 0, 0, 0, -t, 1, 1, 1, m); } else for (let i = 0; i < 32; i++) { const t = (i / 32) * PI * 2; b.add(g.box(0.028, 0.016, 0.085), 0xe89410, sin(t) * r, cos(t) * r, 0, 0, 0, -t, 1, 1, 1, m); }
  // estrela em relevo com arestas até ao centro
  const E = [], R = r * 0.6, k = 0.44; for (let i = 0; i < 10; i++) { const p = (j) => { const t = (j * PI) / 5, q = j % 2 ? R * k : R; return [sin(t) * q, cos(t) * q, 0.045]; }; E.push(0, 0, 0.085, ...p(i + 1), ...p(i)); } const e = new V.BufferGeometry(); e.setAttribute('position', new V.Float32BufferAttribute(E, 3)); e.setAttribute('uv', new V.Float32BufferAttribute(new Float32Array(60), 2)); e.computeVertexNormals(); b.add(e, 0xffe27a, 0, 0, 0, 0, 0, 0, 1, 1, 1, 'ouro').add(e, 0xffe27a, 0, 0, 0, 0, PI, 0, 1, 1, 1, 'ouro');
  return monta(b, [malha(f, caraMoeda(cin ? 5 : 1))], false);
});

// ---------- bola de básquete ----------
const couroCesto = () => memo('tCesto', () => {
  const w = 1024, h = 512, N = 7000, base = pele(w, h, (x, y, z) => { const e = Math.sqrt((z * z) / 0.4356 + (y * y) / 0.81), gy = y / 0.81 / e, gz = z / 0.4356 / e, gr = y * gy + z * gz, d = Math.min(Math.abs(y), Math.abs(x), Math.abs(e - 1) / Math.sqrt(Math.max(0.2, gy * gy + gz * gz - gr * gr))), s = passo(0.014, 0.03, d), o = onda(x, y, z), k = (0.95 + o * 0.07) * mix(1, 0.84, passo(0.07, 0.02, d)); return [mix(40, 236 * k, s), mix(26, 116 * k, s), mix(34, 40 * k, s), mix(0.05, 0.5, passo(0.01, 0.05, d))]; });
  const pinto = (t, f) => { const c = t.image.getContext('2d'); for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, th = Math.acos(y), st = sin(th), p = (i * 2.399963) % (PI * 2), x = -cos(p) * st, z = sin(p) * st, e = Math.hypot(z / 0.66, y / 0.9); if (Math.min(Math.abs(y), Math.abs(x), Math.abs(e - 1) * 0.68) < 0.042) continue; c.fillStyle = f; c.beginPath(); c.ellipse((p / (PI * 2)) * w, (th / PI) * h, Math.min(60, 2.4 / Math.max(0.03, st)), 2.4, 0, 0, 7); c.fill(); } t.needsUpdate = true; }; pinto(base.bumpMap, '#e8e8e8'); pinto(base.map, 'rgba(255,205,130,.28)');
  return S({ roughness: 0.55, bumpScale: 4, envMap: ceu(), envMapIntensity: 0.25, ...base });
});
export const cesto = () => molde('cesto', () => { const b = new B(); b.add(g.cyl(0.013, 0.013, 0.012, 10), 0x2a1e2b, 0.13, 0.13, 0.377, PI / 2 - 0.32, 0, -0.32, 1, 1, 1, 'lustro'); return monta(b, [malha(new V.SphereGeometry(0.42, 40, 28), couroCesto())]); });

// ---------- batata quente ----------
const casca = () => memo('tBat', () => S({ roughness: 0.82, bumpScale: 4, ...(() => { const T = Array.from({ length: 46 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 46, r = Math.sqrt(1 - y * y), t = i * 2.4 + sin(i * 9) * 0.5; return [cos(t) * r, y, sin(t) * r, 0.03 + (i % 5) * 0.016]; }); return pele(512, 256, (x, y, z) => { const o = onda(x, y, z), o2 = onda(x * 3 + 2, y * 3, z * 3), gr = Math.random(); let k = 0.98 + o * 0.08 + o2 * 0.06 + (gr - 0.5) * 0.1, h = 0.6 + o2 * 0.1 + (gr - 0.5) * 0.08, t = 0; for (const [a, b, c, r] of T) { const d = Math.sqrt(Math.max(0, 2 - 2 * (x * a + y * b + z * c))) / r; if (d < 1.3) { t = Math.max(t, passo(1.3, 0.5, d)); h -= 0.35 * passo(1.1, 0.3, d); } } const te = passo(0.35, 0.8, onda(x * 1.4 + 1, y * 1.4 - 2, z * 1.4)) * 0.45; t = Math.max(t * 0.75, te); return [mix(222, 112, t) * k, mix(163, 72, t) * k, mix(92, 38, t) * k, cl(h)]; }); })() }));
export const batata = () => molde('batata', () => {
  const m = new V.Matrix4().compose(new V.Vector3(), new V.Quaternion().setFromEuler(new V.Euler(0.3, 0, 0.4)), new V.Vector3(1.35, 0.95, 1)), v = new V.Vector3(), f = (u, w) => { const [x, y, z] = esf(u, w), r = 0.42 * (0.985 + 0.045 * sin(x * 4 + 1) * cos(y * 3.4) + 0.03 * sin(z * 6 + x * 3) - 0.05 * Math.exp(-((x - 0.1) ** 2) * 9) * (y > 0 ? 1 : 0.4)); return v.set(x * r, y * r, z * r).applyMatrix4(m).toArray(); };
  const b = new B(), z0 = 0.385; b.pre = new V.Matrix4().makeRotationZ(0.1);
  // cara aflita: olhos esbugalhados, sobrancelhas em telhado, boca aberta, suor
  for (const s of [-1, 1]) b.add(g.sph(0.1, 12, 8), 0xfffdf6, s * 0.125 + 0.01, 0.09, z0 + (s > 0 ? -0.005 : 0), 0, s * 0.2, 0, 1, 1.2, 0.62, 'lustro').add(g.sph(0.043, 8, 6), 0x1d141c, s * 0.105 + 0.01, 0.1, z0 + 0.056, 0, 0, 0, 1, 1.1, 0.5, 'lustro').add(g.sph(0.014, 5, 3), 0xffffff, s * 0.105 + 0.027, 0.122, z0 + 0.077, 0, 0, 0, 1, 1, 0.6, 'lustro').add(capa(0.02, 0.1), 0x5a3216, s * 0.14 + 0.01, 0.245, z0 - 0.025, -0.3, 0, PI / 2 - s * 0.45, 1, 1, 0.8, 'pano').add(g.sph(0.055, 8, 5), 0xf0684a, s * 0.25, -0.05, z0 - 0.055, 0, s * 0.6, 0, 1.1, 0.75, 0.35, 'pano');
  b.add(g.sph(0.085, 12, 8), 0x4a1018, 0.01, -0.13, z0 - 0.005, 0.25, 0, 0, 1.15, 0.95, 0.4, 'lustro').add(g.sph(0.05, 8, 5), 0xf07a7a, 0.01, -0.168, z0 + 0.012, 0.25, 0, 0, 1.1, 0.6, 0.45, 'lustro').add(bloco(0.05, 0.04, 0.025, 0.006), 0xfff8ea, -0.012, -0.072, z0 + 0.03, 0.2, 0, 0.05, 1, 1, 1, 'lustro'); b.pre = null;
  b.add(torno([[0.001, 0.075], [0.012, 0.045], [0.028, 0.0], [0.024, -0.02], [0.001, -0.032]].reverse(), 10), 0x7fd0f5, -0.36, 0.13, 0.27, 0.2, 0, 0.2, 1, 1, 1, 'lustro');
  // grelos com folhas
  for (const [x, y, z, rx, rz, e] of [[-0.24, 0.21, 0.06, 0.2, 0.55, 1], [0.36, 0.35, -0.08, -0.3, -0.5, 0.85], [-0.42, -0.02, -0.14, -0.5, 1.2, 0.7]]) { b.pre = new V.Matrix4().compose(new V.Vector3(x, y, z), new V.Quaternion().setFromEuler(new V.Euler(rx, 0, rz)), new V.Vector3(e, e, e)); b.add(tubo([[0, -0.05, 0], [0.012, 0.05, 0], [-0.008, 0.13, 0.01]], 0.018, 5, 5), 0xc9dd7a, 0, 0, 0, 0, 0, 0, 1, 1, 1, 'pano'); for (const s of [-1, 1]) b.add(g.sph(0.06, 8, 5), s > 0 ? 0x74b843 : 0x5a9e38, s * 0.05 - 0.008, 0.15, 0.01, 0, 0, s * -0.8, 0.42, 1, 0.2, 'pano'); } b.pre = null;
  // rastilho aceso
  b.add(g.tor(0.05, 0.02, 5, 10), 0x5a3216, 0.055, 0.375, 0, PI / 2, 0, 0, 1, 1, 1, 'pano').add(tubo([[0.05, 0.33, 0], [0.045, 0.43, 0.01], [0.09, 0.49, 0], [0.095, 0.56, 0]], 0.022, 9, 6), 0xe9d3a0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 'pano').add(g.sph(0.026, 6, 4), 0x2a1a14, 0.095, 0.555, 0, 0, 0, 0, 1, 1, 1, 'pano');
  const ch = torno([[0.001, 0.17], [0.018, 0.1], [0.055, 0.02], [0.06, -0.02], [0.035, -0.058], [0.001, -0.068]].reverse(), 10); b.add(ch, 0xff8a1a, 0.1, 0.61, -0.012, 0, 0, -0.12, 1, 1, 1, 'brilho').add(ch, 0xffe35a, 0.1, 0.598, 0.014, 0, 0, -0.12, 0.66, 0.62, 0.92, 'brilho'); for (let i = 0; i < 5; i++) { const t = i * 1.257 + 0.4; b.add(g.star(0.028, 0.012, 4, 0.35), 0xffd84a, 0.1 + sin(t) * 0.12, 0.62 + cos(t) * 0.1, 0.02 * (i % 2 ? 1 : -1), 0, 0, i, 1, 1, 1, 'brilho'); }
  return monta(b, [malha(sup(div(30), div(18), f), casca())]);
});

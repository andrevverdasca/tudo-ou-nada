import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export { THREE };
const V = THREE;
// ---------- texturas desenhadas em canvas ----------
export function canvasTex(w, h, draw, rep = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new V.CanvasTexture(c); t.wrapS = t.wrapT = V.RepeatWrapping; if (Array.isArray(rep)) t.repeat.set(...rep); else t.repeat.set(rep, rep); t.anisotropy = 8; if (srgb) t.colorSpace = V.SRGBColorSpace; return t;
}
const knit = (g, w, h, base, light, dark, nx = 16, ny = 16) => { // malha de tricô em V
  g.fillStyle = base; g.fillRect(0, 0, w, h); const cw = w / nx, ch = h / ny; g.lineCap = 'round';
  for (let y = -1; y <= ny; y++) for (let x = 0; x < nx; x++) for (const s of [-1, 1]) {
    const cx = (x + 0.5) * cw, cy = (y + 0.5) * ch; g.strokeStyle = dark; g.lineWidth = cw * 0.46; g.beginPath(); g.moveTo(cx + s * cw * 0.44, cy - ch * 0.42); g.lineTo(cx + s * cw * 0.08, cy + ch * 0.62); g.stroke();
    g.strokeStyle = light; g.lineWidth = cw * 0.27; g.beginPath(); g.moveTo(cx + s * cw * 0.4, cy - ch * 0.42); g.lineTo(cx + s * cw * 0.12, cy + ch * 0.5); g.stroke();
  }
};
let _kb, _kg, _felt, _wood, _leather;
export const knitBump = () => (_kb ??= canvasTex(512, 512, (g, w, h) => knit(g, w, h, '#555', '#fff', '#111', 28, 28), 1, false));
export const knitGray = () => (_kg ??= canvasTex(512, 512, (g, w, h) => knit(g, w, h, '#dedede', '#ffffff', '#bdbdbd', 28, 28)));
export const feltBump = () => (_felt ??= canvasTex(256, 256, (g, w, h) => { const d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 110 + Math.random() * 90; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); g.globalAlpha = 0.35; for (let i = 0; i < 500; i++) { g.strokeStyle = Math.random() < 0.5 ? '#fff' : '#333'; g.beginPath(); const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); g.stroke(); } }, 1, false));
export const woodTex = () => (_wood ??= canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#ececec'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const y = Math.random() * h, a = 4 + Math.random() * 14; g.strokeStyle = `rgba(${Math.random() < 0.3 ? '255,255,255' : '80,45,20'},${0.05 + Math.random() * 0.16})`; g.lineWidth = 0.8 + Math.random() * 3; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + a, w * 0.6, y - a, w, y); g.stroke(); } for (let i = 0; i < 4; i++) { const x = 60 + Math.random() * 390, y = 40 + Math.random() * 430; for (let r = 9; r > 0; r--) { g.strokeStyle = `rgba(70,35,12,${0.1 + (9 - r) * 0.045})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, r * 5.2, r * 2.1, 0, 0, 7); g.stroke(); } } }));

// ---------- materiais partilhados (cor por vértice) ----------
const M = {};
export const mats = {
  get felt() { return (M.felt ??= new V.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, bumpMap: feltBump(), bumpScale: 0.6 })); },
  get plain() { return (M.plain ??= new V.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })); },
  get shiny() { return (M.shiny ??= new V.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.05 })); },
  get metal() { return (M.metal ??= new V.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.85 })); },
  get knit() { return (M.knit ??= new V.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, map: knitGray(), bumpMap: knitBump(), bumpScale: 1.6 })); },
  get wood() { return (M.wood ??= new V.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, map: woodTex() })); },
  get glow() { return (M.glow ??= new V.MeshBasicMaterial({ vertexColors: true })); },
  get glass() { return (M.glass ??= new V.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.55 })); },
};
// ---------- geometria: junta peças numa só malha ----------
const cache = new Map();
const G = (k, f) => { let g = cache.get(k); if (!g) { g = f(); if (g.index) g = g.toNonIndexed(); cache.set(k, g); } return g; };
export const geo = {
  box: (x = 1, y = 1, z = 1) => G(`b${x},${y},${z}`, () => new V.BoxGeometry(x, y, z)),
  sph: (r = 1, a = 20, b = 14) => G(`s${r},${a},${b}`, () => new V.SphereGeometry(r, a, b)),
  hemi: (r = 1, p = 0.5) => G(`h${r},${p}`, () => new V.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, Math.PI * p)),
  cyl: (a = 1, b = 1, h = 1, n = 20, open = false) => G(`c${a},${b},${h},${n},${open}`, () => new V.CylinderGeometry(a, b, h, n, 1, open)),
  cone: (r = 1, h = 1, n = 20) => G(`k${r},${h},${n}`, () => new V.ConeGeometry(r, h, n)),
  tor: (r = 1, t = 0.2, a = 8, b = 24, arc = Math.PI * 2) => G(`t${r},${t},${a},${b},${arc}`, () => new V.TorusGeometry(r, t, a, b, arc)),
  cap: (r = 0.5, l = 1) => G(`p${r},${l}`, () => new V.CapsuleGeometry(r, l, 5, 12)),
  lathe: (pts, n = 24) => G('l' + pts.join(), () => new V.LatheGeometry(pts.map((p) => new V.Vector2(p[0], p[1])), n)),
  rbox: (x, y, z, r = 0.08) => G(`r${x},${y},${z},${r}`, () => { const s = new V.Shape(), a = x / 2 - r, b = y / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const g = new V.ExtrudeGeometry(s, { depth: z - r, bevelEnabled: true, bevelSize: r / 2, bevelThickness: r / 2, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -(z - r) / 2); return g; }),
  star: (r = 1, d = 0.2, n = 5, k = 0.45) => G(`x${r},${d},${n},${k}`, () => { const s = new V.Shape(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * k : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } const g = new V.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; }),
  gable: (w, h, d) => G(`g${w},${h},${d}`, () => { const s = new V.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0); const g = new V.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; }),
  heart: (r = 1, d = 0.2) => G(`y${r},${d}`, () => { const s = new V.Shape(); s.moveTo(0, -r); s.bezierCurveTo(-r * 1.6, r * 0.1, -r * 0.9, r * 1.3, 0, r * 0.45); s.bezierCurveTo(r * 0.9, r * 1.3, r * 1.6, r * 0.1, 0, -r); const g = new V.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -d / 2); return g; }),
};
const _m = new V.Matrix4(), _q = new V.Quaternion(), _e = new V.Euler(), _p = new V.Vector3(), _s = new V.Vector3(), _c = new V.Color();
export class B {
  constructor() { this.by = {}; this.pre = null; }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, mat = 'felt') {
    const c = g.clone(); c.deleteAttribute('uv1'); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); if (this.pre) _m.premultiply(this.pre); c.applyMatrix4(_m);
    if (sx * sy * sz < 0) { const p = c.attributes.position.array, n = c.attributes.normal.array, u = c.attributes.uv.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]]; [n[i + 3 + k], n[i + 6 + k]] = [n[i + 6 + k], n[i + 3 + k]]; } }
    const n = c.attributes.position.count, a = new Float32Array(n * 3); _c.set(color); for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    c.setAttribute('color', new V.BufferAttribute(a, 3)); (this.by[mat] ??= []).push(c); return this;
  }
  seg(p, q, r, color, mat = 'felt', n = 5) { const d = new V.Vector3().subVectors(q, p), L = d.length(), old = this.pre, m = new V.Matrix4().compose(new V.Vector3().addVectors(p, q).multiplyScalar(0.5), new V.Quaternion().setFromUnitVectors(new V.Vector3(0, 1, 0), d.normalize()), new V.Vector3(1, 1, 1)); this.pre = old ? old.clone().multiply(m) : m; this.add(geo.cyl(1, 1, 1, n), color, 0, 0, 0, 0, 0, 0, r, L, r, mat); this.pre = old; return this; }
  at(x, y, z, ry = 0, s = 1) { this.pre = new V.Matrix4().compose(new V.Vector3(x, y, z), new V.Quaternion().setFromEuler(new V.Euler(0, ry, 0)), new V.Vector3(s, s, s)); return this; }
  build(o = {}) { const g = new V.Group(); for (const k in this.by) { const m = new V.Mesh(mergeGeometries(this.by[k]), mats[k]); m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true; g.add(m); for (const c of this.by[k]) c.dispose(); } this.by = {}; return g; }
}
export const dispose = (o) => o.traverse((c) => { if (c.geometry && !c.userData.shared) c.geometry.dispose(); if (c.material?.userData?.own) { c.material.map?.dispose(); c.material.dispose(); } });
export const shade = (c, k) => { const q = new V.Color(c), h = {}; q.getHSL(h); return q.setHSL(h.h, h.s, Math.max(0, Math.min(1, h.l * k))).getHex(); };

// ---------- texto ----------
export function textSprite(txt, { size = 44, color = '#fff', stroke = '#2a1e2b', font = 'Bagel Fat One', h = 0.34, depth = true } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = `${size}px "${font}"`; const w = Math.ceil(g.measureText(txt).width) + 24; c.width = w; c.height = size * 1.5; g.font = `${size}px "${font}"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * 0.24; g.strokeStyle = stroke; g.strokeText(txt, w / 2, c.height / 2); g.fillStyle = color; g.fillText(txt, w / 2, c.height / 2);
  const t = new V.CanvasTexture(c); t.colorSpace = V.SRGBColorSpace; const s = new V.Sprite(new V.SpriteMaterial({ map: t, transparent: true, depthTest: depth, depthWrite: false })); s.scale.set((h * w) / c.height, h, 1); s.userData.ar = w / c.height; s.renderOrder = 5; return s;
}
export function textPlane(txt, { w = 4, h = 0.8, bg = null, color = '#fff4dc', size = 96, sub = null, stroke = null } = {}) {
  const t = canvasTex(1024, Math.round((1024 * h) / w), (g, W, H) => { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } g.textAlign = 'center'; g.textBaseline = 'middle'; let s = size; do { g.font = `${s}px "Bagel Fat One"`; s -= 4; } while (g.measureText(txt).width > W * 0.92); if (stroke) { g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = stroke; g.strokeText(txt, W / 2, H * (sub ? 0.42 : 0.53)); } g.fillStyle = color; g.fillText(txt, W / 2, H * (sub ? 0.42 : 0.53)); if (sub) { g.font = `600 ${size * 0.3}px "Rubik Variable"`; g.globalAlpha = 0.9; g.fillText(sub, W / 2, H * 0.8); } });
  const m = new V.Mesh(new V.PlaneGeometry(w, h), new V.MeshStandardMaterial({ map: t, transparent: !bg, roughness: 0.8 })); m.material.userData.own = true; return m;
}

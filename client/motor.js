// Motor de carro feito por cilindros: cada explosão entra num tubo de escape com ecos, como num carro a sério.
// Corre num AudioWorklet (motor-worklet.js) e também em node, para os testes.
const T = 2 * Math.PI, par = (n) => Array.from({ length: n }, (_, i) => i / n), v8 = [0, 1, 0, 0, 1, 0, 1, 1];
// fogo: instantes de explosão no ciclo, lado: saída de escape de cada cilindro, ral/red: rotações ao ralenti e no máximo, dur: duração do sopro,
// col/tubo: comprimentos em metros, abafa: corte do silenciador em Hz, irreg: irregularidade, rouco: distorção, ar: som da admissão, diesel, turbo, comp (compressor), elet (motor elétrico), rateres
export const MOTOR = {
  __proto__: null,
  chaco: { fogo: [0, 0.47], ral: 620, red: 4300, vel: 4, iner: 6, dur: 0.3, col: 0.5, tubo: 1.5, abafa: 900, irreg: 0.42, falha: 0.07, rouco: 1.6, ar: 0.3, lata: 1, rat: 0.5, g: 1.45 },
  tricar: { fogo: [0, 0.5], ral: 1300, red: 7200, vel: 4, iner: 13, dur: 0.42, col: 0.28, tubo: 0.62, abafa: 1900, irreg: 0.3, falha: 0.05, rouco: 2.4, ar: 0.5, lata: 0.5, rat: 0.2, g: 0.91 },
  carrinha: { fogo: par(4), ral: 720, red: 4200, vel: 4, iner: 6, dur: 0.24, col: 0.6, tubo: 2.1, abafa: 700, irreg: 0.14, rouco: 1.3, ar: 0.3, diesel: 1, lata: 0.35, g: 1.30 },
  jipe: { fogo: [0, 0.26, 0.5, 0.74], ral: 760, red: 4800, vel: 4, iner: 7, dur: 0.27, col: 0.55, tubo: 1.7, abafa: 1050, irreg: 0.18, rouco: 2, ar: 0.6, diesel: 0.45, turbo: 0.3, rat: 0.2, g: 1.07 },
  pickup: { fogo: par(8), lado: v8, ral: 620, red: 3900, vel: 5, iner: 6, dur: 0.3, col: 0.8, tubo: 2.3, abafa: 900, irreg: 0.16, rouco: 2.6, ar: 0.7, diesel: 0.75, turbo: 0.9, rat: 0.2, g: 1.27 },
  classico: { fogo: par(6), lado: [0, 1, 0, 1, 0, 1], ral: 720, red: 6000, vel: 4, iner: 8, dur: 0.27, col: 0.62, tubo: 1.75, abafa: 1300, irreg: 0.1, rouco: 1.5, ar: 0.7, rat: 0.25, g: 0.69 },
  musculo: { fogo: par(8), lado: v8, ral: 680, red: 6200, vel: 4, iner: 9, dur: 0.26, col: 0.72, tubo: 1.55, abafa: 1500, irreg: 0.2, rouco: 2.8, ar: 0.9, rat: 0.7, g: 1.06 },
  hotrod: { fogo: par(8), lado: v8, ral: 850, red: 6800, vel: 4, iner: 11, dur: 0.22, col: 0.95, tubo: 0.5, abafa: 3200, irreg: 0.28, rouco: 3.6, ar: 0.7, comp: 1, rat: 1, g: 0.85 },
  desportivo: { fogo: par(5), ral: 900, red: 7600, vel: 5, iner: 13, dur: 0.24, col: 0.5, tubo: 1.15, abafa: 2300, irreg: 0.1, rouco: 2.6, ar: 0.9, turbo: 1, rat: 0.9, g: 0.80 },
  formula: { fogo: par(12), lado: par(12).map((_, i) => i % 2), ral: 3600, red: 14500, vel: 6, iner: 22, dur: 0.3, col: 0.3, tubo: 0.5, abafa: 6500, irreg: 0.16, falha: 0.03, rouco: 3, ar: 1.1, rat: 0.8, g: 0.72 },
  hiper: { fogo: par(10).map((c, i) => c + (i % 2 ? 0.012 : 0)), lado: par(10).map((_, i) => i % 2), ral: 1050, red: 9200, vel: 5, iner: 17, dur: 0.25, col: 0.42, tubo: 0.8, abafa: 3800, irreg: 0.07, rouco: 2.8, ar: 1.2, turbo: 0.5, elet: 1, rat: 1, g: 0.86 },
  midas: { fogo: par(12), lado: par(12).map((_, i) => i % 2), ral: 560, red: 5600, vel: 5, iner: 7, dur: 0.28, col: 0.85, tubo: 2.4, abafa: 780, irreg: 0.05, rouco: 1.3, ar: 0.55, turbo: 0.35, g: 0.95 },
};
// tubo com eco: fechado na válvula, aberto na ponta, onde o som vira ao contrário
class Tubo {
  constructor(n, f, a, k) { this.n = Math.max(3, Math.round(n)); this.i = new Float32Array(this.n); this.v = new Float32Array(this.n); this.p = 0; this.f = f; this.a = a; this.k = k; this.z = 0; }
  passo(x) { const p = this.p, s = this.i[p], b = this.v[p]; this.z += (s - this.z) * this.k; this.i[p] = x + b * this.f; this.v[p] = -this.z * this.a; this.p = p + 1 === this.n ? 0 : p + 1; return s; }
}
class Banda { constructor(sr) { this.sr = sr; this.x1 = this.x2 = this.y1 = this.y2 = 0; } poe(f, q) { const w = T * Math.min(f, this.sr * 0.45) / this.sr, al = Math.sin(w) / (2 * q), a = 1 + al; this.b = al / a; this.c = -2 * Math.cos(w) / a; this.d = (1 - al) / a; return this; } passo(x) { const y = this.b * (x - this.x2) - this.c * this.y1 - this.d * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; } }
const lpk = (f, sr) => 1 - Math.exp(-T * f / sr);
export class Motor {
  constructor(sr) { this.sr = sr; this.s = 7; this.rpm = 0; this.gas = 0; this.skid = 0; this.roda = 0; this.sq = [new Banda(sr), new Banda(sr), new Banda(sr).poe(420, 0.7)]; this.roll = 0; this.vento = 0; this.w = 0; this.tipo(null); }
  r() { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s; return s / 2147483648; }
  tipo(k) {
    this.k = k; const M = this.M = MOTOR[k]; this.ph = 0; if (!M) return; const sr = this.sr, C = 520, n = M.fogo.length; this.lado = M.lado || M.fogo.map(() => 0); this.nl = Math.max(...this.lado) + 1;
    this.cil = M.fogo.map((o, i) => ({ o, l: this.lado[i], c: 0, e: 0, x: 9, amp: 1, fix: 1 + (((i * 7 + 3) % 5) / 5 - 0.4) * M.irreg * 1.2, t: new Tubo(M.col * (1 + ((i * 5) % 7) * 0.035) / C * sr, 0.72, 0.62, 0.55) }));
    this.tub = Array.from({ length: this.nl }, (_, i) => new Tubo(M.tubo * (1 + i * 0.06) / C * sr, 0.5, 0.66, 0.36)); this.cam = [0.23, 0.31, 0.43].map((m) => new Tubo(m / C * sr, 0.55, 0.5, 0.3)); this.adm = new Tubo(0.36 / 343 * sr, 0.7, 0.7, 0.3);
    this.nv = 1 / Math.sqrt(n / this.nl) ; this.l1 = this.l2 = this.dc = this.dx = 0; this.am = 0; this.spool = 0; this.bov = 0; this.gp = 0; this.kd = 0; this.kb = [new Banda(sr).poe(1250, 5), new Banda(sr).poe(2350, 6), new Banda(sr).poe(3700, 5)]; this.lb = [new Banda(sr).poe(1720, 14), new Banda(sr).poe(2960, 18)]; this.la = 0; this.pop = 0; this.f1 = this.f2 = this.f3 = 0; this.gb = 0; this.bf = 0; this.cp = 0; this.ep = 0; this.lb0 = 0; this.osc = 0; this.osa = 0; this.tb = new Banda(sr); this.bb = new Banda(sr).poe(2600, 0.8);
  }
  // o: saída (mono), P: { rpm, gas 0..1, fogo 0..1 (ignição ligada), skid 0..1, roda 0..1 (velocidade) }
  bloco(o, P) {
    const M = this.M, sr = this.sr, n = o.length; if (!M) { o.fill(0); return; }
    const kr = 1 - Math.exp(-1 / (sr * 0.012)), kg = 1 - Math.exp(-1 / (sr * 0.02)), nR = this.rpm / M.red, claro = M.abafa * (0.7 + 0.7 * this.gas + 0.6 * nR), k1 = lpk(claro, sr), k2 = lpk(claro * 1.9, sr), kadm = lpk(700 + 1500 * this.gas, sr), k3 = lpk(480, sr), krol = lpk(150 + 260 * this.roda, sr), f0 = this.rpm / 60;
    if (M.turbo) this.tb.poe(2300 + 5200 * this.spool, 9); this.osa += (this.r() - this.osa) * 0.03; this.w += (this.r() * 0.12 - this.w) * 0.08; this.sq[0].poe(860 * (1 + this.w), 13); this.sq[1].poe(1330 * (1 + this.w * 1.3), 15); const pega = P.fogo ?? 1;
    for (let j = 0; j < n; j++) {
      this.rpm += (P.rpm - this.rpm) * kr; this.gas += (P.gas - this.gas) * kg; this.skid += (P.skid - this.skid) * kg; this.roda += (P.roda - this.roda) * kg;
      const rpm = this.rpm, gas = this.gas, rn = rpm / M.red, ruido = this.r(); let sai = 0, adm = 0;
      if (rpm > 25) {
        const dp = rpm * (1 + this.osa * (0.02 + 0.12 * (1 - rn) * (1 - gas))) / 120 / sr; this.ph += dp; if (this.ph >= 1) this.ph -= 1; const corta = rpm > M.red * 1.0, forca = (0.46 + 0.54 * gas - 0.16 * rn * (1 - gas)) * (0.72 + 0.35 * rn) * pega, sub = 0.5 - 0.17 * gas; this.f1 = this.f2 = 0;
        for (const c of this.cil) {
          let q = this.ph - c.o; if (q < 0) q += 1; if (q < c.c) { // nova explosão deste cilindro
            c.amp = c.fix * (1 + this.r() * M.irreg * (1.25 - gas)); if (M.falha && Math.abs(this.r()) < M.falha * (1.3 - gas)) c.amp *= 0.12; if (corta && Math.abs(this.r()) < 0.72) c.amp *= 0.05; if (M.diesel) this.kd += M.diesel * (0.5 + 0.5 * gas) * (0.75 + 0.25 * this.r());
            if (M.rat && gas < 0.16 && this.gp > 0.25 && rn > 0.3 && Math.abs(this.r()) < 0.1 * M.rat * this.gp * 4 / this.cil.length * 3) { c.amp *= 2.5 + 3.5 * Math.abs(this.r()); c.po = 1; this.pop = 1; } else c.po = 0;
          } c.c = q; let e = 0; if (q < M.dur) { const x = q / M.dur, u = Math.sin(Math.PI * Math.pow(x, sub)); e = c.amp * forca * u * u * (1 + ruido * (0.16 + 0.3 * gas + (c.po ? 0.9 : 0))); } else if (q > 0.5 && q < 0.75) adm += Math.sin((q - 0.5) * 4 * Math.PI) * (0.6 + 0.4 * this.r());
          const y = c.t.passo(e); if (c.l) this.f2 += y; else this.f1 += y;
        }
        let m = this.tub[0].passo(this.f1); if (this.nl > 1) m += 0.85 * this.tub[1].passo(this.f2); m *= this.nv; const g = M.rouco * (0.55 + 0.75 * gas); m = Math.tanh(m * g * 0.62) / (0.45 + 0.4 * g);
        const ab = (this.cam[0].passo(m) + this.cam[1].passo(m) + this.cam[2].passo(m)) * 0.3 + m * 0.45; this.l1 += (ab - this.l1) * k1; this.l2 += (this.l1 - this.l2) * k2; sai = this.l1 * 0.75 + this.l2 * 0.75; this.lb0 += (sai - this.lb0) * k3; sai = sai * 0.62 + (sai - this.lb0) * 1.9; sai *= 1 + 3.2 * (1 - gas) * (1 - rn) * (1 - rn);
        const a = this.adm.passo(adm * this.nv * gas * (0.4 + rn)); this.am += (a - this.am) * kadm; sai += this.am * M.ar * 0.42;
        this.gp += (gas * (gas > this.gp ? 1 : 0.35) - this.gp) * (gas > this.gp ? 0.0006 : 0.00006);
        if (M.diesel) { const k = this.kd; this.kd *= 0.955; const h = k * ruido; sai += (this.kb[0].passo(h) * 0.55 + this.kb[1].passo(h) * 0.5 + this.kb[2].passo(h) * 0.3) * 0.8; }
        if (M.lata) { this.la += (Math.abs(sai) - this.la) * 0.01; const h = ruido * Math.max(0, this.la - 0.05) * (0.6 + 0.4 * Math.sin(T * this.ph * 2)); sai += (this.lb[0].passo(h) + this.lb[1].passo(h) * 0.7) * M.lata * 1.1; }
        if (M.turbo) { const al = gas * Math.min(1, rn * 1.5); this.spool += (al - this.spool) * (al > this.spool ? 1.7 : 1.1) / sr; if (gas < 0.25 && this.gb > 0.5 && this.spool > 0.45) { this.bov = this.spool; this.gb = 0; } if (gas > 0.6) this.gb = 1; const s = this.spool; sai += this.tb.passo(ruido) * s * s * M.turbo * 0.16; this.f3 += (2300 + 5200 * s) / sr; if (this.f3 > 1) this.f3 -= 1; sai += Math.sin(T * this.f3) * s * s * M.turbo * 0.012; if (this.bov > 0.01) { this.bov *= 1 - 4.2 / sr; this.bf = this.bf + 23 / sr; sai += this.bb.passo(ruido) * this.bov * (0.65 + 0.35 * Math.sin(T * this.bf)) * M.turbo * 0.55; } }
        if (M.comp) { this.cp = (this.cp + f0 * 11.2 / sr) % 1; sai += (Math.sin(T * this.cp) + 0.35 * Math.sin(2 * T * this.cp)) * (0.012 + 0.05 * gas) * Math.min(1, rn * 1.6); }
        if (M.elet) { this.ep = (this.ep + (260 + 2300 * this.roda) / sr) % 1; const q = T * this.ep; sai += (Math.sin(q) + 0.5 * Math.sin(q * 1.5) + 0.3 * Math.sin(q * 2.01)) * 0.035 * Math.min(1, this.roda * 2.5) * (0.35 + 0.65 * gas); }
      }
      sai *= M.g; const v = this.roda, q = this.skid; this.roll += (ruido - this.roll) * krol; sai += this.roll * v * 0.42;
      if (q > 0.01) { const h = ruido * q * q; sai += this.sq[0].passo(h) * 1.5 + this.sq[1].passo(h) * 0.8 + this.sq[2].passo(h) * 0.34; }
      this.dc += (sai - this.dx) - this.dc * 0.0045; this.dx = sai; const y = this.dc; o[j] = y / (1 + Math.abs(y) * 0.28);
    }
  }
}
// caixa de velocidades: rotações e gás a partir da velocidade do carro
export class Caixa {
  constructor(k) { this.k = k; this.M = MOTOR[k] || MOTOR.chaco; this.g = 0; this.rpm = 0; this.gas = 0; this.t = 0; this.fogo = 0; this.liga = 0; this.va = 0; }
  arranca() { this.liga = 0.0001; this.rpm = 0; this.fora = 0; }
  pronto() { this.rpm = this.M.ral; this.fogo = 1; return this; }
  apaga(dt) { this.fogo = 0; this.gas = 0; this.va = 0; this.g = 0; this.rpm = Math.max(0, this.rpm * (1 - 3.2 * dt) - 350 * dt); return this; }
  passo(dt, v, vmax, gas, solto = false) { // v velocidade (m/s), solto: rodas no ar ou travão de mão
    const M = this.M, n = M.vel, topo = (g) => vmax * 1.1 * ((g + 1) / n) ** 0.82; v = Math.abs(v); { const d = v - this.va, lim = vmax / (4.6 - 0.09 * M.iner); this.va += d > 0 ? Math.min(d * 7, lim * (1.5 - this.va / vmax)) * dt : d * (1 - Math.exp(-9 * dt)); if (gas > 0.5 && d < vmax * 0.03 && v > vmax * 0.7) gas = 0.72; v = this.va; }
    if (this.liga) { this.liga += dt; const d = M.falha ? 0.85 : 0.5; if (this.liga < d) { this.rpm = 190 + 45 * Math.sin(this.liga * 34); this.fogo = 0.16; this.gas = 0; return this; } this.fogo = 1; if (this.liga < d + 0.28) { this.rpm += (M.ral * 2.3 - this.rpm) * (1 - Math.exp(-14 * dt)); this.gas = 0.7; return this; } this.liga = 0; }
    this.fogo = 1; this.t -= dt; const rr = (g) => M.red * v / topo(g);
    if (this.t <= 0) { if (this.g < n - 1 && rr(this.g) > M.red * (gas > 0.5 ? 0.955 : 0.62)) { this.g++; this.t = M.iner > 12 ? 0.1 : M.iner > 8 ? 0.16 : 0.24; this.sobe = 1; } else if (this.g > 0 && rr(this.g - 1) < M.red * (gas > 0.5 ? 0.66 : 0.46)) { this.g--; this.t = 0.14; this.sobe = 0; } }
    let alvo = Math.max(M.ral, rr(this.g)); if (this.g === 0 && gas > 0.4) alvo = Math.max(alvo, M.ral + (M.red - M.ral) * 0.4); if (this.pica > 0) { this.pica -= dt; const on = (this.pica * 5.5 | 0) % 2 === 0; alvo = on ? M.red : M.ral; gas = on ? 1 : 0; } if (solto && gas > 0.4) alvo = Math.max(alvo, M.red * 0.97); const muda = this.t > 0; if (muda && !this.sobe) alvo = Math.max(alvo, rr(this.g) * 1.04);
    this.rpm += (Math.min(alvo, M.red * 1.01) - this.rpm) * (1 - Math.exp(-dt * M.iner * (muda ? 1.7 : 1.15))); const gg = muda ? (this.sobe ? 0.06 : 0.5) : gas; this.gas += (gg - this.gas) * (1 - Math.exp(-dt * 26)); return this;
  }
}

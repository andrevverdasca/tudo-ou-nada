import { Motor } from './motor.js';
registerProcessor('motor', class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return ['rpm', 'gas', 'fogo', 'skid', 'roda'].map((name) => ({ name, defaultValue: 0, minValue: 0, maxValue: 30000, automationRate: 'k-rate' })); }
  constructor() { super(); this.m = new Motor(sampleRate); this.q = 0; this.port.onmessage = (e) => { this.m.tipo(e.data); this.q = 0; }; }
  process(_, outs, P) { const o = outs[0][0]; if (!o || !this.m.M) return true; const p = { rpm: P.rpm[0], gas: P.gas[0], fogo: P.fogo[0], skid: P.skid[0], roda: P.roda[0] }; if (p.rpm < 20 && this.m.rpm < 30 && p.skid < 0.01) { if (++this.q > 60) { o.fill(0); return true; } } else this.q = 0; this.m.bloco(o, p); return true; }
});

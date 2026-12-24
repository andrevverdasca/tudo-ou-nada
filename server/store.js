// Perfis: Postgres se houver DATABASE_URL, senão ficheiro local. Cada browser guarda também uma cópia assinada,
// para o perfil sobreviver mesmo que a base de dados gratuita seja apagada.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { START_MONEY, ITEMS } from '../shared/items.js';
import { PARTS } from '../shared/sim.js';

const SECRET = process.env.SECRET || 'dev-secret';
const mac = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
export const keyOf = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const pinHash = (key, pin) => mac('pin|' + key + '|' + pin);
const FILE = process.env.DATA_FILE || 'data/perfis.json';
const mem = new Map(), dirty = new Set();
let pool = null;

export async function initStore() {
  if (process.env.DATABASE_URL) {
    try {
      const { default: pg } = await import('pg');
      pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000, ssl: /render\.com/.test(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : undefined });
      pool.on('error', (e) => console.error('pg', e.message));
      await pool.query('create table if not exists perfis (k text primary key, d jsonb not null, em timestamptz not null default now())');
      console.log('perfis: postgres');
    } catch (e) { console.error('postgres indisponível, uso ficheiro:', e.message); pool = null; }
  }
  if (!pool) { try { for (const [k, d] of Object.entries(JSON.parse(fs.readFileSync(FILE, 'utf8')))) mem.set(k, d); } catch {} console.log('perfis: ficheiro'); }
  setInterval(() => flush().catch((e) => console.error('flush', e.message)), 4000).unref();
}
let flushing = null;
export function flush() { return (flushing ??= doFlush().finally(() => { flushing = null; })); }
async function doFlush() {
  if (!dirty.size) return;
  const ks = [...dirty]; dirty.clear();
  if (pool) {
    for (let i = 0; i < ks.length; i++) {
      try { await pool.query('insert into perfis(k,d,em) values($1,$2,now()) on conflict(k) do update set d=$2, em=now()', [ks[i], JSON.stringify(mem.get(ks[i]))]); } catch (e) { for (const k of ks.slice(i)) dirty.add(k); throw e; }
    }
  } else {
    fs.mkdirSync(FILE.replace(/[^/]*$/, '') || '.', { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(Object.fromEntries(mem))); fs.renameSync(FILE + '.tmp', FILE);
  }
}
async function load(k) {
  if (mem.has(k)) return mem.get(k);
  if (!pool) return null;
  const r = await pool.query('select d from perfis where k=$1', [k]);
  if (mem.has(k)) return mem.get(k);
  if (r.rows[0]) { mem.set(k, r.rows[0].d); return r.rows[0].d; }
  return null;
}
export const save = (p) => { mem.set(p.k, p); dirty.add(p.k); };
export const backupOf = (p) => { const d = JSON.stringify(p); return { d, s: mac('bk|' + d) }; };

const fails = new Map();
const cols = ['amarelo', 'azul', 'verde', 'rosa', 'laranja'];
export async function login(name, pin, backup, mode) {
  name = String(name || '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14); pin = String(pin || '');
  if (name.length < 2) return { err: 'O nome precisa de pelo menos 2 letras.' };
  if (!/^\d{4,8}$/.test(pin)) return { err: 'O PIN tem de ter 4 a 8 algarismos.' };
  const k = keyOf(name); if (k.length < 2) return { err: 'Escolhe um nome com letras ou números.' };
  const f = fails.get(k); if (f && f.n >= 6 && Date.now() < f.t) return { err: 'Demasiadas tentativas. Espera um minuto.' };
  const h = pinHash(k, pin);
  let p = await load(k);
  if (!p && backup && typeof backup.d === 'string' && backup.d.length < 20000 && backup.s === mac('bk|' + backup.d)) {
    try { const q = JSON.parse(backup.d); if (q.k === k && q.h === h) { p = q; save(p); } } catch {}
  }
  if (p) {
    if (p.h !== h) { const n = f && Date.now() < f.t ? f.n + 1 : 1; fails.set(k, { n, t: Date.now() + 60000 }); return { err: mode === 'novo' ? 'Esse nome já existe. Escolhe outro, ou entra com o PIN certo.' : 'PIN errado para esse nome.' }; }
    fails.delete(k); return { p: fix(p) };
  }
  if (mode !== 'novo') return { err: 'Não há nenhum perfil com esse nome. Carrega em "Criar perfil".' };
  p = fix({ k, h, name, money: START_MONEY, items: [], eq: { col: cols[Math.floor(Math.random() * cols.length)] }, parts: {}, st: {} }); save(p);
  return { p, novo: true };
}
// conta de volta ao início: fica o nome, o PIN, a cor e as coroas
export const PERM_MIN = 5000, podePerm = (p, id) => !!ITEMS[id] && ITEMS[id].p > 0 && !['carro'].includes(ITEMS[id].slot) && id !== 'emote:seis7' && !(p.st.perm || []).includes(id);
export function limpa(p) { const perm = p.st?.perm || []; p.money = START_MONEY; p.items = [...perm]; p.parts = {}; p.eq = { col: ITEMS['col:' + p.eq?.col]?.p === 0 ? p.eq.col : 'azul' }; p.st = { ...(p.st?.finais ? { finais: p.st.finais } : null), ...(perm.length ? { perm } : null) }; return fix(p); }
function fix(p) {
  p.items = (p.items || []).filter((i) => ITEMS[i]); p.eq ||= {}; p.parts ||= {};
  for (const s in p.eq) { const id = s + ':' + p.eq[s]; if (!ITEMS[id] || (ITEMS[id].p > 0 && !p.items.includes(id))) delete p.eq[s]; }
  for (const k in p.parts) if (!PARTS[k]) delete p.parts[k];
  if (p.st?.perm) { p.st.perm = [...new Set(p.st.perm)].filter((i) => ITEMS[i]); for (const i of p.st.perm) if (!p.items.includes(i)) p.items.push(i); }
  p.st = { jogos: 0, vit: 0, ganho: 0, perdido: 0, max: p.money, ops: 0, ...p.st };
  p.money = Math.max(0, Math.floor(p.money || 0)); return p;
}

export const tokenOf = (p) => p.k + '|' + mac('tk|' + p.k + '|' + p.h);
export async function loginToken(tok, backup) {
  const k = String(tok || '').split('|')[0]; let p = await load(k);
  if (!p && backup && typeof backup.d === 'string' && backup.d.length < 20000 && backup.s === mac('bk|' + backup.d)) { try { const q = JSON.parse(backup.d); if (q.k === k) { p = q; save(p); } } catch {} }
  if (!p || tokenOf(p) !== tok) return { err: 'Entra outra vez com o teu nome e PIN.' };
  return { p: fix(p) };
}

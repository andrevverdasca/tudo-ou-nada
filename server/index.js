import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { initStore, login, loginToken, tokenOf, flush, save, limpa, podePerm, PERM_MIN, backupOf } from './store.js';
const ola = (p) => ({ t: 'entrou', tok: tokenOf(p), name: p.name, money: p.money, eq: p.eq, parts: p.parts, perm: p.st.perm || [], n: p.items.length, bk: backupOf(p) });
import { Room } from './room.js';

const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  let u; try { u = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400).end(); return; }
  if (u.includes('\0')) { r.writeHead(400).end(); return; }
  if (u === '/healthz') { r.writeHead(200, { 'content-type': 'text/plain' }).end('ok'); return; }
  if (u === '/') u = '/index.html';
  const f = path.join(PUB, path.normalize(u)); if (!f.startsWith(PUB + path.sep)) { r.writeHead(403).end(); return; }
  const ext = path.extname(f), h = { 'content-type': MIME[ext] || 'application/octet-stream', 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', vary: 'accept-encoding' };
  const enc = q.headers['accept-encoding'] || ''; let file = f;
  if (/\bbr\b/.test(enc) && fs.existsSync(f + '.br')) { file = f + '.br'; h['content-encoding'] = 'br'; } else if (/gzip/.test(enc) && fs.existsSync(f + '.gz')) { file = f + '.gz'; h['content-encoding'] = 'gzip'; }
  fs.stat(file, (e, s) => { if (e || !s.isFile()) { r.writeHead(404, { 'content-type': 'text/plain' }).end('404'); return; } h['content-length'] = s.size; r.writeHead(200, h); if (q.method === 'HEAD') r.end(); else fs.createReadStream(file).pipe(r); });
});
const rooms = new Map(), AB = 'ABCDEFGHJKLMNPQRSTUVXZ';
const newCode = () => { for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += AB[Math.floor(Math.random() * AB.length)]; if (!rooms.has(c)) return c; } };
const wss = new WebSocketServer({ server: srv, maxPayload: 32768, perMessageDeflate: false });
wss.on('connection', (ws) => {
  ws.alive = true; ws.room = null; ws.n = 0; ws.on('pong', () => (ws.alive = true)); ws.on('error', () => {});
  const send = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
  ws.on('message', async (raw) => {
    if (++ws.n > 400) return; // por segundo
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    try {
      if (m.t === 'ping') return send({ t: 'pong', c: m.c, now: ws.room?.now ?? 0 });
      if (m.t === 'login') {
        if (ws.busy) return; ws.busy = true; let r; try { r = m.tok ? await loginToken(m.tok, m.bk) : await login(m.name, m.pin, m.bk, m.modo); } finally { ws.busy = false; }
        if (r.err) return send({ t: 'erro', m: r.err, login: 1, tok: m.tok ? 1 : 0 });
        if (ws.room && ws.prof !== r.p) { ws.room.quit(ws); ws.room = null; }
        ws.prof = r.p; return send({ ...ola(r.p), novo: !!r.novo });
      }
      if (!ws.prof) { if (m.t === 'criar' || m.t === 'entrar') send({ t: 'erro', m: 'A ligação foi renovada. Tenta outra vez.' }); return; }
      if (m.t === 'reset') { // conta de volta ao início; com 5 000 moedas ou mais fica uma peça para sempre
        if (ws.room) return; const q = ws.prof; for (const o of rooms.values()) { const p = o.pl.find((x) => !x.bot && x.prof.k === q.k); if (p) { if (o.deve(p) || p.body.arena) return send({ t: 'erro', m: 'Ainda estás numa ronda. Espera que ela acabe.' }); o.remove(p); } }
        if (m.perm) { if (q.money < PERM_MIN || !podePerm(q, m.perm)) return send({ t: 'erro', m: 'Não podes ficar com essa peça.' }); q.st.perm = [...(q.st.perm || []), m.perm]; }
        limpa(q); save(q); return send({ ...ola(q), reset: 1 });
      }
      if (m.t === 'criar' || m.t === 'entrar') {
        let rm; if (m.t === 'criar') { if (rooms.size >= 60) return send({ t: 'erro', m: 'Há salas a mais. Tenta daqui a pouco.' }); const c = newCode(); rm = new Room(c); rooms.set(c, rm); } else {
          const c = String(m.code || '').toUpperCase().trim(); rm = rooms.get(c);
          // depois de uma atualização do servidor, quem estava na sala volta a abri-la com o mesmo código
          if (!rm && m.volta && c.length === 4 && [...c].every((x) => AB.includes(x)) && rooms.size < 60) { rm = new Room(c); rooms.set(c, rm); rm.say(null, 'O servidor foi atualizado. A sala voltou, o anfitrião pode recomeçar.'); }
        }
        if (!rm) return send({ t: 'erro', m: 'Essa sala não existe ou já fechou.', sala: 1 });
        for (const o of rooms.values()) if (o !== rm) { const p = o.pl.find((x) => !x.bot && x.prof.k === ws.prof.k); if (p) { if (p.ws && p.ws !== ws) { o.send(p, { t: 'fora', m: 'Entraste com este perfil noutra sala.' }); p.ws.room = null; } p.ws = p.ws || ws; o.quit(p.ws); } }
        if (rm?.fechada && !rm.pl.some((p) => !p.bot && p.prof.k === ws.prof.k)) return send({ t: 'erro', m: 'Esse jogo acabou, a sala está a fechar.', sala: 1 });
        ws.room = rm; if (!rm.add(ws.prof, ws)) { ws.room = null; send({ t: 'erro', m: 'A sala está cheia (12 jogadores).', sala: 1 }); } return;
      }
      if (m.t === 'sair') { ws.room?.quit(ws); ws.room = null; return send({ t: 'saiste' }); }
      if (m.t === 'bug') { if ((ws.bugs = (ws.bugs || 0) + 1) <= 12) console.error('BUG', JSON.stringify({ quem: ws.prof.name, sala: ws.room?.code, fase: ws.room?.phase, jogo: ws.room?.game?.id, m: String(m.m || '').slice(0, 900) })); return; }
      ws.room?.msg(ws, m);
    } catch (e) { console.error('msg', m.t, e); if (m.t === 'login') send({ t: 'erro', m: 'Falha ao ler o perfil. Tenta outra vez.' }); }
  });
  ws.on('close', () => { ws.room?.leave(ws); ws.room = null; });
});
setInterval(() => { for (const ws of wss.clients) ws.n = 0; }, 1000);
let nl = -1; setInterval(() => { let n = 0; for (const r of rooms.values()) n += r.humans().length; if (n !== nl) console.log('LIGADOS', nl = n); }, 30000); // para só atualizar quando não está ninguém a jogar
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 20000);
let last = performance.now(), acc = 0; const STEP = 1000 / 30;
setInterval(() => {
  const n = performance.now(); acc = Math.min(acc + n - last, STEP * 5); last = n;
  while (acc >= STEP) { acc -= STEP; for (const [c, r] of rooms) { try { r.tick(); } catch (e) { console.error('tick', c, r.phase, r.game?.id, e); if (r.game && (r.errs = (r.errs || 0) + 1) > 30) { r.errs = 0; r.game.finish?.(-1); r.game.endT = -99; try { r.endGame(); } catch {} } } if (r.morta || (r.emptyAt && r.now - r.emptyAt > 60000)) rooms.delete(c); } }
}, 8);
await initStore();
const PORT = process.env.PORT || 3000; srv.listen(PORT, '0.0.0.0', () => console.log('Tudo ou Nada em http://localhost:' + PORT));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, async () => { for (const r of rooms.values()) try { r.all({ t: 'chat', i: -1, m: 'O servidor vai atualizar, a sala volta já a seguir.' }); } catch {} try { await flush(); } catch {} process.exit(0); });
process.on('unhandledRejection', (e) => console.error('rej', e));

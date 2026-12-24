import esbuild from 'esbuild';
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
const out = 'public'; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const entry = process.argv[2] || 'client/main.js';
const h = (f) => crypto.createHash('sha1').update(fs.readFileSync(out + '/' + f)).digest('hex').slice(0, 10);
await esbuild.build({ entryPoints: ['client/motor-worklet.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', outfile: out + '/motor.js', legalComments: 'none' });
await esbuild.build({ define: { __MOTOR__: JSON.stringify('motor.js?v=' + h('motor.js')) }, entryPoints: [entry], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: out + '/jogo.js', legalComments: 'none' });
for (const [p, n] of [['@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2', 'titulo.woff2'], ['@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2', 'texto.woff2']]) fs.copyFileSync('node_modules/' + p, out + '/' + n);
fs.copyFileSync('client/estilo.css', out + '/estilo.css'); fs.copyFileSync('client/icone.svg', out + '/icone.svg');
let html = fs.readFileSync('client/index.html', 'utf8'); for (const f of ['jogo.js', 'estilo.css']) html = html.replace(f, `${f}?v=${h(f)}`); fs.writeFileSync(out + '/index.html', html);
for (const f of ['jogo.js', 'motor.js', 'estilo.css', 'index.html']) { const b = fs.readFileSync(out + '/' + f); fs.writeFileSync(out + '/' + f + '.br', zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 10 } })); fs.writeFileSync(out + '/' + f + '.gz', zlib.gzipSync(b, { level: 9 })); }
console.log('jogo.js', (fs.statSync(out + '/jogo.js').size / 1024) | 0, 'KB, br', (fs.statSync(out + '/jogo.js.br').size / 1024) | 0, 'KB');

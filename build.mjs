import { build } from 'esbuild'; import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
rmSync('app', { recursive: true, force: true }); mkdirSync('app', { recursive: true });
await build({ entryPoints: { app: 'src/main.js', mini: 'src/mini.js' }, bundle: true, minify: true, format: 'iife', target: 'chrome120', outdir: 'app', loader: { '.svg': 'text', '.woff2': 'dataurl' }, logLevel: 'warning' });
for (const f of ['index.html', 'mini.html']) cpSync(`src/${f}`, `app/${f}`);
// Tarayıcı sürümü: tek dosya, internetsiz de açılır.
const html = readFileSync('src/index.html', 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '')
  .replace('<link rel="stylesheet" href="app.css">', () => `<style>${readFileSync('app/app.css', 'utf8')}</style>`)
  .replace('<script src="app.js"></script>', () => `<script>${readFileSync('app/app.js', 'utf8').replaceAll('</script', '<\\/script')}</script>`);
mkdirSync('web', { recursive: true }); writeFileSync('web/30dcs.html', html);
console.log('app/ ve web/30dcs.html hazır', (html.length / 1024).toFixed(0) + ' KB');

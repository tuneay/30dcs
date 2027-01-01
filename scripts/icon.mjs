// Uygulama simgesi. Büyük boyda iki satır (30⁺ / Dcs), küçük boyda yalnızca piksele oturan "30".
import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { bars } from '../src/logo.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), SUN = ['#f6f2e9', '#ffe08a', '#ffc02e', '#ff9138', '#ff6a45', '#f0435e'].map(hex);
const sun = (t) => { const k = Math.min(.9999, Math.max(0, t)) * (SUN.length - 1), i = k | 0; return `rgb(${SUN[i].map((v, j) => Math.round(v + (SUN[i + 1][j] - v) * (k - i)))})`; };
const plate = (s, pad, r) => `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a2b"/><stop offset="1" stop-color="#101011"/></linearGradient></defs><rect x="${pad}" y="${pad}" width="${s - pad * 2}" height="${s - pad * 2}" rx="${r}" fill="url(#g)"/>`;
const draw = (word, x, y, u, t) => bars(word).bars.map(([a, b, w]) => `<rect x="${x + a * u}" y="${y + b * u + u * .12}" width="${w * u}" height="${u * .76}" rx="${u * .27}" fill="${sun(t(b))}"/>`).join('');
function big(s, pad) { const u = (s - pad * 2) * .70 / 18, x = s / 2 - 9 * u, y = s / 2 - 7.75 * u; return svg(s, plate(s, pad, (s - pad * 2) * .22) + draw('30', x, y, u, (b) => b / 14.5) + draw('+', x + 15 * u, y, u, (b) => b / 14.5) + draw('Dcs', x, y + 8.5 * u, u, (b) => (b + 7.6) / 14.5)); }
function small(s) { const u = Math.max(1, Math.floor(s * .84 / 13)), x = Math.round((s - 13 * u) / 2), y = Math.round((s - 7 * u) / 2), g = u > 2 ? 1 : 0; return svg(s, `<rect width="${s}" height="${s}" rx="${s * .2}" fill="#161617"/>` + bars('30').bars.map(([a, b, w]) => `<rect x="${x + a * u}" y="${y + b * u}" width="${w * u}" height="${u - g}" fill="${sun(b / 7)}"/>`).join('')); }
const svg = (s, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">${k}</svg>`;
mkdirSync('build', { recursive: true });
const b = await chromium.launch(), p = await b.newPage(), ico = [];
const shot = async (f, s, m) => { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>*{margin:0}svg{display:block}</style>${m}`); await p.screenshot({ path: f, omitBackground: true }); };
await shot('build/icon.png', 1024, big(1024, 100)); await shot('build/win.png', 1024, big(1024, 0)); await shot('desktop/icon.png', 256, big(256, 0));
for (const s of [16, 20, 24, 32, 40, 48, 64, 128, 256]) { const f = `build/i${s}.png`; await shot(f, s, s < 64 ? small(s) : big(s, 0)); ico.push(f); }
await b.close(); execFileSync('convert', [...ico, 'build/icon.ico']);

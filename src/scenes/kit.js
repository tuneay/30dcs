import { glyph, glyphs } from '../engine.js';
export { glyph, glyphs };
export const TAU = Math.PI * 2;
export const ASPECT = 1.3; // hücrenin boyu / eni
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const tr = (v, d = 2) => (Object.is(v, -0) ? 0 : v).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');

// Yumuşak, ucuz değer gürültüsü
const H = new Float32Array(4096); { const r = rng(77); for (let i = 0; i < 4096; i++) H[i] = r(); }
const h2 = (x, y) => H[(x * 57 + y * 131) & 4095];
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return lerp(lerp(h2(xi, yi), h2(xi + 1, yi), u), lerp(h2(xi, yi + 1), h2(xi + 1, yi + 1), u), v);
}

// Her sahnenin arkasındaki seyrek toz: yavaşça süzülür, odanın boş durmamasını sağlar.
export function dust(g, t, chars, amount = .012) {
  const { cols, rows, noise: n } = g;
  const drift = t * .35;
  for (let i = 0, N = Math.round(cols * rows * amount); i < N; i++) {
    const a = n[(i * 7) % n.length], b = n[(i * 13 + 5) % n.length], c = n[(i * 29 + 11) % n.length];
    const y = (b * rows + drift * (.4 + c)) % rows, x = a * cols + Math.sin(t * .1 + i) * 1.2;
    const tw = .5 + .5 * Math.sin(t * (.3 + c * .6) + i * 2.1);
    g.put(x, y, chars[i % chars.length], c > .9 ? .95 : .12, 0, .2 + .45 * tw * c);
  }
}

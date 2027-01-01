import { ASPECT, TAU, clamp, glyph, glyphs, lerp, noise, rng, smooth, tr } from '../scenes/kit.js';
export { ASPECT, TAU, clamp, glyph, glyphs, lerp, noise, rng, smooth, tr };
export const int = (v) => Math.round(v).toLocaleString('tr-TR');

// Deneyin çizim alanı: ekranın bir bölgesi, hücre ölçüsünde. Deney yalnızca kendi bölgesini bilir.
export class Pad {
  constructor(g, r) { this.g = g; this.x0 = r.x; this.y0 = r.y; this.W = r.w; this.H = r.h; this.m = { x: -99, y: -99, in: false, down: false }; this.auto = true; }
  put(x, y, c, tone = .67, fill = 0, a = 1) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.W || y >= this.H) return; this.g.put(x + this.x0, y + this.y0, typeof c === 'string' ? glyph(c) : c, tone, fill, a); }
  text(x, y, s, tone = .95, fill = 0, a = 1) { x = Math.round(x); let i = 0; for (const c of s) { if (c !== ' ' || fill) this.put(x + i, y, glyph(c), tone, fill, a); i++; } return i; }
  box(x, y, w, h, c, tone, fill, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, c, tone, fill, a); }
  line(x0, y0, x1, y1, c, tone, fill, a) { const n = Math.min(1600, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.05)) || 1; for (let i = 0; i <= n; i++) this.put(lerp(x0, x1, i / n), lerp(y0, y1, i / n), c, tone, fill, a); }
  // Matematik düzlemi: birim her yönde eşit uzun, y yukarı bakar.
  frame(cx, cy, s) { return { s, X: (u) => cx + u * s, Y: (v) => cy - v * s / ASPECT, U: (x) => (x + .5 - cx) / s, V: (y) => -(y + .5 - cy) * ASPECT / s }; }
  get near() { return this.m.in; }
}
export const DIGITS = glyphs('0123456789');
export const SHADE = glyphs(' .:-=+*#%@');

// Dönen halka, karakterle çizilmiş en eski gösterilerden biri. out: 0..1 parlaklık
export function donut(out, W, H, a, b, size = 1) {
  out.fill(0); const Z = new Float32Array(W * H), sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), k = Math.min(W, H * ASPECT) * .86 * size;
  for (let th = 0; th < TAU; th += .07) { const ct = Math.cos(th), st = Math.sin(th);
    for (let ph = 0; ph < TAU; ph += .025) { const cp = Math.cos(ph), sp = Math.sin(ph), cx = 2 + ct, cy = st, x = cx * (cb * cp + sa * sb * sp) - cy * ca * sb, y = cx * (sb * cp - sa * cb * sp) + cy * ca * cb, z = 1 / (5.6 + ca * cx * sp + cy * sa);
      const xp = Math.floor(W / 2 + k * z * x * .9), yp = Math.floor(H / 2 - k * z * y * .9 / ASPECT); if (xp < 0 || yp < 0 || xp >= W || yp >= H) continue; const i = yp * W + xp; if (z <= Z[i]) continue; Z[i] = z;
      const l = cp * ct * sb - ca * ct * sp - sa * st + cb * (ca * st - ct * sa * sp); out[i] = .16 + .84 * clamp(l / 1.35); } }
  return out;
}
// Doğrusal denklem çözer (kısmi pivotlu eleme)
export function solve(A, b) {
  const n = b.length; A = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; const d = A[c][c] || 1e-12; for (let r = c + 1; r < n; r++) { const f = A[r][c] / d; if (f) for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; } }
  const x = new Array(n).fill(0); for (let r = n - 1; r >= 0; r--) { let s = A[r][n]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = s / (A[r][r] || 1e-12); } return x;
}

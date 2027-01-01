import { ASPECT, TAU, clamp, dust, glyph, glyphs, noise, smooth, tr } from './kit.js';

/* ── Kepler ───────────────────────────────────────────────────────────────
   Gezegen eşit sürede eşit alan tarar: taranan alan, geçen zamanın kendisidir.
   Bir oturum bir turdur. */
export function kepler(g) {
  const { cols, rows } = g;
  const chars = glyphs('GMmr²=aTπe'), ring = glyph('·'), soft = glyphs('··.+');
  const e = .66, A = cols * .435, B0 = A * Math.sqrt(1 - e * e), B = Math.min(B0, rows * ASPECT * .42);
  const cx = cols / 2, cy = rows * .5 * ASPECT, fx = cx - A * e; // güneş odakta
  const solve = (M) => { let E = M + e * Math.sin(M); for (let i = 0; i < 9; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; };
  // Her hücrenin hangi anda taranacağı bir kez hesaplanır.
  const when = new Float32Array(cols * rows).fill(-1), dist = new Float32Array(cols * rows);
  for (let y = 0, q = 0; y < rows; y++) for (let x = 0; x < cols; x++, q++) {
    const X = (x + .5 - cx) / A, Y = -((y + .5) * ASPECT - cy) / B, r = Math.hypot(X, Y); dist[q] = r;
    if (r > 1) continue;
    // odaktan bu hücreye giden ışının elipsi kestiği nokta
    const dx = X + e, dy = Y, a = dx * dx + dy * dy, b = -e * dx, c = e * e - 1, s = (-b + Math.sqrt(b * b - a * c)) / a;
    const E = Math.atan2(dy * s, -e + dx * s); let M = E - e * Math.sin(E); if (M < 0) M += TAU; when[q] = M / TAU;
    // başlangıç sağ uçta (günöte)
    when[q] = (when[q] + .5) % 1;
  }
  let now = 0;
  return {
    draw(p, t) {
      now = clamp(p); dust(g, t, soft, .016);
      for (let y = 0, q = 0; y < rows; y++) for (let x = 0; x < cols; x++, q++) {
        const w = when[q]; if (w < 0 || w > now) continue;
        const sl = w * 12, band = Math.floor(sl), fr = sl - band, edge = fr < .035 && band > 0, near = smooth(.10, 0, now - w);
        const d = Math.hypot(x + .5 - fx, (y + .5) * ASPECT - cy) / A, v = noise(x * .08 - t * .1, y * .12 + band * 3), n = g.noise[q];
        const tone = edge ? .97 : n > .965 ? .96 : clamp((band % 2 ? .62 : .36) + near * .22 + (v - .5) * .3 - d * .08);
        g.put(x, y, chars[(x + y * 3) % chars.length], tone, edge ? .9 : clamp((band % 2 ? .78 : .1) + near * .8 + (v - .5) * 1.1), clamp(.72 + near * .4));
      }
      const steps = Math.round(A * 7);
      for (let i = 0; i < steps; i++) { const E = i / steps * TAU, x = cx + A * Math.cos(E), y = (cy - B * Math.sin(E)) / ASPECT; g.put(x, y, ring, .95, 0, .85); }
      const sun = Math.min(8.5, cols * .05);
      for (let y = -14; y <= 14; y++) for (let x = -18; x <= 18; x++) {
        const d = Math.hypot(x, y * ASPECT), an = Math.atan2(y * ASPECT, x), fl = sun + 1.6 * noise(an * 2 + 9, t * .5) + 2.2 * noise(an * 5 + 20, t * .35 + 4);
        if (d < sun) { const v = noise(x * .3 + t * .25, y * .35 - t * .2); g.put(fx + x, cy / ASPECT + y, chars[(x * 3 + y * 5 + 200) % chars.length], v > .62 ? .68 : 1, 1, 1); }
        else if (d < fl) g.put(fx + x, cy / ASPECT + y, glyph('*'), .8, 0, .9);
      }
      const E = solve((now + .5) * TAU), X = cx + A * Math.cos(E), Y = cy - B * Math.sin(E), R = Math.min(5.2, cols * .032);
      const lx = fx - X, ly = cy - Y, ll = Math.hypot(lx, ly) || 1;
      for (let y = -8; y <= 8; y++) for (let x = -12; x <= 12; x++) {
        const d = Math.hypot(x, y * ASPECT), rr = Math.hypot(x * .9 + y * .5, (y * ASPECT - x * .28) * 3.1);
        if (d < R) { const l = (x * lx + y * ASPECT * ly) / (ll * R); g.put(X + x, Y / ASPECT + y, chars[(x + y * 3 + 90) % chars.length], l > .1 ? .99 : l > -.35 ? .66 : .1, 1, 1); }
        else if (rr > R * 1.45 && rr < R * 2.05) g.put(X + x, Y / ASPECT + y, glyph('='), .9, 0, 1);
      }
    },
    line: () => `Kepler yörüngesi, taranan alan %${tr(now * 100, 1)}`,
  };
}

import { ASPECT, TAU, clamp, dust, glyph, glyphs, lerp, noise, rng, smooth } from './kit.js';

/* ── Piton ────────────────────────────────────────────────────────────────
   Gövdesi kaynak koddan dokunmuş bir yılan. Sen çalıştıkça uzar. */
export function python(g) {
  const { cols, rows } = g;
  const src = glyphs('def f(n): return n if n<2 else f(n-1)+f(n-2)  for i in range(10): print(i)  while True: x+=1  import math  if x==0: break  '),
    fin = glyphs('·:;-,~x'), soft = glyphs('·:;_');
  const W = cols, Hh = rows * ASPECT, unit = clamp(Math.min(W, Hh * 1.5) / 165, .5, 1.5), LAP = 2 * (W * .77 + Hh * .69) * .86;
  const STEP = .55, MAX = Math.ceil(LAP * 1.75 / STEP) + 40, X = new Float32Array(MAX), Y = new Float32Array(MAX); let head = 0;
  let x = 0, y = 0, len = 0, now = 0, tongue = 0, acc = 0;
  const B = new Float32Array(cols * rows);
  // Yol saatin çevresinde salınan bir halkadır: hep ekranda kalır, saate girmez, kendini tekrar etmez.
  const mx = W / 2, my = Hh * .5, ax = W * .385, ay = Hh * .345, wx = W * .060, wy = Hh * .085; let th = 3.6;
  const where = (q) => {
    const k = Math.sin(q * 1.382 + .6) * .62 + Math.sin(q * 2.618) * .38, s = Math.sin(q * 6.7) * 3.6 * unit;
    const c = Math.cos(q), n = Math.sin(q), sq = 1 / Math.pow(Math.pow(Math.abs(c), 2.6) + Math.pow(Math.abs(n), 2.6), 1 / 2.6);
    return [mx + c * sq * (ax + wx * k + s), my + n * sq * (ay + wy * k + s)];
  };
  [x, y] = where(th);
  const move = () => {
    // eşit adımla ilerle
    let d = STEP / (ax * .9), nx = x, ny = y;
    for (let i = 0; i < 3; i++) { [nx, ny] = where(th + d); const l = Math.hypot(nx - x, ny - y) || STEP; d *= STEP / l; }
    [nx, ny] = where(th + d); th += d; x = nx; y = ny;
    head = (head + 1) % MAX; X[head] = x; Y[head] = y; now += STEP;
  };
  for (let i = 0; i < MAX; i++) move();
  const at = (i) => (head - i + MAX) % MAX;
  return {
    draw(p, t, dt) {
      dust(g, t, soft, .010);
      acc += Math.min(dt, .1) * 15 * unit / STEP; while (acc > 1) { move(); acc--; }
      const goal = lerp(60 * unit, LAP * 1.7, clamp(p));
      len = len ? len + (goal - len) * Math.min(1, dt * 1.5) : goal;
      const n = Math.min(MAX - 2, len / STEP | 0);
      B.fill(-1);
      for (let i = n; i >= 1; i--) {
        const s = i * STEP, k = at(i), k2 = at(Math.max(0, i - 3)), k3 = at(i + 3 < MAX ? i + 3 : i);
        let dx = X[k2] - X[k3], dy = Y[k2] - Y[k3]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const u = s / len, hl = 11 * unit;
        // kafa, boyun, gövde, kuyruk
        let w = s < hl ? 4.5 * unit * Math.pow(clamp(1 - Math.pow((s - hl * .60) / (hl * .66), 2), .06), .55) : lerp(2.1, 4.2, smooth(hl, hl * 3.6, s)) * unit;
        w *= 1 - smooth(.72, 1, u) * .86; w = Math.max(.6, w);
        for (let q = -w - 1.6; q <= w + 1.6; q += .62) {
          const px = X[k] - dy * q, py = (Y[k] + dx * q) / ASPECT, xi = Math.floor(px), yi = Math.floor(py);
          if (xi < 0 || yi < 0 || xi >= cols || yi >= rows) continue;
          const c = yi * cols + xi, m = Math.abs(q) / w, rn = g.noise[c];
          const along = now - s; // desen gövdeye yapışıktır, yılanla birlikte kayar
          if (m > 1) { if (B[c] < 0 && rn > .48) { g.put(xi, yi, fin[(rn * 97 | 0) % fin.length], rn > .8 ? .8 : .15, 0, .62); } continue; }
          // üstten geçen kıvrım, alttakinin kenarını karartır
          B[c] = s;
          const ch = src[((along * .9 | 0) + (q / .9 | 0) * 11 + src.length * 40) % src.length];
          let tone, fill = 1;
          if (s < hl) tone = Math.abs(m - .5) < .13 && s > hl * .5 ? .98 : .70 + (rn > .8 ? .1 : 0);
          else {
            const P = 15 * unit, ph = ((along % P) + P) % P / P - .5, dia = Math.abs(ph) * 2 + m * .92;
            tone = dia < .46 ? .98 : dia < .70 ? .03 : .67 + (rn - .5) * .12;
            if (m > .80) { tone = .36; fill = .85; }
            if (rn > .965) tone = .97;
          }
          g.put(xi, yi, ch, tone, fill, 1);
        }
      }
      // gözler ve dil
      const k = at(Math.round(4.6 * unit / STEP)), k2 = at(0); let dx = X[k2] - X[k], dy = Y[k2] - Y[k]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      for (const s of [-1, 1]) {
        const ex = X[k] - dy * 2.3 * unit * s, ey = (Y[k] + dx * 2.3 * unit * s) / ASPECT, blink = t % 5.3 < .16;
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.put(ex + ox, ey + oy, glyph('·'), 1, 1, 1);
        g.put(ex, ey, glyph(blink ? '-' : '0'), blink ? 1 : 0, 1, 1);
      }
      tongue += dt; const fl = tongue % 4.2;
      if (fl < .9) { const L = Math.sin(fl / .9 * Math.PI) * 6 * unit, wob = Math.sin(t * 26) * .25; for (let s = 0; s < L; s += .7) { const sp = s > 3.4 * unit ? (s - 3.4 * unit) * .5 : 0; for (const q of sp ? [-sp, sp] : [0]) { const qq = q + wob * s * .3; g.put(x + dx * (s + 1) - dy * qq, (y + dy * (s + 1) + dx * qq) / ASPECT, glyph('~'), 1, 0, 1); } } }
    },
    line: () => `Piton, şu an ${Math.round(len)} kare boyunda, sen çalıştıkça uzuyor`,
  };
}

/* ── Sıralama ─────────────────────────────────────────────────────────────
   Gerçek bir hızlı sıralama. Son karşılaştırma oturumun son saniyesine denk gelir. */
export function sorting(g) {
  const { cols, rows } = g;
  const W = 3, N = Math.floor(cols / W), off = (cols - N * W) >> 1;
  const r = rng(42), start = Array.from({ length: N }, (_, i) => (i + 1) / N);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [start[i], start[j]] = [start[j], start[i]]; }
  const ops = []; {
    const a = start.slice();
    const qs = (l, h) => {
      if (l > h) return; if (l === h) { ops.push([2, l, l]); return; }
      const m = a[(l + h) >> 1]; let i = l, j = h;
      while (i <= j) { while (a[i] < m) { ops.push([0, i, j]); i++; } while (a[j] > m) { ops.push([0, i, j]); j--; } if (i <= j) { ops.push([1, i, j]);[a[i], a[j]] = [a[j], a[i]]; i++; j--; } }
      for (let k = j + 1; k < i; k++) ops.push([2, k, k]);
      qs(l, j); qs(i, h);
    }; qs(0, N - 1);
  }
  let a = start.slice(), fin = new Uint8Array(N), k = 0, li = 0, lj = 0;
  const chars = glyphs('a[i]<a[j];'), idx = glyphs('0123456789'), soft = glyphs('·;:[]');
  const hot = new Float32Array(N);
  return {
    draw(p, t, dt) {
      dust(g, t, soft, .010);
      const want = Math.round(clamp(p) * ops.length);
      if (want < k) { a = start.slice(); fin.fill(0); k = 0; }
      while (k < want) { const [o, i, j] = ops[k++]; li = i; lj = j; if (o === 1) [a[i], a[j]] = [a[j], a[i]]; if (o === 2) fin[i] = 1; if (want - k < 40) hot[i] = hot[j] = 1; }
      const fall = Math.exp(-dt * 2.2), all = k >= ops.length;
      for (let b = 0; b < N; b++) {
        hot[b] *= fall;
        const h = a[b], H = Math.round(rows * (.08 + .60 * Math.pow(h, 1.15))), act = !all && k > 0 && (b === li || b === lj);
        for (let y = 0; y < H; y++) for (let w = 0; w < W - 1; w++) {
          const X = off + b * W + w, Yy = rows - 1 - y, q = Yy * cols + X, n = g.noise[q] ?? .5, top = H - 1 - y;
          const v = noise(b * .16 + t * .09, y * .09 - t * .12), dep = clamp(top / (rows * .5));
          let tone, fill, al;
          if (act) { tone = 1; fill = 1; al = 1; }
          else if (fin[b]) { tone = top < 1 ? 1 : n > .955 ? .97 : .70 - dep * .26 + (v - .5) * .34; fill = clamp(1.25 - dep * 1.15 + (v - .5) * .9); al = clamp(1.05 - dep * .6); }
          else { tone = top < 1 ? .9 : n > .965 ? .8 : .10 + v * .30; fill = top < 1 ? 1 : clamp(1.15 - dep * 1.2 + (v - .5) * .9); al = clamp(1.05 - dep * .6); }
          if (hot[b] > .05 && !act) tone = lerp(tone, 1, hot[b] * .8);
          g.put(X, Yy, w === 0 && top === 1 ? idx[Math.floor(h * 9.99)] : chars[(y * 3 + w + b) % chars.length], tone, fill, al);
        }
      }
    },
    line: () => `Hızlı sıralama, ${k.toLocaleString('tr-TR')} / ${ops.length.toLocaleString('tr-TR')} adım`,
  };
}

import { ASPECT, TAU, clamp, dust, glyph, glyphs, lerp, noise, rng, smooth, tr } from './kit.js';

/* ── İntegral ─────────────────────────────────────────────────────────────
   Eğrinin altındaki alan dikdörtgenlerle doldurulur. Oturum ilerledikçe
   dikdörtgenler incelir, toplam integrale yaklaşır. */
export function integral(g) {
  const { cols, rows } = g;
  const text = glyphs('∫f(x)dx=F(b)-F(a)  '), sum = glyphs('∑f(xi)Δx '), soft = glyphs('·:∂xΔ+'), dot = glyph('·');
  const top = rows * .9;
  // Eğri saatin altında alçalır, kenarlarda yükselir.
  const f = (u, t) => {
    const v = u * 2 - 1;
    return .30 + .25 * Math.pow(Math.abs(v), 1.7) + .085 * Math.sin(u * 7.2 + t * .11) + .045 * Math.sin(u * 15.5 - t * .17 + 1) + .05 * v;
  };
  let n = 6, err = 0;
  return {
    draw(p, t) {
      dust(g, t, soft, .01);
      n = Math.max(6, Math.round(6 * Math.pow(cols / 6, smooth(0, 1, p) * .999)));
      const w = cols / n;
      let S = 0, I = 0;
      for (let x = 0; x < cols; x++) I += f((x + .5) / cols, t) / cols;
      for (let k = 0; k < n; k++) S += f((k + .0) / n, t) / n;   // sol uç toplamı
      err = Math.abs(S - I) / I * 100;
      for (let x = 0; x < cols; x++) {
        const k = Math.min(n - 1, Math.floor(x / w)), left = x - Math.floor(k * w);
        const hr = f(k / n, t), hc = f((x + .5) / cols, t);
        const yr = Math.round(rows - hr * top), yc = Math.round(rows - hc * top);
        const edge = w >= 3 && left === 0;
        for (let y = Math.min(yr, yc) - 1; y < rows; y++) {
          const r = g.noise[y * g.cols + x] ?? .5, d = y - yr, depth = clamp(d / (rows * .55));
          if (y >= yr) {
            if (edge) { if (d % 2 === 0) g.put(x, y, dot, .2, 0, .5); continue; }
            const wave = noise(x * .055 + t * .12, y * .09 - t * .2);
            const band = (k % 2 ? .05 : -.05) * clamp(w / 4);
            let tone = d < 1 ? 1 : d < 2 ? .86 : .70 + band - depth * .36 + (wave - .5) * .42;
            if (d > 1 && r > .955) tone = .97; else if (d > 1 && r < .07) tone = .04;
            const fill = d < 2 ? 1 : clamp(1.25 - depth * 1.5 + (wave - .5) * 1.1);
            const ch = text[(x + y * 5) % text.length];
            g.put(x, y, ch, tone, fill, d < 2 ? 1 : clamp(1.05 - depth * .75) * (.72 + wave * .5));
          } else if (y >= yc) g.put(x, y, sum[(x + y) % sum.length], .5, 0, .75); // eksik kalan alan
        }
        if (yc < yr || yc >= yr) g.put(x, yc - 1, dot, 1, 0, .95);
      }
    },
    line: () => `Riemann toplamı, ${n} dikdörtgen, integrale uzaklık %${tr(err, 2)}`,
  };
}

/* ── Gradyan ──────────────────────────────────────────────────────────────
   Bir yüzeyin en dik iniş yönünü izleyen nokta. Oturum bitince vadinin dibinde. */
export function gradient(g) {
  const { cols, rows } = g;
  const chars = glyphs('∇∂fxyz+·:-'), line = glyphs('∇f=0 '), soft = glyphs('·∂:');
  const bumps = [[-.55, -.35, .95, .30], [.62, -.5, .8, .26], [.1, -.9, .6, .35], [-.85, .5, .55, .28], [.85, .45, .7, .25], [.12, .18, -.95, .40], [-.3, .75, -.35, .22]];
  const f = (x, y) => { let z = .12 * (x * x + y * y); for (const [a, b, h, s] of bumps) z += h * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * s * s)); return z; };
  const df = (x, y) => { const e = .002; return [(f(x + e, y) - f(x - e, y)) / (2 * e), (f(x, y + e) - f(x, y - e)) / (2 * e)]; };
  const path = [[-.50, -.30]];
  for (let i = 0; i < 6000; i++) { const [x, y] = path[path.length - 1], [a, b] = df(x, y), m = Math.hypot(a, b); if (m < .004) break; const s = Math.min(.004, .006 * m) / m; path.push([x - a * s, y - b * s]); }
  const N = 300, M = 240, Z = new Float32Array(cols * rows);
  const hs = new Float32Array(N * M), sh = new Float32Array(N * M), gm = new Float32Array(N * M);
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const x = i / (N - 1) * 2.6 - 1.3, y = j / (M - 1) * 2.6 - 1.3, [a, b] = df(x, y);
    hs[j * N + i] = f(x, y); sh[j * N + i] = (a * .55 + b * .35 + .9) / Math.hypot(a, b, 1); gm[j * N + i] = Math.hypot(a, b);
  }
  const S = Math.min(cols * .33, rows * ASPECT * .58), ox = cols / 2, oy = rows * .60, half = .60 / S;
  const proj = (x, y, z, c, s) => { const X = x * c - y * s, Y = x * s + y * c, d = 1 / (1 + Y * -.17); return [ox + X * S * 1.12 * d, oy + (Y * S * .56 - z * S * .46) * d / ASPECT, Y]; };
  let at = path[0];
  return {
    draw(p, t) {
      dust(g, t, soft, .008);
      const a = .5 + Math.sin(t * .045) * .55, c = Math.cos(a), s = Math.sin(a);
      Z.fill(-9);
      for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
        const x = i / (N - 1) * 2.6 - 1.3, y = j / (M - 1) * 2.6 - 1.3, z = hs[j * N + i];
        const [X, Y, d] = proj(x, y, z, c, s), xi = X | 0, yi = Y | 0;
        if (xi < 0 || yi < 0 || xi >= cols || yi >= rows) continue;
        const k = yi * cols + xi; if (Z[k] > d) continue; Z[k] = d;
        const lev = z * 4 - t * .05, fr = lev - Math.floor(lev), iso = Math.min(fr, 1 - fr) / 4 < half * gm[j * N + i] && gm[j * N + i] > .12;
        const edge = smooth(1.3, 1.02, Math.max(Math.abs(x), Math.abs(y)));
        const l = sh[j * N + i], r = g.noise[k];
        const tone = iso ? .74 : clamp(.16 + l * .24 + z * .16 + (r > .97 ? .3 : 0));
        g.put(xi, yi, chars[(i + j * 3) % chars.length], tone, iso ? edge : clamp(l * 1.25 - .2) * edge, (iso ? .95 : .42 + l * .42) * edge);
      }
      const at0 = Math.floor(clamp(p) * (path.length - 1)); at = path[at0];
      for (let i = 0; i <= at0; i += 6) { const [x, y] = path[i], [X, Y] = proj(x, y, f(x, y) + .03, c, s); g.put(X, Y, line[(i / 6 | 0) % line.length], 1, 1, 1); }
      const [X, Y] = proj(at[0], at[1], f(at[0], at[1]) + .1, c, s), pulse = .5 + .5 * Math.sin(t * 2);
      for (let y = -3; y <= 3; y++) for (let x = -4; x <= 4; x++) { const d = Math.hypot(x, y * ASPECT); if (d < 2.5) g.put(X + x, Y + y, glyph('∇'), 1, 1, 1); else if (d < 3.6 + pulse) g.put(X + x, Y + y, glyph('·'), 1, 0, .8); }
    },
    line: () => `Gradyan inişi, f = ${tr(f(...at))}, eğim ${tr(Math.hypot(...df(...at)))}`,
  };
}

/* ── Lorenz ───────────────────────────────────────────────────────────────
   Üç denklem, hiç kendini tekrar etmeyen tek bir yörünge. İz oturumla uzar. */
export function lorenz(g) {
  const { cols, rows } = g;
  const chars = glyphs('σρβdxydt='), soft = glyphs('·:+-'), MAX = 15000;
  const P = new Float32Array(MAX * 3); let head = 0, count = 0, x = 1.1, y = 1, z = 21, acc = 0;
  const step = () => { const h = .0052; const dx = 10 * (y - x), dy = x * (28 - z) - y, dz = x * y - 8 / 3 * z; x += dx * h; y += dy * h; z += dz * h; P[head * 3] = x; P[head * 3 + 1] = y; P[head * 3 + 2] = z; head = (head + 1) % MAX; count = Math.min(MAX, count + 1); };
  for (let i = 0; i < MAX; i++) step();
  const D = new Float32Array(cols * rows), R = new Float32Array(cols * rows), S = new Uint8Array(cols * rows);
  const sx = cols * .46 / 24, sz = rows * .46 / 24;
  return {
    draw(p, t, dt) {
      dust(g, t, soft, .01);
      acc += Math.min(dt, .1) * 95; while (acc > 1) { step(); acc--; }
      const len = Math.round(lerp(1100, MAX - 10, Math.pow(clamp(p), .8)));
      D.fill(0); R.fill(0);
      const a = Math.sin(t * .05) * .5 - .2, c = Math.cos(a), s = Math.sin(a);
      for (let i = 1; i < len; i++) {
        const k = ((head - i + MAX) % MAX) * 3, X = P[k] * c + P[k + 1] * s * .9, Y = P[k + 2] - 25;
        const xi = (cols / 2 + X * sx) | 0, yi = (rows * .5 - Y * sz) | 0;
        if (xi < 0 || yi < 0 || xi >= cols || yi >= rows) continue;
        const q = yi * cols + xi, age = i / len; D[q] += 1 - age * .55; R[q] = Math.max(R[q], 1 - i / 260); S[q] = P[k] > 0 ? 1 : 0;
      }
      for (let yy = 0, q = 0; yy < rows; yy++) for (let xx = 0; xx < cols; xx++, q++) {
        const d = D[q]; if (d < .02) continue;
        const v = 1 - Math.exp(-d * .42), r = g.noise[q];
        const tone = R[q] > 0 ? lerp(.7, 1, R[q]) : S[q] ? .30 + v * .42 : (r > .55 ? .97 : .12 + v * .2);
        g.put(xx, yy, chars[(xx + yy * 4) % chars.length], tone, R[q] > 0 ? 1 : smooth(.22, .62, v), clamp(.35 + v * .9));
      }
    },
    line: () => `Lorenz çekeri, x = ${tr(x)}, y = ${tr(y)}, z = ${tr(z)}`,
  };
}

/* ── Julia ────────────────────────────────────────────────────────────────
   z² + c. Oturumun başında düz bir daire, sonunda sonsuz ayrıntı. */
export function julia(g) {
  const { cols, rows } = g;
  const chars = glyphs('z²+ci·∞0159'), soft = glyphs('·+:');
  const sc = 2.75 / Math.min(rows * ASPECT, cols * .74);
  let cr = 0, ci = 0;
  return {
    draw(p, t) {
      dust(g, t, soft, .006);
      const k = smooth(0, 1, p), a = lerp(.4, 2.34, k) + Math.sin(t * .07) * .05, r = lerp(.12, .7885, Math.pow(k, .55));
      cr = r * Math.cos(a); ci = r * Math.sin(a);
      const th = .32 + Math.sin(t * .03) * .1, c = Math.cos(th), s = Math.sin(th);
      for (let y = 0, q = 0; y < rows; y++) for (let x = 0; x < cols; x++, q++) {
        const X = (x - cols / 2 + .5) * sc, Y = (y - rows * .5 + .5) * sc * ASPECT;
        let zr = X * c - Y * s, zi = X * s + Y * c, n = 0, m = 0;
        while (n < 70 && (m = zr * zr + zi * zi) < 16) { const w = zr * zr - zi * zi + cr; zi = 2 * zr * zi + ci; zr = w; n++; }
        if (n < 3) continue;
        const v = n >= 70 ? 70 : n + 1 - Math.log2(Math.log2(m) / 2);
        if (v < 3.2) continue;
        const f = clamp((v - 3.2) / 24), e = Math.sqrt(f), rr = g.noise[q];
        if (n >= 70) { const w = noise(x * .09, y * .12 + t * .1); g.put(x, y, chars[(x + y * 3) % chars.length], rr > .93 ? .97 : .45 + w * .3, .55 + w * .6, .95); continue; }
        const ring = .5 + .5 * Math.sin(v * 1.15 - t * .35);
        g.put(x, y, chars[(x * 2 + y * 3) % chars.length], e > .55 ? .7 + ring * .3 : clamp(e * .75 + ring * .16), smooth(.30, .55, e), clamp(.12 + e * 1.35));
      }
    },
    line: () => `Julia kümesi, c = ${tr(cr)} ${ci < 0 ? '−' : '+'} ${tr(Math.abs(ci))}i`,
  };
}

/* ── Galton ───────────────────────────────────────────────────────────────
   Her tane çivilere çarpa çarpa düşer; rastlantı yığıldıkça çan eğrisi çıkar. */
export function galton(g) {
  const { cols, rows } = g;
  const W = 2, bins = Math.floor(cols / W) | 1, ROWS = Math.max(8, Math.floor(rows * .42 / 2.4)), y0 = Math.round(rows * .07), gap = 2.4;
  const chars = glyphs('01∑μσn!ke'), peg = glyph('+'), ball = glyph('0');
  const r = rng(20270101), sigma = bins * .17, peak = rows * .50;
  const N = Math.round(peak * sigma * Math.sqrt(TAU));
  // Tanelerin düşeceği yerler önceden rastgele seçilir; yığın böylece her açılışta aynı oturumu anlatır.
  const gauss = () => { let s = 0; for (let i = 0; i < 12; i++) s += r(); return s - 6; };
  const land = Int16Array.from({ length: N }, () => clamp(Math.round(bins / 2 + gauss() * sigma), 0, bins - 1));
  const H = new Uint16Array(bins); let done = 0, clock = 0; const fl = [];
  const at = (i, k) => { const to = (land[i] + .5) * W, from = cols / 2; const s = smooth(0, 1, k); return from + (to - from) * s + Math.sin(k * ROWS * Math.PI + i) * 1.3 * (1 - k * .5); };
  return {
    draw(p, t, dt) {
      const want = Math.round(clamp(p) * N);
      if (want < done) { H.fill(0); done = 0; fl.length = 0; }
      while (done < want) { const b = land[done]; if (want - done < 24) fl.push([done, 0]); else H[b]++; done++; }
      clock += dt;
      for (let j = 0; j < ROWS; j++) for (let x = (j % 2) * 3 + 2; x < cols; x += 6) {
        const d = Math.abs(x - cols / 2) / cols; if (d > .10 + j / ROWS * .42) continue;
        g.put(x, y0 + j * gap, peg, .1 + .1 * Math.sin(t * .6 + x * .2 + j), 0, .62);
      }
      for (let b = 0; b < bins; b++) for (let k = 0; k < H[b]; k++) for (let w = 0; w < W; w++) {
        const x = b * W + w, y = rows - 1 - k, q = y * cols + x, n = g.noise[q] ?? 0, top = H[b] - 1 - k;
        const v = noise(x * .07 + t * .05, y * .1), dist = Math.abs(b - bins / 2) / sigma;
        const tone = top === 0 ? 1 : n > .95 ? .96 : n < .06 ? .05 : clamp(.78 - dist * .16 + (v - .5) * .4 - (dist > 2 ? .1 : 0));
        g.put(x, y, chars[(b * 3 + k * 5) % chars.length], tone, clamp(.55 + v * .8), .96);
      }
      for (let x = 0; x < cols; x++) { const u = (x / W - bins / 2) / sigma, y = rows - 1 - peak * Math.exp(-u * u / 2); if (y < rows - 1.5) g.put(x, y, glyph('·'), .96, 0, .7); }
      for (let i = fl.length - 1; i >= 0; i--) {
        const b = fl[i]; b[1] += dt / 3.4;
        const to = rows - 1 - H[land[b[0]]], k = b[1];
        if (k >= 1) { H[land[b[0]]]++; fl.splice(i, 1); continue; }
        const fall = k < .8 ? k : .8 + (k - .8) * 1, y = lerp(y0 - 3, to, fall * (.55 + .45 * fall));
        for (let s = 0; s < 4; s++) g.put(at(b[0], Math.max(0, k - s * .012)), y - s, ball, s ? .66 : 1, s ? .5 - s * .15 : 1, 1 - s * .22);
      }
    },
    line: () => `Galton tahtası, ${(done - fl.length).toLocaleString('tr-TR')} tane düştü, ${N.toLocaleString('tr-TR')} tanede çan eğrisi`,
  };
}

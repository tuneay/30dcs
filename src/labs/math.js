import { ASPECT, DIGITS, TAU, clamp, glyph, int, lerp, rng, smooth, tr } from './kit.js';

/* ── Doğrusal dönüşüm: çarpım, determinant, özvektör tek bir ızgarada ── */
const matrix = (id, name, tip, mode) => ({ id, name, tip, make(L) {
  const { W, H } = L, s = Math.min(W / 5.6, H * ASPECT / 4.1), F = L.frame(W / 2, H / 2, s); let M = [1, 0, 0, 1], T = mode === 'eigen' ? [1.4, .6, .5, 1] : mode === 'det' ? [1.5, .5, .4, 1.3] : [1.2, -.5, .5, 1.1], held = -1, v = [-.5, 1], at = 0, steps = 0, demo = 0, wait = 0;
  const SHOW = [[1.2, -.5, .5, 1.1], [.3, -1, 1, .3], [1, .9, 0, 1], [1.6, 0, 0, .6], [-1, 0, 0, 1], [1, .5, .8, .4], [1.4, .6, .5, 1]], det = () => M[0] * M[3] - M[1] * M[2];
  const eig = () => { const tr2 = (M[0] + M[3]) / 2, d = tr2 * tr2 - det(); if (d < 0) return null; const q = Math.sqrt(d); return [tr2 + q, tr2 - q].sort((a, b) => Math.abs(b) - Math.abs(a)).map((l) => { let x = M[1], y = l - M[0]; if (Math.abs(x) + Math.abs(y) < 1e-6) { x = l - M[3]; y = M[2]; } if (Math.abs(x) + Math.abs(y) < 1e-6) { x = 1; y = 0; } const n = Math.hypot(x, y); return [l, x / n, y / n]; }); };
  const grab = () => { const u = F.U(L.m.x - .5), w = F.V(L.m.y - .5), a = Math.hypot(u - T[0], w - T[2]), b = Math.hypot(u - T[1], w - T[3]); held = Math.min(a, b) < 1.2 ? (a < b ? 0 : 1) : -1; if (held < 0 && mode === 'eigen') { const n = Math.hypot(u, w) || 1; v = [u / n, w / n]; steps = 0; wait = 0; } }, pull = () => { if (held < 0) return; const u = F.U(L.m.x - .5), w = F.V(L.m.y - .5), k = (x) => Math.abs(x - Math.round(x * 2) / 2) < .07 ? Math.round(x * 2) / 2 : x; T[held] = k(u); T[held + 2] = k(w); steps = 0; };
  const arrow = (x, y, tone, c) => { L.line(F.X(0), F.Y(0), F.X(x), F.Y(y), c, tone, 1, 1); for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) L.put(F.X(x) + i, F.Y(y) + j, c, tone, 1, 1); };
  return {
    down: grab, drag: pull, up: () => { held = -1; }, preset: (m) => { T = m.slice(); steps = 0; },
    draw(t, dt) { if (L.auto && mode !== 'eigen') { demo += dt; if (demo > 4.5) { demo = 0; T = SHOW[at++ % SHOW.length].slice(); } } const e = 1 - Math.exp(-dt * (held >= 0 ? 20 : 4.5)); M = M.map((m, i) => m + (T[i] - m) * e); const D = det(), P = (a, b) => [F.X(M[0] * a + M[1] * b), F.Y(M[2] * a + M[3] * b)];
      for (let a = -9; a <= 9; a++) for (let b = -7; b <= 7; b++) L.put(F.X(a), F.Y(b), '·', .1, 0, .75);
      for (let k = -8; k <= 8; k++) { const q = k === 0 ? [.6, '+', .9] : [.42, '·', .7]; L.line(...P(k, -8), ...P(k, 8), q[1], q[0], 0, q[2]); L.line(...P(-8, k), ...P(8, k), q[1], q[0], 0, q[2]); }
      if (mode === 'eigen') for (let a = 0; a < TAU; a += .035) { const x = Math.cos(a), y = Math.sin(a); L.put(F.X(M[0] * x + M[1] * y), F.Y(M[2] * x + M[3] * y), 'o', .5, 0, .9); }
      else if (Math.abs(D) > .015) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = F.U(x), w = F.V(y), a = (M[3] * u - M[1] * w) / D, b = (M[0] * w - M[2] * u) / D; if (a >= 0 && a <= 1 && b >= 0 && b <= 1) L.put(x, y, D > 0 ? DIGITS[(a * 10 | 0) % 10] : '-', D > 0 ? .52 : .16, 1, mode === 'det' ? .95 : .7); }
      if (mode === 'eigen') { for (const [l, x, y] of eig() ?? []) { const k = 9; L.line(F.X(-x * k), F.Y(-y * k), F.X(x * k), F.Y(y * k), '·', .95, 0, .9); void l; } wait += dt; if (wait > .7 && held < 0) { wait = 0; const a = M[0] * v[0] + M[1] * v[1], b = M[2] * v[0] + M[3] * v[1], n = Math.hypot(a, b) || 1; v = [a / n, b / n]; if (++steps > 14 && L.auto) { const q = t * 2.3; v = [Math.cos(q), Math.sin(q)]; steps = 0; } } const k = 2.1; arrow(v[0] * k, v[1] * k, 1, 'v'); }
      arrow(M[0], M[2], .68, 'i'); arrow(M[1], M[3], mode === 'eigen' ? .45 : .95, 'j'); },
    get controls() { const set = (m) => () => { T = m.slice(); steps = 0; }; return mode === 'eigen' ? [{ k: 'btn', label: 'Simetrik', run: set([1.4, .6, .6, .9]) }, { k: 'btn', label: 'Ölçekle', run: set([1.6, 0, 0, .7]) }, { k: 'btn', label: 'Döndür', run: set([.5, -.87, .87, .5]) }] : [{ k: 'btn', label: 'Birim', run: set([1, 0, 0, 1]) }, { k: 'btn', label: 'Döndür', run: set([.5, -.87, .87, .5]) }, { k: 'btn', label: 'Kaydır', run: set([1, 1, 0, 1]) }, { k: 'btn', label: 'Yansıt', run: set([-1, 0, 0, 1]) }, { k: 'btn', label: 'Ez', run: set([1, .5, 1.2, .6]) }]; },
    read: () => { const m = ['Matris', `${tr(M[0], 1)}  ${tr(M[1], 1)}\n${tr(M[2], 1)}  ${tr(M[3], 1)}`, 'pre'], D = det(); if (mode !== 'eigen') return [m, ['Determinant', tr(D)], ['Alan', Math.abs(D) < .03 ? 'düzlem çizgiye ezildi' : `${tr(Math.abs(D), 1)} kat${D < 0 ? ', ters döndü' : ''}`]]; const q = eig(); return [m, ['Özdeğerler', q ? q.map((x) => tr(x[0])).join(' ve ') : 'gerçek değil, dönme var'], ['Çarpma sayısı', steps]]; },
  };
} });
export const grid = matrix('grid', 'Matris çarpımı', 'i ve j oklarını tutup çek. Matrisin sütunları tam olarak o iki okun gittiği yer.', 'grid');
export const det = matrix('det', 'Determinant', 'Birim karenin alanına bak. Okları aynı doğruya getir, alan sıfırlanır ve matrisin tersi kaybolur.', 'det');
export const eigen = matrix('eigen', 'Power iteration', 'Beyaz ok her vuruşta matrisle çarpılıyor ve özvektöre dönüyor. Boş bir yere tıkla, oku başka yönden başlat.', 'eigen');

/* ── Türev ── */
const FN = { kub: ['x³ − 2x', (x) => (x * x * x - 2 * x) * .7], sin: ['sin x', (x) => Math.sin(x * 1.3) * 1.6], exp: ['eˣ', (x) => Math.exp(x * .8) * .45 - 1.4], sig: ['sigmoid', (x) => 3.2 / (1 + Math.exp(-2 * x)) - 1.6] };
export const tangent = { id: 'tangent', name: 'Teğet', tip: 'Fareni yatayda gezdir. İki nokta arasındaki h küçüldükçe kesen doğru teğete döner.', make(L) {
  const { W, H } = L, s = Math.min(W / 6.4, H * ASPECT / 4.6), F = L.frame(W / 2, H / 2, s); let kind = 'kub', x = -1.2, h = 1.6, fixed = false, slope = 0, real = 0;
  return {
    draw(t, dt) { const f = FN[kind][1], e = 1 - Math.exp(-dt * 10), tx = L.near ? F.U(L.m.x - .5) : 1.7 * Math.sin(t * .35); x += (clamp(tx, -W / 2 / s, W / 2 / s) - x) * e; if (!fixed) h = .004 + 1.7 * Math.pow(.5 + .5 * Math.cos(t * .55), 2.4); slope = (f(x + h) - f(x)) / h; real = (f(x + 1e-4) - f(x - 1e-4)) / 2e-4;
      for (let c = 0; c < W; c++) { L.put(c, F.Y(0), '-', .12, 0, .7); const u = F.U(c), y = f(u), r = Math.floor(F.Y(y)), d = (f(u + 1e-3) - f(u - 1e-3)) / 2e-3, n = Math.max(1, Math.ceil(Math.abs(d) / ASPECT)); for (let q = 0; q < n; q++) L.put(c, r + (d > 0 ? q : -q), '∂', .66, 1, 1); for (let y2 = Math.floor(r + 2); y2 < H; y2++) if (L.g.noise[y2 * W + c] > .74) L.put(c, y2, 'd∂x'[(c + y2) % 3], .22, 0, .45 * (1 - (y2 - r) / H)); L.put(c, F.Y(d * .5), '·', .5, 0, .8); }
      const y0 = f(x); L.line(F.X(-9), F.Y(y0 + slope * (-9 - x)), F.X(9), F.Y(y0 + slope * (9 - x)), '+', 1, 0, 1); const dot = (u, tone) => { for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) L.put(F.X(u) + i, F.Y(f(u)) + j, 'o', tone, 1, 1); }; dot(x + h, .5); dot(x, 1); for (let y = Math.min(F.Y(0), F.Y(y0)); y < Math.max(F.Y(0), F.Y(y0)); y++) L.put(F.X(x), y, '|', .2, 0, .8); },
    controls: [{ k: 'seg', label: 'f(x)', options: Object.entries(FN).map(([k, v]) => [k, v[0]]), get: () => kind, set: (v) => { kind = v; } }, { k: 'range', label: 'h', min: -3, max: .25, step: .01, get: () => Math.log10(h), set: (v) => { h = 10 ** v; fixed = true; }, show: () => tr(h, 3) }],
    read: () => [['(f(x+h) − f(x)) / h', tr(slope, 3)], ['f ′(x)', tr(real, 3)], ['Hata', tr(Math.abs(slope - real), 3)]],
  };
} };

/* ── Gradyan inişi ve yöntemlerin yarışı ── */
const SURF = { canak: ['x² + 3y²', (x, y) => x * x + 3 * y * y, (x, y) => [2 * x, 6 * y]],
  vadi: ['Kıvrık vadi', (x, y) => { const q = y - .8 * Math.sin(1.3 * x); return .14 * (x - 2) ** 2 + 2.2 * q * q; }, (x, y) => { const q = y - .8 * Math.sin(1.3 * x); return [.28 * (x - 2) - 4.4 * q * 1.04 * Math.cos(1.3 * x), 4.4 * q]; }],
  tepe: ['Çok çukur', (x, y) => .13 * (x * x + y * y) + 1.1 * (1 - Math.cos(2.1 * x) * Math.cos(1.9 * y)), (x, y) => [.26 * x + 2.31 * Math.sin(2.1 * x) * Math.cos(1.9 * y), .26 * y + 2.09 * Math.cos(2.1 * x) * Math.sin(1.9 * y)]] };
const OPT = { sgd: 'SGD', mom: 'Momentum', adam: 'Adam' };
const descend = (id, name, tip, surf0, race) => ({ id, name, tip, make(L) {
  const { W, H } = L, s = Math.min(W / 6.6, H * ASPECT / 4.4), F = L.frame(W / 2, H / 2, s), lev = new Float32Array(W * H); let surf = surf0, lr = race ? .06 : .08, balls = [], acc = 0, idle = 0, seed = rng(11), who = race ? 'all' : 'sgd';
  const field = () => { const f = SURF[surf][1]; let mx = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mx = Math.max(mx, lev[y * W + x] = Math.sqrt(f(F.U(x), F.V(y)))); for (let i = 0; i < lev.length; i++) lev[i] = lev[i] / mx * 9; };
  const drop = (x, y) => { const set = race ? (who === 'all' ? Object.keys(OPT) : [who]) : ['sgd']; if (race) balls = []; for (const k of set) balls.push({ k, x, y, mx: 0, my: 0, vx: 0, vy: 0, n: 0, tr: [[x, y]], on: true }); while (balls.length > 5) balls.shift(); };
  const step = (b) => { const [gx, gy] = SURF[surf][2](b.x, b.y); b.n++; if (b.k === 'sgd') { b.x -= lr * gx; b.y -= lr * gy; } else if (b.k === 'mom') { b.mx = .9 * b.mx + gx; b.my = .9 * b.my + gy; b.x -= lr * b.mx * .4; b.y -= lr * b.my * .4; } else { b.mx = .9 * b.mx + .1 * gx; b.my = .9 * b.my + .1 * gy; b.vx = .99 * b.vx + .01 * gx * gx; b.vy = .99 * b.vy + .01 * gy * gy; const c1 = 1 - .9 ** b.n, c2 = 1 - .99 ** b.n; b.x -= lr * b.mx / c1 / (Math.sqrt(b.vx / c2) + 1e-8); b.y -= lr * b.my / c1 / (Math.sqrt(b.vy / c2) + 1e-8); }
    b.tr.push([b.x, b.y]); if (b.tr.length > 260) b.tr.shift(); if (!Number.isFinite(b.x + b.y) || Math.hypot(b.x, b.y) > 40) { b.on = false; b.gone = true; } else if (Math.hypot(...SURF[surf][2](b.x, b.y)) < .004 || b.n > 600) b.on = false; };
  field(); drop(-2.6, 1.3); const loss = (b) => b.gone ? 'ıraksadı' : tr(SURF[surf][1](b.x, b.y), 3);
  return {
    down() { drop(F.U(L.m.x - .5), F.V(L.m.y - .5)); },
    draw(t, dt) { acc = Math.min(6, acc + dt * 9); while (acc > 1) { acc--; for (const b of balls) if (b.on) step(b); } if (L.auto && !balls.some((b) => b.on)) { idle += dt; if (idle > 2.2) { idle = 0; drop((seed() - .5) * 5.6, (seed() - .5) * 3.6); } } else idle = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, l = lev[i], e = Math.floor(l) !== Math.floor(lev[i + (x < W - 1 ? 1 : 0)]) || Math.floor(l) !== Math.floor(lev[i + (y < H - 1 ? W : 0)]), low = 1 - l / 9; if (e) L.put(x, y, DIGITS[Math.floor(l)], .24 + .34 * low * low, 0, .8); else if (L.g.noise[i] < .03 + .5 * low ** 6) L.put(x, y, '·', .3, 0, .5); }
      for (const b of balls) { const T = b.tr, tone = race ? { sgd: .5, mom: .68, adam: .95 }[b.k] : .68, ch = race ? { sgd: 'S', mom: 'M', adam: 'A' }[b.k] : 'o'; for (let i = 1; i < T.length; i++) L.line(F.X(T[i - 1][0]), F.Y(T[i - 1][1]), F.X(T[i][0]), F.Y(T[i][1]), '·', tone, 0, 1); for (const q of T) L.put(F.X(q[0]), F.Y(q[1]), ch, tone * .9, 1, 1); if (!b.gone) for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) L.put(F.X(b.x) + i, F.Y(b.y) + j, ch, race ? tone : 1, 1, 1); } },
    controls: [{ k: 'seg', label: 'Yüzey', options: Object.entries(SURF).map(([k, v]) => [k, v[0]]), get: () => surf, set: (v) => { surf = v; balls = []; field(); drop(-2.6, 1.3); } }, { k: 'range', label: 'Öğrenme oranı', min: -2, max: -.26, step: .01, get: () => Math.log10(lr), set: (v) => { const last = balls.at(-1)?.tr[0]; lr = 10 ** v; if (last) { balls = []; drop(...last); } }, show: () => tr(lr, 3) }],
    read: () => race ? balls.map((b) => [OPT[b.k], `${loss(b)}, ${b.n}. adım`]) : balls.length ? [['Adım', balls.at(-1).n], ['f(x, y)', loss(balls.at(-1))], ['Sınır', surf === 'canak' ? 'oran 1/3’ü geçerse ıraksar' : 'başlangıca bağlı']] : [],
  };
} });
export const descent = descend('descent', 'Gradyan inişi', 'Yüzeyde bir yere tıkla, top oradan inmeye başlasın. Öğrenme oranını büyüt, adımların vadiyi nasıl aştığını gör.', 'canak', false);
export const race = descend('race', 'Yöntem yarışı', 'Tıkladığın yerden üç top birden iner: S düz gradyan, M momentum, A Adam.', 'vadi', true);

/* ── Bayes dikdörtgeni ── */
export const bayes = { id: 'bayes', name: 'Bayes kutusu', tip: 'Çizgileri tutup çek. Soldaki sütun gerçek spam, parlak alan filtrenin işaretledikleri.', make(L) {
  const { W, H } = L; let p = .12, tp = .9, fp = .1, held = 0; const V = { p, tp, fp }, top = 2, h = H - 3;
  const post = () => p * tp / (p * tp + (1 - p) * fp || 1);
  const grab = () => { const x = L.m.x / W, y = 1 - (L.m.y - top) / h; held = Math.abs(x - p) * W < 3 ? 'p' : x < p ? 'tp' : 'fp'; pull(); void y; }, pull = () => { const x = L.m.x / W, y = clamp(1 - (L.m.y - top) / h, .01, .99); if (held === 'p') p = clamp(x, .01, .9); if (held === 'tp') tp = y; if (held === 'fp') fp = y; };
  return {
    down: grab, drag: pull, up: () => { held = 0; },
    draw(t, dt) { const e = 1 - Math.exp(-dt * 12); V.p += (p - V.p) * e; V.tp += (tp - V.tp) * e; V.fp += (fp - V.fp) * e; const px = V.p * W; L.text(0, 0, px > 6 ? 'spam' : '', .67); L.text(Math.max(px + 2, 6), 0, 'normal mesaj', .35);
      for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) { const sp = x < px, q = 1 - (y + .5) / h, f = q < (sp ? V.tp : V.fp), n = L.g.noise[(y + top) * W + x], shimmer = n > .985 - .01 * Math.sin(t + x); if (Math.abs(x - px) < .6) { L.put(x, y + top, '|', .95, 0, 1); continue; } if (f) L.put(x, y + top, sp ? '$' : '!', sp ? .66 + (shimmer ? .25 : 0) : .1, 1, sp ? 1 : .95); else L.put(x, y + top, sp ? '$' : '·', sp ? .55 : .1, 0, sp ? .9 : n > .5 ? .55 : .2); }
      for (const [a, b, v] of [[0, px - 1, V.tp], [px + 1, W, V.fp]]) for (let x = a; x < b; x++) L.put(x, top + h * (1 - v), '=', 1, 0, 1); },
    controls: [{ k: 'range', label: 'Spam oranı', min: .01, max: .9, step: .01, get: () => p, set: (v) => { p = v; }, show: () => `%${int(p * 100)}` }, { k: 'range', label: 'Yakalama', min: .01, max: .99, step: .01, get: () => tp, set: (v) => { tp = v; }, show: () => `%${int(tp * 100)}` }, { k: 'range', label: 'Yanlış alarm', min: .01, max: .99, step: .01, get: () => fp, set: (v) => { fp = v; }, show: () => `%${int(fp * 100)}` }],
    read: () => [['P(spam | işaretli)', `%${int(post() * 100)}`, 'big'], ['İşaretlenen 100 mesajın', `${int(post() * 100)} tanesi gerçekten spam`]],
  };
} };

/* ── Monte Carlo ── */
export const monte = { id: 'monte', name: 'Monte Carlo', tip: 'Rastgele noktalar şeklin alanını tahmin ediyor. Basılı tutup şekli boz, tahmin yeni alanı bulsun.', make(L) {
  const { W, H } = L, r = rng(21), side = Math.floor(Math.min(W * .62, H * ASPECT)), rows = Math.floor(side / ASPECT), N = side * rows, mask = new Uint8Array(N), heat = new Float32Array(N), hit = new Uint8Array(N); let n = 0, k = 0, pure = true, ink = 1, hist = [];
  const reset = () => { n = k = 0; heat.fill(0); hit.fill(0); hist = []; }, circle = () => { for (let y = 0; y < rows; y++) for (let x = 0; x < side; x++) mask[y * side + x] = Math.hypot((x + .5) / side - .5, (y + .5) / rows - .5) <= .5 ? 1 : 0; pure = true; reset(); };
  const cell = () => { const x = Math.floor(L.m.x), y = Math.floor(L.m.y); return x >= 0 && y >= 0 && x < side && y < rows ? [x, y] : null; }, paint = () => { const c = cell(); if (!c) return; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = c[0] + i, b = c[1] + j; if (Math.hypot(i, j * 1.3) < 2.7 && a >= 0 && b >= 0 && a < side && b < rows) mask[b * side + a] = ink; } pure = false; reset(); };
  circle(); const real = () => pure ? Math.PI / 4 : mask.reduce((a, b) => a + b, 0) / N, est = () => n ? k / n : 0;
  return {
    down() { const c = cell(); if (c) { ink = mask[c[1] * side + c[0]] ? 0 : 1; paint(); } }, drag: paint,
    draw(t, dt) { if (!L.m.down && n < 400000) for (let i = Math.ceil(dt * (40 + n * .6)); i > 0; i--) { const x = r(), y = r(), a = x * side | 0, b = y * rows | 0, q = b * side + a, inn = pure ? Math.hypot(x - .5, y - .5) <= .5 : mask[q]; n++; k += inn ? 1 : 0; if (i < 90) { heat[q] = 1; hit[q] = 1; } const at = hist.length ? hist.at(-1)[0] * 1.09 : 8; if (n > at) hist.push([n, k / n]); }
      const fade = Math.exp(-dt * 2.2); for (let i = 0; i < N; i++) { heat[i] *= fade; const x = i % side, y = i / side | 0, on = mask[i], q = heat[i]; if (hit[i]) L.put(x, y, on ? '1' : '0', on ? .60 + .4 * q : .14 + .5 * q, on ? 1 : q * .9, on ? .62 + .38 * q : .4 + .6 * q); else L.put(x, y, on ? '·' : '.', on ? .5 : .1, 0, on ? .7 : .4); }
      // sağda tahminin yolu: nokta arttıkça gerçek değere yapışır
      const gx = side + 4, gw = W - gx - 1; if (gw > 12) { const R = real(), mid = rows / 2, Y = (v) => mid - (v - R) / .22 * mid; for (let x = 0; x < gw; x++) L.put(gx + x, mid, '-', .95, 0, .8); for (const [a, v] of hist) { const x = gx + Math.log(a / 8) / Math.log(400000 / 8) * gw; L.put(x, clamp(Y(v), 0, rows - 1), 'o', .67, 1, 1); } L.text(gx, mid + 1, pure ? 'pi / 4' : 'alan', .9); } },
    controls: [{ k: 'btn', label: 'Daire', run: circle }, { k: 'btn', label: 'Boşalt', run: () => { mask.fill(0); pure = false; reset(); } }, { k: 'btn', label: 'Baştan say', run: reset }],
    read: () => [pure ? ['π tahmini', tr(4 * est(), 4), 'big'] : ['Alan tahmini', `%${tr(est() * 100, 1)}`, 'big'], [pure ? 'Hata' : 'Gerçek alan', pure ? tr(Math.abs(4 * est() - Math.PI), 4) : `%${tr(real() * 100, 1)}`], ['Nokta', int(n)]],
  };
} };

import { ASPECT, DIGITS, clamp, glyph, glyphs, int, lerp, noise, rng, smooth, tr } from './kit.js';

/* ── Kural makinesi: üç girişli bir doğruluk tablosu, koca bir dünya ── */
export const rule = { id: 'rule', name: 'Kural makinesi', tip: 'Her kare, üstündeki üç kareye bakıp doğruluk tablosundaki cevabı yazar. Tabloyu değiştir ya da basılı tutup yeni 1’ler çiz.', make(L) {
  const { W, H } = L, r = rng(5); let no = 90, row = 0, acc = 0, cur = new Uint8Array(W); const B = new Uint8Array(W * H);
  const seed = () => { cur.fill(0); if (no === 110 || no === 184) for (let i = 0; i < W; i++) cur[i] = r() < .5; else cur[W >> 1] = 1; };
  const step = () => { const n = new Uint8Array(W); for (let i = 0; i < W; i++) n[i] = no >> (cur[(i - 1 + W) % W] * 4 + cur[i] * 2 + cur[(i + 1) % W]) & 1; if (L.m.down && L.near) for (let i = -1; i < 2; i++) n[clamp(Math.floor(L.m.x) + i, 0, W - 1)] = 1; cur = n; row++; B.set(cur, row % H * W); };
  seed(); for (let i = 0; i < H - 1; i++) step();
  return {
    draw(t, dt) { acc = Math.min(4, acc + dt * 13); while (acc > 1) { step(); acc--; } const at = row % H;
      for (let y = 0; y < H; y++) { const d = (at - y + H) % H, f = 1 - Math.pow(d / H, 4) * .9; for (let x = 0; x < W; x++) { const n = L.g.noise[y * W + x]; if (B[y * W + x]) L.put(x, y, '1', d < 1 ? 1 : .64 + (n > .93 ? .3 : 0) - .22 * d / H, 1, f); else if (n > .6) L.put(x, y, '0', .1, 0, .4 * f); } } },
    controls: [{ k: 'bits', label: 'Doğruluk tablosu', names: ['111', '110', '101', '100', '011', '010', '001', '000'], get: (i) => no >> (7 - i) & 1, set: (i) => { no ^= 1 << (7 - i); } },
      { k: 'seg', label: 'Hazır kural', options: [[30, '30'], [90, '90'], [110, '110'], [184, '184']], get: () => no, set: (v) => { no = v; seed(); } }],
    read: () => [['Kural', no], [no === 90 ? 'Cevap' : 'Olası tablo sayısı', no === 90 ? 'sol XOR sağ' : '256']],
  };
} };

/* ── Kümeler ── */
export const sets = { id: 'sets', name: 'Kümeler', tip: 'B kümesi fareni izler. İşlemi değiştir, hangi elemanların kaldığına bak.', make(L) {
  const { W, H } = L, s = Math.min(W / 3.5, H * ASPECT / 2.25), F = L.frame(W / 2, H / 2, s), OPS = { '∪': (a, b) => a || b, '∩': (a, b) => a && b, '\\': (a, b) => a && !b, '△': (a, b) => a !== b }; let op = '∩', bx = .5, by = 0, n = {}, k = new Float32Array(W * H);
  return {
    draw(t, dt) { const tx = L.near ? F.U(L.m.x - .5) : .55 * Math.cos(t * .5) + .25, ty = L.near ? F.V(L.m.y - .5) : .35 * Math.sin(t * .8), e = 1 - Math.exp(-dt * 12); bx += (tx - bx) * e; by += (ty - by) * e; n = { a: 0, b: 0, i: 0, o: 0 };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = F.U(x), v = F.V(y), da = Math.hypot(u + .5, v) - .82, db = Math.hypot(u - bx, v - by) - .82, a = da < 0, b = db < 0; if (!a && !b) { if (L.g.noise[y * W + x] > .985) L.put(x, y, '·', .1, 0, .6); continue; }
        n.a += a; n.b += b; n.i += a && b; const on = OPS[op](a, b), i = y * W + x; n.o += on; k[i] += ((on ? 1 : 0) - k[i]) * (1 - Math.exp(-dt * 14)); const edge = (a && da > -.045) || (b && db > -.045), d = DIGITS[(L.g.noise[i] * 1e4 | 0) % 10];
        if (edge) L.put(x, y, a && da > -.045 ? 'A' : 'B', 1, 0, 1); else L.put(x, y, d, k[i] > .5 ? .6 + .1 * L.g.noise[i] : .16, k[i], .55 + .45 * k[i]); } },
    controls: [{ k: 'seg', label: 'İşlem', options: [['∪', 'A ∪ B'], ['∩', 'A ∩ B'], ['\\', 'A \\ B'], ['△', 'A △ B']], get: () => op, set: (v) => { op = v; } }],
    read: () => [['|A|', int(n.a)], ['|B|', int(n.b)], [`|A ${op} B|`, int(n.o)]],
  };
} };

/* ── Birleştirmeli sıralama ── */
export const merge = { id: 'merge', name: 'Merge sort', tip: 'Sütunları fareyle çiz, sıralama senin dizinle baştan başlar. Alttaki şerit sıralı parçaların nasıl ikiye katlandığını gösterir.', make(L) {
  const { W, H } = L, n = W, a = new Float32Array(n), v = new Float32Array(n), r = rng(9), top = H - 5; let it, S, c = 0, hold = 0, acc = 0, lastX = -1;
  const mix = () => { for (let i = 0; i < n; i++) a[i] = (i + 1) / n; for (let i = n - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } begin(); };
  function* sort() { for (let w = 1; w < n; w *= 2) for (let lo = 0; lo < n; lo += 2 * w) { const mid = Math.min(lo + w, n), hi = Math.min(lo + 2 * w, n), A = a.slice(lo, mid), B = a.slice(mid, hi); let i = 0, j = 0; for (let k = lo; k < hi; k++) { if (i < A.length && j < B.length) c++; a[k] = j >= B.length || (i < A.length && A[i] <= B[j]) ? A[i++] : B[j++]; S = { lo, hi, k, w }; yield; } } S = { lo: 0, hi: n, k: -1, w: n, done: true }; }
  const begin = () => { it = sort(); c = 0; hold = 0; S = { lo: 0, hi: 0, k: -1, w: 1 }; };
  mix(); v.set(a);
  const paint = () => { const x = clamp(Math.floor(L.m.x), 0, n - 1), h = clamp(1 - L.m.y / top, 1 / top, 1), from = lastX < 0 ? x : lastX; for (let i = Math.min(from, x); i <= Math.max(from, x); i++) a[i] = h; lastX = x; begin(); };
  return {
    down: paint, drag: paint, up: () => { lastX = -1; },
    draw(t, dt) { if (!L.m.down) { if (S.done) { hold += dt; if (hold > 4 && L.auto) mix(); } else { acc = Math.min(8, acc + dt * n * 7 / 13); while (acc > 1) { if (it.next().done) break; acc--; } } }
      const e = 1 - Math.exp(-dt * 18); for (let x = 0; x < n; x++) { v[x] += (a[x] - v[x]) * e; const h = Math.max(1, Math.round(v[x] * top)), on = x >= S.lo && x < S.hi, at = x === S.k; for (let y = 0; y < h; y++) L.put(x, top - 1 - y, DIGITS[(x * 7 + y * 3) % 10], at ? 1 : S.done ? .6 + .3 * (y === h - 1) : on ? .66 : .24 + .08 * (y === h - 1), y === h - 1 || on || at || S.done ? 1 : .8, on || S.done || at ? 1 : .62);
        if ((x / S.w | 0) % 2 === 0 || S.done) L.put(x, H - 2, '=', S.done ? 1 : .67, 0, .9); else L.put(x, H - 2, '-', .2, 0, .8); } },
    controls: [{ k: 'btn', label: 'Karıştır', run: mix }],
    read: () => [['Karşılaştırma', int(c)], ['n log₂ n', int(n * Math.log2(n))], ['Her çift denenseydi', int(n * (n - 1) / 2)]],
  };
} };

/* ── Hash tablosu ── */
export const hash = { id: 'hash', name: 'Hash tablosu', tip: 'Bir kelime yaz. Hash işlevi hangi kovaya düşeceğini söyler, aynı kovaya düşenler zincir olur. Silmek için kelimeye tıkla.', make(L) {
  const { W, H } = L; let m = 11, list = [], last = null, acc = 0, hot = null; const POOL = 'yığın kuyruk ağaç graf düğüm kenar döngü liste sözlük küme dizi bellek adres bit işaretçi arama sıra kök yaprak yol'.split(' '); let next = 0;
  const code = (w) => { let x = 0; for (const ch of w) x = (Math.imul(x, 31) + ch.codePointAt(0)) >>> 0; return x; };
  const place = () => { const len = new Array(m).fill(6), gap = (H - 1) / m; for (const o of list) { o.b = o.h % m; o.first = len[o.b] === 6; o.tx = len[o.b]; o.ty = Math.floor(o.b * gap + gap / 2); len[o.b] += o.w.length + 3; } return len; };
  const add = (w) => { w = w.trim().toLocaleLowerCase('tr').slice(0, 14); if (!w || list.some((o) => o.w === w)) return; const o = { w, h: code(w), x: W - w.length - 1, y: -2 }; list.push(o); last = o; while (Math.max(...place()) > W || list.length > 40) list.shift(); place(); };
  for (let i = 0; i < 9; i++) add(POOL[next++]); for (const o of list) { o.x = o.tx; o.y = o.ty; }
  const find = () => list.find((o) => Math.abs(L.m.y - .5 - o.ty) < 1 && L.m.x >= o.tx && L.m.x < o.tx + o.w.length);
  return {
    down() { const o = find(); if (o) { list.splice(list.indexOf(o), 1); place(); } },
    draw(t, dt) { if (L.auto) { acc += dt; if (acc > 2.4) { acc = 0; if (list.length > 16) list.shift(); add(POOL[next++ % POOL.length]); } } const gap = (H - 1) / m, e = 1 - Math.exp(-dt * 7); hot = L.near ? find() : null;
      for (let b = 0; b < m; b++) { const y = Math.floor(b * gap + gap / 2), lit = last?.b === b; L.text(0, y, `[${String(b).padStart(2)}]`, lit ? 1 : .3, 0, 1); for (let x = 6; x < W; x++) if (x % 3 === 0) L.put(x, y, '·', .1, 0, .5); }
      for (const o of list) { o.x += (o.tx - o.x) * e; o.y += (o.ty - o.y) * e; if (!o.first) L.text(o.x - 2, o.y, '→', .9); L.text(o.x, o.y, o.w, o === hot ? 1 : o === last ? .95 : o.first ? .67 : .42, 1); } },
    controls: [{ k: 'text', label: 'Kelime', placeholder: 'kelime yaz, Enter', run: add }, { k: 'range', label: 'Kova sayısı', min: 3, max: 17, step: 1, get: () => m, set: (v) => { m = v; place(); } }, { k: 'btn', label: 'Boşalt', run: () => { list = []; last = null; } }],
    read: () => { const c = new Array(m).fill(0); for (const o of list) c[o.b]++; return [[last ? `h(${last.w}) mod ${m}` : 'Son kova', last ? last.b : 'yok'], ['Yük oranı', tr(list.length / m)], ['En uzun zincir', Math.max(0, ...c)]]; },
  };
} };

/* ── BFS ve DFS ── */
export const search = { id: 'search', name: 'Arama dalgası', tip: 'Fareni gezdir, başlangıçtan oraya giden yol çizilir. Basılı tutup duvar ör ya da sil.', make(L) {
  const { W, H } = L, N = W * H, wall = new Uint8Array(N), par = new Int32Array(N), ord = new Int32Array(N), depth = new Int32Array(N); let mode = 'bfs', s = 0, wave = 0, seen = 0, ink = 0, seed = 3, path = 0, tx = W * .8, ty = H * .4, dirty = false;
  function maze() { const r = rng(seed += 7); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) wall[y * W + x] = noise(x * .17 + seed, y * .24) > .64 || r() < .1 ? 1 : 0; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) wall[(H >> 1) * W + j * W + 4 + i] = 0; run(); if (seen < N * .45) maze(); }
  function run() { s = (H >> 1) * W + 4; wall[s] = 0; par.fill(-1); ord.fill(-1); depth.fill(0); seen = 0; wave = 0; const q = [s], mark = new Uint8Array(N); let qi = 0; if (mode === 'bfs') mark[s] = 1;
    while (mode === 'bfs' ? qi < q.length : q.length) { const c = mode === 'bfs' ? q[qi++] : q.pop(); if (mode === 'dfs') { if (mark[c]) continue; mark[c] = 1; } ord[c] = mode === 'bfs' ? depth[c] : seen; seen++; const x = c % W, y = c / W | 0; for (const [i, j] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const a = x + i, b = y + j, k = b * W + a; if (a < 0 || b < 0 || a >= W || b >= H || wall[k] || mark[k]) continue; if (mode === 'bfs') mark[k] = 1; par[k] = c; depth[k] = depth[c] + 1; q.push(k); } } }
  const free = (x, y) => { x = clamp(Math.floor(x), 0, W - 1); y = clamp(Math.floor(y), 0, H - 1); for (let d = 0; d < 7; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H && ord[b * W + a] >= 0) return b * W + a; } return s; };
  const paint = () => { const x = Math.floor(L.m.x), y = Math.floor(L.m.y); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H) wall[b * W + a] = ink; } dirty = true; };
  maze();
  return {
    down() { ink = wall[clamp(Math.floor(L.m.y), 0, H - 1) * W + clamp(Math.floor(L.m.x), 0, W - 1)] ? 0 : 1; paint(); }, drag: paint,
    draw(t, dt) { if (dirty) { dirty = false; const w = wave; run(); wave = w; } const far = mode === 'bfs' ? (W + H) * 1.1 : seen; wave += dt * far / (mode === 'bfs' ? 4.5 : 9); if (L.auto && wave > far * 1.5) wave = 0;
      if (L.near && !L.m.down) { tx = L.m.x; ty = L.m.y; } else if (L.auto) { tx = W * (.55 + .42 * Math.sin(t * .31)); ty = H * (.5 + .46 * Math.sin(t * .47 + 1)); } const P = new Set(); let c = free(tx, ty); const goal = c; path = depth[c]; for (let i = 0; i < N && c >= 0; i++) { P.add(c); c = par[c]; }
      for (let i = 0; i < N; i++) { const x = i % W, y = i / W | 0; if (wall[i]) { L.put(x, y, '#', .05, .95, .62); continue; } const o = ord[i]; if (o < 0) continue; const age = wave - o, band = mode === 'bfs' ? 5 : 60; if (P.has(i) && age > 0) { L.put(x, y, i === goal ? '@' : DIGITS[depth[i] % 10], i === goal ? 1 : .96, 1, 1); continue; } if (age < 0) { if (L.g.noise[i] > .9) L.put(x, y, '·', .1, 0, .5); continue; } const f = clamp(1 - age / band); L.put(x, y, DIGITS[depth[i] % 10], .30 + .4 * f, f > .04 ? clamp(f * 1.6) : 0, .34 + .66 * f); }
      L.put(4, H >> 1, 'S', 1, 1, 1); },
    controls: [{ k: 'seg', label: 'Yöntem', options: [['bfs', 'BFS, kuyruk'], ['dfs', 'DFS, yığın']], get: () => mode, set: (v) => { mode = v; run(); } }, { k: 'btn', label: 'Yeni labirent', run: maze }],
    read: () => [['Yol', `${int(path)} adım`], ['Ulaşılan düğüm', int(seen)], ['En kısa yol mu', mode === 'bfs' ? 'evet' : 'garantisi yok']],
  };
} };

/* ── Kayan noktalı sayı ── */
export const float = { id: 'float', name: '32 bit', tip: 'Her kutu tek bir bit. Tıklayıp çevir ya da bir sayı yaz; bilgisayarın gerçekte neyi sakladığını gör.', make(L) {
  const { W, H } = L, buf = new DataView(new ArrayBuffer(4)); let bits = 0, acc = 0, demo = 0, hover = -1; const load = (v) => { buf.setFloat32(0, v); bits = buf.getUint32(0); }, val = () => { buf.setUint32(0, bits >>> 0); return buf.getFloat32(0); };
  load(.1); const bw = Math.floor(W / 12), x0 = Math.floor((W - bw * 12) / 2), rh = Math.floor((H - 2) / 3), th = Math.max(3, rh - 3), LIT = new Float32Array(32);
  // satırlar: işaret + üs, kesrin ilk 12'si, kesrin son 11'i
  const pos = (i) => { const r = i < 9 ? 0 : i < 21 ? 1 : 2, c = r === 0 ? i : r === 1 ? i - 9 : i - 21; return [x0 + c * bw + (i > 0 && i < 9 ? 1 : 0), 2 + r * rh]; };
  const find = () => { for (let i = 0; i < 32; i++) { const [x, y] = pos(i); if (L.m.x >= x && L.m.x < x + bw - 1 && L.m.y >= y && L.m.y < y + th) return i; } return -1; };
  const weight = (i) => i < 0 ? '' : i === 0 ? 'işaret' : i < 9 ? `üsse ${2 ** (8 - i)} ekler` : `kesre 2^−${i - 8} ekler`; const exact = (v) => !Number.isFinite(v) ? (Number.isNaN(v) ? 'sayı değil' : v > 0 ? 'sonsuz' : 'eksi sonsuz') : (Math.abs(v) >= 1e21 || (v && Math.abs(v) < 1e-12) ? v.toPrecision(12) : v.toFixed(60).replace(/0+$/, '').replace(/\.$/, '')).replace('.', ',').replace('-', '−');
  return {
    down() { const i = find(); if (i >= 0) bits = (bits ^ (1 << (31 - i))) >>> 0; },
    draw(t, dt) { if (L.auto) { acc += dt; if (acc > 6) { acc = 0; load([.1, 1 / 3, 16777216, 3.14159265, -2, .5, .3][++demo % 7]); } } hover = L.near ? find() : -1; const exp = (bits >>> 23) & 255;
      L.text(pos(0)[0], 0, 'işaret', .4); L.text(pos(1)[0], 0, `üs ${exp} − 127 = ${exp - 127}`.replace('-', '−'), .4); L.text(pos(9)[0], rh, 'kesir', .4);
      for (let i = 0; i < 32; i++) { const on = bits >>> (31 - i) & 1, [x, y] = pos(i); LIT[i] += (on - LIT[i]) * (1 - Math.exp(-dt * 13)); const k = LIT[i]; for (let b = 0; b < th; b++) for (let a = 0; a < bw - 1; a++) { const mid = a === (bw - 1 >> 1) && b === th >> 1, d = Math.hypot(a - (bw - 2) / 2, (b - (th - 1) / 2) * 1.3) / bw; L.put(x + a, y + b, on ? '1' : '0', i === hover ? 1 : lerp(mid ? .9 : .06, .76 - d * .22, k), i === hover ? Math.max(.95, k) : lerp(mid ? 0 : .55, 1, k), lerp(.5, 1, k)); } } },
    controls: [{ k: 'text', label: 'Sayı', placeholder: '0,1', run: (v) => { const x = Number(v.replace(',', '.')); if (v.trim() && !Number.isNaN(x)) load(x); } }, { k: 'btn', label: '0,1', run: () => load(.1) }, { k: 'btn', label: '1/3', run: () => load(1 / 3) }, { k: 'btn', label: '16.777.217', run: () => load(16777217) }],
    read: () => [['Saklanan sayı', exact(val()), 'wide'], hover >= 0 ? ['Bu bit', weight(hover)] : ['Yazılan', Number.isFinite(val()) ? String(+val().toPrecision(7)).replace('.', ',').replace('-', '−') : Number.isNaN(val()) ? 'NaN' : 'inf']],
  };
} };

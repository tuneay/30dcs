import * as C from './core.js';
import { btn, h } from './dom.js';
import { noise } from './scenes/kit.js';

// Overclock: otuz günde bilgisayar biliminde ileri bir noktaya.
// Yazdığı her sayı kayıtlardan gelir; yanan her sütun gerçekten çalışılmış bir gündür.
const ghz = (v) => `${v.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} GHz`;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const TURN = 5200;

// Bandın zemini: küçük karelerden bir işlemci saat sinyali. x sütun, v dikey konum (0 üst, 1 alt), t saniye.
const line = (v, at, soft = .16) => Math.max(0, 1 - Math.abs(v - at) / soft);
const SIGNALS = [
  (x, v, t) => { const k = (x * .035 - t * .55) % 1, f = k < 0 ? k + 1 : k, up = f < .5; return Math.min(f, Math.abs(f - .5)) < .02 ? .85 : line(v, up ? .2 : .8); },        // kare dalga
  (x, v, t) => line(v, .5 + .36 * Math.sin(x * .11 - t * 2.1) * Math.sin(x * .017 + t * .5), .24),                                              // salınım
  (x, v, t) => Math.max(0, noise(x * .09 - t * 1.5, v * 3 + t * .25) - .48) * 2.4,                                                            // ısı
  (x, v, t) => { const k = ((x * .012 - t * .34 + v * .06) % 1 + 1) % 1; return k > .62 ? Math.pow((k - .62) / .38, 2.4) : 0; },                // süpürme
  (x, v, t) => { const s = noise(x * 1.7, 5) * 9, f = (v * .7 - t * (.5 + s * .06) + s) % 1; return (f < 0 ? f + 1 : f) > .82 ? .85 : 0; },     // akan bitler
];

export class Band {
  constructor(el, app) {
    this.el = el; this.app = app; this.turn = 0; this.sig = 0; this.mix = 1;
    this.canvas = h('canvas', { 'aria-hidden': 'true' });
    this.cells = Array.from({ length: C.SPRINT }, () => h('i'));
    this.ticker = h('div.ticker', { 'aria-live': 'off' }); this.cta = h('button.ignite', { type: 'button', onclick: () => this.press() });
    this.over = h('button.over', { type: 'button', 'aria-expanded': 'false', 'data-tip': 'Overclock turun', onclick: () => this.open() }, h('span.brand', null, 'Overclock'), h('div.days', { 'aria-hidden': 'true' }, this.cells));
    el.append(this.canvas, this.over, this.ticker, this.cta); this.draw();
    setInterval(() => { if (!this.awake || this.el.matches(':hover')) return; this.turn++; this.say(); if (!still.matches) { this.old = this.sig; this.sig = (this.sig + 1) % SIGNALS.length; this.mix = 0; } }, TURN);
    let last = 0; const loop = (n) => { requestAnimationFrame(loop); if (n - last < (still.matches ? 2000 : 1000 / 30) - 3 || !this.awake) return; const dt = Math.min(.1, (n - last) / 1000); last = n; this.paint(still.matches ? 1 : n / 1000, dt); };
    requestAnimationFrame(loop);
  }
  get awake() { return !document.hidden && !document.body.hasAttribute('data-quiet'); }
  get now() { const d = this.app.data(); return C.sprint(d.sessions, d.prefs.sprint, Date.now(), this.app.live()); }

  paint(t, dt) {
    const c = this.canvas, dpr = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, hh = c.clientHeight, x = this.ctx ??= c.getContext('2d');
    if (!w) return; if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, hh);
    this.mix = Math.min(1, this.mix + dt / 1.1); const m = this.mix * this.mix * (3 - 2 * this.mix), A = SIGNALS[this.old ?? 0], B = SIGNALS[this.sig], S = 8, rows = Math.round(hh / S), cols = Math.ceil(w / S), fast = this.app.phase() === 'run' ? 1.5 : 1, edge = this.over.lastElementChild.getBoundingClientRect().right / S; this.clock = (this.clock ?? 0) + dt * fast;
    const k = still.matches ? 1 : this.clock;
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      // yeni sinyal soldan sağa devralır
      const g = Math.max(0, Math.min(1, m * 1.5 - i / cols * .5)), v = (r + .5) / rows, a = (g < 1 ? A(i, v, k) * (1 - g) : 0) + (g > 0 ? B(i, v, k) * g : 0);
      if (a < .03) continue; x.globalAlpha = Math.min(1, a) * (i < edge ? .26 : .62); // gösterge okunur kalsın
      x.fillStyle = a > .8 ? '#f0ff9c' : '#b4d814'; x.beginPath(); x.roundRect(i * S + .5, r * S + .5, S - 1, S - 1, 2); x.fill();
    }
    x.globalAlpha = 1;
  }

  messages(s) {
    const up = s.next ? `Üst kademeye ${C.span(Math.max(60, s.next))}` : 'Bugün en üst kademe', left = C.SPRINT - s.day;
    if (s.state === 'before') return [s.day === 0 ? 'Yarın başlıyor' : `${1 - s.day} gün sonra başlıyor`, '30 gün, 30 sütun'];
    if (s.state === 'after') return ['30 gün bitti', `${s.lit} gün yandı`, `Ortalama hızın ${ghz(s.ghz)}`];
    const day = `${s.day}. gün`, rest = left ? `${left} gün kaldı` : 'Son gün';
    const n = this.app.blocks(), blocks = n === 4 ? 'Günün dört bloğu bitti' : n ? `Bugün ${n} / 4 blok bitti` : '';
    if (this.app.phase() === 'run') return [`${day} yanıyor`, blocks, up, rest].filter(Boolean);
    return [day, blocks, s.today < 60 ? 'Bugün henüz yanmadı' : up, s.streak > 1 && `${s.streak} gün üst üste`, s.ghz >= .05 && `Hızın ${ghz(s.ghz)}`, rest].filter(Boolean);
  }
  say(now = false) {
    const list = this.messages(this.s), t = list[this.turn % list.length], old = this.ticker.lastElementChild;
    if (old?.textContent === t) return; const el = h('span', null, t);
    if (now || still.matches || document.hidden || !old) { this.ticker.replaceChildren(el); return; }
    for (const o of this.ticker.children) o.animate([{}, { transform: 'translateY(-20px) scale(.94)', opacity: 0, filter: 'blur(5px)' }], { duration: 340, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).finished.then(() => o.remove(), () => o.remove());
    this.ticker.append(el); el.animate([{ transform: 'translateY(20px) scale(.94)', opacity: 0, filter: 'blur(5px)' }, {}], { duration: 620, delay: 70, easing: 'cubic-bezier(.2,1.2,.3,1)', fill: 'backwards' });
  }
  draw() {
    const s = this.s = this.now, phase = this.app.phase();
    this.cells.forEach((c, i) => { c.className = s.state === 'on' && i === s.day - 1 ? 'today' : i < s.day - 1 ? 'gone' : ''; c.style.setProperty('--h', C.level(s.sec[i]) / 7); });
    const cta = s.state === 'after' ? 'Yeni tur' : s.state === 'on' && s.today < 60 ? 'Bugünü yak' : ''; this.cta.textContent = cta; this.cta.style.display = cta && phase === 'setup' ? '' : 'none';
    if (this.phase !== phase) { this.turn = 0; } this.phase = phase; const list = this.messages(s); if (!list.includes(this.ticker.lastElementChild?.textContent)) this.say();
    this.over.setAttribute('aria-label', `Overclock, 30 günlük tur. ${list.join('. ')}`);
  }
  press() { if (this.s.state !== 'after') return this.app.light(); this.app.data().prefs.sprint = C.toISO(Date.now()); this.app.save(); this.draw(); }
  open() {
    this.app.openPop(this.over, () => {
      const s = this.now, fact = (l, v, t) => h('div', { 'data-tip': t }, h('small', null, l), h('strong', null, v)), p = this.app.data().prefs;
      const date = h('input.field', { id: 'sprintStart', type: 'date', value: p.sprint, onchange: () => { if (C.fromISO(date.value)) { p.sprint = date.value; this.app.save(); this.draw(); } } });
      return h('div.sprint', null, h('h2', null, '30 günde bilgisayar biliminde çok ileri bir noktaya'),
        h('p', null, 'Her gün bir sütun. O gün ne kadar uzun çalışırsan sütun o kadar dolar; dört saatte tamamı yanar.'),
        h('div.facts', null, fact('Yanan gün', `${s.lit} / ${C.SPRINT}`), fact('Üst üste', `${s.streak} gün`), fact('Saat hızın', ghz(s.ghz), `1 GHz, günde ortalama 1 saat çalışma demek.\nTurun toplamı ${C.span(s.sum)}.`)),
        h('div.form', { style: { padding: 0 } }, h('label', null, 'Turun ilk günü', date)),
        h('div.ends', null, h('span.gap'), btn('strong.small', 'Tamam', { onclick: () => this.app.closePop() })));
    }, { cls: '.sprint-pop', gap: 8 });
  }
}

import { DAYS, STAGES, key } from './plan.js';
// Programın tamamı bir sinir ağı: 30 katman, her katmanda günün dört bloğu. Biten blok yanar, sinyal ancak yanan nöronlardan geçer.
const LIME = '#d4f53a', ROWS = ['Matematik', 'Kod', 'Problem', 'Test'], GATE = new Set([14, 21, 30]), still = matchMedia('(prefers-reduced-motion: reduce)');
export class Net {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); this.sig = []; this.pops = []; this.acc = 0; this.s = null; this.sel = 1; this.hover = null; this.back = document.createElement('canvas'); }
  set(s) { if (this.s) for (const k in s.done) if (!this.s.done[k]) this.pops.push({ k, t: 0 }); this.s = s; this.dirty = true; }
  layout() {
    const w = this.c.clientWidth, H = this.c.clientHeight, d = Math.min(devicePixelRatio || 1, 3); if (!w || !H) return false;
    if (w !== this.w || H !== this.h || d !== this.d) { Object.assign(this, { w, h: H, d, dirty: true }); for (const c of [this.c, this.back]) { c.width = Math.round(w * d); c.height = Math.round(H * d); } const tight = w < 900, gap = tight ? 10 : 30; this.left = tight ? 20 : 126; this.gap = gap; this.cw = (w - this.left - (tight ? 20 : 40) - gap * 2) / 30; this.u = Math.max(8, Math.min(19, this.cw * .44, (H - 50) / 6.4)); this.top = 12; this.dy = (H - 52 - 24) / 3; }
    return true;
  }
  X(day) { return this.left + (day - .5) * this.cw + (day > 14 ? this.gap : 0) + (day > 21 ? this.gap : 0); }
  Y(i) { return this.top + this.u / 2 + i * (this.dy - 2); }
  at(px, py) { let day = 0; for (let d = 1; d <= 30; d++) if (Math.abs(px - this.X(d)) <= this.cw / 2 + .5) day = d; const i = Math.round((py - this.top - this.u / 2) / (this.dy - 2)); return day ? { day, i: i >= 0 && i < 4 && Math.abs(py - this.Y(i)) < this.u ? i : -1 } : null; }
  lit(day, i) { return !!this.s.done[key(day, i)]; }
  base() { // durağan bağlar ayrı bir yüzeyde durur, her karede yeniden çizilmez
    const x = this.back.getContext('2d'); x.setTransform(this.d, 0, 0, this.d, 0, 0); x.clearRect(0, 0, this.w, this.h); x.lineWidth = 1;
    for (let d = 1; d < 30; d++) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const A = this.lit(d, a), B = this.lit(d + 1, b); x.strokeStyle = A && B ? 'rgba(212,245,58,.26)' : A ? 'rgba(212,245,58,.12)' : 'rgba(255,255,255,.045)'; x.beginPath(); x.moveTo(this.X(d) + this.u / 2, this.Y(a)); x.lineTo(this.X(d + 1) - this.u / 2, this.Y(b)); x.stroke(); }
    this.dirty = false;
  }
  draw(t, dt) {
    if (!this.s || !this.layout()) return; if (this.dirty) this.base(); const { x, d, u, s } = this, run = s.phase === 'run' && s.active?.since != null, tile = (cx, cy, z) => { x.beginPath(); x.roundRect(cx - z / 2, cy - z / 2, z, z, z * .3); };
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, this.w, this.h);
    const wash = (day, a) => { x.fillStyle = `rgba(255,255,255,${a})`; x.beginPath(); x.roundRect(this.X(day) - this.cw / 2 + 1, 0, this.cw - 2, this.h - 24, 8); x.fill(); }; wash(this.sel, .075); if (this.hover && this.hover.day !== this.sel) wash(this.hover.day, .04);
    x.drawImage(this.back, 0, 0, this.w, this.h);
    // sinyaller girişten yola çıkar, yanmayan ilk nöronda söner
    if (!still.matches) { this.acc += dt * (run ? 15 : 7); while (this.acc > 1) { this.acc--; if (this.sig.length < 90) { const a = Math.random() * 4 | 0; this.sig.push({ d: 0, a, b: a, p: 0 }); } }
      const go = dt * (run ? 2.9 : 1.7); this.sig = this.sig.filter((q) => { q.p += go * (q.end ? 2.2 : 1); if (q.p < 1) return true; if (q.end) return false; q.d++; q.a = q.b; q.p = 0; if (q.d > 29 || !this.lit(q.d, q.a)) { q.end = true; return true; } const open = [0, 1, 2, 3].filter((i) => this.lit(q.d + 1, i)); q.b = open.length && Math.random() < .8 ? open[Math.random() * open.length | 0] : Math.random() * 4 | 0; return true; });
      for (const q of this.sig) { if (q.end) { x.strokeStyle = `rgba(212,245,58,${.5 * (1 - q.p)})`; x.lineWidth = 1.2; tile(this.X(q.d), this.Y(q.a), u + q.p * 9); x.stroke(); continue; } const x0 = q.d ? this.X(q.d) + u / 2 : this.X(1) - Math.min(40, this.left * .32), x1 = this.X(q.d + 1) - u / 2, y0 = this.Y(q.a), y1 = this.Y(q.b), e = q.p, f = Math.max(0, e - .3); x.strokeStyle = 'rgba(226,255,110,.85)'; x.lineWidth = 1.7; x.lineCap = 'round'; x.beginPath(); x.moveTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); x.lineTo(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); x.stroke(); } }
    for (let day = 1; day <= 30; day++) for (let i = 0; i < 4; i++) {
      const k = key(day, i), on = this.lit(day, i), cx = this.X(day), cy = this.Y(i), act = s.activeBlock === k, hov = this.hover?.day === day && this.hover.i === i, live = act ? s.liveSec() : 0, part = on ? 1 : Math.min(.94, ((s.spent[k] ?? 0) + live) / 60 / DAYS[day - 1].blocks[i].min);
      const pop = this.pops.find((p) => p.k === k), z = u * (1 + (pop ? .5 * Math.sin(Math.min(1, pop.t / .5) * Math.PI) : 0) + (hov ? .14 : 0));
      x.fillStyle = on ? LIME : day === s.today ? '#4b4b47' : '#2a2a2a'; tile(cx, cy, z); x.fill(); if (!on && part > .01) { x.save(); tile(cx, cy, z); x.clip(); x.fillStyle = 'rgba(212,245,58,.72)'; x.fillRect(cx - z, cy + z / 2 - z * part, z * 2, z); x.restore(); }
      if (GATE.has(day) && i === 3) { x.strokeStyle = on ? LIME : 'rgba(243,241,237,.5)'; x.lineWidth = 1.3; tile(cx, cy, z + 7); x.stroke(); }
      if (act) { const q = run ? .5 + .5 * Math.sin(t * 3.4) : .3; x.strokeStyle = `rgba(243,241,237,${.45 + .55 * q})`; x.lineWidth = 1.6; tile(cx, cy, z + 6 + q * 2); x.stroke(); }
      if (pop) { const q = pop.t / 1.1; x.strokeStyle = `rgba(212,245,58,${Math.max(0, 1 - q)})`; x.lineWidth = 2; tile(cx, cy, u + q * 74); x.stroke(); }
    }
    for (const p of this.pops) p.t += dt; this.pops = this.pops.filter((p) => p.t < 1.1);
    const y = this.h - 31; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; for (let day = 1; day <= 30; day++) { if (this.cw < 24 && day % 5 && day !== 1 && day !== s.today) continue; const now = day === s.today; x.font = `${now ? 700 : 400} 12px "Instrument Sans", sans-serif`; x.fillStyle = now ? '#f3f1ed' : '#9d9a94'; x.fillText(day, this.X(day), y); }
    x.textAlign = 'left'; x.font = '500 12.5px "Instrument Sans", sans-serif'; if (this.w >= 900) { x.fillStyle = '#9d9a94'; ROWS.forEach((r, i) => x.fillText(r, 40, this.Y(i) + 4)); }
    [[1, 14], [15, 21], [22, 30]].forEach(([a, b], i) => { const x0 = this.X(a) - u / 2, x1 = this.X(b) + u / 2; x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(x0, this.h - 22, x1 - x0, 1); x.fillStyle = s.today >= a && s.today <= b ? '#cfccc6' : '#9d9a94'; x.fillText(STAGES[i], x0, this.h - 5); });
  }
}

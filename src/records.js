import * as C from './core.js';
import { icon } from './icons.js';
import { btn, enter, h, iconBtn, leave } from './dom.js';
import { SPRING } from './digits.js';

const KINDS = [['week', 'Hafta'], ['month', 'Ay'], ['year', 'Yıl']];
const PREV = { week: 'Önceki hafta', month: 'Önceki ay', year: 'Önceki yıl' };
const fmt = (t, o) => new Date(t).toLocaleDateString('tr-TR', o);

export class Records {
  constructor(app) {
    this.app = app; this.kind = 'week'; this.anchor = Date.now(); this.day = null; this.open = new Set(); this.more = 120;
    this.left = h('section.left', { 'aria-label': 'Toplamlar' }); this.right = h('section.right', { 'aria-label': 'Çalışmalar' });
    this.el = h('div.records', { role: 'dialog', 'aria-label': 'Kayıtlar' }, this.left, this.right);
    document.getElementById('layer').append(enter(this.el, {}, 260));
    enter(this.left, { transform: 'translateY(14px)' }, 420, 40); enter(this.right, { transform: 'translateY(14px)' }, 420, 90);
    this.draw(true);
  }
  close() { this.tip?.remove(); leave(this.el, { opacity: 0 }, 180); }
  title(kind = this.kind, a = this.anchor) {
    const now = Date.now();
    if (kind === 'year') return String(new Date(a).getFullYear());
    if (kind === 'month') return fmt(a, { month: 'long', year: 'numeric' });
    const w = C.weekStart(a); if (w === C.weekStart(now)) return 'Bu hafta'; if (w === C.shift('week', now, -1)) return 'Geçen hafta';
    const e = C.addDays(w, 6), same = new Date(w).getMonth() === new Date(e).getMonth(); return `${fmt(w, same ? { day: 'numeric' } : { day: 'numeric', month: 'long' })}–${fmt(e, { day: 'numeric', month: 'long' })}`;
  }
  draw(fresh) {
    const { app } = this, all = app.data().sessions;
    this.tip?.remove();
    if (!all.length) { this.left.replaceChildren(h('div.empty', null, h('h2', null, 'Henüz kayıt yok'), h('p', null, 'İlk çalışman bitince günlerin, konuların ve toplam süren burada durur.'), btn('strong', 'Çalışmaya başla', { onclick: app.start }))); this.right.replaceChildren(); return; }
    const bk = C.buckets(this.kind, this.anchor), from = bk[0][0], to = bk[bk.length - 1][1], list = C.between(all, from, to), sum = C.total(list);
    const pa = C.shift(this.kind, this.anchor, -1), pb = C.buckets(this.kind, pa), prev = C.total(C.between(all, pb[0][0], pb[pb.length - 1][1]));
    const m = Math.round(sum / 60), hh = Math.floor(m / 60);
    const seg = h('div.segments', { role: 'group', 'aria-label': 'Dönem' }, KINDS.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(k === this.kind), style: k === this.kind ? { background: 'rgb(255 255 255 / .13)' } : null, onclick: () => { this.kind = k; this.anchor = Date.now(); this.day = null; this.draw(true); } }, n)));
    const step = (n) => { this.anchor = C.shift(this.kind, this.anchor, n); this.day = null; this.draw(true); };
    const everything = C.total(all);
    this.left.replaceChildren(
      h('div.top', null, seg, h('span.grow'), iconBtn('left', PREV[this.kind], { onclick: () => step(-1), disabled: from <= all[0].start }), h('b', { style: { 'font-weight': 500 } }, this.title()), iconBtn('right', 'Sonraki', { onclick: () => step(1), disabled: to > Date.now() })),
      h('div.big', null, hh ? [String(hh), h('small', null, 'sa')] : null, hh && !(m % 60) ? null : [String(m % 60), h('small', null, 'dk')]),
      h('p.than', null, `${prev ? `${PREV[this.kind]} ${C.span(prev)}, ` : ''}bugüne kadar toplam ${C.span(everything)}`),
      this.chart(bk, list, fresh), this.shares(list, sum));
    this.list(list, from, to);
  }
  chart(bk, list, fresh) {
    const now = Date.now(), sums = bk.map(([a, b]) => C.total(C.between(list, a, b))), max = Math.max(...sums, 1800) / 3600;
    const st = [.25, .5, 1, 2, 3, 4, 5, 10, 20, 25, 50, 100].find((s) => max / s <= 4) ?? 200, top = Math.ceil(max / st) * st, lines = [];
    for (let v = 0; v <= top + 1e-6; v += st) lines.push(h(`div.gl${v ? '' : '.base'}`, { style: { bottom: `${v / top * 100}%` } }, h('span', null, v ? (st < 1 ? `${Math.round(v * 60)} dk` : `${v} sa`) : '0')));
    const order = C.bySubject(list).map((x) => x.id);
    const cols = bk.map(([a, b], i) => {
      const part = C.bySubject(C.between(list, a, b)).sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id)), d = new Date(a), on = now >= a && now < b;
      const name = this.kind === 'week' ? fmt(a, { weekday: 'short' }) : this.kind === 'month' ? ((d.getDate() - 1) % 5 === 0 && d.getDate() < 31 ? String(d.getDate()) : '') : fmt(a, { month: 'short' });
      const label = this.kind === 'year' ? fmt(a, { month: 'long' }) : C.dayName(a);
      const stack = h('div.stack', { style: { height: `${sums[i] / 3600 / top * 100}%` } }, part.map((p) => h('i', { style: { '--k': this.app.subject(p.id).color, flex: `${p.worked} 0 0` } })));
      if (fresh && sums[i] && !matchMedia('(prefers-reduced-motion: reduce)').matches) stack.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 620, delay: 60 + i * Math.min(28, 400 / bk.length), easing: SPRING, fill: 'backwards' });
      const show = (e) => this.hover(e.currentTarget, label, sums[i], part), hide = () => this.tip?.remove();
      return h(`button.col${on ? '.today' : ''}`, { type: 'button', 'aria-label': `${label}, ${C.span(sums[i])}`, 'aria-pressed': String(this.day === a), onpointerenter: show, onfocus: show, onpointerleave: hide, onblur: hide, onclick: () => { hide(); if (this.kind === 'year') { this.kind = 'month'; this.anchor = a; this.day = null; this.draw(true); } else { this.day = this.day === a ? null : a; this.draw(); } } }, stack, h('span.name', null, name));
    });
    return h('div.chart', null, h('div.plot', null, lines, cols));
  }
  hover(el, label, sum, part) {
    this.tip?.remove();
    this.tip = h('div.chart-tip', null, h('div.ttl', null, h('span', null, label), C.span(sum)), part.map((p) => { const s = this.app.subject(p.id); return h('div', null, h('i.clip', { style: { '--k': s.color } }), h('span', null, s.name), C.span(p.worked)); }));
    document.body.append(this.tip); const r = el.getBoundingClientRect(), stack = el.querySelector('.stack'), w = this.tip.offsetWidth, H = this.tip.offsetHeight;
    this.tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`; this.tip.style.top = `${Math.max(56, r.bottom - stack.offsetHeight - H - 10)}px`;
  }
  shares(list, sum) {
    const g = C.bySubject(list); if (!g.length) return h('p.hint', { style: { 'text-align': 'left', 'margin-top': '26px' } }, 'Bu dönemde çalışma yok.');
    const max = g[0].worked;
    return h('div.shares', null, g.map((x) => {
      const s = this.app.subject(x.id), on = this.open.has(x.id);
      return [h('button.share', { type: 'button', 'aria-expanded': String(on), onclick: () => { on ? this.open.delete(x.id) : this.open.add(x.id); this.draw(); } }, h('i.clip', { style: { '--k': s.color } }), h('span.n', null, s.name), h('span.meter', null, h('i', { style: { width: `${x.worked / max * 100}%`, '--k': s.color } })), h('span.t', null, C.span(x.worked)), icon('down', 15)),
        on && h('div.topics', null, x.topics.map((t) => h('div', null, h('span', null, t.name || 'Konu yazılmadı'), h('span', null, C.span(t.worked)))))];
    }));
  }
  list(list) {
    const shown = (this.day ? C.between(list, this.day, C.addDays(this.day, 1)) : list).slice().reverse(), days = new Map();
    for (const s of shown.slice(0, this.more)) { const d = C.dayStart(s.start); (days.get(d) ?? days.set(d, []).get(d)).push(s); }
    const top = this.right.scrollTop;
    this.right.replaceChildren(h('div.top', null, h('b', { style: { 'padding-left': '10px', 'font-weight': 500 } }, `${shown.length} çalışma`), h('span.grow'), this.day && btn('fill.small', 'Bütün günler', { onclick: () => { this.day = null; this.draw(); } })),
      ...[...days].flatMap(([d, l]) => [h('div.dayhead', null, h('span', null, C.dayName(d)), h('span', null, C.span(C.total(C.between(list, d, C.addDays(d, 1)))))), ...l.map((s) => this.row(s))]),
      shown.length > this.more ? btn('fill', 'Daha eskileri göster', { style: { margin: '16px 10px' }, onclick: () => { this.more += 200; this.draw(); } }) : '');
    this.right.scrollTop = top;
  }
  row(s) {
    const sub = this.app.subject(s.subjectId);
    const name = h(`div.n${s.topic ? '' : '.none'}`, null, s.topic || 'Konu yazılmadı');
    const el = h('div.rec', null, h('i.clip', { style: { '--k': sub.color } }), name, h('div.s', null, `${sub.name}, ${C.hour(s.start)}–${C.hour(s.end)}${s.done ? '' : ', erken bitti'}`), h('div.t', null, C.span(s.worked)),
      h('div.acts', null, iconBtn('pencil', 'Konuyu düzenle', { onclick: () => edit() }), iconBtn('trash', 'Kaydı sil', { onclick: () => this.app.remove(s.id) })));
    const edit = () => {
      let out = false; const done = (keep) => { if (out) return; out = true; if (keep) { s.topic = input.value.trim(); this.app.save(); this.app.refresh(); } this.draw(); };
      const input = h('input.field', { value: s.topic, maxLength: 80, 'aria-label': 'Konu', placeholder: 'Ne çalıştın?', onblur: () => done(true), onkeydown: (e) => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') { e.stopPropagation(); done(false); } } });
      name.replaceWith(input); input.focus(); input.select();
    };
    return el;
  }
}

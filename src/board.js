import './style.css'; import './board.css';
import * as C from './core.js'; import * as P from './plan.js';
import { platform } from './platform.js'; import { Cells } from './engine.js'; import { Pad } from './labs/kit.js'; import { LABS, labOf } from './labs/index.js';
import { Net } from './net.js'; import { btn, enter, h, iconBtn, leave } from './dom.js'; import { icon } from './icons.js'; import { tips } from './tip.js'; import { Digits } from './digits.js';

// İkinci ekran. Kayıtların sahibi ana penceredir; burası onun durumunu gösterir ve isteklerini ona yollar.
const body = document.body, root = document.documentElement, now = () => Date.now(), act = platform.boardAct;
let s = null, day = 0, open = 0, touched = false, lab = null, chosen = null, pad = null, moved = 0, wasOn = {};
const $ = {}, el = (k, n) => ($[k] = n);

body.dataset.board = ''; root.style.setProperty('--c', '#d4f53a'); document.title = '30Dcs+ Program';
body.replaceChildren(
  el('lab', h('canvas.labstage', { 'aria-hidden': 'true' })),
  h('header.bb', null, h('span.brand', null, 'Overclock'), h('span.what30', null, '30 günlük program'), h('span.gap'), iconBtn('full', 'Tam ekran', { onclick: platform.fullscreen }, 'F')),
  el('plan', h('section.plan', { 'aria-label': 'Günün planı' })),
  h('section.labhead', null, el('title', h('div.labtitle')), el('read', h('dl.read'))),
  el('field', h('div.labfield', { role: 'img', tabindex: '-1' })), el('ctl', h('div.ctl')),
  h('section.net', { 'aria-label': '30 günün tamamı' }, el('sum', h('p.netsum')), h('div.netbox', null, el('net', h('canvas', { 'aria-hidden': 'true' })), el('days', h('div.netdays')))),
  h('div.sr', { id: 'live', 'aria-live': 'polite' }));
tips();
const net = new Net($.net), g = new Cells($.lab); g.setColor('#d4f53a', true);

/* ── Gün ── */
const tile = (k, cls = '') => { const on = !!s.done[k], b = P.parse(k); return h(`button.mark${cls}`, { type: 'button', role: 'checkbox', 'aria-checked': String(on), 'aria-label': `${b.day}. gün ${b.kind} bitti`, 'data-tip': on ? 'Bitmedi olarak işaretle' : 'Bitti olarak işaretle', style: { '--p': on ? 1 : Math.min(.94, sec(k) / 60 / b.min) }, onclick: () => act('tick', k, !on) }, icon('check', 15)); };
const sec = (k) => (s.spent[k] ?? 0) + (s.activeBlock === k ? s.liveSec() : 0);
const rich = (lines) => lines.map((ln) => h('p', null, ln.map((x) => typeof x === 'string' ? x : h('a', { href: x[1], target: '_blank', rel: 'noopener noreferrer' }, x[0], icon('out', 13)))));
function timeOf(k) { const b = P.parse(k), w = sec(k); return w >= 60 ? `${C.span(Math.floor(w / 60) * 60)} / ${C.span(b.min * 60)}` : C.span(b.min * 60); }
function action(k) {
  const mine = s.activeBlock === k, on = s.active?.since != null;
  if (mine) return h('div.go', null, el('count', h('div.digits', { role: 'timer' })), btn('tall', on ? 'Duraklat' : 'Sürdür', { onclick: () => act('hold'), 'data-tip': 'Boşluk tuşu' }, on ? 'pause' : 'play'), btn('tall', 'Bitir', { onclick: () => act('finish') }, 'check'));
  if (s.phase === 'run') return h('div.go', null, h('p.quietnote', null, 'Sayaçta başka bir çalışma sürüyor.'));
  const m = P.minutesFor(k, s.spent[k] ?? 0, s.want); return h('div.go', null, btn(s.done[k] ? 'tall' : 'main', `${s.done[k] ? 'Yeniden çalış' : 'Başlat'}, ${m} dk`, { id: 'begin', onclick: () => act('start', k), 'data-tip': 'Sayaç öbür ekranda başlar  Boşluk' }, 'play'));
}
function drawPlan(anim) {
  const D = P.DAYS[day - 1], date = new Date(C.addDays(C.fromISO(s.start), day - 1)), n = P.doneOn(s.done, day), t = day === s.today ? 'Bugün' : date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }), worked = [0, 1, 2, 3].reduce((a, i) => a + sec(P.key(day, i)), 0), all = D.blocks.reduce((a, b) => a + b.min, 0) * 60;
  const kids = [
    h('div.daynav', null, iconBtn('left', 'Önceki gün', { disabled: day === 1, onclick: () => show(day - 1) }, '←'), h('strong', null, `${day}. gün`), iconBtn('right', 'Sonraki gün', { disabled: day === 30, onclick: () => show(day + 1) }, '→'), h('span', null, t), h('span.gap'), day !== clampDay(s.today) && btn('fill.small', 'Bugüne dön', { onclick: () => { touched = false; show(clampDay(s.today), true); } })),
    h('h1', null, D.title), h('p.lead', null, n === 4 ? 'Dört blok da bitti.' : worked >= 60 ? `${n} / 4 blok bitti, ${C.span(worked)} / ${C.span(all)}` : n ? `${n} / 4 blok bitti` : `Dört blok, ${C.span(all)}`),
    h('div.blocks', null, D.blocks.map((b, i) => { const k = P.key(day, i), on = i === open; return h(`div.blk${on ? '.open' : ''}${s.done[k] ? '.done' : ''}${s.activeBlock === k ? '.live' : ''}`, null, tile(k),
      h('button.sumrow', { type: 'button', 'aria-expanded': String(on), onclick: () => { open = i; touched = true; drawPlan(); } }, h('b', null, b.kind), h('em', null, timeOf(k)), h('span', null, b.what)),
      on && h('div.more', null, h('p.how', null, b.how), b.from && h('div.from', null, rich(b.from)), action(k))); })),
    D.stuck && h('div.from.stuck', null, h('small', null, 'Takılırsan'), h('div', null, rich(D.stuck)))];
  const box = h('div.planin', null, kids); $.plan.replaceChildren(box); if (anim) enter(box, { transform: `translateX(${anim * 18}px)` }, 320); digits = null; count();
}
const clampDay = (d) => Math.max(1, Math.min(30, d));
function show(d, auto) { d = clampDay(d); const dir = Math.sign(d - day); if (!auto) touched = true; day = d; net.sel = d; const k = s.activeBlock && P.parse(s.activeBlock).day === d ? P.parse(s.activeBlock).i : [0, 1, 2, 3].find((i) => !s.done[P.key(d, i)]) ?? 0; open = k; chosen = null; drawPlan(dir); setLab(labOf(d)); days(); }
let digits = null, countTimer = 0;
function count() {
  clearTimeout(countTimer); if (!s?.active || !$.count?.isConnected) return; digits ??= new Digits($.count); const left = C.remaining(s.active, now()); digits.set(C.clock(left)); $.plan.classList.toggle('beat', s.active.since != null && Math.ceil(left / 1000) % 2 === 1);
  if (s.active.since != null && left > 0) countTimer = setTimeout(count, (left % 1000 || 1000) + 6);
}

/* ── Deney ── */
function setLab(def) { if (lab?.def === def) return; lab = { def, run: null }; $.title.replaceChildren(h('button.labname', { type: 'button', 'aria-haspopup': 'true', 'data-tip': 'Başka bir deney seç', onclick: chooseLab }, def.name, icon('down', 18)), h('p', null, def.tip)); enter($.title, { transform: 'translateY(6px)' }, 300); $.field.setAttribute('aria-label', `${def.name}. ${def.tip}`); $.ctl.replaceChildren(); $.read.replaceChildren(); lastRead = ''; }
let pop = null; const shut = () => { leave(pop); pop = null; };
function chooseLab(e) {
  if (pop) return shut(); const a = e.currentTarget.getBoundingClientRect();
  pop = h('div.popover.labs', { role: 'menu', style: { left: `${a.left - 10}px`, top: `${a.bottom + 8}px` } }, LABS.map((l) => { const d = [...Array(30).keys()].filter((i) => labOf(i + 1) === l).map((i) => i + 1); return h('button.item-row', { type: 'button', role: 'menuitemradio', 'aria-checked': String(l === lab.def), onclick: () => { shut(); chosen = l; setLab(l); } }, h('span.grow', null, l.name), h('em', null, `${d.join(', ')}. gün`)); })); body.append(enter(pop, { transform: 'translateY(-6px) scale(.985)' }, 180));
}
addEventListener('pointerdown', (e) => { if (pop && !pop.contains(e.target) && !e.target.closest('.labname')) shut(); }, true);
function region() { const r = $.field.getBoundingClientRect(), a = g.cw / g.dpr, b = g.ch / g.dpr, x = Math.ceil(r.left / a), y = Math.ceil(r.top / b); return { x, y, w: Math.max(40, Math.floor(r.right / a) - x), h: Math.max(20, Math.floor(r.bottom / b) - y) }; }
function makeLab() { pad = new Pad(g, region()); pad.auto = true; moved = 0; lab.run = lab.def.make(pad); controls(); }
function controls() {
  const draw = []; $.ctl.replaceChildren(...lab.run.controls.map((c) => {
    if (c.k === 'btn') return btn('tall', c.label, { onclick: () => { wake(); c.run(); } });
    if (c.k === 'text') { const i = h('input.field', { type: 'text', placeholder: c.placeholder, maxLength: 24, spellcheck: false, 'aria-label': c.label, onfocus: wake, oninput: wake, onkeydown: (e) => { if (e.key === 'Enter' && i.value.trim()) { c.run(i.value); i.value = ''; wake(); } } }); return h('label.c', null, h('small', null, c.label), i); }
    if (c.k === 'range') { const out = h('b'), i = h('input', { type: 'range', min: String(c.min), max: String(c.max), step: String(c.step), 'aria-label': c.label, oninput: () => { wake(); c.set(+i.value); sync(); } }), sync = () => { const v = c.get(); if (document.activeElement !== i || pad.auto) i.value = v; i.style.setProperty('--f', `${(v - c.min) / (c.max - c.min) * 100}%`); out.textContent = c.show ? c.show() : v; }; draw.push(sync); sync(); return h('label.c.range', null, h('small', null, c.label, out), i); }
    if (c.k === 'bits') { const B = c.names.map((n, i) => h('button', { type: 'button', onclick: () => { wake(); c.set(i); sync(); } }, h('small', null, n), h('b'))), sync = () => B.forEach((b, i) => { const v = c.get(i); b.lastChild.textContent = v; b.setAttribute('aria-pressed', String(!!v)); b.setAttribute('aria-label', `${c.names[i]} girdisinin cevabı ${v}`); }); draw.push(sync); sync(); return h('div.c.bits', { role: 'group', 'aria-label': c.label }, B); }
    const B = c.options.map(([v, l]) => h('button', { type: 'button', onclick: () => { wake(); c.set(v); sync(); } }, l)), sync = () => c.options.forEach(([v], i) => B[i].setAttribute('aria-pressed', String(c.get() === v))); draw.push(sync); sync(); return h('div.c.seg', { role: 'group', 'aria-label': c.label }, B);
  })); lab.sync = () => draw.forEach((f) => f());
}
let lastRead = '', readAt = 0;
function readout(t) { if (t - readAt < .12) return; readAt = t; const r = lab.run.read().filter(([, v]) => v !== ''), k = JSON.stringify(r); lab.sync(); if (k === lastRead) return; const same = $.read.children.length === r.length; lastRead = k; if (!same) $.read.replaceChildren(...r.map(() => h('div', null, h('dt'), h('dd')))); r.forEach(([a, b, c], i) => { const d = $.read.children[i]; d.className = c ? `r-${c}` : ''; d.firstChild.textContent = a; d.lastChild.textContent = b; }); }
const wake = () => { moved = now(); if (pad) pad.auto = false; calm(false); };
let calmTimer = 0; function calm(on) { clearTimeout(calmTimer); const run = s?.phase === 'run' && s.active?.since != null; body.toggleAttribute('data-calm', on && run); g.lightTo = on && run ? .45 : 1; if (!on) calmTimer = setTimeout(() => calm(true), 9000); }
const point = (e) => { const r = $.field.getBoundingClientRect(), m = pad?.m; if (!m) return; m.in = e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom; m.x = e.clientX * g.dpr / g.cw - pad.x0; m.y = e.clientY * g.dpr / g.ch - pad.y0; };
addEventListener('pointermove', (e) => { if (!e.movementX && !e.movementY) return; calm(false); if (!pad) return; const was = pad.m.in; point(e); if (pad.m.in || pad.m.down) wake(); else if (was) moved = now(); if (pad.m.down) lab.run.drag?.(); });
$.field.addEventListener('pointerdown', (e) => { if (!pad || e.button) return; document.activeElement?.blur?.(); $.field.setPointerCapture(e.pointerId); point(e); pad.m.down = true; wake(); lab.run.down?.(); });
for (const t of ['pointerup', 'pointercancel']) $.field.addEventListener(t, () => { if (!pad?.m.down) return; pad.m.down = false; lab.run.up?.(); });
root.addEventListener('pointerleave', () => { if (pad && !pad.m.down) pad.m.in = false; });

/* ── Ağ ── */
function days() { $.days.replaceChildren(...P.DAYS.map((d) => h('button', { type: 'button', 'data-d': d.n, 'aria-label': `${d.n}. gün, ${d.title}`, 'aria-current': d.n === day ? 'true' : null, onclick: () => show(d.n) }))); place(); }
function place() { if (!net.layout()) return; for (const b of $.days.children) { const d = +b.dataset.d; b.style.left = `${net.X(d) - net.cw / 2}px`; b.style.width = `${net.cw}px`; } }
$.days.addEventListener('pointermove', (e) => { const r = $.days.getBoundingClientRect(), q = net.at(e.clientX - r.left, e.clientY - r.top), b = e.target.closest('button'); net.hover = q; if (q && b) { const B = q.i >= 0 && P.DAYS[q.day - 1].blocks[q.i], t = B ? `${q.day}. gün ${B.kind}: ${B.what}` : `${q.day}. gün: ${P.DAYS[q.day - 1].title}`; if (b.dataset.tip !== t) { b.dataset.tip = t; b.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); } } });
$.days.addEventListener('pointerleave', () => { net.hover = null; });
function sums() { const n = Object.keys(s.done).filter((k) => P.parse(k)).length, left = P.DAYS.reduce((a, d) => a + d.blocks.reduce((q, b, i) => q + (s.done[P.key(d.n, i)] ? 0 : b.min), 0), 0); $.sum.replaceChildren(h('b', null, `${n} / ${P.COUNT}`), n === P.COUNT ? ' nöron yandı, ağ tamam' : n ? ` nöron yandı, ${C.span(left * 60)} kaldı` : ' nöron yandı. Bitirdiğin her blok birini yakar.'); }

/* ── Döngü ── */
let last = 0, t = 3, planAt = 0; const still = matchMedia('(prefers-reduced-motion: reduce)');
function frame(n) {
  requestAnimationFrame(frame); const hot = pad && now() - moved < 1500 && !still.matches; if (n - last < (hot ? 1000 / 60 : still.matches && now() - moved > 3000 ? 500 : 1000 / 30) - 3 || !s) return; const dt = Math.min(.1, (n - last) / 1000); last = n; t += dt;
  if (g.resize()) { lab.run = null; place(); } if (!g.cols) return; if (!lab.run) makeLab();
  if (!pad.auto && !pad.m.down && now() - moved > 14000 && !(document.activeElement?.matches('input[type=text]'))) pad.auto = true;
  g.clear(); lab.run.draw(t, dt); g.present(dt); net.draw(t, dt); readout(t);
  if (s.activeBlock && s.active.since != null && n - planAt > 20000) { planAt = n; refreshTimes(); }
}
function refreshTimes() { const r = $.plan.querySelectorAll('.blk'); r.forEach((b, i) => { const k = P.key(day, i); b.querySelector('em').textContent = timeOf(k); b.querySelector('.mark').style.setProperty('--p', s.done[k] ? 1 : Math.min(.94, sec(k) / 60 / P.parse(k).min)); }); }

platform.onBoard((v) => {
  const first = !s, old = s; s = { ...v, activeBlock: v.phase === 'run' ? v.active?.block ?? null : null, liveSec: () => v.active ? C.worked(v.active, now()) / 1000 : 0 }; net.set(s); sums();
  const fresh = Object.keys(s.done).filter((k) => !wasOn[k]); wasOn = { ...s.done };
  if (first) { day = 0; show(s.activeBlock ? P.parse(k).day : clampDay(s.today), true); calm(false); requestAnimationFrame(frame); return; }
  if (fresh.length) { const q = P.parse(fresh[0]), b = $.net.getBoundingClientRect(); g.ripple(b.left + net.X(q.day), b.top + net.Y(q.i)); document.getElementById('live').textContent = `${q.day}. gün ${q.kind} bitti`; }
  const started = s.activeBlock && s.activeBlock !== old.activeBlock, turned = s.today !== old.today; if (started) { const q = P.parse(s.activeBlock); if (q.day !== day) show(q.day, true); open = q.i; touched = false; } else if (turned && !touched) show(clampDay(s.today), true);
  else if (fresh.some((k) => k === P.key(day, open))) open = [0, 1, 2, 3].find((i) => !s.done[P.key(day, i)]) ?? open;
  const sig = (x) => JSON.stringify([x.phase, x.activeBlock, x.active?.since, x.active?.planned, x.done, x.spent, x.want, x.today, x.start]); if (started || turned || fresh.length || sig(s) !== sig(old)) { drawPlan(); calm(false); }
});
platform.onAction((a, v) => { if (a === 'full') root.classList.toggle('full', v); });
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (pop) return shut(); document.activeElement?.blur?.(); return; } if (e.target.matches?.('input') || e.ctrlKey || e.metaKey || e.altKey || !s) return;
  if (e.key === ' ' && !e.target.matches?.('button:focus-visible')) { e.preventDefault(); if (e.repeat) return; s.phase === 'run' ? act('hold') : act('start', P.key(day, open)); return; }
  if (e.key === 'ArrowLeft') show(day - 1); if (e.key === 'ArrowRight') show(day + 1); if (e.key.toLowerCase() === 'f') platform.fullscreen();
});
let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if (lab) lab.run = null; place(); }, 120); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) count(); });
root.classList.toggle('desktop', platform.desktop); root.classList.toggle('mac', platform.mac);
document.fonts.load('700 20px "Etut Mono"', '∫a').catch(() => {}).then(() => { g.stale = true; act('ready'); });
if (location.hash.includes('test')) window.__board = { get s() { return s; }, get lab() { return lab; }, get pad() { return pad; }, get day() { return day; }, show, setLab, LABS, net, g };

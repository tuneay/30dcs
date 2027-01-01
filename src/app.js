import './style.css';
import * as C from './core.js';
import { platform } from './platform.js';
import { Stage } from './stage.js';
import { SCENES, sceneOf } from './scenes/index.js';
import { Digits } from './digits.js';
import { sounds } from './sound.js';
import { icon } from './icons.js';
import { btn, enter, h, iconBtn, leave } from './dom.js';
import { Records } from './records.js';
import { logo } from './logo.js';
import { Band } from './band.js';
import * as P from './plan.js';
import { hideTip, tips } from './tip.js';

const $ = (id) => document.getElementById(id);
const body = document.body, room = $('room');
const now = () => Date.now();
let data, phase = 'setup', rest = null, last = null, stage, digits, records = null, band, tickTimer = 0;

/* ── Veri ── */
const live = () => data.subjects.filter((s) => !s.archived);
const subject = (id = data.prefs.subjectId) => data.subjects.find((s) => s.id === id) ?? { id, name: 'Silinmiş ders', color: '#9d9a94', scene: 'integral' };
const current = () => phase === 'run' ? subject(data.active.subjectId) : phase === 'done' && last ? subject(last.subjectId) : subject();
const PRESETS = [15, 25, 50, 90];
let saveTimer = 0, warned = false;
async function flush() { clearTimeout(saveTimer); saveTimer = 0; const ok = await platform.save(data); if (ok === false && !warned) { warned = true; notice('Kayıtlar diske yazılamadı. Çalışman ekranda duruyor; disk alanını denetle.'); } if (ok !== false) warned = false; }
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 150); share(); };

/* ── Bildirim, ipucu, açılır pencere ── */
function notice(text, action, run) {
  for (const old of $('notices').children) leave(old);
  const el = h('div.notice', null, h('span', null, text), action && btn('fill.small', action, { onclick: () => { run(); leave(el); } }), iconBtn('close', 'Kapat', { onclick: () => leave(el) }));
  el.lastChild.classList.add('small');
  $('notices').append(enter(el, { transform: 'translateY(8px)' }));
  let t; const arm = () => { t = setTimeout(() => leave(el), action ? 7000 : 4600); };
  el.onpointerenter = () => clearTimeout(t); el.onpointerleave = arm; arm();
}
let pop = null;
function closePop(back = false) { if (!pop) return; const p = pop; pop = null; stage.peek(null); p.anchor.setAttribute?.('aria-expanded', 'false'); leave(p.el); p.gone?.(); if (back) p.anchor.focus?.(); }
function openPop(anchor, build, { align = 'left', cls = '', gap = 8, toggle = true } = {}) {
  const same = pop?.anchor === anchor; closePop(); if (same && toggle) return null;
  const el = h(`div.popover${cls}`), fill = () => el.replaceChildren(...[(pop.build ?? build)(el)].flat(9).filter(Boolean));
  pop = { el, anchor, fill }; fill(); body.append(el); anchor.setAttribute?.('aria-expanded', 'true');
  const a = anchor.getBoundingClientRect(), w = el.offsetWidth, H = el.offsetHeight;
  let x = align === 'right' ? a.right - w : align === 'center' ? a.left + a.width / 2 - w / 2 : a.left; x = Math.max(12, Math.min(innerWidth - w - 12, x));
  const y = Math.max(44, Math.min(a.bottom + gap, innerHeight - H - 12)); el.style.left = `${x}px`; el.style.top = `${y}px`;
  enter(el, { transform: 'translateY(-6px) scale(.985)' }, 180); return pop;
}
addEventListener('pointerdown', (e) => { if (pop && !pop.el.contains(e.target) && !pop.anchor.contains(e.target)) closePop(); }, true);
tips();

/* ── 30 günlük program ──
   Seçili blok ders, konu ve süreyi birlikte getirir. Program penceresi bu durumu gösterir, isteklerini buraya yollar. */
let boardOn = false, shared = 0;
const doneMap = () => data.plan.done, today = () => C.sprint(data.sessions, data.prefs.sprint, now()).day, spentOn = (k) => P.spent(data.sessions)[k] ?? 0;
function share() { if (!boardOn || shared) return; shared = setTimeout(() => { shared = 0; if (data) platform.boardState({ phase, active: data.active, start: data.prefs.sprint, today: today(), done: { ...doneMap() }, spent: P.spent(data.sessions), want: data.prefs.want }); }, 0); }
function takeBlock(k) {
  const b = P.parse(k), p = data.prefs; if (!b) { p.block = null; p.topic = ''; p.minutes = p.want; return; }
  const id = P.subjectFor(b.day, b.i), name = C.fresh().subjects.find((s) => s.id === id)?.name, s = live().find((x) => x.id === id) ?? live().find((x) => x.name === name);
  if (s) p.subjectId = s.id; p.block = k; p.topic = P.topicFor(k); p.minutes = P.minutesFor(k, spentOn(k), p.want);
}
const pickBlock = (k) => { takeBlock(k); save(); refresh(); digits.set(face(), 1); movePresets(); text(); };
const upNext = () => P.nextBlock(doneMap(), today());
function setDone(k, on) {
  if (!P.parse(k)) return; if (on) doneMap()[k] = now(); else delete doneMap()[k]; save(); band?.draw();
  if (phase === 'setup' && on && data.prefs.block === k) pickBlock(upNext());
  if (phase === 'done' && last?.block === k) { swap($('under'), pane()); if (on) { const b = digits.el.getBoundingClientRect(); stage.g.ripple(b.left + b.width / 2, b.top + b.height / 2); } }
}
const toggleBoard = () => { closePop(); hideTip(); if (!platform.board(!boardOn)) notice('Tarayıcı yeni pencereyi engelledi. Bu sayfa için açılır pencerelere izin ver.'); };
platform.onBoardOpen((v) => { boardOn = v; if (data && stage) drawTools(); share(); });
platform.onBoardAct((a, k, on) => {
  if (!data || !digits) return; if (a === 'ready') { boardOn = true; drawTools(); return share(); } if (a === 'tick') return setDone(k, !!on);
  if (phase === 'run') { if (a === 'hold') hold(); if (a === 'finish') complete(true); return; }
  if (a === 'start' && P.parse(k)) { closePop(); rest = null; platform.progress(-1); room.classList.remove('beat'); phase = 'setup'; takeBlock(k); start(); }
});

/* ── Üst çubuk ── */
function drawTools() {
  const s = data.prefs.sound;
  $('tools').replaceChildren(...(records ? [btn('', 'Kapat', { onclick: toggleRecords, 'data-tip': 'Saate dön  Esc' }, 'close')] : [
    btn('', 'Program', { id: 'boardBtn', onclick: toggleBoard, 'aria-pressed': String(boardOn), 'data-tip': boardOn ? 'Program penceresini kapat  P' : '30 günlük programı ikinci ekranda aç  P' }, 'program'),
    btn('', 'Kayıtlar', { onclick: toggleRecords, 'data-tip': 'Ne kadar çalıştın  K' }, 'chart'),
    btn('', 'Sahne', { id: 'sceneBtn', onclick: openScenes, 'data-tip': 'Arka planı değiştir  S' }, 'scene'),
    platform.mini && iconBtn('mini', 'Küçük pencere', { onclick: goMini }, 'M'),
    iconBtn(s ? 'sound' : 'mute', s ? 'Sesi kapat' : 'Sesi aç', { onclick: () => { data.prefs.sound = !s; save(); drawTools(); if (!s) sounds.start(); } }),
    iconBtn('full', 'Tam ekran', { onclick: platform.fullscreen }, 'F'),
  ]).filter(Boolean));
}
function sceneRows(chosen, color, pick) {
  return SCENES.map((s) => h('button.item-row', { type: 'button', role: 'menuitemradio', 'aria-checked': String(s.id === chosen), onclick: () => pick(s.id), onpointerenter: () => stage.peek(s.id, color), onfocus: () => stage.peek(s.id, color), onpointerleave: () => stage.peek(null) },
    h('span.grow', { style: { 'white-space': 'normal' } }, s.name, h('small', null, s.about)), s.id === chosen && icon('check')));
}
function openScenes() {
  const s = current(), a = $('sceneBtn'); if (!a) return;
  openPop(a, () => [h('p.note', null, `${s.name} çalışırken görünecek arka plan`), sceneRows(s.scene, s.color, (id) => { s.scene = id; save(); closePop(); paint(); })], { align: 'right', cls: '.wide' });
}

/* ── Ders ve konu ── */
function openSubjects() {
  const a = document.querySelector('.pick'); if (!a) return;
  const list = () => {
    const sums = new Map(C.bySubject(data.sessions).map((x) => [x.id, x.worked]));
    return [...live().map((s) => h('div.line-row', null,
      h('button.item-row', { type: 'button', 'aria-selected': String(s.id === data.prefs.subjectId), onclick: () => { choose(s.id); closePop(); document.querySelector('.ask input')?.focus(); } }, h('i.clip', { style: { '--k': s.color } }), h('span.grow', null, s.name), sums.has(s.id) && h('em', null, C.span(sums.get(s.id)))),
      iconBtn('pencil', `${s.name} dersini düzenle`, { onclick: () => edit(s) }))),
    h('div.rule'), h('button.item-row', { type: 'button', onclick: () => edit(null) }, icon('plus'), h('span.grow', null, 'Ders ekle…'))];
  };
  const edit = (s) => {
    const used = new Set(live().map((x) => x.color));
    const d = s ? { ...s } : { id: C.uid(), name: '', color: (C.COLORS.find((c) => !used.has(c[0])) ?? C.COLORS[0])[0], scene: SCENES[live().length % SCENES.length].id };
    const bad = h('div.bad', { hidden: true });
    const draw = () => {
      const name = h('input.field', { id: 'subjectName', value: d.name, maxLength: 40, placeholder: 'Örneğin Diferansiyel denklemler', oninput: (e) => { d.name = e.target.value; bad.hidden = true; }, onkeydown: (e) => { if (e.key === 'Enter') done(); } });
      const only = s && live().length === 1;
      pop.el.replaceChildren(h('div.form', null,
        h('label', null, 'Dersin adı', name), bad,
        h('div.label', null, 'Rengi', h('div.swatches', { role: 'radiogroup' }, C.COLORS.map(([c, n]) => h('button', { type: 'button', role: 'radio', 'aria-label': n, 'aria-checked': String(c === d.color), style: { '--k': c }, onclick: () => { d.color = c; draw(); stage.peek(d.scene, d.color); } })))),
        h('div.label', null, 'Arka planı', h('div.grid2', { role: 'radiogroup' }, SCENES.map((x) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(x.id === d.scene), 'data-tip': x.about, onclick: () => { d.scene = x.id; draw(); stage.peek(x.id, d.color); }, onpointerenter: () => stage.peek(x.id, d.color), onpointerleave: () => stage.peek(d.scene, d.color) }, x.name)))),
        h('div.ends', null, s && btn('small', 'Listeden kaldır', { disabled: only, 'data-tip': 'Eski kayıtları silinmez', onclick: () => remove(s) }), h('span.gap'), btn('small', 'Vazgeç', { onclick: () => { stage.peek(null); pop.fill(); } }), btn('strong.small', s ? 'Kaydet' : 'Ekle', { onclick: done })),
        only && h('div.note', { style: { padding: 0 } }, 'Tek ders kaldığı için kaldırılamaz. Önce yeni bir ders ekle.')));
      if (!draw.once) { draw.once = true; name.focus(); }
    };
    const done = () => {
      const name = d.name.trim();
      const clash = !name ? 'Derse bir ad ver.' : live().some((x) => x.id !== d.id && x.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr')) ? 'Bu adda bir ders zaten var.' : '';
      if (clash) { bad.textContent = clash; bad.hidden = false; return; }
      d.name = name; if (s) Object.assign(s, d); else data.subjects.push(d);
      save(); stage.peek(null); if (!s) { choose(d.id); closePop(); document.querySelector('.ask input')?.focus(); } else { refresh(); pop?.fill(); }
    };
    draw(); stage.peek(d.scene, d.color);
  };
  const remove = (s) => {
    s.archived = true; if (data.prefs.subjectId === s.id) choose(live()[0].id); save(); closePop(); refresh();
    notice(`${s.name} listeden kaldırıldı, kayıtları duruyor.`, 'Geri al', () => { delete s.archived; choose(s.id); save(); });
  };
  openPop(a, list, { gap: 10 });
}
function choose(id) { const p = data.prefs; if (p.subjectId !== id) { p.subjectId = id; p.topic = ''; if (p.block) p.minutes = p.want; p.block = null; } save(); refresh(); if (phase === 'setup') { digits.set(face(), 1); movePresets(); text(); } }
function openTopics(input) {
  const q = data.prefs.block ? '' : input.value.trim().toLocaleLowerCase('tr'), day = Math.max(1, Math.min(P.DAYS.length, P.parse(data.prefs.block)?.day ?? today())), sums = P.spent(data.sessions);
  const blocks = P.DAYS[day - 1].blocks.map((b, i) => ({ ...b, k: P.key(day, i) })).filter((b) => `${b.kind} ${b.what}`.toLocaleLowerCase('tr').includes(q));
  const list = C.topicsOf(data.sessions, data.prefs.subjectId).filter((t) => { const n = t.name.toLocaleLowerCase('tr'); return n !== q && n.includes(q); }).slice(0, 6);
  if (!list.length && !blocks.length) { if (pop?.anchor === input) closePop(); return; }
  const row = (props, ...kids) => h('button.item-row', { type: 'button', tabIndex: -1, onpointerdown: (e) => e.preventDefault(), ...props }, ...kids);
  const build = () => [blocks.length > 0 && h('p.note', null, h('b', null, day === today() ? 'Bugünün programı' : `${day}. günün programı`), `, ${P.DAYS[day - 1].title}`), ...blocks.map((b) => { const ok = !!doneMap()[b.k], w = sums[b.k] ?? 0; return row({ 'aria-selected': String(b.k === data.prefs.block), onclick: () => { closePop(); input.blur(); pickBlock(b.k); } }, h(`i.spot${ok ? '.on' : ''}`, { style: { '--p': ok ? 1 : Math.min(.94, w / 60 / b.min) } }, ok && icon('check', 12)), h('span.grow', null, b.kind, h('small', null, b.what)), h('em', null, ok ? 'bitti' : w >= 60 ? `${C.span(w)} / ${C.span(b.min * 60)}` : C.span(b.min * 60))); }),
    blocks.length > 0 && list.length > 0 && h('div.rule'), list.length > 0 && h('p.note', null, 'Daha önce çalıştıkların'), ...list.map((t) => h('button.item-row', { type: 'button', tabIndex: -1, onpointerdown: (e) => e.preventDefault(), onclick: () => { input.value = data.prefs.topic = t.name; data.prefs.block = null; save(); closePop(); input.blur(); refresh(); } }, h('span.grow', null, t.name), h('em', null, C.span(t.worked))))];
  if (pop?.anchor === input) { pop.build = build; pop.fill(); return; }
  openPop(input, build, { gap: 12, toggle: false, cls: blocks.length ? '.blocks-pop' : '' });
}

/* ── Saatin altı ve üstü ── */
const swap = (host, el) => { for (const c of [...host.children]) leave(c, { opacity: 0, transform: 'scale(.97)', filter: 'blur(6px)' }, 200); host.append(enter(el, { transform: 'translateY(10px) scale(.98)', filter: 'blur(6px)' }, 480, 90)); };
const nowLine = (name, color, topic) => h('div.now', null, color && h('i.clip', { style: { '--k': color } }), h('b', null, name), topic && h('span', null, topic));
function askLine() {
  const s = subject();
  const input = h('input', { id: 'topic', type: 'text', maxLength: 80, autocomplete: 'off', spellcheck: false, placeholder: 'Bugün hangi konu?', 'aria-label': 'Çalışacağın konu', value: data.prefs.topic, onfocus: () => openTopics(input), oninput: () => { data.prefs.topic = input.value; if (data.prefs.block) { data.prefs.block = null; input.parentElement.querySelector('.ofplan')?.remove(); } save(); openTopics(input); }, onblur: () => { if (pop?.anchor === input) closePop(); }, onkeydown: (e) => {
    if (e.key === 'Enter') { const on = pop?.anchor === input && pop.el.querySelector('.on'); on ? on.click() : (closePop(), input.blur(), start()); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && pop?.anchor === input) { e.preventDefault(); const r = [...pop.el.querySelectorAll('.item-row')], i = r.findIndex((x) => x.classList.contains('on')); r[i]?.classList.remove('on'); r[(i + (e.key === 'ArrowDown' ? 1 : i < 0 ? 0 : -1) + r.length) % r.length].classList.add('on'); }
  } });
  return h('div.ask', null, h('button.pick', { type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', onclick: openSubjects }, h('i.clip'), h('span', null, s.name), icon('down', 15)), input, data.prefs.block && h('button.ofplan', { type: 'button', onclick: () => boardOn || toggleBoard(), 'data-tip': `Programdan: ${P.DAYS[P.parse(data.prefs.block).day - 1].title}` }, `${P.parse(data.prefs.block).day}. gün`));
}
function presets() {
  const box = h('div.segments', { role: 'group', 'aria-label': 'Hazır süreler' }, h('i.thumb'), PRESETS.map((m) => h('button', { type: 'button', 'data-m': m, onclick: () => setMinutes(m) }, `${m} dk`)));
  return box;
}
let thumb = null;
function movePresets(jump) {
  const box = document.querySelector('.pane:not([inert]) .segments'); if (!box) return;
  const t = box.querySelector('.thumb'); let on = null;
  for (const b of box.querySelectorAll('button')) { const y = +b.dataset.m === data.prefs.minutes; b.setAttribute('aria-pressed', String(y)); if (y) on = b; }
  const to = on ? { x: on.offsetLeft, w: on.offsetWidth, o: 1 } : { ...(thumb ?? { x: 3, w: 54 }), o: 0 };
  const css = (v) => ({ transform: `translateX(${v.x}px)`, width: `${v.w}px`, opacity: v.o });
  if (thumb && !jump && thumb.o) t.animate([css(thumb), css(to)], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
  Object.assign(t.style, css(to)); thumb = to;
}
const endLine = () => phase === 'setup' ? `Şimdi başlarsan bitiş ${C.hour(now() + data.prefs.minutes * 60000)}` : phase === 'run' ? (data.active.since == null ? 'Duraklatıldı, bu süre sayılmıyor' : `Bitiş ${C.hour(C.endsAt(data.active, now()))}`) : phase === 'rest' ? `Bitiş ${C.hour(C.endsAt(rest, now()))}` : '';
const hint = () => h('p.hint', { id: 'hint' }, endLine());

function pane() {
  if (phase === 'setup') return h('div.pane', null, presets(), btn('main', 'Başla', { id: 'go', onclick: start, 'data-tip': 'Boşluk tuşu' }, 'play'), hint());
  if (phase === 'run') {
    const on = data.active.since != null;
    return h('div.pane', null, hint(), h('div.row', null, btn('tall', on ? 'Duraklat' : 'Sürdür', { id: 'hold', onclick: hold, 'data-tip': 'Boşluk tuşu' }, on ? 'pause' : 'play'), btn('tall', '5 dk', { onclick: () => { data.active = C.extend(data.active, 5); save(); tick(1); mirror(); }, 'data-tip': 'Süreyi 5 dakika uzat' }, 'plus'), btn('tall', 'Bitir', { onclick: () => complete(true) }, 'check')));
  }
  if (phase === 'rest') return h('div.pane', null, hint(), h('div.row', null, btn('tall', 'Molayı bitir', { onclick: again }, 'check')));
  const today = C.between(data.sessions, C.dayStart(now()), C.addDays(C.dayStart(now()), 1));
  const b = P.parse(last.block), ok = b && !!doneMap()[last.block], sec = b ? spentOn(last.block) : 0, full = b && sec >= b.min * 60;
  if (b) { const n = P.doneOn(doneMap(), b.day), mark = (cls) => btn(cls, 'Bloğu tamamla', { id: 'mark', onclick: () => setDone(last.block, true), 'data-tip': 'Programdaki işi bitirdiysen' }, 'check');
    return h('div.pane', null, h('p.hint', null, ok ? (n === 4 ? `${b.day}. günün dört bloğu da bitti` : `${b.kind} bloğu bitti, ${b.day}. günde ${n} / 4`) : `${b.kind} bloğunda ${C.span(sec)} / ${C.span(b.min * 60)}`), h('div.row', null, full && !ok ? mark('main') : btn('main', ok ? 'Sıradaki blok' : 'Yenisini başlat', { id: 'again', onclick: again, 'data-tip': 'Boşluk tuşu' }, 'play'), full && !ok ? btn('tall', 'Biraz daha', { id: 'again', onclick: again }, 'play') : !ok && mark('tall'), btn('tall', `${data.prefs.rest} dk mola`, { onclick: () => takeRest() }), !ok && btn('tall', 'Kaydı sil', { onclick: dropLast }))); }
  const line = today.length > 1 ? `Bugünün ${today.length}. çalışması bitti, toplam ${C.span(C.total(today))}` : last.done ? 'Günün ilk çalışması bitti' : `Günün ilk çalışması, ${C.span(last.worked)}`;
  return h('div.pane', null, h('p.hint', null, line), h('div.row', null, btn('main', 'Yenisini başlat', { id: 'again', onclick: again, 'data-tip': 'Boşluk tuşu' }, 'play'), btn('tall', `${data.prefs.rest} dk mola`, { onclick: () => takeRest() }), btn('tall', 'Kaydı sil', { onclick: dropLast })));
}
function go(next) {
  phase = next; body.dataset.phase = next; closePop();
  swap($('what'), phase === 'setup' ? askLine() : phase === 'rest' ? nowLine('Mola') : phase === 'run' ? nowLine(current().name, current().color, data.active.topic) : nowLine(current().name, current().color, last.topic));
  swap($('under'), pane()); movePresets(true); wake(); paint(); drawDay(); mirror();
}
function refresh() { if (phase === 'setup') { const o = $('what').querySelector('.ask:not([inert])'); const f = o?.contains(document.activeElement); o?.replaceWith(askLine()); if (f) document.querySelector('.ask input').focus(); } paint(); drawDay(); records?.draw(); }

/* ── Saat ── */
function face() {
  if (phase === 'run') return C.clock(C.remaining(data.active, now()));
  if (phase === 'rest') return C.clock(C.remaining(rest, now()));
  if (phase === 'done') return C.clock(last.worked * 1000);
  return `${C.pad(data.prefs.minutes)}:00`;
}
function setMinutes(m, dir) {
  if (phase !== 'setup') return; m = C.clampMinutes(m); const d = dir ?? Math.sign(m - data.prefs.minutes); if (m === data.prefs.minutes) return;
  data.prefs.minutes = data.prefs.want = m; save(); digits.set(face(), d || 1); movePresets(); text();
}
function text() { const el = document.querySelector('.pane:not([inert]) #hint'); if (el) el.textContent = endLine(); document.title = phase === 'run' || phase === 'rest' ? `${face()} ${phase === 'run' ? current().name : 'Mola'}` : '30Dcs+'; digits.el.setAttribute('aria-label', `${face()} ${phase === 'setup' ? 'süre seçili' : phase === 'done' ? 'çalışıldı' : 'kaldı'}`); }
// Her vuruş tam saniye sınırına kurulur; rakamlar eşit aralıkla döner.
function tick(dir = -1) {
  clearTimeout(tickTimer);
  const a = phase === 'run' ? data.active : phase === 'rest' ? rest : null;
  if (!a) { text(); tickTimer = setTimeout(tick, 20000); if (phase === 'setup') drawDay(); share(); return; }
  const left = C.remaining(a, now());
  if (left <= 0) return phase === 'run' ? complete(false) : restOver();
  digits.set(face(), typeof dir === 'number' ? dir : -1); text();
  const s = Math.ceil(left / 1000); room.classList.toggle('beat', a.since != null && s % 2 === 1);
  if (phase === 'run') { if (a.since != null && now() - a.seen > 10000) { a.seen = now(); save(); } platform.progress(1 - left / a.planned, a.since == null); growDay(); }
  if (a.since != null) tickTimer = setTimeout(tick, (left % 1000 || 1000) + 6);
}
function start() {
  if (phase !== 'setup') return;
  platform.ask?.(); if (data.prefs.sound) sounds.start();
  data.active = C.begin(data.prefs.subjectId, data.prefs.topic, data.prefs.minutes, now(), data.prefs.block); data.prefs.topic = data.active.topic; save();
  go('run'); tick(); say(`${current().name} başladı, ${data.prefs.minutes} dakika`);
}
function hold() {
  if (phase !== 'run') return;
  data.active = data.active.since == null ? C.resume(data.active, now()) : C.pause(data.active, now()); save();
  const on = data.active.since != null, b = $('hold'); b?.replaceWith(btn('tall', on ? 'Duraklat' : 'Sürdür', { id: 'hold', onclick: hold, 'data-tip': 'Boşluk tuşu' }, on ? 'pause' : 'play')); $('hold')?.focus({ focusVisible: false });
  body.toggleAttribute('data-paused', !on); wake(); tick(); paint(); mirror();
}
function complete(early) {
  const r = C.finish(data.active, now()); data.active = null; body.removeAttribute('data-paused'); room.classList.remove('beat'); clearTimeout(tickTimer); platform.progress(-1);
  if (r.worked < C.MIN_RECORD) { if (data.prefs.block) takeBlock(data.prefs.block); save(); go('setup'); digits.set(face(), 1); tick(); notice('Bir dakikadan kısa çalışma kaydedilmedi.'); return; }
  data.sessions.push(r); last = r; flush();
  digits.set('00:00', -1); go('done'); setTimeout(() => { if (phase === 'done') digits.set(face(), 1, { stagger: 70 }); }, early ? 120 : 620);
  const b = digits.el.getBoundingClientRect(); stage.g.ripple(b.left + b.width / 2, b.top + b.height / 2);
  const s = subject(r.subjectId); text(); records?.draw(); say(`Çalışma bitti, ${C.span(r.worked)}`);
  if (!early) { if (data.prefs.sound) sounds.done(); platform.notify('Süre doldu', `${s.name}${r.topic ? `, ${r.topic}` : ''}: ${C.span(r.worked)} çalıştın.`); }
}
function again() { rest = null; platform.progress(-1); room.classList.remove('beat'); if (data.prefs.block) { takeBlock(doneMap()[data.prefs.block] ? upNext() : data.prefs.block); save(); } go('setup'); digits.set(face(), 1); tick(); document.activeElement?.blur?.(); }
function takeRest() { rest = C.begin('', '', data.prefs.rest, now()); go('rest'); tick(1); }
function restOver() { if (data.prefs.sound) sounds.rest(); platform.notify('Mola bitti', 'Hazır olduğunda yenisini başlatabilirsin.'); again(); notice('Mola bitti.'); }
function dropLast() { const r = last; removeSession(r.id); again(); }
function removeSession(id) {
  const i = data.sessions.findIndex((s) => s.id === id); if (i < 0) return; const [r] = data.sessions.splice(i, 1); save(); drawDay(); records?.draw();
  notice(`${subject(r.subjectId).name}, ${C.span(r.worked)} silindi.`, 'Geri al', () => { data.sessions.push(r); data.sessions.sort((a, b) => a.start - b.start); save(); drawDay(); records?.draw(); });
}
const say = (t) => { $('live').textContent = t; };

/* ── Günün şeridi: her çalışma, ne zaman yapıldıysa orada duran bir klip ── */
let grow = null;
function drawDay() {
  const t = now(), d0 = C.dayStart(t), d1 = C.addDays(d0, 1), today = C.between(data.sessions, d0, d1), week = C.between(data.sessions, C.weekStart(t), d1);
  const a = data.active, add = a ? C.worked(a, t) / 1000 : 0, first = Math.min(8, new Date(t).getHours(), ...today.map((s) => new Date(s.start).getHours()), a && a.start >= d0 ? new Date(a.start).getHours() : 24);
  const t0 = d0 + first * 3600000, full = d1 - t0, pct = (x) => Math.max(0, Math.min(100, (x - t0) / full * 100)), width = $('day').clientWidth - 320;
  const put = (from, to, cls, s, label) => { const l = pct(from), w = pct(to) - l, px = w / 100 * width, fits = s.name.length * 7 + 15; return h(`div.item${cls}${px < fits ? '.thin' : ''}`, { style: { left: `${l}%`, width: `${w}%`, '--k': s.color }, 'data-tip': `${s.name}${label ? `, ${label}` : ''}  ${C.hour(from)}–${C.hour(to)}` }, px >= fits && (label && px > label.length * 7 + 15 ? label : s.name)); };
  const items = today.map((s) => put(s.start, s.end, '', subject(s.subjectId), s.topic));
  let liveEl = null, planEl = null;
  if (a) { const s = subject(a.subjectId); planEl = put(t, C.endsAt(a, t), '.plan', s, ''); planEl.replaceChildren(); liveEl = put(a.start, t, '', s, a.topic); items.push(planEl, liveEl); }
  const hours = 24 - first, every = hours > 14 ? 3 : 2, ticks = []; for (let x = first; x < 24; x += every) ticks.push(h('span.tick', { style: { left: `${(x - first) / hours * 100}%` } }, `${C.pad(x)}:00`));
  const head = h('i.head', { style: { left: `${pct(t)}%` } });
  const sum = (label, v, id) => h('button.sum', { type: 'button', onclick: toggleRecords, 'data-tip': 'Kayıtları aç  K' }, h('small', null, label), h('strong', { id }, C.span(v)));
  $('day').replaceChildren(h('div.row', { style: { gap: '22px', 'flex-wrap': 'nowrap' } }, sum('Bugün', C.total(today) + add, 'sumToday'), sum('Bu hafta', C.total(week) + add, 'sumWeek')), h('div.line', null, h('div.caption', { id: 'caption' }), ticks, h('div.track', null, items, head)));
  grow = { at: t }; caption(); band?.draw();
}
function growDay() { if (!grow || now() - grow.at > 15000) drawDay(); }
function caption() { const el = $('caption'); if (!el || !stage.id) return; const [a, ...b] = stage.line().split(','); el.replaceChildren(h('b', null, a), b.length ? `,${b.join(',')}` : ''); }

/* ── Sahne ── */
function paint() {
  const s = current(); document.documentElement.style.setProperty('--c', s.color);
  stage.progress = phase === 'run' ? () => data.active ? C.worked(data.active, now()) / data.active.planned : 1 : phase === 'done' ? () => 1 : phase === 'rest' ? () => 1 - C.worked(rest, now()) / rest.planned : null;
  stage.show(s.scene, phase === 'rest' ? null : s.color); zone();
}
function zone() {
  const box = (...els) => { const r = els.map((e) => e.getBoundingClientRect()), x = Math.min(...r.map((a) => a.left)), y = Math.min(...r.map((a) => a.top)); return { x, y, w: Math.max(...r.map((a) => a.right)) - x, h: Math.max(...r.map((a) => a.bottom)) - y }; };
  const quiet = body.hasAttribute('data-quiet');
  if (phase === 'run') stage.zone(quiet ? box(digits.el, $('what')) : box(digits.el, $('what'), $('under')), quiet ? .6 : .74, quiet ? 0 : .93);
  else stage.zone(box(digits.el, $('what'), $('under')), phase === 'done' ? .72 : .76, .93);
}
let quietTimer = 0;
function wake() {
  clearTimeout(quietTimer); if (body.hasAttribute('data-quiet')) { body.removeAttribute('data-quiet'); platform.quiet(false); zone(); }
  if (phase === 'run' && data.active?.since != null) quietTimer = setTimeout(() => { if (phase !== 'run' || data.active?.since == null || pop || records || body.matches(':has(:focus-visible)')) return wake(); hideTip(); body.setAttribute('data-quiet', ''); platform.quiet(true); zone(); }, 2800);
}
addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) wake(); });
addEventListener('pointerdown', wake);

/* ── Kayıtlar, küçük pencere ── */
function toggleRecords() {
  closePop(); hideTip();
  if (records) { records.close(); records = null; body.removeAttribute('data-records'); drawTools(); wake(); return; }
  records = new Records({ data: () => data, subject, save, notice, remove: removeSession, refresh: drawDay, start: toggleRecords }); body.setAttribute('data-records', ''); drawTools();
}
function mirror() { const q = phase === 'run' ? data.active : rest; platform.alarm((phase === 'run' || phase === 'rest') && q.since != null ? C.endsAt(q, now()) : null); const a = phase === 'run' ? data.active : phase === 'rest' ? rest : null, s = current(); platform.miniState({ phase, active: a, face: face(), name: phase === 'rest' ? 'Mola' : s.name, topic: phase === 'rest' ? '' : a?.topic ?? data.prefs.topic, color: phase === 'rest' ? null : s.color, scene: s.scene }); share(); }
function goMini() { if (!platform.mini) return; mirror(); platform.mini(true); }

/* ── Klavye ── */
let typed = '', typedAt = 0;
addEventListener('keydown', (e) => {
  const field = e.target.matches?.('input'), hot = e.target.matches?.('button:focus-visible');
  if (e.key === 'Escape') { if (pop) closePop(true); else if (field) e.target.blur(); else if (records) toggleRecords(); return; }
  if (field || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === ' ' && !(hot)) { e.preventDefault(); if (records || pop || e.repeat) return; phase === 'done' ? document.querySelector('.pane:not([inert]) .button.main')?.click() : ({ setup: start, run: hold, rest: again })[phase](); return; }
  const k = e.key.toLocaleLowerCase('tr');
  if (k === 'k') return toggleRecords(); if (k === 'f') return platform.fullscreen();
  if (records || pop) return; wake();
  if (k === 's') { openScenes(); pop?.el.querySelector('[aria-checked="true"]')?.focus(); } if (k === 'm') goMini(); if (k === 'p') toggleBoard();
  if (phase === 'setup') {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setMinutes(data.prefs.minutes + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 1 : 5)); }
    if (/^\d$/.test(e.key)) { typed = now() - typedAt < 1300 ? (typed + e.key).slice(-3) : e.key; typedAt = now(); if (+typed) setMinutes(+typed); }
  }
});

/* ── Açılış ── */
(async () => {
  const d = document.documentElement; d.classList.toggle('desktop', platform.desktop); d.classList.toggle('mac', platform.mac);
  data = C.repair(await platform.load());
  await Promise.race([Promise.all([document.fonts.load('500 200px "Instrument Sans"', '0'), document.fonts.load('600 15px "Instrument Sans"', 'ğa')]), new Promise((r) => setTimeout(r, 900))]).catch(() => {});
  stage = new Stage($('stage')); digits = new Digits($('digits')); stage.show(subject().scene, subject().color, true);
  $('less').append(icon('minus', 20)); $('more').append(icon('plus', 20));
  const round = (d) => Math.max(1, d > 0 ? Math.floor(data.prefs.minutes / 5) * 5 + 5 : Math.ceil(data.prefs.minutes / 5) * 5 - 5);
  $('less').onclick = () => setMinutes(round(-1)); $('more').onclick = () => setMinutes(round(1));
  let spin = 0; $('dial').addEventListener('wheel', (e) => { if (phase !== 'setup') return; e.preventDefault(); spin += e.deltaY; if (Math.abs(spin) > 40) { setMinutes(data.prefs.minutes - Math.sign(spin)); spin = 0; } }, { passive: false });
  // Rakamlar tutulup yukarı aşağı çekilir
  let drag = null; digits.el.addEventListener('pointerdown', (e) => { if (phase === 'setup') { drag = { y: e.clientY, m: data.prefs.minutes }; digits.el.setPointerCapture(e.pointerId); } });
  digits.el.addEventListener('pointermove', (e) => { if (drag) { const dy = drag.y - e.clientY; if (Math.abs(dy) > 3) setMinutes(Math.max(1, drag.m + Math.round(dy / 7))); } });
  for (const t of ['pointerup', 'pointercancel']) digits.el.addEventListener(t, () => { drag = null; });
  band = new Band($('band'), { data: () => data, live: () => data.active ? C.worked(data.active, now()) / 1000 : 0, phase: () => phase, blocks: () => { const d = today(); return d >= 1 && d <= P.DAYS.length ? P.doneOn(doneMap(), d) : 0; }, openPop, closePop, save, light: () => { if (records) toggleRecords(); closePop(); document.querySelector('.ask input')?.focus(); } });
  $('logo').innerHTML = logo(); drawTools();
  // Yeni günde ya da programdan çalışılıyorsa sıradaki blok hazır gelir; elle yazılan konuya gün içinde dokunulmaz
  const d0 = C.dayStart(now()), day = today(); if (!data.active && day >= 1 && day <= P.DAYS.length && (data.prefs.block !== null || !data.sessions.some((s) => s.start >= d0))) takeBlock(upNext());
  const broken = data.active; if (broken) { const was = broken.since != null; data.active = C.recover(broken); body.toggleAttribute('data-paused', true); if (was) setTimeout(() => notice('Yarım kalan çalışman duraklatıldı. Kaldığın yerden sürdürebilirsin.'), 700); }
  go(broken ? 'run' : 'setup'); digits.set(face()); tick();
  setInterval(caption, 500); let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { zone(); drawDay(); movePresets(true); }, 80); }); setTimeout(zone, 900);
  const bye = () => { if (data.active?.since != null) data.active.seen = now(); flush(); }; addEventListener('pagehide', bye); addEventListener('beforeunload', bye);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  platform.onAction((a, v) => {
    if (a === 'hold') hold(); if (a === 'start' && phase === 'setup') start(); if (a === 'again') again(); if (a === 'due') tick(); if (a === 'full') d.classList.toggle('full', v); if (a === 'shown') { tick(); zone(); }
    if (a === 'sleep' && phase === 'run' && data.active.since != null) { hold(); flush(); notice('Bilgisayar uykuya geçince çalışma duraklatıldı.'); }
  });
  if (location.hash === '#test') window.__app = { get data() { return data; }, get phase() { return phase; }, stage, shiftTime: (ms) => { const a = data.active ?? rest; a.since -= ms; a.start -= ms; tick(); } };
})();

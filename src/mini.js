import './style.css'; import './mini.css';
import * as C from './core.js'; import { Stage } from './stage.js'; import { Digits } from './digits.js'; import { btn, h } from './dom.js';
const $ = (id) => document.getElementById(id), d = window.desktop;
let s = null, t = 0, stage, digits;
function tick() {
  clearTimeout(t); if (!s) return; const a = s.active;
  if (!a) { digits.set(s.face, 1); return; }
  const left = C.remaining(a, Date.now()); digits.set(C.clock(left)); document.querySelector('main').classList.toggle('beat', a.since != null && Math.ceil(left / 1000) % 2 === 1);
  if (a.since != null && left > 0) t = setTimeout(tick, (left % 1000 || 1000) + 6);
}
d.onMini((next) => {
  s = next; document.documentElement.style.setProperty('--c', s.color ?? '#9d9a94');
  stage ??= new Stage($('stage'), { base: 6, fps: 24 }); digits ??= new Digits($('digits'));
  stage.progress = s.active ? () => C.worked(s.active, Date.now()) / s.active.planned : s.phase === 'done' ? () => 1 : null;
  stage.show(s.scene, s.color); stage.zone({ x: 50, y: 30, w: innerWidth - 100, h: innerHeight - 60 }, .7, 0);
  $('what').replaceChildren(h('i.clip'), h('b', null, s.name), s.topic ? h('span', null, s.topic) : '');
  document.body.toggleAttribute('data-paused', !!s.active && s.active.since == null);
  const act = s.phase === 'setup' ? btn('small', 'Başla', { onclick: () => d.act('start') }, 'play') : s.phase === 'run' ? btn('small', s.active.since == null ? 'Sürdür' : 'Duraklat', { onclick: () => d.act('hold') }, s.active.since == null ? 'play' : 'pause') : btn('small', 'Yenisi', { onclick: () => d.act('again') }, 'play');
  $('acts').replaceChildren(act, btn('small', 'Büyüt', { onclick: () => d.mini(false) }, 'full')); tick();
});
document.addEventListener('visibilitychange', tick);
d.onOver((v) => document.body.classList.toggle('over', v));

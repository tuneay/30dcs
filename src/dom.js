import { icon } from './icons.js';
// h('button.fill', {onclick}, 'yazı', düğüm) — metin hep metin olarak girer, hiçbir yerde HTML yorumlanmaz.
export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((x) => x != null && x !== false));
  return el;
}
export const btn = (cls, label, props, ic) => h(`button.button${cls ? '.' + cls : ''}`, { type: 'button', ...props }, ic && icon(ic, ic === 'play' || ic === 'pause' ? 15 : 16), label && h('span', null, label));
export const iconBtn = (ic, label, props, key) => h('button.button.icon', { type: 'button', 'aria-label': label, 'data-tip': key ? `${label}  ${key}` : label, ...props }, icon(ic, 17));
const still = matchMedia('(prefers-reduced-motion: reduce)');
// Giden şey o anda gitmiştir: tıklama almaz, yalnızca kısa bir izi görünür.
export function leave(el, to = { opacity: 0, transform: 'translateY(-4px) scale(.985)' }, ms = 140) {
  if (!el?.isConnected || el.dataset.leaving) return; el.dataset.leaving = '1'; el.inert = true; el.style.pointerEvents = 'none';
  if (still.matches) return el.remove();
  el.animate([{}, to], { duration: ms, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).finished.then(() => el.remove(), () => el.remove());
}
export function enter(el, from, ms = 260, delay = 0) { if (!still.matches) el.animate([{ opacity: 0, ...from }, {}], { duration: ms, delay, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); return el; }

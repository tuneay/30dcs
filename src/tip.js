import { enter, h } from './dom.js';
let tip, timer;
export const hideTip = () => { clearTimeout(timer); tip?.remove(); tip = null; };
export function tips() {
  addEventListener('pointerover', (e) => {
    const t = e.target.closest?.('[data-tip]'); hideTip(); if (!t) return;
    timer = setTimeout(() => { if (!t.isConnected) return; tip = h('div.tip', null, t.dataset.tip); document.body.append(tip); const r = t.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`; tip.style.top = `${r.bottom + 40 > innerHeight ? r.top - 34 : r.bottom + 7}px`; enter(tip, { transform: 'translateY(-3px)' }, 120); }, 480);
  });
  addEventListener('pointerdown', hideTip, true);
}

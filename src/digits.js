// Apple'ın sayı geçişi gibi: değişen rakam yayla yuvarlanır, eskisi bulanıklaşıp gider, değişmeyen kımıldamaz.
const spring = (damp, freq) => { const n = 40, o = []; for (let i = 0; i <= n; i++) { const t = i / n; o.push(i === n ? 1 : 1 - Math.exp(-damp * t) * (Math.cos(freq * t) + damp / freq * Math.sin(freq * t))); } return `linear(${o.map((v) => v.toFixed(4)).join(',')})`; };
export const SPRING = spring(7.4, 6.2);
const still = matchMedia('(prefers-reduced-motion: reduce)');

export class Digits {
  constructor(el) { this.el = el; this.text = ''; this.slots = []; }

  // dir: -1 geri sayım (yukarıdan gelir), 1 artış (aşağıdan gelir)
  set(text, dir = -1, { stagger = 26, spread = .46 } = {}) {
    if (text === this.text) return;
    const grow = text.length !== this.text.length, calm = still.matches || !this.text || document.hidden;
    const before = grow && !calm ? this.slots.map((s) => [s.el, s.el.getBoundingClientRect()]) : null;
    while (this.slots.length < text.length) { const el = document.createElement('span'); el.className = 'slot'; this.el.prepend(el); this.slots.unshift({ el, c: '' }); }
    while (this.slots.length > text.length) this.slots.shift().el.remove();
    this.el.dataset.len = text.length;
    let order = 0;
    for (let i = text.length - 1; i >= 0; i--) {
      const s = this.slots[i], c = text[i];
      if (s.c === c) continue;
      if (c === ':') { s.el.className = 'slot colon'; s.el.innerHTML = '<i></i><i></i>'; s.c = c; continue; }
      if (s.c === ':') s.el.textContent = '';
      s.el.className = 'slot';
      const old = s.node, n = s.node = document.createElement('b'); n.textContent = c; s.el.append(n); s.c = c;
      if (calm) { old?.remove(); continue; }
      const d = order++ * stagger, y = `${dir * spread}em`, z = `${-dir * spread}em`;
      n.animate([{ transform: `translateY(${y}) scale(.74)`, opacity: 0, filter: 'blur(.055em)' }, { opacity: 1, filter: 'blur(0)', offset: .5 }, { transform: 'none', opacity: 1, filter: 'blur(0)' }], { duration: 620, delay: d, easing: SPRING, fill: 'backwards' });
      if (old) { old.getAnimations().forEach((a) => a.cancel()); old.animate([{ transform: 'none', opacity: 1, filter: 'blur(0)' }, { opacity: 0, offset: .62 }, { transform: `translateY(${z}) scale(.74)`, opacity: 0, filter: 'blur(.055em)' }], { duration: 400, delay: d, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' }).finished.then(() => old.remove(), () => old.remove()); }
    }
    if (before) for (const [el, a] of before) if (el.isConnected) { const b = el.getBoundingClientRect(); if (b.width) el.animate([{ transform: `translate(${a.left - b.left + (a.width - b.width) / 2}px,${a.top - b.top + (a.height - b.height) / 2}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: 560, easing: SPRING }); }
    this.text = text;
  }
}

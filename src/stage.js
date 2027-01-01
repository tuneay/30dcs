import { Cells } from './engine.js';
import { sceneOf } from './scenes/index.js';

// Sahneyi sürer: hangi sahne, hangi renk, saatin neresinde. Pencere görünmüyorken hiç çizmez.
export class Stage {
  constructor(canvas, { base = 10, fps = 30 } = {}) {
    this.g = new Cells(canvas); this.g.base = base; this.fps = fps;
    this.t = 3; this.last = 0; this.demo = 0; this.progress = null; this.id = null; this.preview = null;
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.ready = false;
    document.fonts.load('700 20px "Etut Mono"', '∫a').catch(() => {}).then(() => { this.ready = true; requestAnimationFrame((n) => this.frame(n)); });
  }
  show(id, color, now = false) { this.want = id; this.color = color; if (!this.preview) this.apply(id, color, now); }
  peek(id, color) { this.preview = id ? [id, color] : null; id ? this.apply(id, color) : this.apply(this.want, this.color); }
  apply(id, color, now) { this.g.setColor(color, now); if (this.id !== id) { this.id = id; this.scene = null; this.demo = this.preview ? 21 : 0; } }
  zone(r, amt, floor) { const z = this.g.zone; z.to = amt; this.g.floor.to = floor; this.zoneTo = r; if (!z.set) { Object.assign(z, r, { set: true, amt }); } }
  line() { return this.scene?.line() ?? ''; }

  frame(now) {
    requestAnimationFrame((n) => this.frame(n));
    const calm = this.still.matches, gap = calm ? 1000 : 1000 / this.fps;
    if (now - this.last < gap - 3) return;
    const dt = Math.min(calm ? 1 : .1, (now - this.last) / 1000); this.last = now;
    const { g } = this;
    if (g.resize()) this.scene = null;
    if (!g.cols) return;
    if (!this.scene) { this.scene = sceneOf(this.id).make(g); }
    if (!calm) this.t += dt;
    // Kurulumda sahne bir oturumda nasıl değişeceğini hızlıca gösterir.
    let p = this.progress?.();
    if (p == null || this.preview) { if (!calm) this.demo += dt; const k = (this.demo % 46) / 40; p = calm ? .6 : .12 + .88 * Math.min(1, k); }
    if (this.zoneTo) { const z = g.zone, e = 1 - Math.exp(-dt * 7); for (const k of ['x', 'y', 'w', 'h']) z[k] += (this.zoneTo[k] - z[k]) * e; }
    g.clear(); this.scene.draw(p, this.t, dt); g.present(dt);
  }
}

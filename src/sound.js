// Sesler dosyadan değil, o anda hesaplanan birkaç sinüsten gelir: tahta tokmaklı bir metalofon.
let ctx;
function bell(freq, at, gain, long) {
  const t = ctx.currentTime + at;
  for (const [r, g, d] of [[1, 1, long], [2.76, .22, long * .42], [5.4, .07, long * .16]]) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.frequency.value = freq * r; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(gain * g, t + .006); v.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + d + .05);
  }
}
const play = (notes) => { try { ctx ??= new AudioContext(); ctx.resume(); notes.forEach((n) => bell(...n)); } catch { /* ses aygıtı yoksa sessiz kalır */ } };
export const sounds = {
  start: () => play([[587.33, 0, .07, .9], [880, .09, .05, 1.1]]),
  done: () => play([[440, 0, .15, 2.4], [659.25, .17, .13, 2.6], [880, .34, .12, 3], [1318.5, .62, .06, 3.4]]),
  rest: () => play([[880, 0, .09, 1.6], [659.25, .2, .09, 2.2]]),
};

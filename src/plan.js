// 30 günlük program: gün, dört blok, her bloğun ne zaman bittiği ve ne kadar çalışıldığı.
import raw from './plan.json' with { type: 'json' };
export const DAYS = raw.days, STAGES = raw.stages, BLOCKS = 4, COUNT = DAYS.length * BLOCKS;
const CODE_TESTS = new Set([1, 2, 6, 9, 10, 15, 17, 18, 19, 20, 21, 22, 23, 24, 28]);
export const key = (day, i) => `${day}.${i}`;
export const parse = (k) => { const m = /^(\d+)\.([0-3])$/.exec(k ?? ''); return m && DAYS[m[1] - 1] ? { day: +m[1], i: +m[2], ...DAYS[m[1] - 1].blocks[m[2]] } : null; };
// Bloğun kayıtlarda hangi derse yazılacağı
export function subjectFor(day, i) { if (i === 1 || (i === 3 && CODE_TESTS.has(day))) return 'programlama'; return day >= 8 && day <= 10 ? 'calculus' : day === 11 || day === 12 ? 'olasilik' : 'matematik'; }
export const topicFor = (k) => { const b = parse(k); return !b ? '' : (b.i > 1 ? `${b.kind}: ${b.what}` : b.what).slice(0, 80); };
export function spent(sessions) { const m = {}; for (const s of sessions) if (s.block) m[s.block] = (m[s.block] ?? 0) + s.worked; return m; }
// Önce bugünün sırası, sonra geride kalan ilk blok, sonra gelecek gün
export function nextBlock(done, today) {
  const t = Math.max(1, Math.min(DAYS.length, today)), open = (d) => { for (let i = 0; i < BLOCKS; i++) if (!done[key(d, i)]) return key(d, i); return null; };
  let k = open(t); if (k) return k; for (let d = 1; d < t && !k; d++) k = open(d); for (let d = t + 1; d <= DAYS.length && !k; d++) k = open(d); return k;
}
// Kalan süre seçili süreden biraz fazlaysa tek oturumda biter; yarım kalan blok uzamaz.
export function minutesFor(k, sec, want) { const b = parse(k); if (!b) return want; const left = Math.max(0, b.min - Math.floor(sec / 60)); return left < 5 ? want : left <= want + 15 ? left : want; }
export const doneOn = (done, day) => [0, 1, 2, 3].filter((i) => done[key(day, i)]).length;

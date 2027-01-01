// Uygulamanın ekrandan bağımsız mantığı: oturum saati, kayıtlar, toplamlar, yazım.
// Zaman hep dışarıdan verilir; böylece bilgisayar yavaşlasa da saat kaymaz.

export const COLORS = [
  ['#ff9138', 'Turuncu'], ['#ffd426', 'Sarı'], ['#5fd068', 'Yeşil'], ['#18dbce', 'Turkuaz'],
  ['#408cff', 'Mavi'], ['#a574ff', 'Mor'], ['#ff47a6', 'Pembe'], ['#ff5364', 'Kırmızı'],
];
export const MIN_RECORD = 60;      // saniye; bundan kısa çalışma kayda girmez
export const MAX_MINUTES = 240;
export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36);

export function fresh() {
  return {
    v: 1,
    subjects: [
      { id: 'calculus', name: 'Calculus', color: '#ff9138', scene: 'integral' },
      { id: 'programlama', name: 'Programlama', color: '#ffd426', scene: 'python' },
      { id: 'matematik', name: 'Matematik', color: '#408cff', scene: 'gradient' },
      { id: 'olasilik', name: 'Olasılık', color: '#5fd068', scene: 'galton' },
      { id: 'fizik', name: 'Fizik', color: '#ff5364', scene: 'kepler' },
    ],
    sessions: [], active: null,
    plan: { done: {} }, // 30 günlük programda biten bloklar: { '1.0': bittiği an }
    prefs: { minutes: 50, want: 50, subjectId: 'calculus', topic: '', block: undefined, sound: true, rest: 10, sprint: '2027-01-01' },
  };
}

// Bozuk ya da eski dosya uygulamayı açılmaz hâle getirmemeli.
export function repair(raw) {
  const d = fresh();
  if (!raw || typeof raw !== 'object') return d;
  const colors = COLORS.map((c) => c[0]);
  if (Array.isArray(raw.subjects) && raw.subjects.length) {
    d.subjects = raw.subjects.filter((s) => s && s.id && s.name).map((s) => ({
      id: String(s.id), name: String(s.name), color: colors.includes(s.color) ? s.color : colors[0], scene: String(s.scene || 'integral'), ...(s.archived ? { archived: true } : {}),
    }));
  }
  if (!d.subjects.some((s) => !s.archived)) d.subjects = [...fresh().subjects.filter((s) => !d.subjects.some((x) => x.id === s.id)), ...d.subjects];
  if (Array.isArray(raw.sessions)) {
    d.sessions = raw.sessions.filter((s) => s && Number.isFinite(s.start) && Number.isFinite(s.end) && s.worked > 0)
      .map((s) => ({ id: String(s.id || uid()), subjectId: String(s.subjectId), topic: String(s.topic || ''), start: s.start, end: s.end, planned: +s.planned || s.worked, worked: +s.worked, done: !!s.done, ...(isBlock(s.block) ? { block: s.block } : {}) }))
      .sort((a, b) => a.start - b.start);
  }
  for (const [k, t] of Object.entries(raw.plan?.done ?? {})) if (isBlock(k) && Number.isFinite(t)) d.plan.done[k] = t;
  const p = raw.prefs || {};
  d.prefs = {
    minutes: clampMinutes(p.minutes ?? 50), want: clampMinutes(p.want ?? p.minutes ?? 50), block: isBlock(p.block) ? p.block : p.block === null ? null : undefined, topic: String(p.topic || ''), sound: p.sound !== false, rest: [5, 10, 15].includes(p.rest) ? p.rest : 10, sprint: fromISO(p.sprint) ? p.sprint : d.prefs.sprint,
    subjectId: d.subjects.some((s) => s.id === p.subjectId && !s.archived) ? p.subjectId : d.subjects.find((s) => !s.archived).id,
  };
  const a = raw.active;
  if (a && Number.isFinite(a.start) && a.planned > 0 && Number.isFinite(a.before)) d.active = { ...a };
  return d;
}
const isBlock = (k) => { const m = /^(\d{1,2})\.[0-3]$/.exec(typeof k === 'string' ? k : ''); return !!m && +m[1] >= 1 && +m[1] <= 30; };
export const clampMinutes = (m) => Math.max(1, Math.min(MAX_MINUTES, Math.round(+m) || 50));

/* ── Oturum saati ── */
export const begin = (subjectId, topic, minutes, now, block) => ({ id: uid(), subjectId, topic: topic.trim(), start: now, planned: minutes * 60000, before: 0, since: now, seen: now, ...(block ? { block } : {}) });
export const worked = (a, now) => Math.min(a.planned, a.before + (a.since == null ? 0 : Math.max(0, now - a.since)));
export const remaining = (a, now) => a.planned - worked(a, now);
export const pause = (a, now) => a.since == null ? a : { ...a, before: worked(a, now), since: null, seen: now };
export const resume = (a, now) => a.since != null ? a : { ...a, since: now, seen: now };
export const extend = (a, minutes) => ({ ...a, planned: a.planned + minutes * 60000 });
export const endsAt = (a, now) => now + remaining(a, now);
// Uygulama kapanmışsa son görüldüğü ana kadar çalışılmış sayılır, sonrası sayılmaz.
export const recover = (a) => a.since == null ? a : pause(a, Math.max(a.since, a.seen ?? a.since));
export function finish(a, now) {
  const w = worked(a, now), done = w >= a.planned;
  // Sayaç arka planda geç fark etse bile bitiş gerçek bitiş anıdır.
  const end = done && a.since != null ? a.since + (a.planned - a.before) : now;
  return { id: a.id, subjectId: a.subjectId, topic: a.topic, start: a.start, end, planned: Math.round(a.planned / 1000), worked: Math.round(w / 1000), done, ...(a.block ? { block: a.block } : {}) };
}

/* ── Günler ve toplamlar ── */
export const dayStart = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
export const weekStart = (t) => { const d = new Date(dayStart(t)); return addDays(d.getTime(), -((d.getDay() + 6) % 7)); };
export const total = (list) => list.reduce((s, x) => s + x.worked, 0);
export const between = (list, a, b) => list.filter((s) => s.start >= a && s.start < b);

// Kayıtlar ekranının çubukları: haftanın ya da ayın günleri, yılın ayları.
export function buckets(kind, anchor) {
  const d = new Date(anchor), out = [];
  if (kind === 'week') { const w = weekStart(anchor); for (let i = 0; i < 7; i++) out.push([addDays(w, i), addDays(w, i + 1)]); }
  else if (kind === 'month') { let t = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(); while (t < end) { out.push([t, addDays(t, 1)]); t = addDays(t, 1); } }
  else for (let m = 0; m < 12; m++) out.push([new Date(d.getFullYear(), m, 1).getTime(), new Date(d.getFullYear(), m + 1, 1).getTime()]);
  return out;
}
export function shift(kind, anchor, n) {
  const d = new Date(anchor);
  if (kind === 'week') return addDays(weekStart(anchor), 7 * n);
  if (kind === 'month') return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime();
  return new Date(d.getFullYear() + n, 0, 1).getTime();
}
export function bySubject(list) {
  const m = new Map();
  for (const s of list) {
    const e = m.get(s.subjectId) ?? m.set(s.subjectId, { id: s.subjectId, worked: 0, count: 0, topics: new Map() }).get(s.subjectId);
    e.worked += s.worked; e.count++;
    const k = s.topic || ''; e.topics.set(k, (e.topics.get(k) || 0) + s.worked);
  }
  return [...m.values()].map((e) => ({ ...e, topics: [...e.topics].map(([name, w]) => ({ name, worked: w })).sort((a, b) => b.worked - a.worked) })).sort((a, b) => b.worked - a.worked);
}
// Bir derste daha önce çalışılan konular, en son çalışılan üstte.
export function topicsOf(list, subjectId) {
  const m = new Map();
  for (const s of list) if (s.subjectId === subjectId && s.topic) { const k = s.topic.toLocaleLowerCase('tr'); const e = m.get(k) ?? { name: s.topic, worked: 0, last: 0 }; e.worked += s.worked; if (s.start >= e.last) { e.last = s.start; e.name = s.topic; } m.set(k, e); }
  return [...m.values()].sort((a, b) => b.last - a.last);
}

/* ── Overclock: 30 günlük tur ──
   Her gün bir sütun. O gün çalışılan süre arttıkça sütun kademe kademe yanar. */
export const SPRINT = 30;
export const STEPS = [1, 30, 60, 90, 120, 180, 240]; // dakika
export const fromISO = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s ?? ''); if (!m) return 0; const d = new Date(+m[1], m[2] - 1, +m[3]); return d.getMonth() === m[2] - 1 && d.getDate() === +m[3] ? d.getTime() : 0; };
export const toISO = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const level = (sec) => STEPS.filter((m) => sec >= m * 60).length;
export function sprint(sessions, startISO, now, liveSec = 0) {
  const start = fromISO(startISO), today = dayStart(now), day = Math.round((today - start) / 86400000) + 1; // yaz saati geçişinde de tam gün
  const sec = new Array(SPRINT).fill(0);
  for (const s of sessions) { const i = Math.round((dayStart(s.start) - start) / 86400000); if (i >= 0 && i < SPRINT) sec[i] += s.worked; }
  if (day >= 1 && day <= SPRINT) sec[day - 1] += liveSec;
  const past = Math.max(0, Math.min(SPRINT, day)), sum = sec.reduce((a, b) => a + b, 0), lit = sec.filter((x) => x >= 60).length;
  let streak = 0; for (let i = past - 1; i >= 0; i--) { if (sec[i] >= 60) streak++; else if (i !== day - 1) break; }
  const now_ = day >= 1 && day <= SPRINT ? sec[day - 1] : 0, next = STEPS.find((m) => now_ < m * 60);
  return { start, day, sec, sum, lit, streak, today: now_, next: next ? next * 60 - now_ : 0, ghz: past ? sum / 3600 / past : 0, state: day < 1 ? 'before' : day > SPRINT ? 'after' : 'on' };
}

/* ── Yazım ── */
export const pad = (n) => String(n).padStart(2, '0');
export const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000 - 1e-6)); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
export function span(sec) {
  const m = Math.round(sec / 60), h = Math.floor(m / 60);
  return h ? (m % 60 ? `${h} sa ${m % 60} dk` : `${h} sa`) : `${m} dk`;
}
export const hour = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export function dayName(t, now = Date.now()) {
  const a = dayStart(t), b = dayStart(now);
  if (a === b) return 'Bugün';
  if (a === addDays(b, -1)) return 'Dün';
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', ...(new Date(t).getFullYear() !== new Date(now).getFullYear() ? { year: 'numeric' } : {}) });
}

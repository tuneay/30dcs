import test from 'node:test'; import assert from 'node:assert/strict';
import * as c from '../src/core.js'; import * as p from '../src/plan.js';
const M = 60000, T0 = new Date(2027, 0, 1, 10, 0).getTime();
const S = (day, h, min, sub = 'a', topic = '') => { const t = new Date(2027, 0, day, h).getTime(); return { id: `${day}${h}${sub}`, subjectId: sub, topic, start: t, end: t + min * M, planned: min * 60, worked: min * 60, done: true }; };

test('sayaç duvar saatini izler, duraklama sayılmaz', () => {
  let a = c.begin('a', ' türev ', 50, T0);
  assert.equal(a.topic, 'türev');
  assert.equal(c.clock(c.remaining(a, T0)), '50:00');
  assert.equal(c.clock(c.remaining(a, T0 + 1000)), '49:59');
  a = c.pause(a, T0 + 10 * M);
  assert.equal(c.remaining(a, T0 + 99 * M), 40 * M);
  a = c.resume(a, T0 + 30 * M);
  assert.equal(c.endsAt(a, T0 + 30 * M), T0 + 70 * M);
  const r = c.finish(a, T0 + 75 * M); // beş dakika geç fark edildi
  assert.deepEqual([r.worked, r.done, r.end], [3000, true, T0 + 70 * M]);
});
test('erken bitirme gerçek süreyi yazar', () => { const r = c.finish(c.begin('a', '', 50, T0), T0 + 12 * M + 30000); assert.deepEqual([r.worked, r.done], [750, false]); });
test('uzatma kalanı artırır', () => assert.equal(c.remaining(c.extend(c.begin('a', '', 25, T0), 5), T0 + 20 * M), 10 * M));
test('kapanan uygulama son görüldüğü ana kadar sayar', () => { const a = c.recover({ ...c.begin('a', '', 50, T0), seen: T0 + 8 * M }); assert.equal(a.since, null); assert.equal(c.worked(a, T0 + 500 * M), 8 * M); });
test('geri giden saat eksi süre üretmez', () => assert.equal(c.worked(c.begin('a', '', 50, T0), T0 - 5 * M), 0));
test('hafta pazartesi başlar', () => { const b = c.buckets('week', T0); assert.equal(b.length, 7); assert.equal(new Date(b[0][0]).getDay(), 1); assert.equal(new Date(b[0][0]).getDate(), 28); });
test('ay ve yıl kutuları', () => { assert.equal(c.buckets('month', new Date(2028, 1, 9).getTime()).length, 29); assert.equal(c.buckets('year', T0).length, 12); assert.equal(new Date(c.shift('month', new Date(2027, 0, 31).getTime(), 1)).getMonth(), 1); });
test('toplamlar ders ve konuya ayrılır', () => {
  const l = [S(1, 9, 50, 'a', 'Türev'), S(1, 11, 25, 'a', 'Limit'), S(2, 9, 90, 'b')], g = c.bySubject(l);
  assert.deepEqual(g.map((x) => [x.id, x.worked / 60]), [['b', 90], ['a', 75]]);
  assert.equal(g[1].topics[0].name, 'Türev'); assert.equal(c.total(l), 165 * 60);
});
test('konu önerileri büyük küçük harfe takılmaz', () => { const t = c.topicsOf([S(1, 9, 50, 'a', 'İntegral'), S(2, 9, 10, 'a', 'integral'), S(3, 9, 5, 'a', 'Limit')], 'a'); assert.deepEqual(t.map((x) => x.name), ['Limit', 'integral']); assert.equal(t[1].worked, 3600); });
test('süre yazımı', () => assert.deepEqual([0, 59 * 60, 3600, 9000].map(c.span), ['0 dk', '59 dk', '1 sa', '2 sa 30 dk']));
test('bozuk dosya onarılır', () => {
  for (const bad of [null, 5, {}, { subjects: [] }, { sessions: 'x', prefs: null }, { subjects: [{ id: 'z', name: 'Z', archived: true }] }]) { const d = c.repair(bad); assert.ok(d.subjects.some((s) => !s.archived && s.id === d.prefs.subjectId)); }
  const d = c.repair({ sessions: [S(2, 9, 5), { start: 'x' }, S(1, 9, 5)], prefs: { minutes: 9999 } }); assert.equal(d.sessions.length, 2); assert.ok(d.sessions[0].start < d.sessions[1].start); assert.equal(d.prefs.minutes, 240);
});
test('gün adı', () => { assert.equal(c.dayName(T0, T0), 'Bugün'); assert.equal(c.dayName(T0 - 20 * 3600000, T0), 'Dün'); });

test('otuz günlük tur', () => {
  const l = [S(1, 9, 50), S(2, 9, 10), S(2, 12, 20), S(4, 9, 250), S(40, 9, 50)], at = (d) => new Date(2027, 0, d, 15).getTime();
  let s = c.sprint(l, '2027-01-01', at(4)); assert.deepEqual([s.day, s.lit, s.streak, s.state], [4, 3, 1, 'on']); assert.deepEqual(s.sec.slice(0, 4).map(c.level), [2, 2, 0, 7]); assert.equal(s.next, 0);
  s = c.sprint(l, '2027-01-01', at(5)); assert.deepEqual([s.today, s.streak, s.next], [0, 1, 60]); // bugün henüz boş, seri bozulmaz
  s = c.sprint(l, '2027-01-01', at(2), 300); assert.equal(s.today, 35 * 60); assert.equal(s.next, 25 * 60); assert.equal(s.streak, 2);
  assert.equal(c.sprint(l, '2027-01-01', at(30)).state, 'on'); assert.equal(c.sprint(l, '2027-01-01', at(31)).state, 'after'); assert.equal(c.sprint([], '2027-01-03', at(1)).state, 'before');
  assert.equal(c.sprint([], '2027-03-10', new Date(2027, 2, 31, 12).getTime()).day, 22);
  assert.equal(c.fromISO('2027-02-30'), 0); assert.equal(c.repair({ prefs: { sprint: 'x' } }).prefs.sprint, '2027-01-01'); assert.equal(c.toISO(at(4)), '2027-01-04');
});

test('program: 30 gün, 120 blok, 180 saat', () => {
  assert.equal(p.DAYS.length, 30); assert.ok(p.DAYS.every((d, i) => d.n === i + 1 && d.title && d.blocks.length === 4 && d.blocks.every((b) => b.min > 0 && b.what && b.how)));
  assert.equal(p.DAYS.flatMap((d) => d.blocks).reduce((a, b) => a + b.min, 0), 180 * 60);
  const urls = JSON.stringify(p.DAYS).match(/https?:\/\/[^"]+/g); assert.ok(urls.length > 50); for (const u of urls) assert.doesNotThrow(() => new URL(u));
});
test('sıradaki blok: önce bugün, sonra geride kalan, sonra gelecek', () => {
  const all = (d) => Object.fromEntries([0, 1, 2, 3].map((i) => [p.key(d, i), 1]));
  assert.equal(p.nextBlock({}, 1), '1.0'); assert.equal(p.nextBlock({ '3.0': 1, '3.2': 1 }, 3), '3.1'); assert.equal(p.nextBlock(all(3), 3), '1.0');
  assert.equal(p.nextBlock({ ...all(1), ...all(2) }, 2), '3.0'); assert.equal(p.nextBlock(Object.assign({}, ...p.DAYS.map((d) => all(d.n))), 30), null); assert.equal(p.nextBlock({}, -4), '1.0'); assert.equal(p.nextBlock({}, 99), '30.0');
});
test('blok süresi seçili süreyi aşmaz, az kalanı tek oturumda bitirir', () => {
  const m = p.parse('1.0').min; assert.equal(m, 120); assert.equal(p.minutesFor('1.0', 0, 50), 50); assert.equal(p.minutesFor('1.0', 60 * 60, 50), 60); assert.equal(p.minutesFor('1.0', 100 * 60, 50), 20); assert.equal(p.minutesFor('1.0', 119 * 60, 50), 50); assert.equal(p.minutesFor('x', 0, 50), 50);
});
test('her blok var olan bir derse yazılır, konusu alana sığar', () => { const ids = c.fresh().subjects.map((s) => s.id); for (const d of p.DAYS) d.blocks.forEach((_, i) => { assert.ok(ids.includes(p.subjectFor(d.n, i))); const t = p.topicFor(p.key(d.n, i)); assert.ok(t && t.length <= 80); }); });
test('blok kaydı oturumdan dosyaya taşınır, bozuk anahtar elenir', () => {
  const r = c.finish(c.begin('a', 'x', 50, T0, '2.1'), T0 + 30 * M); assert.equal(r.block, '2.1'); assert.equal('block' in c.finish(c.begin('a', 'x', 50, T0), T0 + 30 * M), false);
  const d = c.repair({ sessions: [r, { ...r, id: 'q', block: '77.9' }], plan: { done: { '1.0': 5, '31.0': 5, '2.4': 5, x: 1, '2.1': 'z' } }, prefs: { block: '2.1', minutes: 20, want: 50 } });
  assert.deepEqual(d.plan.done, { '1.0': 5 }); assert.deepEqual(d.sessions.map((s) => s.block), ['2.1', undefined]); assert.deepEqual([d.prefs.block, d.prefs.minutes, d.prefs.want], ['2.1', 20, 50]); assert.equal(p.spent(d.sessions)['2.1'], 1800);
  assert.equal(c.repair({ prefs: { block: null } }).prefs.block, null); assert.equal(c.repair({ prefs: { minutes: 30 } }).prefs.want, 30); assert.equal(c.repair({ prefs: {} }).prefs.block, undefined);
});

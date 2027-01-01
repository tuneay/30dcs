// Gerçek uygulamayı açıp baştan sona sürer: node test/desktop.cjs (ekransız makinede xvfb-run ile)
const { _electron } = require('playwright'); const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), '30dcs-')); fs.writeFileSync(path.join(dir, '30dcs.json'), JSON.stringify({ prefs: { sprint: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) } })); const shots = path.join(root, 'scratch'); fs.mkdirSync(shots, { recursive: true });
const exe = process.env.APP_EXE, file = () => JSON.parse(fs.readFileSync(path.join(dir, '30dcs.json'), 'utf8')), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const open = async () => { const app = await _electron.launch({ ...(exe ? { executablePath: exe, args: ['--no-sandbox'] } : { executablePath: require('electron'), args: ['--no-sandbox', root] }), env: { ...process.env, DCS_DATA: dir } }); const p = await app.firstWindow(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); await p.waitForSelector('#go, #hold', { timeout: 15000 }); await wait(1900); return { app, p, errs }; };
const ok = (t) => console.log('✓', t);
(async () => {
  let { app, p, errs } = await open();
  assert.equal(await p.title(), '30Dcs+'); await p.screenshot({ path: path.join(shots, 'el-setup.png') }); assert.match(await p.locator('.ticker').textContent(), /gün|yanma|başl/); ok('açıldı');
  assert.deepEqual(await p.evaluate(() => [__app.data.prefs.block, __app.data.prefs.subjectId]), ['1.0', 'matematik']); assert.match(await p.locator('.ofplan').textContent(), /1\. gün/); ok('bugünün ilk bloğu hazır geliyor');
  await p.keyboard.press('2'); await p.keyboard.press('5'); assert.equal(await p.evaluate(() => __app.data.prefs.minutes), 25); ok('rakam yazınca süre değişiyor');
  await p.keyboard.press('ArrowUp'); await p.keyboard.press('Shift+ArrowDown'); assert.equal(await p.evaluate(() => __app.data.prefs.minutes), 29); ok('oklar');
  await p.click('.pick'); await p.click('.popover >> text=Calculus'); await p.fill('#topic', 'Zincir kuralı'); await p.keyboard.press('Enter'); await p.waitForSelector('#hold'); ok('Enter başlatıyor');
  await wait(2300); await p.evaluate(() => __app.shiftTime(12 * 60000)); await wait(300);
  await p.keyboard.press('m'); const mini = app.windows().find((w) => w !== p) ?? await app.waitForEvent('window'); await mini.waitForSelector('.now b'); await wait(1500);
  assert.match(await mini.locator('#digits').getAttribute('data-len'), /5/); assert.equal(await mini.locator('.now b').textContent(), 'Calculus');
  await mini.evaluate(() => document.body.classList.add('over')); await wait(400); await mini.screenshot({ path: path.join(shots, 'el-mini.png') });
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => w.isVisible()).length), 1); ok('küçük pencere, ana pencere gizli');
  await mini.evaluate(() => window.desktop.act('hold')); await wait(500); assert.equal(await p.evaluate(() => __app.data.active.since), null); ok('küçük pencereden duraklatma');
  await mini.evaluate(() => window.desktop.act('hold')); await wait(300);
  // gizli pencerede bitiş: ana süreçteki alarm uyandırmalı
  await p.evaluate(() => { const a = __app.data.active, left = a.planned - a.before - (Date.now() - a.since); a.before += left - 2500; }); await mini.evaluate(() => { window.desktop.act('hold'); setTimeout(() => window.desktop.act('hold'), 200); });
  await p.waitForSelector('#again', { timeout: 8000, state: 'attached' }); await wait(900);
  assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 1); let d = file(); assert.equal(d.sessions.length, 1); assert.equal(d.sessions[0].topic, 'Zincir kuralı'); assert.equal(d.sessions[0].block, undefined); assert.equal(d.sessions[0].worked, 29 * 60); assert.equal(d.sessions[0].done, true); assert.equal(d.active, null); ok('süre doldu, kayıt diskte, küçük pencere kapandı');
  const look = () => Promise.all([p.evaluate(() => ({ phase: __app.phase, hidden: document.hidden, focus: document.hasFocus(), on: document.activeElement?.outerHTML.slice(0, 90) })), app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => ({ seen: w.isVisible(), focus: w.isFocused() })))]).then((x) => JSON.stringify(x));
  // pencere öne gelince kimsenin seçmediği düğme odakta kalmamalı (macOS ilk düğmeyi kendisi seçer)
  const front = (here) => app.evaluate(({ BrowserWindow }, here) => BrowserWindow.getAllWindows()[0].webContents.send('front', here), here);
  assert.equal(await p.evaluate(() => document.activeElement.tagName), 'BODY', await look()); await front(false); await wait(150); await p.evaluate(() => document.querySelector('.over').focus()); await front(true); await wait(450); assert.equal(await p.evaluate(() => document.activeElement.tagName), 'BODY'); ok('öne gelen pencerede Boşluk saatin');
  await p.keyboard.press('Space'); await p.waitForSelector('#go', { timeout: 8000 }).catch(async (e) => { throw new Error(`${e.message.split('\n')[0]} ${await look()}`); }); await wait(500); await p.keyboard.press('Space'); await p.waitForSelector('#hold'); ok('Boşluk ile yenisi');
  await wait(600); await p.evaluate(() => __app.shiftTime(6 * 60000)); await wait(400); await app.close(); assert.ok(file().active); 
  ({ app, p, errs } = await open()); assert.equal(await p.evaluate(() => __app.phase), 'run'); const w = await p.evaluate(() => [__app.data.active.since, Math.round(__app.data.active.before / 60000)]); assert.deepEqual(w, [null, 6]); ok('kapanıp açılınca yarım çalışma duraklatılmış bekliyor');
  await p.waitForSelector('.notice'); await p.click('text=Bitir'); await p.waitForSelector('#again'); await wait(300); assert.equal(file().sessions.length, 2); assert.equal(file().sessions[1].done, false); ok('erken bitirme');
  await p.click('text=Kaydı sil'); await wait(400); assert.equal(file().sessions.length, 1); await p.click('text=Geri al'); await wait(400); assert.equal(file().sessions.length, 2); ok('silme ve geri alma');
  await p.keyboard.press('k'); await p.waitForSelector('.records .rec'); await p.hover('.rec'); await p.click('.rec >> [aria-label="Konuyu düzenle"]'); await p.keyboard.type('Türev'); await p.keyboard.press('Enter'); await wait(400); assert.equal(file().sessions[1].topic, 'Türev'); await p.keyboard.press('Escape'); ok('konu sonradan düzeltiliyor');
  await wait(300); await p.click('.pick'); await p.click('text=Ders ekle'); await p.fill('#subjectName', 'calculus'); await p.click('.popover >> text=Ekle'); assert.match(await p.locator('.bad').first().textContent(), /zaten var/); await p.fill('#subjectName', 'Kimya'); await p.keyboard.press('Enter'); await wait(400); d = file(); assert.equal(d.subjects.at(-1).name, 'Kimya'); assert.equal(d.prefs.subjectId, d.subjects.at(-1).id); ok('ders ekleme');
  await p.keyboard.press('Escape'); await p.evaluate(() => __app.stage.g.ok).then((v) => assert.ok(v, 'sahne çizilmiyor')); await app.close();
  fs.writeFileSync(path.join(dir, '30dcs.json'), '{bozuk'); ({ app, p } = await open()); assert.ok(await p.evaluate(() => __app.data.sessions.length) >= 1); assert.ok(fs.existsSync(path.join(dir, '30dcs.json.bozuk'))); ok('bozuk dosyada yedekten dönüyor'); await app.close();
  assert.deepEqual(errs, []); console.log('hepsi geçti'); process.exit(0);
})().catch((e) => { console.error('✗', e.message); process.exit(1); });

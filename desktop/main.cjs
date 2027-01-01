const { app, BrowserWindow, Menu, Notification, ipcMain, powerMonitor, screen, session, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path');

const MAC = process.platform === 'darwin', WIN = process.platform === 'win32';
if (process.env.DCS_DATA) app.setPath('userData', process.env.DCS_DATA); // yalnızca testler için
app.setAppUserModelId('com.dcs30.app');
if (!app.requestSingleInstanceLock()) app.quit();
// Ekran kartı kullanılamıyorsa sahne yazılımla çizilir. Uygulama internete hiç çıkmaz.
app.commandLine.appendSwitch('enable-unsafe-swiftshader'); app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('disable-background-networking');
// Chromium'un kendi istekleri (yazım denetimi sözlüğü gibi) webRequest'e uğramaz; hiçbir ad çözülmeyince onlar da çıkamaz
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND'); app.commandLine.appendSwitch('no-proxy-server');

const dir = () => app.getPath('userData'), FILE = () => path.join(dir(), '30dcs.json'), SPACE = () => path.join(dir(), 'pencere.json');
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
// Önce yanına yazılır, sonra yer değiştirir; elektrik kesilse bile dosya yarım kalmaz. Bir önceki hâli yedekte durur.
function write(f, data, backup) {
  try {
    fs.mkdirSync(dir(), { recursive: true }); const tmp = `${f}.tmp`, fd = fs.openSync(tmp, 'w');
    try { fs.writeSync(fd, JSON.stringify(data)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    if (backup && read(f)) fs.copyFileSync(f, `${f}.yedek`);
    fs.renameSync(tmp, f); return true;
  } catch (e) { console.error(e); return false; }
}
function loadData() {
  const d = read(FILE()); if (d) return d;
  if (fs.existsSync(FILE())) try { fs.copyFileSync(FILE(), `${FILE()}.bozuk`); } catch { /* okunamıyorsa kopyası da alınamaz */ }
  return read(`${FILE()}.yedek`);
}

let win, mini, board, leaving = false, state = null, alarm = null, hover = null, backedUp = 0;
const send = (w, ...a) => { if (w && !w.isDestroyed()) w.webContents.send(...a); };
const prefs = { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, preload: path.join(__dirname, 'preload.cjs'), autoplayPolicy: 'no-user-gesture-required' };
const page = (f) => path.join(__dirname, '..', 'app', f);
function lock(w) { w.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; }); w.webContents.on('will-navigate', (e) => e.preventDefault()); for (const e of ['focus', 'show', 'blur']) w.on(e, () => send(w, 'front', e !== 'blur')); }

function visible(b) { // Çıkarılmış bir ekranda kalan pencere geri getirilir
  if (!b) return null;
  return screen.getAllDisplays().some(({ workArea: a }) => b.x + b.width > a.x + 80 && b.x < a.x + a.width - 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 60) ? b : null;
}
function createMain() {
  const s = read(SPACE()) ?? {}, b = visible(s.main), a = screen.getPrimaryDisplay().workAreaSize;
  win = new BrowserWindow({
    ...(b ?? { width: Math.min(1240, a.width - 40), height: Math.min(800, a.height - 40) }), minWidth: 820, minHeight: 620, show: false, title: '30Dcs+', backgroundColor: '#111112',
    titleBarStyle: MAC ? 'hiddenInset' : 'hidden', ...(MAC ? { trafficLightPosition: { x: 18, y: 13 } } : { titleBarOverlay: { color: '#d4f53a', symbolColor: '#131313', height: 40 } }),
    icon: path.join(__dirname, 'icon.png'), webPreferences: prefs,
  });
  lock(win); win.loadFile(page('index.html'), process.env.DCS_DATA ? { hash: 'test' } : {});
  leaving = false; win.once('ready-to-show', () => { if (s.max) win.maximize(); win.show(); if (s.boardOpen) openBoard(false); });
  const keep = () => { if (!win.isMinimized() && win.isVisible()) write(SPACE(), { ...read(SPACE()), main: win.getNormalBounds(), max: win.isMaximized() }); };
  win.on('close', () => { leaving = true; keep(); keepBoard(); }); win.on('closed', () => { win = null; for (const w of [mini, board]) if (w && !w.isDestroyed()) w.destroy(); });
  win.on('enter-full-screen', () => send(win, 'action', 'full', true)); win.on('leave-full-screen', () => send(win, 'action', 'full', false));
  win.on('focus', () => win.flashFrame(false));
}
function openMini() {
  if (mini && !mini.isDestroyed()) return;
  const size = { width: 300, height: 150 }, a = screen.getDisplayMatching(win.getBounds()).workArea, old = visible(read(SPACE())?.mini);
  mini = new BrowserWindow({ ...size, x: old?.x ?? a.x + a.width - size.width - 24, y: old?.y ?? a.y + 24, frame: false, resizable: false, maximizable: false, fullscreenable: false, alwaysOnTop: true, show: false, title: '30Dcs+', backgroundColor: '#111112', icon: path.join(__dirname, 'icon.png'), webPreferences: prefs });
  mini.setAlwaysOnTop(true, 'floating'); if (MAC) mini.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  lock(mini); mini.loadFile(page('mini.html'));
  mini.webContents.once('did-finish-load', () => { send(mini, 'mini', state); mini.show(); win?.hide(); });
  // Sürükleme alanı fare olaylarını yutar; imlecin üstünde olup olmadığına buradan bakılır
  let over = null; hover = setInterval(() => { if (!mini || mini.isDestroyed()) return; const p = screen.getCursorScreenPoint(), b = mini.getBounds(), o = p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height; if (o !== over) send(mini, 'over', over = o); }, 120);
  mini.on('close', () => { clearInterval(hover); write(SPACE(), { ...read(SPACE()), mini: mini.getBounds() }); });
  mini.on('closed', () => { mini = null; if (win && !win.isVisible()) { win.show(); send(win, 'action', 'shown'); } });
}
// Program penceresi: ikinci ekran varsa orada ve tam boy açılır, yeri ve açık olduğu hatırlanır
const keepBoard = () => { if (board && !board.isDestroyed() && !board.isMinimized()) write(SPACE(), { ...read(SPACE()), board: board.getNormalBounds(), boardMax: board.isMaximized(), boardMulti: screen.getAllDisplays().length > 1, boardOpen: true }); };
function openBoard(focus = true) {
  if (!win) return; if (board && !board.isDestroyed()) { if (board.isMinimized()) board.restore(); board.show(); return; }
  const s = read(SPACE()) ?? {}, here = screen.getDisplayMatching(win.getBounds()), there = screen.getAllDisplays().find((d) => d.id !== here.id), a = (there ?? here).workArea, old = s.boardMulti === !!there ? visible(s.board) : null;
  const w = Math.min(a.width - 80, there ? 1600 : 1280), hh = Math.min(a.height - 80, there ? 1000 : 820), max = old ? s.boardMax : !!there;
  board = new BrowserWindow({
    ...(old ?? { x: Math.round(a.x + (a.width - w) / 2), y: Math.round(a.y + (a.height - hh) / 2), width: w, height: hh }), minWidth: 720, minHeight: 620, show: false, title: '30Dcs+ Program', backgroundColor: '#111112',
    titleBarStyle: MAC ? 'hiddenInset' : 'hidden', ...(MAC ? { trafficLightPosition: { x: 18, y: 15 } } : { titleBarOverlay: { color: '#111112', symbolColor: '#cfccc6', height: 44 } }), icon: path.join(__dirname, 'icon.png'), webPreferences: prefs,
  });
  lock(board); board.loadFile(page('index.html'), { hash: process.env.DCS_DATA ? 'program-test' : 'program' });
  board.once('ready-to-show', () => { if (max) board.maximize(); if (focus) board.show(); else { board.showInactive(); win?.focus(); } keepBoard(); });
  board.on('enter-full-screen', () => send(board, 'action', 'full', true)); board.on('leave-full-screen', () => send(board, 'action', 'full', false));
  board.on('close', () => { if (!leaving) { keepBoard(); write(SPACE(), { ...read(SPACE()), boardOpen: false }); } }); board.on('closed', () => { board = null; send(win, 'board-open', false); });
  send(win, 'board-open', true);
}
const closeMini = (focus = true) => { if (!mini || mini.isDestroyed()) return; if (win) { focus ? win.show() : win.showInactive(); send(win, 'action', 'shown'); } mini.close(); };

ipcMain.handle('load', loadData);
ipcMain.handle('save', (_, data) => { if (!data || !Array.isArray(data.subjects)) return false; const due = Date.now() - backedUp > 60000; if (due) backedUp = Date.now(); return write(FILE(), data, due); });
ipcMain.on('notify', (_, title, body) => {
  closeMini(false); if (win && !win.isFocused()) win.flashFrame(true);
  if (Notification.isSupported()) { const n = new Notification({ title: String(title), body: String(body), silent: true }); n.on('click', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } }); n.show(); }
});
ipcMain.on('progress', (_, p, paused) => win?.setProgressBar(p < 0 ? -1 : Math.max(.001, Math.min(1, p)), { mode: p < 0 ? 'none' : paused ? 'paused' : 'normal' }));
// Simge durumundaki pencerede tarayıcı zamanlayıcıları ağırlaşır; bitiş anını ana süreç haber verir
ipcMain.on('alarm', (_, at) => { clearTimeout(alarm); alarm = null; if (Number.isFinite(at)) { const wait = () => { const d = at - Date.now(); alarm = setTimeout(() => at - Date.now() > 20 ? wait() : send(win, 'action', 'due'), Math.max(10, Math.min(d, 30000))); }; wait(); } });
ipcMain.on('quiet', (_, q) => { if (WIN) try { win?.setTitleBarOverlay({ color: q ? '#111111' : '#d4f53a', symbolColor: q ? '#4a4a4a' : '#131313', height: 40 }); } catch { /* tam ekranda başlık yok */ } });
ipcMain.on('fullscreen', (e) => { const w = BrowserWindow.fromWebContents(e.sender); w?.setFullScreen(!w.isFullScreen()); });
ipcMain.on('board', (_, on) => on ? openBoard() : board?.close());
ipcMain.on('board-state', (_, s) => send(board, 'board-state', s));
ipcMain.on('board-act', (e, a, ...v) => { if (e.sender === board?.webContents && ['ready', 'tick', 'start', 'hold', 'finish'].includes(a)) send(win, 'board-act', a, ...v); });
ipcMain.on('mini', (_, on) => on ? openMini() : closeMini());
ipcMain.on('mini-state', (_, s) => { state = s; send(mini, 'mini', s); });
ipcMain.on('act', (_, a) => { if (['start', 'hold', 'again'].includes(a)) send(win, 'action', a); });

app.on('second-instance', () => { if (mini) closeMini(); else if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  session.defaultSession.setSpellCheckerEnabled(false); session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_, done) => done({ cancel: true }));
  createMain(); powerMonitor.on('suspend', () => send(win, 'action', 'sleep'));
  app.on('activate', () => { if (!win) createMain(); });
});
app.on('window-all-closed', () => app.quit());

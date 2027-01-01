// Masaüstü ve tarayıcı arasındaki tek fark burada durur.
const d = window.desktop;
const KEY = '30dcs.v1';
const noop = () => {};

// Tarayıcıda program penceresi bu sayfanın ikinci kopyasıdır; iki kopya mesajla konuşur.
function web() {
  const home = location.protocol === 'file:' ? '*' : location.origin, mine = (e) => (home === '*' ? e.origin === 'null' || e.origin === 'file://' : e.origin === home) && e.data && typeof e.data === 'object';
  let board = null, opened = noop, asked = noop, watch = 0;
  const post = (w, m) => { try { w?.postMessage(m, home); } catch { /* pencere kapanmış */ } };
  const look = () => { clearInterval(watch); watch = setInterval(() => { if (board?.closed) { board = null; clearInterval(watch); opened(false); } }, 800); };
  return {
    board: (on) => { if (!on) { board?.close(); board = null; opened(false); return true; } board = window.open(`${location.href.split('#')[0]}#program`, 'dcs-program', `popup,width=${Math.round(screen.availWidth * .86)},height=${Math.round(screen.availHeight * .86)}`); if (!board) return false; look(); opened(true); return true; },
    boardState: (s) => post(board, { dcs: 'state', s }),
    onBoardOpen: (f) => { opened = f; },
    onBoardAct: (f) => { asked = f; addEventListener('message', (e) => { if (!mine(e) || e.data.dcs !== 'act' || !Array.isArray(e.data.a)) return; if (board !== e.source) { board = e.source; look(); opened(true); } asked(...e.data.a); }); },
    boardAct: (...a) => post(window.opener, { dcs: 'act', a }),
    onBoard: (f) => { addEventListener('message', (e) => { if (mine(e) && e.source === window.opener && e.data.dcs === 'state') f(e.data.s); }); setInterval(() => post(window.opener, { dcs: 'act', a: ['ready'] }), 4000); },
  };
}
export const platform = d ? {
  desktop: true, mac: d.platform === 'darwin', load: d.load, save: d.save, notify: d.notify, progress: d.progress, alarm: d.alarm, quiet: d.quiet,
  mini: d.mini, miniState: d.miniState, onAction: d.onAction, fullscreen: d.fullscreen,
  board: (on) => { d.board(on); return true; }, boardState: d.boardState, boardAct: d.boardAct, onBoard: d.onBoard, onBoardAct: d.onBoardAct, onBoardOpen: d.onBoardOpen,
} : {
  desktop: false, mac: /Mac/.test(navigator.platform),
  load: async () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  save: async (data) => { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; } },
  notify: (title, body) => { try { if (Notification.permission === 'granted') new Notification(title, { body }); } catch { /* izin yok */ } },
  ask: () => { try { if (Notification.permission === 'default') Notification.requestPermission(); } catch { /* desteklenmiyor */ } },
  progress: noop, alarm: noop, quiet: noop, mini: null, miniState: noop, onAction: noop, ...web(),
  fullscreen: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(noop),
};

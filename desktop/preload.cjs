const { contextBridge, ipcRenderer: ipc } = require('electron');
const on = (ch) => (fn) => { ipc.on(ch, (_, ...a) => fn(...a)); };
contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform, load: () => ipc.invoke('load'), save: (d) => ipc.invoke('save', d),
  notify: (t, b) => ipc.send('notify', t, b), progress: (p, paused) => ipc.send('progress', p, paused), alarm: (t) => ipc.send('alarm', t), quiet: (q) => ipc.send('quiet', q),
  fullscreen: () => ipc.send('fullscreen'), mini: (v) => ipc.send('mini', v), miniState: (s) => ipc.send('mini-state', s), act: (a) => ipc.send('act', a),
  board: (v) => ipc.send('board', !!v), boardState: (s) => ipc.send('board-state', s), boardAct: (...a) => ipc.send('board-act', ...a), onBoard: on('board-state'), onBoardAct: on('board-act'), onBoardOpen: on('board-open'),
  onAction: on('action'), onMini: on('mini'), onOver: on('over'),
});
// macOS öne gelen pencerede, Tab'a basılmış gibi, ilk düğmeyi seçer; o zaman Boşluk saate değil o düğmeye gider. Kullanıcının seçmediği düğme bırakılır.
let kept = null, used = 0;
for (const t of ['keydown', 'pointerdown']) addEventListener(t, () => { used = Date.now(); }, true);
ipc.on('front', (_, here) => {
  if (!here) { kept = document.activeElement; return; }
  const from = Date.now(); for (const ms of [0, 80, 300]) setTimeout(() => { const el = document.activeElement; if (used < from && el !== kept && el?.matches('button, a')) el.blur(); }, ms);
});

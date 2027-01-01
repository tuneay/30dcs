const { contextBridge, ipcRenderer: ipc } = require('electron');
const on = (ch) => (fn) => { ipc.on(ch, (_, ...a) => fn(...a)); };
contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform, load: () => ipc.invoke('load'), save: (d) => ipc.invoke('save', d),
  notify: (t, b) => ipc.send('notify', t, b), progress: (p, paused) => ipc.send('progress', p, paused), alarm: (t) => ipc.send('alarm', t), quiet: (q) => ipc.send('quiet', q),
  fullscreen: () => ipc.send('fullscreen'), mini: (v) => ipc.send('mini', v), miniState: (s) => ipc.send('mini-state', s), act: (a) => ipc.send('act', a),
  board: (v) => ipc.send('board', !!v), boardState: (s) => ipc.send('board-state', s), boardAct: (...a) => ipc.send('board-act', ...a), onBoard: on('board-state'), onBoardAct: on('board-act'), onBoardOpen: on('board-open'),
  onAction: on('action'), onMini: on('mini'), onOver: on('over'),
});

'use strict';
// Güvenli köprü: contextIsolation açık, renderer'a yalnızca beyaz listedeki işlevler verilir.
const { contextBridge, ipcRenderer } = require('electron');

const on = (ch, cb) => {
  const h = (_e, d) => cb(d);
  ipcRenderer.on(ch, h);
  return () => ipcRenderer.removeListener(ch, h);
};

const ACTIONS = new Set([
  'classic', 'rescan', 'openLogs', 'resetLayout', 'safeMode', 'normalMode', 'quit', 'keyboard', 'identify',
  'pickWallpaper', 'addFolder', 'checkUpdate', 'restoreIcons', 'retry', 'reloadUi', 'pickCss',
]);

contextBridge.exposeInMainWorld('mog', {
  isElectron: true,
  init: () => ipcRenderer.invoke('mog:init'),
  setState: (key, value) => ipcRenderer.invoke('mog:setState', String(key), value),
  getIndex: () => ipcRenderer.invoke('mog:getIndex'),
  icon: (id, size) => ipcRenderer.invoke('mog:icon', String(id), Number(size) || 128),
  open: (id) => ipcRenderer.invoke('mog:open', String(id)),
  reveal: (id) => ipcRenderer.invoke('mog:reveal', String(id)),
  openKnown: (name) => ipcRenderer.invoke('mog:openKnown', String(name)),
  weather: (city) => ipcRenderer.invoke('mog:weather', String(city)),
  ready: () => ipcRenderer.send('mog:ready'),
  action: (name, arg) => (ACTIONS.has(name) ? ipcRenderer.invoke('mog:action', name, arg) : Promise.resolve(null)),
  onState: (cb) => on('mog:state', cb),
  onIndex: (cb) => on('mog:index', cb),
  onStats: (cb) => on('mog:stats', cb),
  onDisplays: (cb) => on('mog:displays', cb),
  onPaused: (cb) => on('mog:paused', cb),
  onIdentify: (cb) => on('mog:identify', cb),
  onNotify: (cb) => on('mog:notify', cb),
  onClassic: (cb) => on('mog:classic', cb),
});

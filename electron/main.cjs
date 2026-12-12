'use strict';
/**
 * MOG Desktop – ana süreç.
 *  - Her monitör için çerçevesiz bir "masaüstü katmanı" penceresi (diğer uygulamaların arkasında).
 *  - Arayüz yüklendiği DOĞRULANMADAN Windows simgeleri gizlenmez.
 *  - Çökme / yükleme hatasında katmanlar kapatılır, simgeler geri gelir, kurtarma penceresi açılır.
 */
const { app, BrowserWindow, screen, ipcMain, Tray, Menu, globalShortcut, shell, dialog, nativeImage, net } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');

const log = require('./lib/log.cjs');
const store = require('./lib/store.cjs');
const helper = require('./lib/winhelper.cjs');
const icons = require('./lib/icons.cjs');
const scanner = require('./lib/scanner.cjs');
const K = require('./lib/classifier.cjs');

const userData = app.getPath('userData');
log.init(path.join(userData, 'logs'));
process.on('uncaughtException', (e) => { log.error('uncaughtException', e); });
process.on('unhandledRejection', (e) => { log.error('unhandledRejection', e); });

// ---------- Açılış sayacı / güvenli mod ----------
const bootFile = path.join(userData, 'boot.json');
const safeFlag = path.join(userData, 'safe-mode.flag');
const iconFlag = path.join(userData, 'icons-hidden.flag');
function readJson(f, d) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } }
function writeJson(f, v) { try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v)); } catch { /* yoksay */ } }

const boot = readJson(bootFile, { attempts: 0 });
const tooManyFailures = boot.attempts >= 3;
let safeMode = process.argv.includes('--safe-mode') || fs.existsSync(safeFlag) || tooManyFailures;
if (safeMode) app.disableHardwareAcceleration();
writeJson(bootFile, { attempts: tooManyFailures ? 0 : boot.attempts + 1 });
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

// ---------- Durum ----------
const IS_DEV = !!process.env.MOG_DEV_URL;
const UI_FILE = path.join(__dirname, '..', 'dist', 'index.html');
const PRELOAD = path.join(__dirname, 'preload.cjs');
const layers = new Map(); // displayId -> { win, ready, retries }
let recoveryWin = null;
let tray = null;
let classic = false;
let paused = false;
let quitting = false;
let uiVerified = false;
let readyTimer = null;
let index = { items: [], groups: [], scannedAt: 0 };
const byId = new Map();
let scanning = false;
let watchers = [];
let statsTimer = null;
let fsTimer = null;
let bottomTimer = null;
let lastCpu = null;

const isWin = process.platform === 'win32';
const send = (ch, data, except) => {
  for (const l of layers.values()) if (!l.win.isDestroyed() && l.win.webContents !== except) l.win.webContents.send(ch, data);
};
const notify = (title, body) => send('mog:notify', { title, body, at: Date.now() });
const settings = () => store.get('settings', {}) || {};

// ---------- Monitörler ----------
function displayList() {
  const all = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay().id;
  const sorted = all.slice().sort((a, b) => (a.id === primary ? -1 : b.id === primary ? 1 : a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y));
  return sorted.map((d, i) => ({
    id: d.id, index: i + 1, primary: d.id === primary, label: d.label || `Monitör ${i + 1}`,
    bounds: d.bounds, workArea: d.workArea, scaleFactor: d.scaleFactor, rotation: d.rotation,
    physical: { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) },
    refreshRate: d.displayFrequency || 60,
  }));
}

function placeLayer(win) {
  if (!win || win.isDestroyed()) return;
  helper.bottom(win);
}

function createLayer(d) {
  const win = new BrowserWindow({
    x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
    frame: false, show: false, skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, hasShadow: false, focusable: false, enableLargerThanScreen: true, title: 'MOG Desktop',
    backgroundColor: '#0a0920', type: isWin ? 'toolbar' : undefined, thickFrame: false,
    webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, spellcheck: false },
  });
  const layer = { win, ready: false, retries: 0, displayId: d.id };
  layers.set(d.id, layer);
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!/^file:|^http:\/\/localhost/.test(url)) e.preventDefault(); });
  win.once('ready-to-show', () => {
    if (classic) return;
    win.showInactive();
    win.setBounds(d.bounds);
    setTimeout(() => { if (!win.isDestroyed()) { win.setBounds(currentBounds(d.id) || d.bounds); placeLayer(win); } }, 150);
    placeLayer(win);
  });
  win.on('show', () => placeLayer(win));
  win.on('restore', () => placeLayer(win));
  win.on('minimize', () => { if (!classic && !win.isDestroyed()) { win.restore(); placeLayer(win); } });
  win.on('blur', () => { if (!win.isDestroyed()) { win.setFocusable(false); placeLayer(win); } });
  win.on('unresponsive', () => {
    log.warn('Katman yanıt vermiyor', d.id);
    setTimeout(() => { if (!win.isDestroyed() && layers.has(d.id)) { log.warn('Yanıtsız katman yeniden yükleniyor'); win.webContents.reload(); } }, 15000);
  });
  win.webContents.on('did-fail-load', (_e, code, desc, url, isMain) => {
    if (!isMain) return;
    log.error('did-fail-load', code, desc, url);
    if (!quitting) recover(`Arayüz yüklenemedi: ${desc} (${code})`);
  });
  win.webContents.on('render-process-gone', (_e, det) => {
    log.error('render-process-gone', det);
    if (quitting) return;
    layer.retries++;
    if (layer.retries > 2) return recover(`Arayüz süreci çöktü (${det.reason})`);
    setTimeout(() => { if (!win.isDestroyed()) loadUi(win, d); }, 800);
  });
  win.on('closed', () => { layers.delete(d.id); });
  loadUi(win, d);
  return layer;
}

function currentBounds(id) {
  const d = screen.getAllDisplays().find((x) => x.id === id);
  return d ? d.bounds : null;
}

function loadUi(win, d) {
  const query = { display: String(d.id) };
  if (process.env.MOG_DEV_URL) win.loadURL(`${process.env.MOG_DEV_URL}?display=${d.id}`).catch((e) => log.error('loadURL', e));
  else if (!fs.existsSync(UI_FILE)) recover('dist/index.html bulunamadı (arayüz derlenmemiş).');
  else win.loadFile(UI_FILE, { query }).catch((e) => log.error('loadFile', e));
}

function createLayers() {
  const list = displayList();
  const use = safeMode ? list.slice(0, 1) : list;
  for (const d of use) if (!layers.has(d.id)) createLayer(d);
  clearTimeout(readyTimer);
  if (!uiVerified) {
    readyTimer = setTimeout(() => {
      if (!uiVerified && !quitting) recover('Arayüz 25 saniye içinde hazır olmadı (siyah ekran koruması).');
    }, 25000);
  }
}

let syncTimer = null;
function syncDisplays() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    if (quitting || recoveryWin) return;
    const list = displayList();
    const use = safeMode ? list.slice(0, 1) : list;
    const ids = new Set(use.map((d) => d.id));
    for (const [id, l] of layers) if (!ids.has(id)) { layers.delete(id); try { l.win.destroy(); } catch { /* yoksay */ } }
    for (const d of use) {
      const l = layers.get(d.id);
      if (!l) { createLayer(d); continue; }
      l.win.setBounds(d.bounds);
      setTimeout(() => { if (!l.win.isDestroyed()) { l.win.setBounds(d.bounds); placeLayer(l.win); } }, 200);
    }
    send('mog:displays', list);
    log.info('Monitörler güncellendi', list.map((d) => `${d.index}:${d.bounds.width}x${d.bounds.height}@${d.scaleFactor}`).join(' '));
    updateTray();
  }, 600);
}

// ---------- Başarı doğrulama / kurtarma ----------
async function onAllReady() {
  if (uiVerified) return;
  uiVerified = true;
  clearTimeout(readyTimer);
  writeJson(bootFile, { attempts: 0 });
  log.info('Arayüz doğrulandı');
  if (!safeMode && !classic && settings().hideDesktopIcons !== false) await hideIcons();
  startLoops();
}

async function hideIcons() {
  if (!isWin) return;
  writeJson(iconFlag, { at: Date.now() });
  const ok = await helper.hideIcons();
  log.info('Windows simgeleri gizlendi:', ok);
}

async function showIcons() {
  if (!isWin) return;
  await helper.showIcons();
  try { fs.unlinkSync(iconFlag); } catch { /* yoksay */ }
}

async function recover(reason) {
  if (recoveryWin || quitting) return;
  log.error('KURTARMA MODU:', reason);
  clearTimeout(readyTimer);
  stopLoops();
  await showIcons();
  for (const [id, l] of layers) { layers.delete(id); try { l.win.destroy(); } catch { /* yoksay */ } }
  recoveryWin = new BrowserWindow({
    width: 720, height: 560, title: 'MOG Desktop – Kurtarma', backgroundColor: '#0a0920', autoHideMenuBar: true,
    webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  recoveryWin.loadFile(path.join(__dirname, 'recovery.html'), { query: { reason: String(reason).slice(0, 300), log: path.join(log.dir() || '', 'mog.log') } });
  recoveryWin.on('closed', () => { recoveryWin = null; if (!layers.size && !quitting) app.quit(); });
  writeJson(bootFile, { attempts: 0 });
}

async function relaunch(extraArgs = []) {
  quitting = true;
  stopLoops();
  await showIcons();
  await helper.stop();
  store.flush();
  const args = process.argv.slice(1).filter((a) => a !== '--safe-mode');
  app.relaunch({ args: [...args, ...extraArgs] });
  app.exit(0);
}

// ---------- Klasik masaüstü ----------
async function setClassic(on) {
  classic = on;
  if (on) {
    for (const l of layers.values()) l.win.hide();
    await showIcons();
    stopLoops();
  } else {
    for (const l of layers.values()) { l.win.showInactive(); placeLayer(l.win); }
    if (!safeMode && settings().hideDesktopIcons !== false) await hideIcons();
    startLoops();
  }
  send('mog:classic', on);
  updateTray();
}

// ---------- Tarama ----------
function publicItem(it) {
  return {
    id: it.id, kind: it.kind, name: it.name, path: it.path, ext: it.ext, size: it.size, mtime: it.mtime, category: it.category,
    docType: it.docType, media: it.media, launcher: it.launcher, isLauncher: it.isLauncher, groupId: it.groupId, version: it.version, project: it.project,
  };
}

function knownRoots() {
  const roots = [];
  for (const n of ['desktop', 'documents', 'downloads', 'pictures', 'videos', 'music']) { try { roots.push(app.getPath(n)); } catch { /* yoksay */ } }
  for (const f of settings().extraFolders || []) roots.push(f);
  const seen = new Set();
  return roots.filter((r) => { const k = r.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

function setIndex(items, groups) {
  index = { items: items.map(publicItem), groups, scannedAt: Date.now() };
  byId.clear();
  for (const it of items) byId.set(it.id, it);
  send('mog:index', index);
  try { fs.mkdirSync(path.join(userData, 'cache'), { recursive: true }); fs.writeFileSync(path.join(userData, 'cache', 'index.json'), JSON.stringify(index)); } catch { /* yoksay */ }
}

let dirty = { files: false };
async function runScan(reason) {
  if (scanning) { dirty.files = true; return; }
  scanning = true;
  const t0 = Date.now();
  try {
    const [apps, games, files] = await Promise.all([
      scanner.scanApps({ shell, app }).catch((e) => { log.error('scanApps', e); return []; }),
      scanner.scanGames().catch((e) => { log.error('scanGames', e); return []; }),
      scanner.scanFiles(knownRoots()).catch((e) => { log.error('scanFiles', e); return []; }),
    ]);
    const merged = scanner.mergeAppsAndGames(apps, games);
    const items = [...merged.apps, ...merged.games, ...files];
    const groups = K.buildGroups(items);
    setIndex(items, groups);
    log.info(`Tarama (${reason}) bitti: ${merged.apps.length} uygulama, ${merged.games.length} oyun, ${files.length} dosya, ${groups.length} grup, ${Date.now() - t0} ms`);
  } catch (e) { log.error('runScan', e); } finally {
    scanning = false;
    if (dirty.files && !paused) { dirty.files = false; setTimeout(() => runScan('değişiklik'), 1500); }
  }
}

let rescanTimer = null;
function scheduleRescan() {
  dirty.files = true;
  clearTimeout(rescanTimer);
  rescanTimer = setTimeout(() => { if (paused || classic) return; dirty.files = false; runScan('dosya değişikliği'); }, 6000);
}

function startWatchers() {
  stopWatchers();
  const IGNORE = /(^|[\\/])(node_modules|\.git|\.cache|__pycache__|AppData)([\\/]|$)|\.(tmp|crdownload|part)$|~\$/i;
  const dirs = [...knownRoots(), ...scanner.startMenuDirs()];
  const pd = process.env.ProgramData || 'C:\\ProgramData';
  const flat = [path.join(pd, 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests'), 'C:\\Program Files (x86)\\Steam\\steamapps'];
  for (const d of dirs) {
    try {
      const w = fs.watch(d, { recursive: isWin, persistent: false }, (_ev, fn) => { if (!fn || !IGNORE.test(fn)) scheduleRescan(); });
      w.on('error', () => {});
      watchers.push(w);
    } catch { /* klasör yok */ }
  }
  for (const d of flat) {
    try { const w = fs.watch(d, { persistent: false }, () => scheduleRescan()); w.on('error', () => {}); watchers.push(w); } catch { /* yok */ }
  }
}
function stopWatchers() { for (const w of watchers) try { w.close(); } catch { /* yoksay */ } watchers = []; }

// ---------- Sistem durumu / duraklatma ----------
function cpuLoad() {
  const now = os.cpus().map((c) => c.times);
  let idle = 0, total = 0;
  now.forEach((t, i) => {
    const p = (lastCpu && lastCpu[i]) || t;
    const d = (t.user - p.user) + (t.nice - p.nice) + (t.sys - p.sys) + (t.irq - p.irq) + (t.idle - p.idle);
    idle += t.idle - p.idle; total += d;
  });
  lastCpu = now;
  return total > 0 ? Math.round(100 * (1 - idle / total)) : 0;
}

async function tickStats() {
  if (paused || classic) return;
  let disk = null;
  try {
    const s = await fs.promises.statfs(isWin ? (process.env.SystemDrive || 'C:') + '\\' : '/');
    disk = { total: s.blocks * s.bsize, free: s.bavail * s.bsize };
  } catch { /* yoksay */ }
  send('mog:stats', { cpu: cpuLoad(), ramTotal: os.totalmem(), ramFree: os.freemem(), disk, uptime: os.uptime() });
}

function setPaused(v) {
  if (paused === v) return;
  paused = v;
  send('mog:paused', v);
  log.info(v ? 'Tam ekran uygulama algılandı: arka plan işleri duraklatıldı' : 'Duraklatma bitti');
  if (!v && dirty.files) scheduleRescan();
}

function startLoops() {
  stopLoops();
  lastCpu = os.cpus().map((c) => c.times);
  statsTimer = setInterval(tickStats, 2500);
  tickStats();
  if (isWin) {
    fsTimer = setInterval(async () => {
      if (classic || !helper.isReady()) return;
      setPaused(await helper.fullscreenActive(process.pid));
    }, 5000);
    bottomTimer = setInterval(() => { if (!paused && !classic) for (const l of layers.values()) placeLayer(l.win); }, 20000);
  }
}
function stopLoops() { clearInterval(statsTimer); clearInterval(fsTimer); clearInterval(bottomTimer); statsTimer = fsTimer = bottomTimer = null; }

// ---------- Hava durumu ----------
const wxCache = new Map();
async function weather(city) {
  const key = (city || '').toLowerCase();
  const c = wxCache.get(key);
  if (c && Date.now() - c.at < 20 * 60 * 1000) return c.data;
  try {
    const g = await (await net.fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=tr`)).json();
    const r = g.results && g.results[0];
    if (!r) return null;
    const w = await (await net.fetch(`https://api.open-meteo.com/v1/forecast?latitude=${r.latitude}&longitude=${r.longitude}&current=temperature_2m,weather_code,is_day`)).json();
    const data = { city: r.name, temp: Math.round(w.current.temperature_2m), code: w.current.weather_code, isDay: !!w.current.is_day };
    wxCache.set(key, { at: Date.now(), data });
    return data;
  } catch (e) { log.warn('Hava durumu alınamadı', e.message); return c ? c.data : null; }
}

// ---------- Başlatma ----------
function launch(item) {
  const l = item.launch || { type: 'path', target: item.path };
  try {
    if (l.type === 'uri') shell.openExternal(l.target);
    else if (l.type === 'exec') spawn(l.target, l.args || [], { detached: true, stdio: 'ignore', cwd: path.dirname(l.target) }).unref();
    else shell.openPath(l.target).then((err) => { if (err) { log.warn('openPath', l.target, err); notify('Açılamadı', err); } });
  } catch (e) { log.error('launch', e); notify('Başlatılamadı', item.name); }
}

function knownFolder(name) {
  const map = { downloads: 'downloads', desktop: 'desktop', documents: 'documents', pictures: 'pictures', videos: 'videos', music: 'music' };
  if (name === 'computer') { spawn('explorer.exe', ['shell:MyComputerFolder'], { detached: true, stdio: 'ignore' }).unref(); return true; }
  if (map[name]) { shell.openPath(app.getPath(map[name])); return true; }
  return false;
}

// ---------- IPC ----------
const trusted = (e) => [...layers.values()].some((l) => l.win.webContents === e.sender) || (recoveryWin && recoveryWin.webContents === e.sender);

ipcMain.handle('mog:init', (e) => {
  if (!trusted(e)) return null;
  return {
    state: store.all(), displays: displayList(), version: app.getVersion(), safeMode, classic, paused,
    packaged: app.isPackaged, platform: process.platform, user: os.userInfo().username, host: os.hostname(), logDir: log.dir(), index,
  };
});
ipcMain.handle('mog:getIndex', (e) => (trusted(e) ? index : null));
ipcMain.handle('mog:setState', (e, key, value) => {
  if (!trusted(e) || typeof key !== 'string' || key.length > 40) return false;
  const prev = store.get(key);
  store.set(key, value);
  send('mog:state', { key, value }, e.sender);
  if (key === 'settings') applySettings(prev || {}, value || {});
  return true;
});
ipcMain.handle('mog:icon', (e, id, size) => (trusted(e) && byId.has(id) ? icons.get(byId.get(id), Math.min(256, Math.max(32, size))) : null));
ipcMain.handle('mog:open', (e, id) => { if (trusted(e) && byId.has(id)) launch(byId.get(id)); return true; });
ipcMain.handle('mog:reveal', (e, id) => { if (trusted(e) && byId.has(id)) shell.showItemInFolder(byId.get(id).path); return true; });
ipcMain.handle('mog:openKnown', (e, name) => (trusted(e) ? knownFolder(name) : false));
ipcMain.handle('mog:weather', (e, city) => (trusted(e) ? weather(city) : null));
ipcMain.on('mog:ready', (e) => {
  for (const l of layers.values()) if (l.win.webContents === e.sender) l.ready = true;
  if (layers.size && [...layers.values()].every((l) => l.ready)) onAllReady();
});

ipcMain.handle('mog:action', async (e, name, arg) => {
  if (!trusted(e)) return null;
  const win = BrowserWindow.fromWebContents(e.sender);
  switch (name) {
    case 'classic': await setClassic(typeof arg === 'boolean' ? arg : !classic); return classic;
    case 'rescan': icons.clearMemory(); runScan('elle'); return true;
    case 'openLogs': shell.openPath(log.dir()); return true;
    case 'resetLayout': store.set('layout', null); send('mog:state', { key: 'layout', value: null }); return true;
    case 'safeMode': fs.writeFileSync(safeFlag, '1'); relaunch(['--safe-mode']); return true;
    case 'normalMode': try { fs.unlinkSync(safeFlag); } catch { /* yoksay */ } relaunch(); return true;
    case 'quit': app.quit(); return true;
    case 'retry': case 'reloadUi': relaunch(); return true;
    case 'restoreIcons': await showIcons(); return true;
    case 'keyboard':
      if (win && !win.isDestroyed()) {
        if (arg) { win.setFocusable(true); win.focus(); } else { win.setFocusable(false); placeLayer(win); }
      }
      return true;
    case 'identify': {
      const d = displayList().find((x) => x.index === Number(arg));
      const l = d && layers.get(d.id);
      if (l) l.win.webContents.send('mog:identify', d.index);
      return !!l;
    }
    case 'pickWallpaper': {
      const r = await dialog.showOpenDialog({ title: 'Duvar kâğıdı seç', properties: ['openFile'], filters: [{ name: 'Görseller', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }] });
      return r.canceled || !r.filePaths[0] ? null : pathToFileURL(r.filePaths[0]).href;
    }
    case 'addFolder': {
      const r = await dialog.showOpenDialog({ title: 'Taranacak klasörü seç', properties: ['openDirectory'] });
      if (r.canceled || !r.filePaths[0]) return null;
      const s = { ...settings() };
      s.extraFolders = [...new Set([...(s.extraFolders || []), r.filePaths[0]])];
      store.set('settings', s);
      send('mog:state', { key: 'settings', value: s });
      applySettings({ ...s, extraFolders: [] }, s);
      return s.extraFolders;
    }
    case 'checkUpdate': checkUpdates(true); return true;
    default: return null;
  }
});

function applySettings(prev, next) {
  if (app.isPackaged && !!prev.autostart !== !!next.autostart) {
    try { app.setLoginItemSettings({ openAtLogin: !!next.autostart, args: [] }); } catch (e) { log.warn('autostart', e.message); }
  }
  if (!classic && uiVerified && !safeMode && (prev.hideDesktopIcons !== false) !== (next.hideDesktopIcons !== false)) {
    if (next.hideDesktopIcons === false) showIcons(); else hideIcons();
  }
  if (JSON.stringify(prev.extraFolders || []) !== JSON.stringify(next.extraFolders || [])) { startWatchers(); runScan('klasör eklendi'); }
}

// ---------- Tepsi / kısayol / güncelleme ----------
function updateTray() {
  if (!tray) return;
  const s = settings();
  tray.setToolTip('MOG Desktop');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'MOG Desktop ' + app.getVersion() + (safeMode ? ' (Güvenli mod)' : ''), enabled: false },
    { type: 'separator' },
    { label: classic ? 'MOG masaüstüne dön' : 'Klasik masaüstüne dön', accelerator: 'Ctrl+Alt+D', click: () => setClassic(!classic) },
    { label: 'Yeniden tara', click: () => runScan('tepsi') },
    { label: 'Düzeni sıfırla', click: () => { store.set('layout', null); send('mog:state', { key: 'layout', value: null }); } },
    { type: 'separator' },
    { label: 'Windows ile başlat', type: 'checkbox', checked: !!s.autostart, enabled: app.isPackaged, click: (m) => {
      const n = { ...settings(), autostart: m.checked }; store.set('settings', n); send('mog:state', { key: 'settings', value: n }); applySettings(s, n); } },
    { label: safeMode ? 'Normal modda yeniden başlat' : 'Güvenli modda yeniden başlat', click: () => (safeMode ? (() => { try { fs.unlinkSync(safeFlag); } catch { /* yoksay */ } relaunch(); })() : (fs.writeFileSync(safeFlag, '1'), relaunch(['--safe-mode']))) },
    { label: 'Windows simgelerini geri getir', click: () => showIcons() },
    { label: 'Günlük klasörünü aç', click: () => shell.openPath(log.dir()) },
    { label: 'Güncellemeleri denetle', enabled: app.isPackaged, click: () => checkUpdates(true) },
    { type: 'separator' },
    { label: 'Çık', click: () => app.quit() },
  ]));
}

function createTray() {
  try {
    let img = nativeImage.createFromPath(path.join(__dirname, '..', 'build', 'icon.png'));
    if (!img.isEmpty()) img = img.resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.on('click', () => setClassic(!classic));
    updateTray();
  } catch (e) { log.warn('Tepsi oluşturulamadı', e.message); }
}

function checkUpdates(manual) {
  if (!app.isPackaged || safeMode) return;
  try {
    const { autoUpdater } = require('electron-updater');
    autoUpdater.logger = { info: (m) => log.info('updater', m), warn: (m) => log.warn('updater', m), error: (m) => log.error('updater', m), debug: () => {} };
    autoUpdater.on('update-available', (i) => notify('Güncelleme bulundu', `Sürüm ${i.version} indiriliyor…`));
    autoUpdater.on('update-downloaded', (i) => notify('Güncelleme hazır', `Sürüm ${i.version} bir sonraki kapanışta kurulacak.`));
    autoUpdater.on('update-not-available', () => { if (manual) notify('Güncel', 'MOG Desktop en son sürümde.'); });
    autoUpdater.checkForUpdates().catch((e) => log.warn('güncelleme denetimi', e.message));
  } catch (e) { log.warn('electron-updater yok', e.message); }
}

// ---------- Yaşam döngüsü ----------
app.on('second-instance', () => { if (classic) setClassic(false); });
app.on('window-all-closed', () => { /* tepside çalışmaya devam et */ });
app.on('before-quit', (e) => {
  if (quitting) return;
  quitting = true;
  e.preventDefault();
  stopLoops(); stopWatchers();
  globalShortcut.unregisterAll();
  store.flush();
  (async () => { try { await showIcons(); await helper.stop(); } catch (er) { log.error('kapanış', er); } app.exit(0); })();
});

app.whenReady().then(async () => {
  log.info(`MOG Desktop ${app.getVersion()} başlıyor (safe=${safeMode}, packaged=${app.isPackaged}, electron=${process.versions.electron})`);
  store.load(userData);
  icons.init({ nativeImage, app }, path.join(userData, 'cache', 'icons'));
  helper.start(path.join(userData, 'native'));

  // Önceki oturum çöktüyse ve simgeler gizli kaldıysa geri getir.
  if (fs.existsSync(iconFlag)) { log.warn('Önceki oturumdan kalan gizli simgeler geri getiriliyor'); setTimeout(() => showIcons(), 1500); }

  try {
    const cached = readJson(path.join(userData, 'cache', 'index.json'), null);
    if (cached && Array.isArray(cached.items)) { index = cached; }
  } catch { /* yoksay */ }

  if (tooManyFailures) { await recover('Uygulama art arda 3 kez düzgün açılamadı. Güvenli mod önerilir.'); return; }

  createLayers();
  createTray();
  screen.on('display-added', syncDisplays);
  screen.on('display-removed', syncDisplays);
  screen.on('display-metrics-changed', syncDisplays);
  try { globalShortcut.register('Control+Alt+D', () => setClassic(!classic)); } catch (e) { log.warn('kısayol', e.message); }
  startWatchers();
  setTimeout(() => runScan('açılış'), 800);
  if (settings().autostart !== undefined && app.isPackaged) { try { app.setLoginItemSettings({ openAtLogin: !!settings().autostart, args: [] }); } catch { /* yoksay */ } }
  setTimeout(() => checkUpdates(false), 20000);
  const { powerMonitor } = require('electron');
  powerMonitor.on('unlock-screen', () => { for (const l of layers.values()) placeLayer(l.win); });
  powerMonitor.on('resume', () => syncDisplays());
});

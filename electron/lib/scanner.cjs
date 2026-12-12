'use strict';
// Uygulama / oyun / dosya tarayıcısı. Tamamen yerel çalışır.
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const log = require('./log.cjs');
const K = require('./classifier.cjs');
const { C } = K;

const sha = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9çğıöşü]/g, '');
const exists = (p) => { try { return fs.existsSync(p); } catch { return false; } };
const yieldLoop = () => new Promise((r) => setImmediate(r));

function reg(args) {
  return new Promise((resolve) => {
    execFile('reg', args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' }, (err, out) => resolve(err ? '' : out));
  });
}

/** `reg query /s` çıktısını {key, values} bloklarına ayırır. */
function parseReg(out) {
  const blocks = [];
  let cur = null;
  for (const raw of out.split(/\r?\n/)) {
    if (/^HKEY_/i.test(raw)) { cur = { key: raw.trim(), v: {} }; blocks.push(cur); continue; }
    const m = raw.match(/^\s{4}(.+?)\s{4}REG_\w+\s{4}(.*)$/);
    if (m && cur) cur.v[m[1]] = m[2];
  }
  return blocks;
}

// ---------- Uygulamalar (Başlat menüsü + masaüstü kısayolları) ----------
const SKIP_NAME = /uninstall|kald[ıi]r|readme|release notes|\bhelp\b|yard[ıi]m|documentation|license|website|web site|support|manual|diagnostic/i;
const SKIP_TARGET = /unins|uninst|setup|installer|update|crashpad|helper/i;

async function walkLnk(dir, depth, out) {
  let ents;
  try { ents = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (depth < 4) await walkLnk(p, depth + 1, out); }
    else if (e.name.toLowerCase().endsWith('.lnk')) out.push(p);
  }
}

function startMenuDirs() {
  const pd = process.env.ProgramData || 'C:\\ProgramData';
  const ad = process.env.APPDATA || '';
  return [
    path.join(pd, 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    ad && path.join(ad, 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
  ].filter(Boolean);
}

async function scanApps(electron) {
  if (process.platform !== 'win32') return [];
  const { shell, app } = electron;
  const dirs = [...startMenuDirs(), app.getPath('desktop'), path.join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop')];
  const lnks = [];
  for (const d of dirs) await walkLnk(d, 0, lnks);
  const byTarget = new Map();
  for (const l of lnks) {
    const name = path.basename(l, '.lnk');
    if (SKIP_NAME.test(name)) continue;
    let info;
    try { info = shell.readShortcutLink(l); } catch { continue; }
    const target = info.target;
    if (!target || !/\.exe$/i.test(target) || !exists(target)) continue;
    if (SKIP_TARGET.test(path.basename(target)) && !/launcher|updater/i.test(name)) continue;
    const key = target.toLowerCase() + '|' + (info.args || '');
    if (byTarget.has(key)) continue;
    byTarget.set(key, {
      id: sha('app:' + key), kind: 'app', name, path: l, ext: 'lnk', category: C.APP,
      launch: { type: 'path', target: l }, iconSource: target, mtime: 0, size: 0,
    });
  }
  return [...byTarget.values()];
}

// ---------- Oyunlar ----------
function findMainExe(dir, nameHint) {
  const BAD = /unins|crash|redist|vc_?redist|dxsetup|easyanticheat|beservice|setup|installer|launcher_?helper|cef|webhelper|dotnet|ue4prereq|unitycrash/i;
  const cands = [];
  const walk = (d, depth) => {
    let ents;
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const p = path.join(d, e.name);
      if (e.isDirectory() && depth < 2) walk(p, depth + 1);
      else if (/\.exe$/i.test(e.name) && !BAD.test(e.name)) {
        let size = 0; try { size = fs.statSync(p).size; } catch { /* yoksay */ }
        const sim = nameHint && norm(e.name).includes(norm(nameHint).slice(0, 6)) ? 1e12 : 0;
        cands.push({ p, score: size + sim - depth * 1e6 });
      }
    }
  };
  walk(dir, 0);
  cands.sort((a, b) => b.score - a.score);
  return cands[0] ? cands[0].p : null;
}

function steamRoot() {
  const c = [process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Steam'), 'C:\\Program Files (x86)\\Steam', 'C:\\Program Files\\Steam', 'D:\\Steam', 'D:\\SteamLibrary'].filter(Boolean);
  return c.find((p) => exists(path.join(p, 'steamapps')) || exists(path.join(p, 'steam.exe')));
}

async function steamPathFromReg() {
  const out = await reg(['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath']);
  const m = out.match(/SteamPath\s+REG_SZ\s+(.+)/);
  return m ? path.normalize(m[1].trim()) : null;
}

function steamArt(root, appid) {
  const base = path.join(root, 'appcache', 'librarycache');
  const direct = ['_icon.jpg', '_library_600x900.jpg', '_header.jpg'].map((s) => path.join(base, appid + s)).find(exists);
  if (direct) return direct;
  const sub = path.join(base, appid);
  try {
    const stack = [sub];
    let best = null;
    while (stack.length) {
      const d = stack.pop();
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) stack.push(p);
        else if (/library_600x900\.jpg$/i.test(e.name)) return p;
        else if (/^[0-9a-f]{40}\.jpg$/i.test(e.name)) best = best || p;
      }
    }
    return best;
  } catch { return null; }
}

async function scanSteam() {
  const out = [];
  const root = (await steamPathFromReg()) || steamRoot();
  if (!root || !exists(root)) return out;
  const libs = new Set([root]);
  try {
    const vdf = fs.readFileSync(path.join(root, 'steamapps', 'libraryfolders.vdf'), 'utf8');
    for (const m of vdf.matchAll(/"path"\s+"([^"]+)"/g)) libs.add(path.normalize(m[1].replace(/\\\\/g, '\\')));
  } catch { /* yoksay */ }
  for (const lib of libs) {
    const dir = path.join(lib, 'steamapps');
    let files = [];
    try { files = fs.readdirSync(dir).filter((f) => /^appmanifest_\d+\.acf$/.test(f)); } catch { continue; }
    for (const f of files) {
      try {
        const t = fs.readFileSync(path.join(dir, f), 'utf8');
        const appid = (t.match(/"appid"\s+"(\d+)"/) || [])[1];
        const name = (t.match(/"name"\s+"([^"]+)"/) || [])[1];
        const inst = (t.match(/"installdir"\s+"([^"]+)"/) || [])[1];
        if (!appid || !name || appid === '228980' || /steamworks|steam linux runtime|proton|redistributable/i.test(name)) continue;
        const installDir = path.join(dir, 'common', inst || '');
        if (!exists(installDir)) continue;
        out.push({
          id: sha('steam:' + appid), kind: 'game', name, launcher: 'Steam', path: installDir, category: C.GAME,
          launch: { type: 'uri', target: `steam://rungameid/${appid}` },
          iconSource: findMainExe(installDir, name), iconFile: steamArt(root, appid), mtime: 0, size: 0,
        });
      } catch (e) { log.warn('Steam manifest hatası', f, e.message); }
    }
  }
  return out;
}

async function scanEpic() {
  const out = [];
  const dir = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.item')); } catch { return out; }
  for (const f of files) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      if (!j.DisplayName || !j.InstallLocation || !exists(j.InstallLocation)) continue;
      if (j.bIsApplication === false || (j.AppCategories && !j.AppCategories.includes('games'))) continue;
      const exe = j.LaunchExecutable ? path.join(j.InstallLocation, j.LaunchExecutable) : findMainExe(j.InstallLocation, j.DisplayName);
      out.push({
        id: sha('epic:' + j.AppName), kind: 'game', name: j.DisplayName, launcher: 'Epic Games', path: j.InstallLocation, category: C.GAME,
        launch: { type: 'uri', target: `com.epicgames.launcher://apps/${j.CatalogNamespace}%3A${j.CatalogItemId}%3A${j.AppName}?action=launch&silent=true` },
        iconSource: exe && exists(exe) ? exe : null, mtime: 0, size: 0,
      });
    } catch (e) { log.warn('Epic manifest hatası', f, e.message); }
  }
  return out;
}

async function scanRiot() {
  const out = [];
  const pd = process.env.ProgramData || 'C:\\ProgramData';
  let client = null;
  try {
    const j = JSON.parse(fs.readFileSync(path.join(pd, 'Riot Games', 'RiotClientInstalls.json'), 'utf8'));
    client = j.rc_default || j.rc_live || null;
  } catch { /* yoksay */ }
  const meta = path.join(pd, 'Riot Games', 'Metadata');
  let prods = [];
  try { prods = fs.readdirSync(meta); } catch { return out; }
  const NAMES = { valorant: 'VALORANT', league_of_legends: 'League of Legends', bacon: 'Legends of Runeterra', lor: 'Legends of Runeterra' };
  for (const p of prods) {
    const id = p.split('.')[0];
    const patch = p.split('.')[1] || 'live';
    if (!NAMES[id]) continue;
    try {
      const yaml = fs.readFileSync(path.join(meta, p, `${p}.product_settings.yaml`), 'utf8');
      const inst = (yaml.match(/product_install_full_path:\s*"?([^"\r\n]+)"?/) || [])[1];
      if (!inst || !exists(inst)) continue;
      out.push({
        id: sha('riot:' + p), kind: 'game', name: NAMES[id], launcher: 'Riot Games', path: inst, category: C.GAME,
        launch: client ? { type: 'exec', target: client, args: [`--launch-product=${id}`, `--launch-patchline=${patch}`] } : { type: 'path', target: inst },
        iconSource: findMainExe(inst, NAMES[id]) || client, mtime: 0, size: 0,
      });
    } catch { /* yoksay */ }
  }
  return out;
}

function scanFolderGames(roots, launcher, extra) {
  const out = [];
  for (const root of roots) {
    let ents = [];
    try { ents = fs.readdirSync(root, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      if (!e.isDirectory() || /^(launcher|ea desktop|ea app|origin|ubisoft game launcher|battle\.net)$/i.test(e.name)) continue;
      const dir = path.join(root, e.name);
      const sub = extra ? extra(dir) : dir;
      const exe = findMainExe(sub, e.name);
      if (!exe) continue;
      out.push({
        id: sha(launcher + ':' + dir), kind: 'game', name: e.name, launcher, path: dir, category: C.GAME,
        launch: { type: 'path', target: exe }, iconSource: exe, mtime: 0, size: 0,
      });
    }
  }
  return out;
}

async function scanUninstallGames() {
  const out = [];
  const keys = ['HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall', 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'];
  const outs = await Promise.all(keys.map((k) => reg(['query', k, '/s'])));
  for (const b of outs.flatMap(parseReg)) {
    const v = b.v;
    const pub = v.Publisher || '';
    const name = v.DisplayName;
    const loc = (v.InstallLocation || '').replace(/"/g, '');
    if (!name || !loc || !exists(loc)) continue;
    let launcher = null;
    if (/blizzard/i.test(pub) && !/battle\.net/i.test(name)) launcher = 'Battle.net';
    else if (/ubisoft/i.test(pub) && !/connect|launcher/i.test(name)) launcher = 'Ubisoft';
    else if (/electronic arts|^ea$/i.test(pub) && !/app|desktop|origin/i.test(name)) launcher = 'EA';
    else if (/rockstar/i.test(pub) && !/launcher/i.test(name)) launcher = 'Rockstar';
    else if (/gog/i.test(pub) && !/galaxy/i.test(name)) launcher = 'GOG';
    if (!launcher) continue;
    const exe = findMainExe(loc, name);
    if (!exe) continue;
    out.push({ id: sha('reg:' + loc), kind: 'game', name, launcher, path: loc, category: C.GAME, launch: { type: 'path', target: exe }, iconSource: exe, mtime: 0, size: 0 });
  }
  return out;
}

async function scanUbisoft() {
  const out = [];
  const o = await reg(['query', 'HKLM\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher\\Installs', '/s']);
  for (const b of parseReg(o)) {
    const id = b.key.split('\\').pop();
    const dir = (b.v.InstallDir || '').replace(/\//g, '\\');
    if (!/^\d+$/.test(id) || !dir || !exists(dir)) continue;
    const name = path.basename(dir.replace(/[\\/]+$/, ''));
    out.push({ id: sha('ubi:' + id), kind: 'game', name, launcher: 'Ubisoft', path: dir, category: C.GAME,
      launch: { type: 'uri', target: `uplay://launch/${id}/0` }, iconSource: findMainExe(dir, name), mtime: 0, size: 0 });
  }
  return out;
}

async function scanGames() {
  if (process.platform !== 'win32') return [];
  const pf = process.env.ProgramFiles || 'C:\\Program Files';
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const parts = await Promise.allSettled([
    scanSteam(), scanEpic(), scanRiot(), scanUbisoft(), scanUninstallGames(),
    Promise.resolve(scanFolderGames([path.join(pf, 'EA Games'), path.join(pf86, 'Origin Games'), path.join(pf, 'Electronic Arts')], 'EA')),
    Promise.resolve(scanFolderGames(['C:\\XboxGames', 'D:\\XboxGames'], 'Xbox', (d) => (exists(path.join(d, 'Content')) ? path.join(d, 'Content') : d))),
  ]);
  const all = [];
  for (const p of parts) { if (p.status === 'fulfilled') all.push(...p.value); else log.warn('Oyun taraması hatası', p.reason); }
  return all;
}

const LAUNCHERS = /^(steam|epic games launcher|riot client|ea|ea app|ea desktop|battle\.net|ubisoft connect|xbox|gog galaxy)$/i;

/** Uygulama + oyun listelerini birleştirir; tekrarları ayıklar, launcher'ları oyun olarak işaretler. */
function mergeAppsAndGames(apps, games) {
  const seen = new Map();
  const byName = new Map(apps.map((a) => [norm(a.name), a]));
  const outGames = [];
  for (const g of games) {
    const key = norm(g.name);
    const dup = seen.get(key);
    if (dup) continue;
    seen.set(key, g);
    const lnk = byName.get(key);
    if (lnk) { g.iconSource = lnk.iconSource || g.iconSource; byName.delete(key); }
    outGames.push(g);
  }
  const outApps = [];
  for (const a of byName.values()) {
    if (LAUNCHERS.test(a.name)) { a.kind = 'game'; a.isLauncher = true; a.category = C.GAME; a.launcher = a.name; outGames.unshift(a); }
    else outApps.push(a);
  }
  for (const a of apps) if (!byName.has(norm(a.name)) && !outGames.includes(a) && !seen.has(norm(a.name))) { /* oyunla birleştirildi */ }
  return { apps: outApps, games: outGames };
}

// ---------- Dosyalar ----------
const SKIP_DIR = /^(node_modules|\.git|\.svn|\.cache|__pycache__|dist|build|\$recycle\.bin|system volume information|appdata|\.vs|\.idea|venv|\.next|target)$/i;
const SKIP_FILE = /^(desktop\.ini|thumbs\.db|\.ds_store|~\$.*)$/i;

async function scanFiles(roots, opts = {}) {
  const maxItems = opts.max || 30000;
  const items = [];
  const seenPaths = new Set();
  let zipBudget = 400;

  const push = (it) => {
    const key = it.path.toLowerCase();
    if (seenPaths.has(key)) return;
    seenPaths.add(key);
    items.push(it);
  };

  async function walk(dir, depth) {
    if (items.length >= maxItems) return;
    let ents;
    try { ents = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
    let n = 0;
    for (const e of ents) {
      if (items.length >= maxItems) return;
      if (++n % 200 === 0) await yieldLoop();
      if (e.name.startsWith('.') && e.isDirectory()) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (SKIP_DIR.test(e.name)) continue;
        let sub = [];
        try { sub = await fsp.readdir(p, { withFileTypes: true }); } catch { continue; }
        const cat = K.classifyFolder(p, sub);
        if (cat) {
          let st; try { st = await fsp.stat(p); } catch { continue; }
          push({ id: sha('dir:' + p.toLowerCase()), kind: 'folder', name: e.name, path: p, ext: '', size: 0, mtime: st.mtimeMs, category: cat, project: true });
          continue;
        }
        if (depth === 0) {
          let st; try { st = await fsp.stat(p); } catch { continue; }
          push({ id: sha('dir:' + p.toLowerCase()), kind: 'folder', name: e.name, path: p, ext: '', size: 0, mtime: st.mtimeMs, category: C.DIR, project: false });
        }
        if (depth < 3) await walk(p, depth + 1);
      } else if (e.isFile()) {
        if (SKIP_FILE.test(e.name)) continue;
        const ext = path.extname(e.name).slice(1).toLowerCase();
        if (ext === 'lnk' || ext === 'url' || ext === 'ini' || ext === 'tmp' || ext === 'crdownload' || ext === 'part') continue;
        let st; try { st = await fsp.stat(p); } catch { continue; }
        let category = K.classifyFile(e.name, ext);
        if (ext === 'zip' && zipBudget-- > 0) {
          const names = K.listZip(p);
          const c = names && K.classifyNames(names);
          if (c) category = c;
        }
        const it = { id: sha('file:' + p.toLowerCase()), kind: 'file', name: e.name, path: p, ext, size: st.size, mtime: st.mtimeMs, category };
        if (category === C.DOC) it.docType = K.docType(ext);
        if (category === C.IMG) it.media = 'image';
        if (category === C.VID) it.media = 'video';
        push(it);
      }
    }
  }
  for (const r of roots) { if (exists(r)) await walk(r, 0); }
  return items;
}

module.exports = { scanApps, scanGames, scanFiles, mergeAppsAndGames, startMenuDirs };

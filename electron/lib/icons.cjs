'use strict';
// Gerçek Windows simgeleri ve önizlemeleri: kabuk küçük resmi / dosya simgesi. Diskte ve bellekte önbelleklenir.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const log = require('./log.cjs');

let electron = null;
let cacheDir = null;
const mem = new Map();
const MEM_MAX = 600;
let active = 0;
const queue = [];

function init(el, dir) {
  electron = el;
  cacheDir = dir;
  try { fs.mkdirSync(dir, { recursive: true }); } catch { /* yoksay */ }
}

function run(fn) {
  return new Promise((resolve) => {
    const go = () => {
      active++;
      fn().then(resolve, () => resolve(null)).finally(() => { active--; const n = queue.shift(); if (n) n(); });
    };
    if (active < 4) go(); else queue.push(go);
  });
}

async function render(item, size) {
  const { nativeImage, app } = electron;
  const sources = [];
  const wantsThumb = item.media || item.kind === 'app' || item.kind === 'game' || item.kind === 'folder';
  if (item.iconSource) sources.push(item.iconSource);
  sources.push(item.path);
  let img = null;
  if (wantsThumb && typeof nativeImage.createThumbnailFromPath === 'function') {
    for (const s of sources) {
      try {
        const t = await nativeImage.createThumbnailFromPath(s, { width: size, height: size });
        if (t && !t.isEmpty()) { img = t; break; }
      } catch { /* sonrakini dene */ }
    }
  }
  if (!img || img.isEmpty()) {
    for (const s of sources) {
      try {
        const t = await app.getFileIcon(s, { size: item.kind === 'file' ? 'large' : 'large' });
        if (t && !t.isEmpty()) { img = t; break; }
      } catch { /* sonrakini dene */ }
    }
  }
  if ((!img || img.isEmpty()) && item.iconFile) {
    try { const t = nativeImage.createFromPath(item.iconFile); if (!t.isEmpty()) img = t.resize({ width: size, quality: 'best' }); } catch { /* yoksay */ }
  }
  if (!img || img.isEmpty()) return null;
  return img.toPNG();
}

async function get(item, size = 128) {
  if (!item) return null;
  let stamp = 0;
  try { stamp = Math.round(fs.statSync(item.iconSource || item.path).mtimeMs); } catch { /* yoksay */ }
  const key = crypto.createHash('sha1').update(`${item.id}|${size}|${stamp}`).digest('hex');
  if (mem.has(key)) return mem.get(key);
  const file = path.join(cacheDir, key + '.png');
  let url = null;
  try {
    if (fs.existsSync(file)) url = 'data:image/png;base64,' + fs.readFileSync(file).toString('base64');
  } catch { /* yoksay */ }
  if (!url) {
    const png = await run(() => render(item, size));
    if (png) {
      try { fs.writeFileSync(file, png); } catch (e) { log.warn('ikon önbelleği yazılamadı', e.message); }
      url = 'data:image/png;base64,' + png.toString('base64');
    }
  }
  if (url) {
    if (mem.size >= MEM_MAX) mem.delete(mem.keys().next().value);
    mem.set(key, url);
  }
  return url;
}

function clearMemory() { mem.clear(); }

module.exports = { init, get, clearMemory };

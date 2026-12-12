'use strict';
// Basit, atomik yazan JSON deposu. Bozulursa .bak dosyasından geri döner.
const fs = require('fs');
const path = require('path');
const log = require('./log.cjs');

let file = null;
let data = {};
let timer = null;

function readFile(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function load(dir) {
  file = path.join(dir, 'state.json');
  try {
    if (fs.existsSync(file)) data = readFile(file);
  } catch (e) {
    log.error('state.json okunamadı, yedeğe dönülüyor', e);
    try { data = readFile(file + '.bak'); } catch { data = {}; }
  }
  if (!data || typeof data !== 'object') data = {};
}

function flush() {
  if (!file) return;
  clearTimeout(timer);
  timer = null;
  try {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data));
    if (fs.existsSync(file)) { try { fs.copyFileSync(file, file + '.bak'); } catch { /* yoksay */ } }
    fs.renameSync(tmp, file);
  } catch (e) { log.error('state.json yazılamadı', e); }
}

function schedule() {
  if (timer) return;
  timer = setTimeout(flush, 400);
}

module.exports = {
  load,
  flush,
  all: () => data,
  get: (k, d) => (k in data ? data[k] : d),
  set(k, v) {
    if (v === null || v === undefined) delete data[k]; else data[k] = v;
    schedule();
  },
  reset() { data = {}; flush(); },
};

'use strict';
// Yerel günlük dosyası (userData/logs/mog.log). 1 MB'ı aşınca döndürülür.
const fs = require('fs');
const path = require('path');

let dir = null;
let file = null;

function init(logDir) {
  dir = logDir;
  try {
    fs.mkdirSync(dir, { recursive: true });
    file = path.join(dir, 'mog.log');
    if (fs.existsSync(file) && fs.statSync(file).size > 1024 * 1024) {
      try { fs.renameSync(file, path.join(dir, 'mog.old.log')); } catch { /* yoksay */ }
    }
  } catch { file = null; }
}

function fmt(a) {
  if (a instanceof Error) return a.stack || a.message;
  if (typeof a === 'object') { try { return JSON.stringify(a); } catch { return String(a); } }
  return String(a);
}

function write(level, args) {
  const line = `[${new Date().toISOString()}] ${level} ${args.map(fmt).join(' ')}\n`;
  if (process.env.MOG_DEBUG) process.stdout.write(line);
  if (!file) return;
  try { fs.appendFileSync(file, line); } catch { /* yoksay */ }
}

module.exports = {
  init,
  dir: () => dir,
  info: (...a) => write('INFO ', a),
  warn: (...a) => write('WARN ', a),
  error: (...a) => write('ERROR', a),
};

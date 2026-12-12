'use strict';
// Yerel dosya analizi: isim, uzantı, içerik (klasör yapısı / ZIP içeriği) ve proje türüne göre sınıflandırma.
const fs = require('fs');
const path = require('path');

const C = {
  WP: 'WordPress', WEB: 'Web Projeleri', SW: 'Yazılım', DOC: 'Belgeler', IMG: 'Görseller', VID: 'Videolar',
  AUD: 'Müzikler', ARC: 'Arşivler', GAME: 'Oyunlar', APP: 'Uygulamalar', DES: 'Tasarım', DIR: 'Klasörler', OTHER: 'Diğer',
};
const PROJECT_CATS = [C.WP, C.WEB, C.SW];
const PRIORITY = [C.WP, C.WEB, C.SW, C.DES, C.ARC];

const EXT = {
  doc: 'pdf doc docx xls xlsx ppt pptx txt rtf odt ods odp csv md epub'.split(' '),
  img: 'png jpg jpeg gif webp bmp svg heic tiff avif ico'.split(' '),
  vid: 'mp4 mkv avi mov wmv webm flv m4v'.split(' '),
  aud: 'mp3 wav flac aac ogg m4a wma'.split(' '),
  arc: 'zip rar 7z tar gz tgz bz2 xz iso'.split(' '),
  des: 'psd ai xd fig sketch indd blend kra afdesign afphoto cdr'.split(' '),
  app: 'exe msi msix appx'.split(' '),
  code: 'js ts tsx jsx py java cs cpp c h go rs php rb kt swift sql sh ps1 html css json'.split(' '),
};

function docType(ext) {
  if (ext === 'pdf') return 'pdf';
  if (['doc', 'docx', 'rtf', 'odt'].includes(ext)) return 'word';
  if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) return 'excel';
  if (['ppt', 'pptx', 'odp'].includes(ext)) return 'ppt';
  return 'text';
}

/** ZIP merkezi dizininden dosya adlarını okur (bağımlılıksız). */
function listZip(file, limit = 3000) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size;
    if (size < 22) return null;
    const tail = Buffer.alloc(Math.min(size, 66000));
    fs.readSync(fd, tail, 0, tail.length, size - tail.length);
    let e = -1;
    for (let i = tail.length - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
    if (e < 0) return null;
    const cdSize = tail.readUInt32LE(e + 12);
    const cdOff = tail.readUInt32LE(e + 16);
    if (cdOff === 0xffffffff || cdSize === 0xffffffff) return null;
    const len = Math.min(cdSize, 4 * 1024 * 1024);
    const cd = Buffer.alloc(len);
    fs.readSync(fd, cd, 0, len, cdOff);
    const names = [];
    let p = 0;
    while (p + 46 <= cd.length && names.length < limit) {
      if (cd.readUInt32LE(p) !== 0x02014b50) break;
      const nl = cd.readUInt16LE(p + 28), el = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32);
      names.push(cd.toString('utf8', p + 46, p + 46 + nl));
      p += 46 + nl + el + cl;
    }
    return names;
  } catch { return null; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch { /* yoksay */ } }
}

/** Dosya adı listesinden (klasör veya zip içeriği) proje türü çıkarır. */
function classifyNames(names) {
  const low = names.map((n) => n.toLowerCase().replace(/\\/g, '/'));
  const has = (re) => low.some((n) => re.test(n));
  const count = (re) => low.filter((n) => re.test(n)).length;
  if (has(/(^|\/)wp-content(\/|$)/) || has(/(^|\/)wp-config(-sample)?\.php$/) || has(/(^|\/)wp-includes(\/|$)/)) return C.WP;
  if (has(/(^|\/)functions\.php$/) && has(/(^|\/)style\.css$/)) return C.WP;
  if (has(/(^|\/)[^/]+\.php$/) && has(/(^|\/)readme\.txt$/) && has(/(^|\/)(includes|assets|languages)\//)) return C.WP;
  if (has(/\.(sln|csproj|vcxproj|gradle|kts)$/) || has(/(^|\/)(pom\.xml|cargo\.toml|go\.mod|cmakelists\.txt|requirements\.txt|pyproject\.toml|composer\.json|gemfile|makefile)$/)
    || has(/(^|\/)(assets\/.+\/)?projectsettings\//) || count(/\.(py|java|cs|cpp|rs|go|kt)$/) >= 2) return C.SW;
  if (has(/(^|\/)package\.json$/) || has(/(^|\/)(vite|next|nuxt|astro|svelte|tailwind|webpack)\.config\.[cm]?[jt]s$/) || has(/(^|\/)index\.html?$/) || count(/\.html?$/) >= 2) return C.WEB;
  if (count(/\.(js|ts|jsx|tsx)$/) >= 3) return C.SW;
  return null;
}

/** Klasör bir proje mi? (ilk seviye + birkaç tipik alt klasör). */
function classifyFolder(dir, entries) {
  const names = entries.map((e) => e.name);
  if (names.length === 0) return null;
  let all = names.slice();
  if (names.includes('.git') || names.includes('.svn')) all.push('.git/');
  const SUB = /^(src|app|web|www|public_html|htdocs|public|frontend|backend|client|server|wordpress|site|html)$/i;
  let n = 0;
  for (const e of entries) {
    if (!e.isDirectory() || !SUB.test(e.name) || n++ >= 4) continue;
    try {
      for (const f of fs.readdirSync(path.join(dir, e.name)).slice(0, 80)) all.push(`${e.name}/${f}`);
    } catch { /* yoksay */ }
  }
  const cat = classifyNames(all);
  if (cat) return cat;
  if (all.includes('.git/')) return C.SW;
  return null;
}

function classifyFile(name, ext) {
  if (EXT.img.includes(ext)) return C.IMG;
  if (EXT.vid.includes(ext)) return C.VID;
  if (EXT.aud.includes(ext)) return C.AUD;
  if (EXT.doc.includes(ext)) return C.DOC;
  if (EXT.des.includes(ext)) return C.DES;
  if (EXT.arc.includes(ext)) {
    if (ext === 'iso') return C.ARC;
    return C.ARC; // zip için içerik analizi ayrıca yapılır
  }
  if (EXT.app.includes(ext)) return C.APP;
  if (EXT.code.includes(ext)) return C.SW;
  return C.OTHER;
}

function nameHint(name) {
  const n = name.toLowerCase();
  if (/(^|[^a-z])(wp|wordpress|elementor|woocommerce)([^a-z]|$)/.test(n)) return C.WP;
  if (/(landing|website|web-?site|portfolio|template|tema|html)/.test(n)) return C.WEB;
  return null;
}

/** Aynı projenin farklı sürümlerini aynı anahtara indirger. */
function projectKey(name) {
  let s = name.toLowerCase().replace(/\.(zip|rar|7z|tar|gz|tgz|iso)$/g, '').replace(/\.tar$/, '');
  s = s.replace(/\(\d+\)/g, ' ')
    .replace(/\d{4}[-_.]\d{2}[-_.]\d{2}([-_ ]\d{2}[-_.]?\d{2}([-_.]?\d{2})?)?/g, ' ')
    .replace(/(^|[-_ .])v?\d+(\.\d+){1,3}([-_ .a-z]*\d*)?(?=$|[-_ .])/g, ' ')
    .replace(/(^|[-_ .])v\d+(?=$|[-_ .])/g, ' ')
    .replace(/(^|[-_ .])(final|son|yedek|backup|copy|kopya|new|yeni|old|eski|release|build|latest|dist|master|main|rev\d*|draft|taslak)(?=$|[-_ .])/g, ' ')
    .replace(/[-_.]\s*\d{1,3}\s*$/g, ' ')
    .replace(/[-_.\s]+/g, ' ')
    .trim();
  return s;
}

function versionOf(name) {
  const m = name.match(/v?(\d+(?:\.\d+){1,3})/i) || name.match(/(?:^|[-_ ])v(\d+)(?=$|[-_ .])/i)
    || name.match(/(\d{4}[-_.]\d{2}[-_.]\d{2})/) || name.match(/\((\d+)\)/);
  return m ? m[1] : null;
}

/** Proje benzeri öğeleri sürümleriyle birlikte sanal gruplara ayırır. Dosyalara dokunmaz. */
function buildGroups(items) {
  const map = new Map();
  for (const it of items) {
    if (it.kind !== 'file' && it.kind !== 'folder') continue;
    if (![...PROJECT_CATS, C.DES, C.ARC].includes(it.category)) continue;
    const key = projectKey(it.name);
    if (key.length < 2 || /^\d+$/.test(key)) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(it);
  }
  const groups = [];
  for (const [key, members] of map) {
    const hasProj = members.some((m) => PROJECT_CATS.includes(m.category));
    if (!hasProj && members.length < 2) continue;
    let cat = C.ARC;
    for (const p of PRIORITY) if (members.some((m) => m.category === p)) { cat = p; break; }
    const id = 'g_' + Buffer.from(key).toString('hex').slice(0, 24);
    members.sort((a, b) => b.mtime - a.mtime);
    for (const m of members) { m.groupId = id; m.version = versionOf(m.name); }
    const dirMember = members.find((m) => m.kind === 'folder');
    groups.push({
      id, key, name: members[0].kind === 'folder' ? members[0].name : (dirMember ? dirMember.name : titleCase(key)),
      category: cat, itemIds: members.map((m) => m.id), mtime: members[0].mtime,
      size: members.reduce((s, m) => s + (m.size || 0), 0), coverId: (dirMember || members[0]).id,
    });
  }
  groups.sort((a, b) => b.mtime - a.mtime);
  return groups;
}

function titleCase(s) { return s.replace(/\b\p{L}/gu, (c) => c.toLocaleUpperCase('tr')); }

module.exports = { C, EXT, PROJECT_CATS, docType, listZip, classifyNames, classifyFolder, classifyFile, nameHint, projectKey, buildGroups };

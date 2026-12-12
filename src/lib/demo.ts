// Tarayıcı önizleme modu için örnek veri. Gerçek Windows uygulamasında (Electron) KULLANILMAZ:
// orada tüm veri ana süreçteki yerel taramadan gelir.
import type { DisplayInfo, IndexData, Item, Group, Note } from "../types";

const now = Date.now();
const day = 86400000;

function svgUrl(svg: string) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

const art = {
  mountain: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1a6b"/><stop offset=".55" stop-color="#9a5bd6"/><stop offset="1" stop-color="#f1a3c4"/></linearGradient></defs><rect width="160" height="120" fill="url(#a)"/><circle cx="108" cy="46" r="14" fill="#ffd9ec" opacity=".8"/><path d="M0 120V82l30-30 22 26 28-44 36 48 22-18 22 24v32z" fill="#3b2a86"/><path d="M0 120V96l36-24 30 22 30-18 34 20 30-14v38z" fill="#1b1450"/></svg>`),
  forest: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a8a"/><stop offset="1" stop-color="#9aa8e8"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3d79"/><stop offset="1" stop-color="#101a40"/></linearGradient></defs><rect width="160" height="120" fill="url(#a)"/><path d="M0 60l10-18 8 12 10-20 10 22 12-16 10 18 12-22 10 20 14-14 10 20 14-16 10 14 10-8v44H0z" fill="#12263a"/><rect y="62" width="160" height="58" fill="url(#b)"/><path d="M0 62l10-18 8 12 10-20 10 22 12-16 10 18 12-22 10 20 14-14 10 20 14-16 10 14 10-8v-2H0z" opacity=".5" transform="translate(0 124) scale(1 -1)" fill="#12263a"/></svg>`),
  waves: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b21b6"/><stop offset="1" stop-color="#c026d3"/></linearGradient></defs><rect width="160" height="120" fill="#1a0b4a"/><path d="M0 70C30 30 60 110 100 70S140 30 160 50V120H0z" fill="url(#a)"/><path d="M0 90C40 60 70 120 110 88S150 70 160 80V120H0z" fill="#7c3aed" opacity=".8"/></svg>`),
  night: svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0a2a"/><stop offset="1" stop-color="#3b2f86"/></linearGradient></defs><rect width="160" height="120" fill="url(#a)"/><path d="M-10 70C30 40 70 60 100 30S150 20 170 10" stroke="#c4b5fd" stroke-width="16" fill="none" opacity=".35"/><g fill="#fff"><circle cx="20" cy="20" r="1"/><circle cx="50" cy="40" r="1.2"/><circle cx="90" cy="16" r="1"/><circle cx="130" cy="34" r="1.3"/><circle cx="110" cy="60" r="1"/><circle cx="30" cy="62" r="1"/></g><path d="M0 120V96l24-14 30 20 28-18 34 22 44-20v34z" fill="#07061a"/></svg>`),
};

let n = 0;
const mk = (p: Partial<Item> & Pick<Item, "name" | "kind" | "category">): Item => ({
  id: "demo" + n++,
  path: `C:\\Users\\mog\\${p.name}`,
  mtime: now - n * 3 * day,
  ...p,
});

const apps: Item[] = [
  ["VS Code", "vscode"], ["Chrome", "chrome"], ["Discord", "discord"], ["Spotify", "spotify"],
  ["Photoshop", "photoshop"], ["CapCut", "capcut"], ["Blender", "blender"], ["Notion", "notion"],
].map(([name, brand]) => mk({ name, brand, kind: "app", category: "Uygulamalar" }));

const games: Item[] = [
  mk({ name: "Steam", brand: "steam", kind: "game", category: "Oyunlar", isLauncher: true, launcher: "Steam" }),
  mk({ name: "VALORANT", brand: "valorant", kind: "game", category: "Oyunlar", launcher: "Riot Games" }),
  mk({ name: "CS2", brand: "cs2", kind: "game", category: "Oyunlar", launcher: "Steam" }),
  mk({ name: "EA", brand: "ea", kind: "game", category: "Oyunlar", launcher: "EA", isLauncher: true }),
];

const folders: Item[] = [
  mk({ name: "Web Tasarım", kind: "folder", category: "Web Projeleri", project: true }),
  mk({ name: "MOG STATS", kind: "folder", category: "Yazılım", project: true }),
  mk({ name: "Lineup", kind: "folder", category: "Web Projeleri", project: true }),
  mk({ name: "WordPress", kind: "folder", category: "WordPress", project: true }),
];

const zips: Item[] = [
  mk({ name: "lineup-v1.0.zip", kind: "file", ext: "zip", category: "Web Projeleri", size: 4_200_000 }),
  mk({ name: "lineup-v1.2.zip", kind: "file", ext: "zip", category: "Web Projeleri", size: 4_500_000 }),
  mk({ name: "wordpress-v6.4.zip", kind: "file", ext: "zip", category: "WordPress", size: 26_000_000 }),
  mk({ name: "mog-stats-final.zip", kind: "file", ext: "zip", category: "Yazılım", size: 1_900_000 }),
  mk({ name: "yedek-2024.rar", kind: "file", ext: "rar", category: "Arşivler", size: 88_000_000 }),
];

const docs: Item[] = [
  mk({ name: "Sunum.pdf", kind: "file", ext: "pdf", docType: "pdf", category: "Belgeler", size: 1_200_000 }),
  mk({ name: "Fatura-Aralık.pdf", kind: "file", ext: "pdf", docType: "pdf", category: "Belgeler", size: 340_000 }),
  mk({ name: "Rapor.docx", kind: "file", ext: "docx", docType: "word", category: "Belgeler", size: 180_000 }),
  mk({ name: "Bütçe.xlsx", kind: "file", ext: "xlsx", docType: "excel", category: "Belgeler", size: 96_000 }),
  mk({ name: "Pitch.pptx", kind: "file", ext: "pptx", docType: "ppt", category: "Belgeler", size: 5_200_000 }),
];

const images: Item[] = [
  mk({ name: "gün-batımı.jpg", kind: "file", ext: "jpg", media: "image", category: "Görseller", thumb: art.mountain, size: 2_400_000 }),
  mk({ name: "göl.jpg", kind: "file", ext: "jpg", media: "image", category: "Görseller", thumb: art.forest, size: 3_100_000 }),
  mk({ name: "dalga.png", kind: "file", ext: "png", media: "image", category: "Görseller", thumb: art.waves, size: 1_800_000 }),
  mk({ name: "galaksi.jpg", kind: "file", ext: "jpg", media: "image", category: "Görseller", thumb: art.night, size: 2_900_000 }),
];

const items = [...apps, ...games, ...folders, ...zips, ...docs, ...images];

function mkGroups(): Group[] {
  const g = (key: string, name: string, category: string, ids: Item[]): Group => {
    const id = "g_" + key;
    ids.forEach((i) => (i.groupId = id));
    zips.filter((z) => z.name.startsWith(key)).forEach((z) => (z.groupId = id));
    const members = items.filter((i) => i.groupId === id);
    members.forEach((m, i) => (m.version = m.kind === "folder" ? null : ["1.0", "1.2", "6.4", "final"][i] ?? null));
    return { id, key, name, category, itemIds: members.map((m) => m.id), mtime: Math.max(...members.map((m) => m.mtime)), size: 0, coverId: ids[0].id };
  };
  return [
    g("web tasarim", "Web Tasarım", "Web Projeleri", [folders[0]]),
    g("mog stats", "MOG STATS", "Yazılım", [folders[1]]),
    g("lineup", "Lineup", "Web Projeleri", [folders[2]]),
    g("wordpress", "WordPress", "WordPress", [folders[3]]),
  ];
}

export const demoIndex: IndexData = { items, groups: mkGroups(), scannedAt: now };

export const demoDisplays: DisplayInfo[] = [
  { id: 1, index: 1, primary: true, label: "Monitör 1", bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1080 }, scaleFactor: 1, physical: { width: 1920, height: 1080 }, refreshRate: 144 },
  { id: 2, index: 2, primary: false, label: "Monitör 2", bounds: { x: 1920, y: 0, width: 2560, height: 1440 }, workArea: { x: 1920, y: 0, width: 2560, height: 1440 }, scaleFactor: 1.25, physical: { width: 3200, height: 1800 }, refreshRate: 60 },
];

export const demoNotes: Note[] = [{ id: "n1", text: "Lineup sayfası güncellenmesi", done: false, due: "Bugün · 14:00" }];

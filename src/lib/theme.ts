import type { Layout, PanelId, PanelRect, Settings } from "../types";
import defaultWallpaper from "../assets/wallpaper.jpg";

export const REF_W = 1672;
export const REF_H = 941;

const r = (x: number, y: number, w: number, h: number): PanelRect => ({ x: x / REF_W, y: y / REF_H, w: w / REF_W, h: h / REF_H, monitor: "all" });

/** Referans tasarımın (1672×941) birebir panel yerleşimi. */
export const DEFAULT_LAYOUT: Layout = {
  clock: r(45, 125, 357, 138),
  system: r(45, 283, 357, 237),
  tools: r(45, 538, 358, 226),
  apps: r(435, 125, 822, 200),
  games: r(435, 351, 397, 185),
  projects: r(857, 351, 405, 185),
  docs: r(435, 562, 397, 190),
  images: r(856, 562, 407, 190),
  quick: r(1289, 124, 342, 222),
  notes: r(1289, 361, 342, 116),
  calendar: r(1289, 492, 342, 125),
  monitors: r(1289, 631, 342, 126),
};

export const PANEL_IDS = Object.keys(DEFAULT_LAYOUT) as PanelId[];

export const PANEL_NAMES: Record<PanelId, string> = {
  clock: "Saat ve hava durumu", system: "Sistem durumu", tools: "Hızlı araçlar", apps: "Uygulamalar", games: "Oyunlar",
  projects: "Projeler", docs: "Belgeler", images: "Görseller", quick: "Hızlı erişim", notes: "Notlar", calendar: "Takvim", monitors: "Monitörler",
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "gece", accent: "#8b5cf6", wallpaper: "default", wallpaperDim: 0.32, panelOpacity: 0.62, blur: 14,
  font: "inter", uiScale: 1, iconSize: 1, city: "Trabzon", hideDesktopIcons: true, autostart: false,
  extraFolders: [], pinnedApps: [], customCategories: [],
};

export interface Theme { id: string; name: string; a: [number, number, number]; b: [number, number, number]; base: string; hue: number; sat: number }
export const THEMES: Theme[] = [
  { id: "gece", name: "Mor Gece", a: [44, 32, 120], b: [22, 17, 66], base: "#0a0920", hue: 0, sat: 1 },
  { id: "okyanus", name: "Okyanus", a: [20, 58, 120], b: [10, 28, 70], base: "#050f26", hue: -48, sat: 1 },
  { id: "orman", name: "Orman", a: [16, 78, 66], b: [8, 40, 38], base: "#04140f", hue: -125, sat: 1 },
  { id: "gul", name: "Gül", a: [110, 32, 88], b: [58, 16, 56], base: "#190716", hue: 55, sat: 1 },
  { id: "grafit", name: "Grafit", a: [48, 50, 62], b: [24, 26, 34], base: "#0a0b10", hue: 0, sat: 0.12 },
];

export const ACCENTS = ["#8b5cf6", "#3b82f6", "#06b6d4", "#10b981", "#f59e0b", "#f43f5e", "#ec4899"];

export const FONTS: { id: string; name: string; stack: string }[] = [
  { id: "inter", name: "Inter / Segoe UI", stack: "Inter, 'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif" },
  { id: "segoe", name: "Segoe UI", stack: "'Segoe UI', system-ui, sans-serif" },
  { id: "bahn", name: "Bahnschrift", stack: "Bahnschrift, 'Segoe UI', sans-serif" },
  { id: "trebuchet", name: "Trebuchet MS", stack: "'Trebuchet MS', 'Segoe UI', sans-serif" },
  { id: "georgia", name: "Georgia (Serif)", stack: "Georgia, 'Times New Roman', serif" },
  { id: "mono", name: "Consolas (Mono)", stack: "Consolas, 'Cascadia Mono', monospace" },
];

export const WALLPAPERS: { id: string; name: string; css: string }[] = [
  { id: "default", name: "MOG Dalga", css: `url(${defaultWallpaper})` },
  { id: "grad:midnight", name: "Gece Yarısı", css: "radial-gradient(1200px 700px at 15% 0%, rgba(91,50,200,.55), transparent 60%), radial-gradient(900px 600px at 95% 100%, rgba(124,58,237,.4), transparent 60%), linear-gradient(160deg,#0b0a2a,#140c3d 50%,#07061a)" },
  { id: "grad:aurora", name: "Aurora", css: "radial-gradient(1100px 650px at 80% 0%, rgba(16,185,129,.4), transparent 60%), radial-gradient(900px 600px at 10% 100%, rgba(59,130,246,.45), transparent 60%), linear-gradient(160deg,#04141c,#082a3a 55%,#040d18)" },
  { id: "grad:sunset", name: "Gün Batımı", css: "radial-gradient(1100px 650px at 20% 100%, rgba(244,63,94,.45), transparent 60%), radial-gradient(900px 600px at 90% 0%, rgba(139,92,246,.45), transparent 60%), linear-gradient(160deg,#1a0a26,#2a1038 55%,#12061c)" },
  { id: "grad:graphite", name: "Grafit", css: "radial-gradient(1000px 600px at 50% 0%, rgba(120,130,160,.25), transparent 60%), linear-gradient(160deg,#0f1117,#1a1d27 55%,#0b0c11)" },
];

export function wallpaperCss(id: string): string {
  const w = WALLPAPERS.find((x) => x.id === id);
  if (w) return w.css;
  return `url("${id.replace(/"/g, "%22")}")`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return [139, 92, 246];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mergeLayout(saved: Partial<Layout> | null | undefined): Layout {
  const out = { ...DEFAULT_LAYOUT } as Layout;
  if (saved) for (const id of PANEL_IDS) if (saved[id] && typeof saved[id]!.x === "number") out[id] = { ...DEFAULT_LAYOUT[id], ...saved[id]! };
  return out;
}

export const BUILTIN_CATEGORIES = ["WordPress", "Web Projeleri", "Yazılım", "Belgeler", "Görseller", "Videolar", "Müzikler", "Arşivler", "Tasarım", "Oyunlar", "Uygulamalar", "Klasörler", "Diğer"];
export const PROJECT_CATEGORIES = ["WordPress", "Web Projeleri", "Yazılım"];
export const GROUPABLE = ["WordPress", "Web Projeleri", "Yazılım", "Tasarım", "Arşivler"];

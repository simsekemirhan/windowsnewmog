export type Kind = "app" | "game" | "file" | "folder";

export interface Item {
  id: string;
  kind: Kind;
  name: string;
  path: string;
  ext?: string;
  size?: number;
  mtime: number;
  category: string;
  docType?: "pdf" | "word" | "excel" | "ppt" | "text";
  media?: "image" | "video";
  launcher?: string;
  isLauncher?: boolean;
  groupId?: string;
  version?: string | null;
  project?: boolean;
  /** Yalnızca tarayıcı önizleme modunda: yerleşik marka simgesi anahtarı */
  brand?: string;
  /** Yalnızca önizleme: hazır küçük resim */
  thumb?: string;
}

export interface Group {
  id: string;
  key: string;
  name: string;
  category: string;
  itemIds: string[];
  mtime: number;
  size: number;
  coverId: string;
}

export interface IndexData {
  items: Item[];
  groups: Group[];
  scannedAt: number;
}

export interface DisplayInfo {
  id: number;
  index: number;
  primary: boolean;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  workArea: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
  physical: { width: number; height: number };
  refreshRate: number;
}

export interface Stats {
  cpu: number;
  ramTotal: number;
  ramFree: number;
  disk: { total: number; free: number } | null;
  uptime: number;
}

export interface Weather {
  city: string;
  temp: number;
  code: number;
  isDay: boolean;
}

export interface InitData {
  state: Record<string, unknown>;
  displays: DisplayInfo[];
  version: string;
  safeMode: boolean;
  classic: boolean;
  paused: boolean;
  packaged: boolean;
  platform: string;
  user?: string;
  host?: string;
  logDir?: string;
  index: IndexData;
}

export interface Notice {
  title: string;
  body: string;
  at: number;
}

type Off = () => void;

export interface MogApi {
  isElectron: boolean;
  init(): Promise<InitData | null>;
  setState(key: string, value: unknown): Promise<boolean>;
  getIndex(): Promise<IndexData | null>;
  icon(id: string, size: number): Promise<string | null>;
  open(id: string): Promise<boolean>;
  reveal(id: string): Promise<boolean>;
  openKnown(name: string): Promise<boolean>;
  weather(city: string): Promise<Weather | null>;
  ready(): void;
  action(name: string, arg?: unknown): Promise<unknown>;
  onState(cb: (d: { key: string; value: unknown }) => void): Off;
  onIndex(cb: (d: IndexData) => void): Off;
  onStats(cb: (d: Stats) => void): Off;
  onDisplays(cb: (d: DisplayInfo[]) => void): Off;
  onPaused(cb: (d: boolean) => void): Off;
  onIdentify(cb: (d: number) => void): Off;
  onNotify(cb: (d: Notice) => void): Off;
  onClassic(cb: (d: boolean) => void): Off;
}

declare global {
  interface Window {
    mog?: MogApi;
  }
}

export type PanelId =
  | "clock" | "system" | "tools" | "apps" | "games" | "projects"
  | "docs" | "images" | "quick" | "notes" | "calendar" | "monitors";

export interface PanelRect {
  x: number;
  y: number;
  w: number;
  h: number;
  monitor: "all" | number;
  hidden?: boolean;
}

export type Layout = Record<PanelId, PanelRect>;

export interface Settings {
  theme: string;
  accent: string;
  wallpaper: string; // 'default' | 'grad:<id>' | file/url
  wallpaperDim: number;
  panelOpacity: number;
  blur: number;
  font: string;
  uiScale: number;
  iconSize: number;
  city: string;
  hideDesktopIcons: boolean;
  autostart: boolean;
  extraFolders: string[];
  pinnedApps: string[];
  customCategories: string[];
}

export interface Note {
  id: string;
  text: string;
  done: boolean;
  due?: string;
}

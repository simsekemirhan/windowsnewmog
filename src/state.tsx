import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DisplayInfo, IndexData, InitData, Item, Layout, Notice, Note, PanelId, PanelRect, Settings, Stats, Weather } from "./types";
import { api } from "./lib/bridge";
import { DEFAULT_SETTINGS, mergeLayout } from "./lib/theme";

export interface MenuItem {
  label?: string;
  icon?: ReactNode;
  onClick?: () => void;
  sub?: MenuItem[];
  sep?: boolean;
  danger?: boolean;
  checked?: boolean;
  disabled?: boolean;
}
export interface LibraryState { category: string; q: string; groupId?: string; docType?: string }
export interface Ui {
  search: boolean;
  settings: string | null;
  library: LibraryState | null;
  menu: { x: number; y: number; items: MenuItem[] } | null;
  notif: boolean;
  power: boolean;
}

interface Ctx {
  init: InitData;
  settings: Settings;
  setSettings: (p: Partial<Settings>) => void;
  layout: Layout;
  setPanels: (patch: Partial<Record<PanelId, Partial<PanelRect>>>) => void;
  resetLayout: () => void;
  notes: Note[];
  setNotes: (n: Note[]) => void;
  overrides: Record<string, string>;
  setOverride: (id: string, cat: string | null) => void;
  index: IndexData;
  itemsById: Map<string, Item>;
  catOf: (i: Item) => string;
  displays: DisplayInfo[];
  me: number;
  stats: Stats | null;
  paused: boolean;
  classic: boolean;
  selected: Set<PanelId>;
  select: (id: PanelId, multi: boolean) => void;
  selectAll: (ids?: PanelId[]) => void;
  ui: Ui;
  setUi: (p: Partial<Ui>) => void;
  closeAll: () => void;
  openMenu: (e: { clientX: number; clientY: number }, items: MenuItem[]) => void;
  notices: Notice[];
  clearNotices: () => void;
  identify: number | null;
  weather: Weather | null;
  open: (item: Item) => void;
  allCategories: string[];
  toast: string | null;
}

const C = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(C);

export function AppProvider({ init, children }: { init: InitData; children: ReactNode }) {
  const st = init.state as Record<string, unknown>;
  const [settings, setSettingsState] = useState<Settings>({ ...DEFAULT_SETTINGS, ...((st.settings as Partial<Settings>) || {}) });
  const [layoutRaw, setLayoutRaw] = useState<Partial<Layout> | null>((st.layout as Partial<Layout>) || null);
  const [notes, setNotesState] = useState<Note[]>((st.notes as Note[]) || []);
  const [overrides, setOverrides] = useState<Record<string, string>>((st.overrides as Record<string, string>) || {});
  const [index, setIndex] = useState<IndexData>(init.index || { items: [], groups: [], scannedAt: 0 });
  const [displays, setDisplays] = useState<DisplayInfo[]>(init.displays);
  const [stats, setStats] = useState<Stats | null>(null);
  const [paused, setPaused] = useState(init.paused);
  const [classic, setClassic] = useState(init.classic);
  const [selected, setSelected] = useState<Set<PanelId>>(new Set());
  const [ui, setUiState] = useState<Ui>({ search: false, settings: null, library: null, menu: null, notif: false, power: false });
  const [notices, setNotices] = useState<Notice[]>([]);
  const [identify, setIdentify] = useState<number | null>(null);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const layout = useMemo(() => mergeLayout(layoutRaw), [layoutRaw]);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const overridesRef = useRef(overrides);
  overridesRef.current = overrides;

  const q = new URLSearchParams(location.search).get("display");
  const meDisplay = displays.find((d) => String(d.id) === q) ?? displays[0];
  const me = meDisplay ? meDisplay.index : 1;

  // Ana süreçten gelen olaylar
  useEffect(() => {
    const offs = [
      api.onState(({ key, value }) => {
        if (key === "settings") setSettingsState({ ...DEFAULT_SETTINGS, ...((value as Partial<Settings>) || {}) });
        else if (key === "layout") setLayoutRaw((value as Partial<Layout>) || null);
        else if (key === "notes") setNotesState((value as Note[]) || []);
        else if (key === "overrides") setOverrides((value as Record<string, string>) || {});
      }),
      api.onIndex((d) => setIndex(d)),
      api.onStats((d) => setStats(d)),
      api.onDisplays((d) => setDisplays(d)),
      api.onPaused((d) => setPaused(d)),
      api.onClassic((d) => setClassic(d)),
      api.onIdentify((n) => { setIdentify(n); setTimeout(() => setIdentify(null), 1800); }),
      api.onNotify((n) => setNotices((l) => [n, ...l].slice(0, 30))),
    ];
    return () => offs.forEach((o) => o());
  }, []);

  // Hava durumu: 20 dk'da bir, duraklatılmışken veya gizliyken değil.
  useEffect(() => {
    let alive = true;
    const load = () => { if (paused || document.hidden) return; api.weather(settings.city).then((w) => alive && w && setWeather(w)).catch(() => {}); };
    load();
    const t = setInterval(load, 20 * 60 * 1000);
    return () => { alive = false; clearInterval(t); };
  }, [settings.city, paused]);

  const setSettings = useCallback((p: Partial<Settings>) => {
    const next = { ...settingsRef.current, ...p };
    setSettingsState(next);
    api.setState("settings", next);
  }, []);

  const setPanels = useCallback((patch: Partial<Record<PanelId, Partial<PanelRect>>>) => {
    const next: Layout = { ...layoutRef.current };
    for (const [id, p] of Object.entries(patch) as [PanelId, Partial<PanelRect>][]) next[id] = { ...next[id], ...p };
    setLayoutRaw(next);
    api.setState("layout", next);
  }, []);

  const resetLayout = useCallback(() => {
    setLayoutRaw(null);
    api.action("resetLayout");
  }, []);

  const setNotes = useCallback((n: Note[]) => { setNotesState(n); api.setState("notes", n); }, []);

  const setOverride = useCallback((id: string, cat: string | null) => {
    const next = { ...overridesRef.current };
    if (cat) next[id] = cat; else delete next[id];
    setOverrides(next);
    api.setState("overrides", next);
  }, []);

  const select = useCallback((id: PanelId, multi: boolean) => {
    setSelected((s) => {
      const n = new Set(multi ? s : []);
      if (multi && s.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  }, []);
  const selectAll = useCallback((ids?: PanelId[]) => setSelected(new Set(ids ?? [])), []);

  const setUi = useCallback((p: Partial<Ui>) => setUiState((u) => ({ ...u, ...p })), []);
  const closeAll = useCallback(() => setUiState({ search: false, settings: null, library: null, menu: null, notif: false, power: false }), []);
  const openMenu = useCallback((e: { clientX: number; clientY: number }, items: MenuItem[]) => setUiState((u) => ({ ...u, menu: { x: e.clientX, y: e.clientY, items } })), []);

  const itemsById = useMemo(() => new Map(index.items.map((i) => [i.id, i])), [index]);
  const catOf = useCallback((i: Item) => overrides[i.id] ?? i.category, [overrides]);
  const allCategories = useMemo(() => {
    const s = new Set<string>();
    for (const i of index.items) s.add(overrides[i.id] ?? i.category);
    for (const c of settings.customCategories) s.add(c);
    return [...s];
  }, [index, overrides, settings.customCategories]);

  const toastTimer = useRef<number | undefined>(undefined);
  useEffect(() => api.onNotify((n) => {
    setToast(`${n.title}: ${n.body}`);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }), []);

  const open = useCallback((item: Item) => { api.open(item.id); }, []);

  const value: Ctx = {
    init, settings, setSettings, layout, setPanels, resetLayout, notes, setNotes, overrides, setOverride, index, itemsById, catOf,
    displays, me, stats, paused, classic, selected, select, selectAll, ui, setUi, closeAll, openMenu,
    notices, clearNotices: () => setNotices([]), identify, weather, open, allCategories, toast,
  };
  return <C.Provider value={value}>{children}</C.Provider>;
}

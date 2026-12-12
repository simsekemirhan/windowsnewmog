import type { MogApi, InitData, Stats, Weather, Notice, DisplayInfo } from "../types";
import { demoIndex, demoDisplays, demoNotes } from "./demo";

type Cb<T> = (d: T) => void;
function emitter<T>() {
  const set = new Set<Cb<T>>();
  return {
    on(cb: Cb<T>) { set.add(cb); return () => { set.delete(cb); }; },
    emit(d: T) { set.forEach((c) => c(d)); },
    size: () => set.size,
  };
}

/** Electron olmadan (tarayıcıda) çalışan önizleme köprüsü. Veriler localStorage'da saklanır. */
function createPreview(): MogApi {
  const store = (k: string) => { try { return JSON.parse(localStorage.getItem("mog:" + k) || "null"); } catch { return null; } };
  const stateE = emitter<{ key: string; value: unknown }>();
  const notifyE = emitter<Notice>();
  const state: Record<string, unknown> = { notes: store("notes") ?? demoNotes };
  for (const k of ["settings", "layout", "overrides"]) { const v = store(k); if (v) state[k] = v; }
  const sample = (): Stats => {
    const j = (a: number, r: number) => a + (Math.random() - 0.5) * r;
    return { cpu: Math.max(2, Math.round(j(12, 8))), ramTotal: 16 * 1024 ** 3, ramFree: (16 - j(6.4, 0.3)) * 1024 ** 3, disk: { total: 931 * 1024 ** 3, free: (931 - 324) * 1024 ** 3 }, uptime: 3600 };
  };
  return {
    isElectron: false,
    async init(): Promise<InitData> {
      return { state, displays: demoDisplays, version: "2.0.0", safeMode: false, classic: false, paused: false, packaged: false, platform: "browser", index: demoIndex };
    },
    async setState(key, value) {
      try { localStorage.setItem("mog:" + key, JSON.stringify(value)); } catch { /* yoksay */ }
      state[key] = value;
      return true;
    },
    async getIndex() { return demoIndex; },
    async icon() { return null; },
    async open(id) {
      const it = demoIndex.items.find((i) => i.id === id);
      notifyE.emit({ title: "Önizleme modu", body: `"${it?.name ?? ""}" yalnızca Windows uygulamasında başlatılır.`, at: Date.now() });
      return true;
    },
    async reveal() { return true; },
    async openKnown(name) {
      notifyE.emit({ title: "Önizleme modu", body: `"${name}" klasörü yalnızca Windows uygulamasında açılır.`, at: Date.now() });
      return true;
    },
    async weather(city): Promise<Weather | null> {
      try {
        const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=tr`)).json();
        const r = g.results?.[0];
        if (!r) throw new Error("yok");
        const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${r.latitude}&longitude=${r.longitude}&current=temperature_2m,weather_code,is_day`)).json();
        return { city: r.name, temp: Math.round(w.current.temperature_2m), code: w.current.weather_code, isDay: !!w.current.is_day };
      } catch { return { city, temp: 15, code: 2, isDay: true }; }
    },
    ready() { /* önizlemede gerek yok */ },
    async action(name, arg) {
      if (name === "resetLayout") { localStorage.removeItem("mog:layout"); delete state.layout; stateE.emit({ key: "layout", value: null }); }
      else if (name === "identify") { identifyE.emit(Number(arg)); }
      else if (name === "pickWallpaper") { return null; }
      else if (name !== "keyboard") notifyE.emit({ title: "Önizleme modu", body: "Bu işlem yalnızca Windows uygulamasında çalışır.", at: Date.now() });
      return null;
    },
    onState: stateE.on,
    onIndex: () => () => {},
    onStats(cb) {
      cb(sample());
      const t = setInterval(() => { if (!document.hidden) cb(sample()); }, 2500);
      return () => clearInterval(t);
    },
    onDisplays(cb: Cb<DisplayInfo[]>) { void cb; return () => {}; },
    onPaused: () => () => {},
    onIdentify: (cb) => identifyE.on(cb),
    onNotify: notifyE.on,
    onClassic: () => () => {},
  };
}
const identifyE = emitter<number>();

export const api: MogApi = window.mog ?? createPreview();
export const isElectron = !!window.mog;

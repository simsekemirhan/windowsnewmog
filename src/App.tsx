import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, isElectron } from "./lib/bridge";
import type { InitData, PanelId } from "./types";
import { AppProvider, useApp } from "./state";
import { FONTS, PANEL_IDS, PANEL_NAMES, REF_H, REF_W, THEMES, hexToRgb, wallpaperCss } from "./lib/theme";
import { BottomBar, TopBar } from "./components/Chrome";
import { CalendarPanel, ClockPanel, MonitorsPanel, NotesPanel, QuickPanel, SystemPanel, ToolsPanel } from "./components/Widgets";
import { AppsPanel, DocsPanel, GamesPanel, ImagesPanel, ProjectsPanel } from "./components/Collections";
import { ContextMenu, IdentifyOverlay, Library, NotifPop, PowerPop, SearchOverlay, SettingsDialog, Toast } from "./components/Overlays";

class Boundary extends Component<{ children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(e: Error) { return { err: e.message || String(e) }; }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div style={{ position: "fixed", inset: 0, background: "#0a0920", color: "#fff", display: "grid", placeItems: "center", fontFamily: "Segoe UI, sans-serif" }}>
        <div style={{ maxWidth: 520, textAlign: "center" }}>
          <h2>Arayüz hatası</h2>
          <p style={{ opacity: 0.7, fontSize: 14 }}>{this.state.err}</p>
          <button style={{ margin: 6, padding: "8px 16px", borderRadius: 10, background: "#6d4aff" }} onClick={() => location.reload()}>Yeniden yükle</button>
          <button style={{ margin: 6, padding: "8px 16px", borderRadius: 10, background: "#333" }} onClick={() => { api.action("resetLayout"); location.reload(); }}>Düzeni sıfırla</button>
        </div>
      </div>
    );
  }
}

export default function App() {
  const [init, setInit] = useState<InitData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api.init().then((d) => (d ? setInit(d) : setErr("Başlatma verisi alınamadı"))).catch((e) => setErr(String(e)));
  }, []);
  if (err) return <div style={{ color: "#fff", padding: 40, fontFamily: "sans-serif" }}>Hata: {err}</div>;
  if (!init) return <div style={{ position: "fixed", inset: 0, background: "#0a0920" }} />;
  return (
    <Boundary>
      <AppProvider init={init}>
        <Desktop />
      </AppProvider>
    </Boundary>
  );
}

function Desktop() {
  const { settings, displays, me, paused, ui, closeAll, setUi, openMenu, selected, selectAll, layout, setPanels, resetLayout, init } = useApp();
  const stageRef = useRef<HTMLDivElement>(null);
  const meD = displays.find((d) => d.index === me) ?? displays[0];

  // Görev çubuğu / çalışma alanı boşlukları (DIP): pencere tüm ekranı kaplar, içerik çalışma alanına oturur.
  const insets = useMemo(() => {
    if (!meD || !isElectron) return { l: 0, t: 0, r: 0, b: 0 };
    const b = meD.bounds, w = meD.workArea;
    return { l: Math.max(0, w.x - b.x), t: Math.max(0, w.y - b.y), r: Math.max(0, b.x + b.width - (w.x + w.width)), b: Math.max(0, b.y + b.height - (w.y + w.height)) };
  }, [meD]);

  // Tüm çözünürlük / DPI / ultrawide ölçekleri için kök yazı boyutu
  useEffect(() => {
    const fit = () => {
      const el = stageRef.current;
      const w = el?.clientWidth || window.innerWidth, h = el?.clientHeight || window.innerHeight;
      const s = Math.max(0.5, Math.min(w / REF_W, h / REF_H)) * settings.uiScale;
      document.documentElement.style.fontSize = `${16 * s}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    const ro = new ResizeObserver(fit);
    if (stageRef.current) ro.observe(stageRef.current);
    return () => { window.removeEventListener("resize", fit); ro.disconnect(); };
  }, [settings.uiScale, insets]);

  // Arayüz çizildikten sonra ana sürece "hazır" sinyali (Windows simgeleri yalnızca bundan sonra gizlenir)
  useEffect(() => {
    let a = 0, b = 0;
    a = requestAnimationFrame(() => { b = requestAnimationFrame(() => api.ready()); });
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); };
  }, []);

  // Klavye yönetimi: katmanlar normalde odaksızdır; yalnızca yazı gerektiğinde odak alır.
  const needsKb = !!(ui.search || ui.settings || ui.library);
  useEffect(() => { api.action("keyboard", needsKb); }, [needsKb]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); closeAll(); setUi({ search: true }); }
      else if (e.key === "Escape") { closeAll(); selectAll(); }
    };
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest?.("input,textarea,select,[contenteditable]")) api.action("keyboard", true);
      else if (!needsKb) api.action("keyboard", false);
    };
    const blur = () => { if (isElectron) closeAll(); };
    const stop = (e: DragEvent) => e.preventDefault(); // dışarıdan bırakılan dosyalar pencereyi yönlendirmesin
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("blur", blur);
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("keydown", key); window.removeEventListener("pointerdown", down, true); window.removeEventListener("blur", blur);
      window.removeEventListener("dragover", stop); window.removeEventListener("drop", stop);
    };
  }, [closeAll, setUi, selectAll, needsKb]);

  const theme = THEMES.find((t) => t.id === settings.theme) ?? THEMES[0];
  const acc = hexToRgb(settings.accent);
  const acc2 = acc.map((v) => Math.round(v + (255 - v) * 0.35));
  const font = FONTS.find((f) => f.id === settings.font) ?? FONTS[0];
  const style = {
    "--accent": acc.join(" "), "--accent-2": acc2.join(" "),
    "--panel-a": theme.a.join(" "), "--panel-b": theme.b.join(" "),
    "--panel-op": String(settings.panelOpacity), "--blur": `${settings.blur}px`,
    "--icon": `${3.4 * settings.iconSize}rem`, fontFamily: font.stack, background: theme.base,
  } as React.CSSProperties;
  const isDefaultWp = settings.wallpaper === "default";

  const hidden = PANEL_IDS.filter((id) => layout[id].hidden);
  const bgMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    openMenu(e, [
      { label: "Ayarlar", onClick: () => setUi({ settings: "gorunum" }) },
      { label: "Kütüphane", onClick: () => setUi({ library: { category: "Tümü", q: "" } }) },
      { label: "Ara (Ctrl+K)", onClick: () => setUi({ search: true }) },
      { sep: true },
      ...(hidden.length ? [{ label: "Gizli panelleri göster", sub: hidden.map((id: PanelId) => ({ label: PANEL_NAMES[id], onClick: () => setPanels({ [id]: { hidden: false } }) })) }] : []),
      { label: "Yeniden tara", onClick: () => api.action("rescan") },
      { label: "Düzeni sıfırla", onClick: resetLayout },
      { label: "Klasik masaüstüne dön", onClick: () => api.action("classic") },
    ]);
  };

  return (
    <div className={`mog-root ${paused ? "mog-paused" : ""}`} style={style} onContextMenu={bgMenu}>
      {/* Duvar kâğıdı: tüm ekranı (görev çubuğu altı dahil) kaplar → siyah boşluk yok */}
      <div className="absolute inset-0" style={{ backgroundImage: wallpaperCss(settings.wallpaper), backgroundSize: "cover", backgroundPosition: "center", filter: isDefaultWp ? `hue-rotate(${theme.hue}deg) saturate(${theme.sat})` : undefined }} />
      <div className="absolute inset-0" style={{ background: `rgba(4,3,20,${settings.wallpaperDim})` }} />

      <div
        ref={stageRef}
        className="absolute"
        style={{ left: insets.l, top: insets.t, right: insets.r, bottom: insets.b }}
        onPointerDown={(e) => { if (e.target === e.currentTarget && selected.size) selectAll(); }}
      >
        <TopBar />
        <ClockPanel />
        <SystemPanel />
        <ToolsPanel />
        <AppsPanel />
        <GamesPanel />
        <ProjectsPanel />
        <DocsPanel />
        <ImagesPanel />
        <QuickPanel />
        <NotesPanel />
        <CalendarPanel />
        <MonitorsPanel />
        <BottomBar />

        <NotifPop />
        <PowerPop />
        <SearchOverlay />
        <Library />
        <SettingsDialog />
        <IdentifyOverlay />
        <Toast />
        {!isElectron && <div className="pointer-events-none absolute bottom-[0.6%] left-1/2 -translate-x-1/2 text-[0.62rem] uppercase tracking-[0.2em] text-white/25">Tarayıcı önizleme · {init.platform}</div>}
      </div>
      <ContextMenu />
    </div>
  );
}

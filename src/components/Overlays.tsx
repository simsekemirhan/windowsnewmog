import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, Folder, Plus, Search, X } from "lucide-react";
import { useApp, type MenuItem } from "../state";
import { api } from "../lib/bridge";
import { ItemIcon, useItemMenu } from "./Panel";
import { ACCENTS, BUILTIN_CATEGORIES, DEFAULT_LAYOUT, FONTS, GROUPABLE, PANEL_IDS, PANEL_NAMES, PROJECT_CATEGORIES, THEMES, WALLPAPERS } from "../lib/theme";
import type { Item, PanelId } from "../types";
import { DocIcon, FolderIcon } from "./Brand";

/* ---------- Yardımcılar ---------- */
const norm = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
const fmtSize = (b?: number) => (!b ? "" : b > 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : b > 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const fmtDate = (t: number) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" });
const KIND_LABEL = (i: Item) => (i.kind === "app" ? "Uygulama" : i.kind === "game" ? "Oyun" : i.kind === "folder" ? (i.project ? "Proje" : "Klasör") : i.media === "image" ? "Görsel" : i.media === "video" ? "Video" : i.docType ? "Belge" : i.ext ? i.ext.toUpperCase() : "Dosya");

function Backdrop({ onClose, dim = true, children, z = 40 }: { onClose: () => void; dim?: boolean; children: ReactNode; z?: number }) {
  return (
    <div className="absolute inset-0" style={{ zIndex: z }} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`pointer-events-none absolute inset-0 ${dim ? "bg-[#05031a]/55 backdrop-blur-[3px]" : ""}`} />
      {children}
    </div>
  );
}

/* ---------- Bağlam menüsü ---------- */
function MenuList({ items, onDone, sub }: { items: MenuItem[]; onDone: () => void; sub?: boolean }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  return (
    <div className={`mog-menu ${sub ? "absolute left-full top-[-0.4rem] ml-1 max-h-[22rem] overflow-y-auto" : ""}`}>
      {items.map((it, i) =>
        it.sep ? <div key={i} className="my-1 h-px bg-white/10" /> : (
          <div key={i} className="relative" onMouseEnter={() => setOpenIdx(it.sub ? i : null)}>
            <button disabled={it.disabled} onClick={() => { if (it.sub) return; it.onClick?.(); onDone(); }}
              className={`flex w-full items-center gap-2 rounded-md px-3 py-[0.42rem] text-left text-[0.83rem] transition ${it.disabled ? "cursor-default text-white/40" : it.danger ? "text-rose-300 hover:bg-rose-500/20" : "text-white/90 hover:bg-white/10"}`}>
              <span className="flex w-4 justify-center text-white/70">{it.icon ?? (it.checked ? <Check size={14} /> : null)}</span>
              <span className="flex-1 whitespace-nowrap">{it.label}</span>
              {it.sub && <ChevronRight size={14} className="text-white/60" />}
            </button>
            {it.sub && openIdx === i && <MenuList items={it.sub} onDone={onDone} sub />}
          </div>
        ))}
    </div>
  );
}

export function ContextMenu() {
  const { ui, setUi } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  useLayoutEffect(() => {
    if (!ui.menu || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    setPos({ x: Math.min(ui.menu.x, window.innerWidth - r.width - 8), y: Math.min(ui.menu.y, window.innerHeight - r.height - 8) });
  }, [ui.menu]);
  if (!ui.menu) return null;
  const close = () => setUi({ menu: null });
  return (
    <div className="fixed inset-0 z-[80]" onPointerDown={(e) => { if (e.target === e.currentTarget) close(); }} onContextMenu={(e) => { e.preventDefault(); close(); }}>
      <div ref={ref} className="absolute" style={{ left: pos.x || ui.menu.x, top: pos.y || ui.menu.y }}>
        <MenuList items={ui.menu.items} onDone={close} />
      </div>
    </div>
  );
}

/* ---------- Bildirimler / güç menüsü ---------- */
export function NotifPop() {
  const { ui, notices, clearNotices, setUi } = useApp();
  if (!ui.notif) return null;
  return (
    <Backdrop onClose={() => setUi({ notif: false })} dim={false} z={50}>
      <div className="mog-menu absolute right-[6.5%] top-[8.5%] w-[21rem] !p-3">
        <div className="mb-2 flex items-center justify-between"><span className="text-[0.95rem] font-semibold">Bildirimler</span>{notices.length > 0 && <button className="text-[0.75rem] text-white/60 hover:text-white" onClick={clearNotices}>Temizle</button>}</div>
        {notices.length === 0 ? <div className="py-5 text-center text-[0.82rem] text-white/45">Yeni bildirim yok</div> : (
          <div className="mog-scroll max-h-[18rem] space-y-2 overflow-y-auto">
            {notices.map((n, i) => (
              <div key={i} className="rounded-lg border border-white/10 bg-white/5 p-2.5"><div className="text-[0.82rem] font-medium">{n.title}</div><div className="text-[0.76rem] text-white/65">{n.body}</div><div className="mt-1 text-[0.66rem] text-white/35">{new Date(n.at).toLocaleTimeString("tr-TR")}</div></div>
            ))}
          </div>
        )}
      </div>
    </Backdrop>
  );
}

export function PowerPop() {
  const { ui, setUi, resetLayout, init } = useApp();
  if (!ui.power) return null;
  const done = () => setUi({ power: false });
  const items: MenuItem[] = [
    { label: "Klasik masaüstüne dön", onClick: () => api.action("classic") },
    { label: "Yeniden tara", onClick: () => api.action("rescan") },
    { label: "Düzeni sıfırla", onClick: resetLayout },
    { sep: true },
    { label: init.safeMode ? "Normal modda yeniden başlat" : "Güvenli modda yeniden başlat", onClick: () => api.action(init.safeMode ? "normalMode" : "safeMode") },
    { label: "Günlükleri aç", onClick: () => api.action("openLogs") },
    { sep: true },
    { label: "MOG Desktop'tan çık", danger: true, onClick: () => api.action("quit") },
  ];
  return (
    <Backdrop onClose={done} dim={false} z={50}>
      <div className="absolute right-[3.4%] top-[8.5%]"><MenuList items={items} onDone={done} /></div>
    </Backdrop>
  );
}

/* ---------- Arama ---------- */
export function SearchOverlay() {
  const { ui, setUi, index, catOf, settings } = useApp();
  const menu = useItemMenu();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ui.search) { setQ(""); setSel(0); setTimeout(() => inp.current?.focus(), 30); } }, [ui.search]);
  const results = useMemo(() => {
    const toks = norm(q).split(/\s+/).filter(Boolean);
    if (!toks.length) return [...index.items].filter((i) => i.kind === "file" || i.kind === "folder").sort((a, b) => b.mtime - a.mtime).slice(0, 8);
    const scored: { i: Item; s: number }[] = [];
    for (const i of index.items) {
      const name = norm(i.name), cat = norm(catOf(i)), path = norm(i.path), extra = norm(`${i.launcher ?? ""} ${i.ext ?? ""} ${i.docType ?? ""} ${KIND_LABEL(i)}`);
      let total = 0;
      let ok = true;
      for (const t of toks) {
        let s = 0;
        if (name === t) s = 100; else if (name.startsWith(t)) s = 80; else if (name.split(/[\s\-_.]+/).some((w) => w.startsWith(t))) s = 60; else if (name.includes(t)) s = 40;
        else if (cat.includes(t) || extra.includes(t)) s = 20; else if (path.includes(t)) s = 10;
        if (!s) { ok = false; break; }
        total += s;
      }
      if (ok) scored.push({ i, s: total + (i.kind === "app" ? 6 : i.kind === "game" ? 5 : 0) + (settings.pinnedApps.includes(i.id) ? 10 : 0) });
    }
    return scored.sort((a, b) => b.s - a.s || b.i.mtime - a.i.mtime).slice(0, 30).map((x) => x.i);
  }, [q, index.items, catOf, settings.pinnedApps]);
  if (!ui.search) return null;
  const go = (i: Item) => { api.open(i.id); setUi({ search: false }); };
  return (
    <Backdrop onClose={() => setUi({ search: false })}>
      <div className="mog-sheet absolute left-1/2 top-[11%] w-[42rem] max-w-[92%] -translate-x-1/2 overflow-hidden">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <Search size={22} strokeWidth={1.5} className="text-white/80" />
          <input ref={inp} value={q} onChange={(e) => { setQ(e.target.value); setSel(0); }} placeholder="Dosya, uygulama, proje, belge veya içerik ara…"
            className="flex-1 bg-transparent text-[1.05rem] text-white outline-none placeholder:text-white/45"
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(results.length - 1, s + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
              else if (e.key === "Enter" && results[sel]) go(results[sel]);
            }} />
          <kbd className="rounded-md bg-white/10 px-2 py-0.5 text-[0.72rem] text-white/70">Esc</kbd>
        </div>
        <div className="mog-scroll max-h-[28rem] overflow-y-auto p-2">
          {!q && <div className="px-3 pb-1 pt-1 text-[0.7rem] uppercase tracking-wider text-white/40">Son değişenler</div>}
          {results.length === 0 && <div className="py-10 text-center text-[0.9rem] text-white/50">Sonuç bulunamadı</div>}
          {results.map((i, n) => (
            <button key={i.id} onClick={() => go(i)} onMouseEnter={() => setSel(n)} onContextMenu={(e) => menu(e, i)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${n === sel ? "bg-[rgb(var(--accent)/0.28)]" : "hover:bg-white/5"}`}>
              <ItemIcon item={i} size={64} className="h-[2.2rem] w-[2.2rem] shrink-0" />
              <div className="min-w-0 flex-1"><div className="truncate text-[0.92rem] text-white">{i.name}</div><div className="truncate text-[0.72rem] text-white/45">{i.path}</div></div>
              <span className="shrink-0 rounded-md bg-white/8 px-2 py-0.5 text-[0.68rem] text-white/65">{KIND_LABEL(i)}</span>
              <span className="hidden shrink-0 rounded-md bg-[rgb(var(--accent)/0.25)] px-2 py-0.5 text-[0.68rem] text-white/80 sm:block">{catOf(i)}</span>
            </button>
          ))}
        </div>
      </div>
    </Backdrop>
  );
}

/* ---------- Kütüphane ("Tümünü Gör") ---------- */
interface Entry { key: string; item: Item; count: number; groupId?: string }

export function Library() {
  const { ui, setUi, index, itemsById, catOf, allCategories, setOverride, setSettings, settings } = useApp();
  const menu = useItemMenu();
  const [adding, setAdding] = useState(false);
  const [newCat, setNewCat] = useState("");
  const [dropOn, setDropOn] = useState<string | null>(null);
  const lib = ui.library;
  const items = index.items;

  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const i of items) c.set(catOf(i), (c.get(catOf(i)) || 0) + 1);
    return c;
  }, [items, catOf]);

  const cats = useMemo(() => {
    const order = (c: string) => { const k = BUILTIN_CATEGORIES.indexOf(c); return k < 0 ? 50 : k; };
    return [...allCategories].sort((a, b) => order(a) - order(b) || a.localeCompare(b, "tr"));
  }, [allCategories]);

  const entries = useMemo<Entry[]>(() => {
    if (!lib) return [];
    const q = norm(lib.q);
    let list = items;
    if (lib.groupId) {
      const g = index.groups.find((x) => x.id === lib.groupId);
      list = g ? g.itemIds.map((id) => itemsById.get(id)).filter((x): x is Item => !!x) : [];
    } else if (lib.category === "Projeler") list = items.filter((i) => PROJECT_CATEGORIES.includes(catOf(i)) || (i.groupId && index.groups.find((g) => g.id === i.groupId && PROJECT_CATEGORIES.includes(g.category))));
    else if (lib.category !== "Tümü") list = items.filter((i) => catOf(i) === lib.category);
    if (lib.docType) list = list.filter((i) => i.docType === lib.docType);
    if (q) list = list.filter((i) => norm(i.name + " " + i.path).includes(q));
    const out: Entry[] = [];
    const seen = new Map<string, Entry>();
    for (const i of list) {
      const collapse = !lib.groupId && i.groupId && (GROUPABLE.includes(catOf(i)) || lib.category === "Projeler");
      if (collapse) {
        const ex = seen.get(i.groupId!);
        if (ex) { ex.count++; if (i.mtime > ex.item.mtime) ex.item = i; continue; }
        const e = { key: i.groupId!, item: i, count: 1, groupId: i.groupId };
        seen.set(i.groupId!, e); out.push(e);
      } else out.push({ key: i.id, item: i, count: 1 });
    }
    const byName = lib.category === "Uygulamalar" || lib.category === "Oyunlar";
    out.sort((a, b) => (byName ? a.item.name.localeCompare(b.item.name, "tr") : b.item.mtime - a.item.mtime));
    return out;
  }, [lib, items, index.groups, itemsById, catOf]);

  if (!lib) return null;
  const set = (p: Partial<typeof lib>) => setUi({ library: { ...lib, ...p } });
  const close = () => setUi({ library: null });
  const grp = lib.groupId ? index.groups.find((g) => g.id === lib.groupId) : null;
  const chips = ["Tümü", "Projeler", ...cats];

  const drop = (e: React.DragEvent, cat: string) => {
    e.preventDefault();
    setDropOn(null);
    const id = e.dataTransfer.getData("text/mog-item");
    const it = itemsById.get(id);
    if (!it || cat === "Tümü" || cat === "Projeler") return;
    setOverride(id, cat === it.category ? null : cat);
  };

  return (
    <Backdrop onClose={close}>
      <div className="mog-sheet absolute flex flex-col overflow-hidden" style={{ inset: "7% 6% 8% 6%" }}>
        <div className="flex items-center gap-4 px-6 pb-3 pt-5">
          {grp && <button onClick={() => set({ groupId: undefined })} className="rounded-lg p-1 hover:bg-white/10"><ChevronLeft size={22} /></button>}
          <h2 className="text-[1.35rem] font-semibold">{grp ? grp.name : "Kütüphane"}</h2>
          {grp && <span className="rounded-full bg-[rgb(var(--accent)/0.3)] px-2.5 py-0.5 text-[0.75rem]">{grp.category} · {grp.itemIds.length} sürüm / öğe</span>}
          <div className="ml-auto flex w-[22rem] items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2">
            <Search size={17} className="text-white/60" />
            <input autoFocus value={lib.q} onChange={(e) => set({ q: e.target.value })} placeholder="Kütüphanede ara…" className="flex-1 bg-transparent text-[0.88rem] outline-none placeholder:text-white/40" />
          </div>
          <button onClick={close} className="rounded-lg p-1.5 hover:bg-white/10"><X size={22} /></button>
        </div>
        {!grp && (
          <div className="mog-scroll flex shrink-0 items-center gap-2 overflow-x-auto px-6 pb-3">
            {chips.map((c) => {
              const n = c === "Tümü" ? items.length : c === "Projeler" ? index.groups.filter((g) => PROJECT_CATEGORIES.includes(g.category)).length : counts.get(c) || 0;
              const active = lib.category === c && !lib.docType;
              return (
                <button key={c} onClick={() => set({ category: c, docType: undefined })}
                  onDragOver={(e) => { if (c !== "Tümü" && c !== "Projeler") { e.preventDefault(); setDropOn(c); } }} onDragLeave={() => setDropOn(null)} onDrop={(e) => drop(e, c)}
                  className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-1.5 text-[0.82rem] transition ${dropOn === c ? "border-white bg-[rgb(var(--accent)/0.6)] scale-105" : active ? "border-[rgb(var(--accent-2))] bg-[rgb(var(--accent)/0.35)]" : "border-white/12 bg-white/5 hover:bg-white/10"}`}>
                  {c}<span className="text-[0.7rem] text-white/55">{n}</span>
                </button>
              );
            })}
            {adding ? (
              <input autoFocus value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Kategori adı" className="mog-input h-8 w-36 rounded-full px-3 text-[0.8rem]"
                onKeyDown={(e) => { if (e.key === "Enter" && newCat.trim()) { setSettings({ customCategories: [...new Set([...settings.customCategories, newCat.trim()])] }); set({ category: newCat.trim() }); setNewCat(""); setAdding(false); } if (e.key === "Escape") setAdding(false); }} onBlur={() => setAdding(false)} />
            ) : (
              <button onClick={() => setAdding(true)} className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-white/25 px-3 py-1.5 text-[0.78rem] text-white/70 hover:text-white"><Plus size={14} /> Kategori</button>
            )}
          </div>
        )}
        {lib.docType && <div className="px-6 pb-2 text-[0.78rem] text-white/60">Belge türü: <b className="text-white">{lib.docType}</b> <button className="ml-2 underline" onClick={() => set({ docType: undefined })}>Filtreyi kaldır</button></div>}
        <div className="mog-scroll min-h-0 flex-1 overflow-y-auto px-6 pb-5">
          {entries.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-white/45"><Folder size={42} strokeWidth={1.2} /><div className="text-[0.95rem]">Bu kategoride öğe yok</div><div className="text-[0.78rem]">Öğeleri sürükleyip kategori çiplerine bırakarak elle sınıflandırabilirsiniz.</div></div>
          ) : (
            <div className="grid gap-x-3 gap-y-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(8.4rem, 1fr))" }}>
              {entries.slice(0, 600).map((e) => {
                const i = e.item;
                const isImg = i.media === "image" || i.media === "video";
                return (
                  <button key={e.key} draggable onDragStart={(ev) => ev.dataTransfer.setData("text/mog-item", i.id)}
                    onClick={() => (e.groupId && e.count > 1 ? set({ groupId: e.groupId }) : api.open(i.id))} onContextMenu={(ev) => menu(ev, i)}
                    className="group flex flex-col items-center gap-2 rounded-2xl border border-transparent p-3 text-center transition hover:border-white/15 hover:bg-white/[0.07]" title={i.path}>
                    <span className="relative flex h-[4.4rem] w-[4.4rem] items-center justify-center">
                      {e.groupId && e.count > 1 && !isImg ? <FolderIcon className="h-full w-full" /> : isImg ? <ItemIcon item={i} size={192} cover className="h-full w-full rounded-lg" /> : i.docType && !i.brand ? <DocIcon type={i.docType} className="h-full w-full" /> : <ItemIcon item={i} size={128} className="h-full w-full" />}
                      {e.count > 1 && <span className="absolute -right-1.5 -top-1 rounded-full bg-[rgb(var(--accent))] px-1.5 text-[0.65rem] font-semibold">{e.count}</span>}
                    </span>
                    <span className="line-clamp-2 break-all text-[0.8rem] leading-tight text-white/90">{e.groupId && e.count > 1 ? (index.groups.find((g) => g.id === e.groupId)?.name ?? i.name) : i.name}</span>
                    <span className="text-[0.68rem] text-white/45">{e.count > 1 ? `${e.count} sürüm` : i.version ? `v${i.version} · ${fmtSize(i.size)}` : i.kind === "game" ? i.launcher : fmtSize(i.size) || fmtDate(i.mtime)}</span>
                  </button>
                );
              })}
            </div>
          )}
          {entries.length > 600 && <div className="py-3 text-center text-[0.78rem] text-white/45">İlk 600 öğe gösteriliyor — aramayı daraltın.</div>}
        </div>
      </div>
    </Backdrop>
  );
}

/* ---------- Ayarlar ---------- */
const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-6 border-b border-white/8 py-3">
    <div className="min-w-0"><div className="text-[0.9rem] text-white">{label}</div>{hint && <div className="mt-0.5 text-[0.72rem] text-white/45">{hint}</div>}</div>
    <div className="shrink-0">{children}</div>
  </div>
);
const Toggle = ({ on, set }: { on: boolean; set: (v: boolean) => void }) => (
  <button onClick={() => set(!on)} className={`relative h-6 w-11 rounded-full transition ${on ? "bg-[rgb(var(--accent))]" : "bg-white/15"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${on ? "left-[1.375rem]" : "left-0.5"}`} /></button>
);
const Slider = ({ v, min, max, step, set, fmt }: { v: number; min: number; max: number; step: number; set: (n: number) => void; fmt?: (n: number) => string }) => (
  <div className="flex items-center gap-3"><input type="range" min={min} max={max} step={step} value={v} onChange={(e) => set(Number(e.target.value))} className="w-48" style={{ accentColor: "rgb(var(--accent))" }} /><span className="w-12 text-right text-[0.78rem] text-white/60">{fmt ? fmt(v) : v}</span></div>
);
const Btn = ({ children, onClick, danger }: { children: ReactNode; onClick: () => void; danger?: boolean }) => (
  <button onClick={onClick} className={`rounded-lg border px-3.5 py-1.5 text-[0.8rem] transition ${danger ? "border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/30" : "border-white/15 bg-white/8 hover:bg-white/15"}`}>{children}</button>
);

const TABS = [["gorunum", "Görünüm"], ["paneller", "Paneller"], ["dosyalar", "Dosyalar"], ["sistem", "Sistem"]] as const;

export function SettingsDialog() {
  const { ui, setUi, settings, setSettings, layout, setPanels, selected, selectAll, resetLayout, displays, init, index, overrides, setOverride } = useApp();
  if (!ui.settings) return null;
  const tab = ui.settings;
  const close = () => setUi({ settings: null });
  const S = settings;
  return (
    <Backdrop onClose={close}>
      <div className="mog-sheet absolute left-1/2 top-1/2 flex h-[36rem] max-h-[88%] w-[58rem] max-w-[94%] -translate-x-1/2 -translate-y-1/2 overflow-hidden">
        <div className="flex w-[11.5rem] shrink-0 flex-col gap-1 border-r border-white/10 p-4">
          <div className="mb-3 px-2 text-[1.1rem] font-semibold">Ayarlar</div>
          {TABS.map(([k, l]) => (
            <button key={k} onClick={() => setUi({ settings: k })} className={`rounded-xl px-3 py-2 text-left text-[0.88rem] transition ${tab === k ? "bg-[rgb(var(--accent)/0.3)] text-white" : "text-white/65 hover:bg-white/8"}`}>{l}</button>
          ))}
          <div className="mt-auto px-2 text-[0.68rem] text-white/35">MOG Desktop {init.version}</div>
        </div>
        <div className="mog-scroll relative min-w-0 flex-1 overflow-y-auto px-7 py-5">
          <button onClick={close} className="absolute right-4 top-4 rounded-lg p-1.5 hover:bg-white/10"><X size={20} /></button>

          {tab === "gorunum" && (
            <div>
              <Row label="Tema" hint="Panel ve duvar kâğıdı renk ailesi">
                <div className="flex gap-2">{THEMES.map((t) => (
                  <button key={t.id} title={t.name} onClick={() => setSettings({ theme: t.id })} className={`h-9 w-9 rounded-xl border-2 transition ${S.theme === t.id ? "border-white scale-110" : "border-white/15"}`} style={{ background: `linear-gradient(135deg, rgb(${t.a}), rgb(${t.b}))` }} />
                ))}</div>
              </Row>
              <Row label="Vurgu rengi">
                <div className="flex items-center gap-2">{ACCENTS.map((c) => <button key={c} onClick={() => setSettings({ accent: c })} className={`h-7 w-7 rounded-full border-2 ${S.accent === c ? "border-white" : "border-transparent"}`} style={{ background: c }} />)}
                  <input type="color" value={S.accent} onChange={(e) => setSettings({ accent: e.target.value })} className="h-7 w-9 cursor-pointer rounded bg-transparent" /></div>
              </Row>
              <Row label="Duvar kâğıdı" hint="Hazır arka planlar veya kendi görselin">
                <div className="flex flex-wrap justify-end gap-2" style={{ maxWidth: "24rem" }}>
                  {WALLPAPERS.map((w) => <button key={w.id} title={w.name} onClick={() => setSettings({ wallpaper: w.id })} className={`h-11 w-[4.6rem] rounded-lg border-2 bg-cover bg-center ${S.wallpaper === w.id ? "border-white" : "border-white/15"}`} style={{ backgroundImage: w.css }} />)}
                  <Btn onClick={async () => { const u = (await api.action("pickWallpaper")) as string | null; if (u) setSettings({ wallpaper: u }); }}>Dosya seç…</Btn>
                </div>
              </Row>
              <Row label="Duvar kâğıdı karartma"><Slider v={S.wallpaperDim} min={0} max={0.8} step={0.05} set={(n) => setSettings({ wallpaperDim: n })} fmt={(n) => `%${Math.round(n * 100)}`} /></Row>
              <Row label="Panel saydamlığı"><Slider v={S.panelOpacity} min={0.2} max={0.95} step={0.02} set={(n) => setSettings({ panelOpacity: n })} fmt={(n) => `%${Math.round(n * 100)}`} /></Row>
              <Row label="Bulanıklık"><Slider v={S.blur} min={0} max={32} step={1} set={(n) => setSettings({ blur: n })} fmt={(n) => `${n}px`} /></Row>
              <Row label="Yazı tipi">
                <select value={S.font} onChange={(e) => setSettings({ font: e.target.value })} className="mog-input rounded-lg px-3 py-1.5 text-[0.85rem]">{FONTS.map((f) => <option key={f.id} value={f.id} className="bg-[#14103a]">{f.name}</option>)}</select>
              </Row>
              <Row label="Arayüz ölçeği"><Slider v={S.uiScale} min={0.8} max={1.3} step={0.05} set={(n) => setSettings({ uiScale: n })} fmt={(n) => `%${Math.round(n * 100)}`} /></Row>
              <Row label="Simge boyutu"><Slider v={S.iconSize} min={0.8} max={1.4} step={0.05} set={(n) => setSettings({ iconSize: n })} fmt={(n) => `%${Math.round(n * 100)}`} /></Row>
            </div>
          )}

          {tab === "paneller" && (
            <div>
              <div className="mb-2 text-[0.8rem] text-white/55">Panelleri başlık çubuğundan sürükleyin, sağ alt köşeden boyutlandırın. Ctrl/Shift + tıklayarak birden fazla panel seçip toplu taşıyabilirsiniz.</div>
              {PANEL_IDS.map((id: PanelId) => {
                const r = layout[id];
                return (
                  <Row key={id} label={PANEL_NAMES[id]}>
                    <div className="flex items-center gap-3">
                      <select value={String(r.monitor)} onChange={(e) => setPanels({ [id]: { monitor: e.target.value === "all" ? "all" : Number(e.target.value) } })} className="mog-input rounded-lg px-2 py-1 text-[0.8rem]">
                        <option value="all" className="bg-[#14103a]">Tüm monitörler</option>
                        {displays.map((d) => <option key={d.id} value={d.index} className="bg-[#14103a]">Monitör {d.index}</option>)}
                      </select>
                      <button onClick={() => { const n = new Set(selected); n.has(id) ? n.delete(id) : n.add(id); selectAll([...n]); }} className={`rounded-md border px-2 py-1 text-[0.72rem] ${selected.has(id) ? "border-[rgb(var(--accent-2))] bg-[rgb(var(--accent)/0.3)]" : "border-white/15"}`}>Seç</button>
                      <Toggle on={!r.hidden} set={(v) => setPanels({ [id]: { hidden: !v } })} />
                    </div>
                  </Row>
                );
              })}
              <div className="mt-4 flex flex-wrap gap-2">
                <Btn onClick={() => selectAll([...PANEL_IDS])}>Tümünü seç</Btn>
                <Btn onClick={() => selectAll()}>Seçimi temizle</Btn>
                {displays.map((d) => <Btn key={d.id} onClick={() => { const p: Record<string, { monitor: number }> = {}; selected.forEach((s) => (p[s] = { monitor: d.index })); setPanels(p); }}>Seçilileri Monitör {d.index}'e gönder</Btn>)}
                <Btn onClick={() => { const p: Record<string, object> = {}; PANEL_IDS.forEach((i) => (p[i] = { monitor: "all", hidden: false })); setPanels(p); }}>Hepsini tüm monitörlerde göster</Btn>
                <Btn danger onClick={() => { resetLayout(); }}>Düzeni sıfırla</Btn>
              </div>
              <div className="mt-3 text-[0.72rem] text-white/35">Varsayılan düzen referans tasarımdaki oranlara göre oluşturulur ({Object.keys(DEFAULT_LAYOUT).length} panel).</div>
            </div>
          )}

          {tab === "dosyalar" && (
            <div>
              <Row label="Taranan klasörler" hint="Masaüstü, Belgeler, İndirilenler, Resimler, Videolar, Müzikler + eklediklerin. Dosyalar asla taşınmaz veya silinmez.">
                <div className="flex gap-2"><Btn onClick={() => api.action("addFolder")}>Klasör ekle…</Btn><Btn onClick={() => api.action("rescan")}>Yeniden tara</Btn></div>
              </Row>
              {S.extraFolders.map((f) => (
                <div key={f} className="flex items-center justify-between border-b border-white/8 py-2 text-[0.8rem] text-white/75"><span className="truncate">{f}</span><button className="text-rose-300 hover:text-rose-200" onClick={() => setSettings({ extraFolders: S.extraFolders.filter((x) => x !== f) })}>Kaldır</button></div>
              ))}
              <Row label="İndeks özeti" hint={`${index.items.length} öğe · ${index.groups.length} proje grubu · son tarama ${index.scannedAt ? new Date(index.scannedAt).toLocaleTimeString("tr-TR") : "—"}`}><span /></Row>
              <Row label="Elle kategori düzenlemeleri" hint={`${Object.keys(overrides).length} öğe elle sınıflandırılmış`}><Btn danger onClick={() => Object.keys(overrides).forEach((k) => setOverride(k, null))}>Hepsini sıfırla</Btn></Row>
              <Row label="Özel kategoriler" hint={S.customCategories.join(", ") || "Kütüphane'den '+ Kategori' ile ekleyin"}><Btn onClick={() => setSettings({ customCategories: [] })}>Temizle</Btn></Row>
            </div>
          )}

          {tab === "sistem" && (
            <div>
              <Row label="Şehir (hava durumu)"><input defaultValue={S.city} onBlur={(e) => e.target.value.trim() && setSettings({ city: e.target.value.trim() })} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} className="mog-input w-44 rounded-lg px-3 py-1.5 text-[0.85rem]" /></Row>
              <Row label="Windows masaüstü simgelerini gizle" hint="Arayüz doğrulanmadan asla gizlenmez; çökmede otomatik geri gelir."><Toggle on={S.hideDesktopIcons} set={(v) => setSettings({ hideDesktopIcons: v })} /></Row>
              <Row label="Windows ile başlat" hint={init.packaged ? "Oturum açılışında sistem tepsisinde çalışır" : "Yalnızca kurulu sürümde etkindir"}><Toggle on={S.autostart} set={(v) => setSettings({ autostart: v })} /></Row>
              <Row label="Klasik masaüstü" hint="Kısayol: Ctrl + Alt + D veya tepsi simgesi"><Btn onClick={() => { close(); api.action("classic"); }}>Klasik masaüstüne dön</Btn></Row>
              <Row label="Güvenli mod" hint="GPU kapalı, tek monitör, simgeler gizlenmez">{init.safeMode ? <Btn onClick={() => api.action("normalMode")}>Normal moda dön</Btn> : <Btn onClick={() => api.action("safeMode")}>Güvenli modda yeniden başlat</Btn>}</Row>
              <Row label="Windows simgelerini geri getir"><Btn onClick={() => api.action("restoreIcons")}>Şimdi geri getir</Btn></Row>
              <Row label="Günlük dosyaları" hint={init.logDir || "Yerel günlükler %APPDATA%/mog-desktop/logs"}><Btn onClick={() => api.action("openLogs")}>Klasörü aç</Btn></Row>
              <Row label="Güncellemeler" hint="GitHub Releases üzerinden otomatik"><Btn onClick={() => api.action("checkUpdate")}>Denetle</Btn></Row>
              <Row label="Düzeni sıfırla" hint="Panel konumları ve boyutları"><Btn danger onClick={resetLayout}>Sıfırla</Btn></Row>
              <div className="mt-4 text-[0.72rem] leading-relaxed text-white/35">
                Sürüm {init.version} · {init.platform}{init.packaged ? " · paketli" : ""} · {displays.length} monitör
                {init.platform === "browser" && <><br />Tarayıcı önizleme modu: veriler örnektir. Gerçek tarama, simgeler, başlatma ve masaüstü entegrasyonu Windows uygulamasında çalışır.</>}
              </div>
            </div>
          )}
        </div>
      </div>
    </Backdrop>
  );
}

/* ---------- Monitör tanıtma + bildirim ---------- */
export function IdentifyOverlay() {
  const { identify } = useApp();
  if (identify == null) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-[90] flex items-center justify-center bg-[#05031a]/60 backdrop-blur-sm">
      <div className="absolute inset-3 rounded-3xl border-4 border-[rgb(var(--accent-2))] shadow-[0_0_60px_rgb(var(--accent)/0.7)]" />
      <div className="text-[14rem] font-bold leading-none text-white drop-shadow-[0_0_40px_rgb(var(--accent))]">{identify}</div>
    </div>
  );
}

export function Toast() {
  const { toast } = useApp();
  if (!toast) return null;
  return <div className="mog-menu pointer-events-none absolute bottom-[9%] left-1/2 z-[95] -translate-x-1/2 !px-5 !py-2.5 text-[0.85rem]">{toast}</div>;
}

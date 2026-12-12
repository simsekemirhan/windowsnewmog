import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowRight, Monitor, EyeOff, RotateCcw, CheckSquare, Globe2 } from "lucide-react";
import { useApp, type MenuItem } from "../state";
import { api } from "../lib/bridge";
import { DEFAULT_LAYOUT, PANEL_NAMES } from "../lib/theme";
import type { Item, PanelId } from "../types";
import { BrandIcon, DocIcon, FolderIcon } from "./Brand";

/* ---------- Sürükleme deposu (yalnızca çerçeveleri yeniden çizer) ---------- */
type Drag = { mode: "move" | "resize"; ids: PanelId[]; dx: number; dy: number } | null;
let drag: Drag = null;
const subs = new Set<() => void>();
const setDrag = (d: Drag) => { drag = d; subs.forEach((f) => f()); };
const useDrag = () => useSyncExternalStore((s) => { subs.add(s); return () => { subs.delete(s); }; }, () => drag);

const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
const MIN_W = 0.1;
const MIN_H = 0.07;

interface PanelProps {
  id: PanelId;
  title: string;
  icon: ReactNode;
  action?: { label: string; onClick: () => void };
  right?: ReactNode;
  glow?: boolean;
  noHeader?: boolean;
  compact?: boolean;
  children: ReactNode;
}

export function Panel({ id, title, icon, action, right, glow, noHeader, compact, children }: PanelProps) {
  const { layout, setPanels, selected, select, selectAll, me, displays, openMenu } = useApp();
  const d = useDrag();
  const ref = useRef<HTMLDivElement>(null);
  const rect = layout[id];
  const visible = !rect.hidden && (rect.monitor === "all" || rect.monitor === me || (typeof rect.monitor === "number" && rect.monitor > displays.length && me === 1));
  if (!visible) return null;

  let { x, y, w, h } = rect;
  if (d && d.ids.includes(id)) {
    if (d.mode === "move") { x += d.dx; y += d.dy; } else { w = clamp(w + d.dx, MIN_W, 1 - x); h = clamp(h + d.dy, MIN_H, 1 - y); }
  }

  const startDrag = (e: React.PointerEvent, mode: "move" | "resize") => {
    if (e.button !== 0) return;
    const el = e.target as HTMLElement;
    if (mode === "move" && el.closest("[data-nodrag]")) return;
    if (mode === "move" && (e.ctrlKey || e.shiftKey)) { select(id, true); return; }
    const stage = ref.current?.parentElement;
    if (!stage) return;
    const sb = stage.getBoundingClientRect();
    const ids: PanelId[] = mode === "move" && selected.has(id) ? [...selected] : [id];
    const sx = e.clientX, sy = e.clientY;
    let started = false;
    let cur = { dx: 0, dy: 0 };
    e.preventDefault();
    const limits = () => {
      const rs = ids.map((i) => layout[i]);
      return {
        minDx: -Math.min(...rs.map((r) => r.x)), maxDx: Math.min(...rs.map((r) => 1 - r.x - r.w)),
        minDy: -Math.min(...rs.map((r) => r.y)), maxDy: Math.min(...rs.map((r) => 1 - r.y - r.h)),
      };
    };
    const lim = limits();
    const move = (ev: PointerEvent) => {
      let dx = (ev.clientX - sx) / sb.width, dy = (ev.clientY - sy) / sb.height;
      if (!started && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
      started = true;
      if (mode === "move") { dx = clamp(dx, lim.minDx, lim.maxDx); dy = clamp(dy, lim.minDy, lim.maxDy); }
      cur = { dx, dy };
      setDrag({ mode, ids, ...cur });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (started) {
        const patch: Record<string, { x?: number; y?: number; w?: number; h?: number }> = {};
        for (const i of ids) {
          const r = layout[i];
          if (mode === "move") patch[i] = { x: clamp(r.x + cur.dx, 0, 1 - r.w), y: clamp(r.y + cur.dy, 0, 1 - r.h) };
          else patch[i] = { w: clamp(r.w + cur.dx, MIN_W, 1 - r.x), h: clamp(r.h + cur.dy, MIN_H, 1 - r.y) };
        }
        setPanels(patch);
      }
      setDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const onMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const targets: PanelId[] = selected.has(id) && selected.size > 1 ? [...selected] : [id];
    const multi = targets.length > 1;
    const items: MenuItem[] = [
      { label: PANEL_NAMES[id], disabled: true },
      { sep: true },
      { label: selected.has(id) ? "Seçimden çıkar" : "Toplu taşıma için seç", icon: <CheckSquare size={15} />, onClick: () => select(id, true) },
      ...displays.filter((dd) => dd.index !== (rect.monitor === "all" ? -1 : rect.monitor)).map((dd) => ({
        label: `${multi ? `${targets.length} paneli` : "Paneli"} Monitör ${dd.index}'e gönder`, icon: <Monitor size={15} />,
        onClick: () => { const p: Record<string, { monitor: number }> = {}; targets.forEach((t) => (p[t] = { monitor: dd.index })); setPanels(p); selectAll(); },
      })),
      ...(targets.some((t) => layout[t].monitor !== "all") ? [{ label: "Tüm monitörlerde göster", icon: <Globe2 size={15} />, onClick: () => { const p: Record<string, { monitor: "all" }> = {}; targets.forEach((t) => (p[t] = { monitor: "all" })); setPanels(p); } }] : []),
      { sep: true },
      { label: "Varsayılan konum ve boyut", icon: <RotateCcw size={15} />, onClick: () => { const p: Record<string, object> = {}; targets.forEach((t) => (p[t] = { ...DEFAULT_LAYOUT[t], monitor: layout[t].monitor })); setPanels(p); } },
      { label: multi ? "Seçili panelleri gizle" : "Paneli gizle", icon: <EyeOff size={15} />, danger: true, onClick: () => { const p: Record<string, { hidden: boolean }> = {}; targets.forEach((t) => (p[t] = { hidden: true })); setPanels(p); selectAll(); } },
    ];
    openMenu(e, items);
  };

  const isSel = selected.has(id);
  const dragging = !!d && d.ids.includes(id);
  return (
    <div
      ref={ref}
      data-panel={id}
      className={`mog-panel group/panel ${glow ? "mog-panel-glow" : ""} ${isSel ? "mog-panel-selected" : ""} ${dragging ? "mog-panel-drag" : ""}`}
      style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}
      onContextMenu={onMenu}
    >
      {!noHeader && (
        <div className={`mog-panel-head ${compact ? "mog-panel-head-c" : ""}`} onPointerDown={(e) => startDrag(e, "move")}>
          <div className="flex min-w-0 items-center gap-[0.65rem]">
            <span className="mog-head-icon">{icon}</span>
            <h2 className="truncate text-[1.18rem] font-semibold leading-none tracking-[-0.01em] text-white">{title}</h2>
          </div>
          <div data-nodrag className="flex items-center gap-2">
            {right}
            {action && (
              <button className="mog-link" onClick={action.onClick}>
                {action.label}
                <ArrowRight size={15} strokeWidth={1.8} />
              </button>
            )}
          </div>
        </div>
      )}
      {noHeader && <div className="absolute inset-x-0 top-0 h-3" onPointerDown={(e) => startDrag(e, "move")} />}
      <div className="mog-panel-body">{children}</div>
      <div
        data-nodrag
        onPointerDown={(e) => startDrag(e, "resize")}
        className="absolute bottom-0 right-0 z-10 h-5 w-5 cursor-se-resize opacity-0 transition-opacity group-hover/panel:opacity-70"
        title="Yeniden boyutlandır"
      >
        <svg viewBox="0 0 20 20" className="h-full w-full text-white/70"><path d="M17 8v9H8M17 13v4h-4" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" /></svg>
      </div>
    </div>
  );
}

/* ---------- Simgeler ---------- */
const cache = new Map<string, string | null>();
const pending = new Map<string, Promise<void>>();
let active = 0;
const waitQ: (() => void)[] = [];

function request(key: string, id: string, size: number) {
  let p = pending.get(key);
  if (p) return p;
  p = new Promise<void>((resolve) => {
    const run = () => {
      active++;
      api.icon(id, size).then((u) => cache.set(key, u), () => cache.set(key, null)).finally(() => {
        active--; pending.delete(key); resolve();
        const n = waitQ.shift(); if (n) n();
      });
    };
    if (active < 6) run(); else waitQ.push(run);
  });
  pending.set(key, p);
  return p;
}

export function useIcon(item: Item, size: number) {
  const key = `${item.id}|${item.mtime}|${size}`;
  const [, force] = useState(0);
  const skip = !!(item.brand || item.thumb);
  useEffect(() => {
    if (skip || cache.has(key)) return;
    let on = true;
    request(key, item.id, size).then(() => on && force((n) => n + 1));
    return () => { on = false; };
  }, [key, skip, item.id, size]);
  return skip ? null : cache.get(key) ?? null;
}

export function ItemIcon({ item, size = 128, className = "", cover }: { item: Item; size?: number; className?: string; cover?: boolean }) {
  const url = useIcon(item, size);
  if (item.brand) return <BrandIcon name={item.brand} className={className} />;
  const src = item.thumb || url;
  if (src) return <img src={src} alt="" draggable={false} className={`${className} ${cover ? "object-cover" : "object-contain"}`} />;
  if (item.kind === "folder" || !api.isElectron) return item.docType ? <DocIcon type={item.docType} className={className} /> : <FolderIcon className={className} />;
  return <div className={`${className} mog-skeleton rounded-[22%]`} />;
}

/* ---------- Öğe menüsü ---------- */
export function useItemMenu() {
  const { openMenu, allCategories, setOverride, overrides, settings, setSettings, itemsById, catOf } = useApp();
  return useCallback((e: React.MouseEvent, item: Item) => {
    e.preventDefault();
    e.stopPropagation();
    const pinned = settings.pinnedApps.includes(item.id);
    const items: MenuItem[] = [
      { label: "Aç", onClick: () => api.open(item.id) },
      ...(item.kind === "file" || item.kind === "folder" ? [{ label: "Dosya konumunu göster", onClick: () => api.reveal(item.id) }] : []),
      ...(item.kind === "app" ? [{ label: pinned ? "Sabitlemeyi kaldır" : "Uygulamalara sabitle", onClick: () => setSettings({ pinnedApps: pinned ? settings.pinnedApps.filter((i) => i !== item.id) : [...settings.pinnedApps, item.id] }) }] : []),
      { sep: true },
      {
        label: `Kategori: ${catOf(item)}`,
        sub: [
          ...allCategories.map((c) => ({ label: c, checked: c === catOf(item), onClick: () => setOverride(item.id, c === item.category ? null : c) })),
          ...(overrides[item.id] ? [{ sep: true }, { label: "Otomatik kategoriye dön", onClick: () => setOverride(item.id, null) }] : []),
        ],
      },
      { label: "Yolu kopyala", onClick: () => navigator.clipboard?.writeText(item.path).catch(() => {}) },
    ];
    void itemsById;
    openMenu(e, items);
  }, [openMenu, allCategories, setOverride, overrides, settings, setSettings, itemsById, catOf]);
}

/* ---------- Karo ---------- */
export function Tile({ item, label, icon, onClick, onContext, badge, sub }: {
  item?: Item; label: string; icon: ReactNode; onClick?: () => void; onContext?: (e: React.MouseEvent) => void; badge?: ReactNode; sub?: string;
}) {
  return (
    <button
      className="mog-tile"
      onClick={onClick}
      onContextMenu={onContext}
      draggable={!!item}
      onDragStart={(e) => { if (item) { e.dataTransfer.setData("text/mog-item", item.id); e.dataTransfer.effectAllowed = "move"; } }}
      title={sub ? `${label} — ${sub}` : label}
    >
      <span className="relative flex items-center justify-center" style={{ width: "var(--icon)", height: "var(--icon)" }}>
        {icon}
        {badge}
      </span>
      <span className="mog-tile-label">{label}</span>
    </button>
  );
}

export function TileGrid({ min = 5, rows = 1, children }: { min?: number; rows?: number; children: ReactNode }) {
  return (
    <div className="grid h-full content-center" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${min}rem, 1fr))`, gridTemplateRows: `repeat(${rows}, auto)`, gridAutoRows: 0, overflow: "hidden", rowGap: "0.6rem" }}>
      {children}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { Activity, Bookmark, Calendar as CalIcon, ChevronLeft, ChevronRight, Cpu, Download, FileText, HardDrive, Image as ImageIcon, MemoryStick, Monitor, Music, Pencil, Plus, SquarePlay, Zap, X } from "lucide-react";
import { Panel } from "./Panel";
import { useApp } from "../state";
import { api } from "../lib/bridge";
import { WeatherIcon } from "./Brand";
import type { Note } from "../types";

export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let t: number;
    const tick = () => { setNow(new Date()); t = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 30); };
    t = window.setTimeout(tick, 60000 - (Date.now() % 60000) + 30);
    return () => clearTimeout(t);
  }, []);
  return now;
}

const hhmm = (d: Date) => d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
export const fmtTime = hhmm;

/* ---------- Saat + hava ---------- */
export function ClockPanel() {
  const now = useClock();
  const { weather, settings } = useApp();
  const date = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long" }).format(now);
  return (
    <Panel id="clock" title="Saat" icon={null} noHeader glow>
      <div className="flex h-full items-center px-[1.65rem]">
        <div className="min-w-0 flex-1">
          <div className="text-[2.75rem] font-semibold leading-none tracking-[-0.02em] text-white">{hhmm(now)}</div>
          <div className="mt-[0.45rem] whitespace-nowrap text-[1rem] text-white/85">{date}</div>
        </div>
        <div className="mx-[1.1rem] h-[3.3rem] w-px bg-white/15" />
        <div className="flex items-center gap-[0.7rem]">
          {weather ? <WeatherIcon code={weather.code} isDay={weather.isDay} className="h-[2.6rem] w-[2.6rem] drop-shadow-[0_0_10px_rgba(255,200,60,.35)]" /> : <div className="mog-skeleton h-[2.4rem] w-[2.4rem] rounded-full" />}
          <div>
            <div className="text-[1.45rem] font-medium leading-none text-white">{weather ? `${weather.temp}°C` : "—"}</div>
            <div className="mt-[0.3rem] text-[0.78rem] text-white/60">{weather?.city ?? settings.city}</div>
          </div>
        </div>
      </div>
    </Panel>
  );
}

/* ---------- Sistem durumu ---------- */
const nf = (v: number, d = 1) => v.toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: d });
const gb = (b: number) => b / 1024 ** 3;

function Meter({ icon, label, value, pct, grad }: { icon: React.ReactNode; label: string; value: string; pct: number; grad: string }) {
  return (
    <div className="flex items-center gap-[0.9rem]">
      <div className="flex w-[1.9rem] justify-center text-white/85">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="mb-[0.35rem] flex items-baseline justify-between text-[0.95rem] text-white/90"><span>{label}</span><span className="text-white/85">{value}</span></div>
        <div className="h-[0.5rem] overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.max(2, Math.min(100, pct))}%`, background: grad }} />
        </div>
      </div>
    </div>
  );
}

export function SystemPanel() {
  const { stats } = useApp();
  const ramT = stats ? gb(stats.ramTotal) : 0;
  const ramU = stats ? gb(stats.ramTotal - stats.ramFree) : 0;
  const dT = stats?.disk ? gb(stats.disk.total) : 0;
  const dU = stats?.disk ? gb(stats.disk.total - stats.disk.free) : 0;
  return (
    <Panel id="system" title="Sistem Durumu" icon={<Activity size={26} strokeWidth={1.5} />}>
      <div className="flex h-full flex-col justify-around px-[1.5rem] pb-[0.9rem] pt-[0.1rem]">
        <Meter icon={<Cpu size={30} strokeWidth={1.3} />} label="CPU" value={stats ? `%${stats.cpu}` : "—"} pct={stats?.cpu ?? 0} grad="linear-gradient(90deg,#14e07a,#34f59a)" />
        <Meter icon={<MemoryStick size={30} strokeWidth={1.3} />} label="RAM" value={stats ? `${nf(ramU)} / ${nf(Math.round(ramT * 10) / 10)} GB` : "—"} pct={ramT ? (ramU / ramT) * 100 : 0} grad="linear-gradient(90deg,#8b3dff,#b57bff)" />
        <Meter icon={<HardDrive size={30} strokeWidth={1.3} />} label="Disk (C:)" value={stats?.disk ? `${nf(dU, 0)} / ${nf(dT, 0)} GB` : "—"} pct={dT ? (dU / dT) * 100 : 0} grad="linear-gradient(90deg,#1a8cff,#2fc2ff)" />
      </div>
    </Panel>
  );
}

/* ---------- Hızlı araçlar ---------- */
const TOOLS = [
  { key: "computer", label: "Bu Bilgisayar", icon: Monitor, color: "#22d3ee" },
  { key: "downloads", label: "İndirilenler", icon: Download, color: "#34d399" },
  { key: "documents", label: "Belgeler", icon: FileText, color: "#e5e7ff" },
  { key: "pictures", label: "Resimler", icon: ImageIcon, color: "#38bdf8" },
  { key: "music", label: "Müzikler", icon: Music, color: "#fb5b7d" },
  { key: "videos", label: "Videolar", icon: SquarePlay, color: "#c084fc" },
];

export function ToolsPanel() {
  return (
    <Panel id="tools" title="Hızlı Araçlar" icon={<Zap size={26} strokeWidth={1.5} />}>
      <div className="grid h-full grid-cols-3 content-center gap-[0.65rem] px-[1.45rem] pb-[1.1rem]">
        {TOOLS.map((t) => (
          <button key={t.key} className="mog-chip flex h-[3.55rem] flex-col items-center justify-center gap-[0.3rem]" onClick={() => api.openKnown(t.key)}>
            <t.icon size={25} strokeWidth={1.5} style={{ color: t.color, filter: `drop-shadow(0 0 6px ${t.color}66)` }} />
            <span className="text-[0.72rem] leading-none text-white/90">{t.label}</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}

/* ---------- Hızlı erişim ---------- */
const QUICK = [
  { key: "downloads", label: "İndirilenler", icon: Download, color: "#e8e6ff" },
  { key: "desktop", label: "Masaüstü", icon: Monitor, color: "#e8e6ff" },
  { key: "documents", label: "Belgeler", icon: FileText, color: "#e8e6ff" },
  { key: "pictures", label: "Resimler", icon: ImageIcon, color: "#e8e6ff" },
  { key: "videos", label: "Videolar", icon: SquarePlay, color: "#c084fc" },
];

export function QuickPanel() {
  return (
    <Panel compact id="quick" title="Hızlı Erişim" icon={<Bookmark size={26} strokeWidth={1.5} />}>
      <div className="flex h-full flex-col justify-between px-[1.45rem] pb-[0.55rem]">
        {QUICK.map((q, i) => (
          <button key={q.key} onClick={() => api.openKnown(q.key)} className={`group/q flex flex-1 items-center gap-[0.9rem] text-left text-[0.95rem] text-white/90 transition-colors hover:text-white ${i ? "border-t border-white/[0.14]" : ""}`}>
            <q.icon size={20} strokeWidth={1.5} style={{ color: q.color }} />
            <span className="flex-1">{q.label}</span>
            <ChevronRight size={17} strokeWidth={1.6} className="text-white/70 transition-transform group-hover/q:translate-x-0.5" />
          </button>
        ))}
      </div>
    </Panel>
  );
}

/* ---------- Notlar ---------- */
function parseNote(raw: string): Note {
  let text = raw.trim();
  let due: string | undefined;
  const m = text.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\s*$/);
  if (m) { due = `Bugün · ${m[1].padStart(2, "0")}:${m[2]}`; text = text.slice(0, m.index).trim() || text; }
  return { id: Math.random().toString(36).slice(2, 10), text, done: false, due: due ?? "Bugün" };
}

export function NotesPanel() {
  const { notes, setNotes } = useApp();
  const [adding, setAdding] = useState(false);
  const [val, setVal] = useState("");
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { if (adding) { api.action("keyboard", true); inp.current?.focus(); } }, [adding]);
  const save = () => { if (val.trim()) setNotes([parseNote(val), ...notes]); setVal(""); setAdding(false); };
  return (
    <Panel compact id="notes" title="Notlar" icon={<Pencil size={25} strokeWidth={1.5} />}
      right={<button className="text-white/90 transition hover:text-white" onClick={() => setAdding(true)} title="Not ekle"><Plus size={22} strokeWidth={1.6} /></button>}>
      <div className="mog-scroll flex h-full flex-col gap-[0.4rem] overflow-y-auto px-[1.1rem] pb-[0.8rem]">
        {adding && (
          <input ref={inp} value={val} onChange={(e) => setVal(e.target.value)} placeholder="Not yaz… (sonuna 14:00 yazarak saat ekle)"
            onKeyDown={(e) => { if (e.key === "Enter") save(); if (e.key === "Escape") { setAdding(false); setVal(""); } }} onBlur={save}
            className="mog-input h-[2.2rem] shrink-0 rounded-lg px-3 text-[0.85rem]" />
        )}
        {notes.length === 0 && !adding && <div className="m-auto text-[0.8rem] text-white/45">Not eklemek için + simgesine tıklayın</div>}
        {notes.map((n) => (
          <div key={n.id} className="group/n flex shrink-0 items-center gap-[0.75rem] rounded-[0.7rem] border border-[rgb(var(--accent)/0.5)] bg-[rgb(var(--accent)/0.2)] px-[0.8rem] py-[0.45rem] shadow-[inset_0_0_14px_rgb(var(--accent)/0.15)]">
            <button onClick={() => setNotes(notes.map((x) => (x.id === n.id ? { ...x, done: !x.done } : x)))} className="shrink-0" title="Tamamlandı">
              <span className={`flex h-[1.05rem] w-[1.05rem] items-center justify-center rounded-full border-[1.5px] ${n.done ? "border-emerald-400 bg-emerald-400/80" : "border-[rgb(var(--accent-2))]"}`}>
                {n.done && <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 text-white"><path d="m2.500 6.200 2.200 2.200 4.800-4.800" fill="none" stroke="currentColor" strokeWidth="1.800" strokeLinecap="round" /></svg>}
              </span>
            </button>
            <div className="min-w-0 flex-1 leading-tight">
              <div className={`truncate text-[0.9rem] ${n.done ? "text-white/45 line-through" : "text-white"}`}>{n.text}</div>
              {n.due && <div className="mt-[0.15rem] text-[0.7rem] text-white/50">{n.due}</div>}
            </div>
            <button className="opacity-0 transition group-hover/n:opacity-70 hover:!opacity-100" onClick={() => setNotes(notes.filter((x) => x.id !== n.id))} title="Sil"><X size={15} /></button>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* ---------- Takvim ---------- */
const DAYS = ["P", "S", "Ç", "P", "C", "C", "P"];
const mondayOf = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

export function CalendarPanel() {
  const now = useClock();
  const { layout } = useApp();
  const tall = layout.calendar.h * window.innerHeight > 215;
  const [off, setOff] = useState(0);
  useEffect(() => setOff(0), [tall]);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let days: Date[] = [];
  let label: Date;
  if (tall) {
    const first = new Date(today.getFullYear(), today.getMonth() + off, 1);
    label = first;
    const start = mondayOf(first);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const rows = Math.ceil(((last.getTime() - start.getTime()) / 86400000 + 1) / 7);
    days = Array.from({ length: rows * 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  } else {
    const start = mondayOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() + off * 7));
    days = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    label = days[3];
  }
  const title = label.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
  return (
    <Panel compact id="calendar" title="Takvim" icon={<CalIcon size={25} strokeWidth={1.5} />}
      right={
        <div className="flex items-center gap-[0.6rem] text-[0.88rem] text-white/90">
          <button className="mr-[0.4rem] capitalize hover:text-white" onClick={() => setOff(0)} title="Bugüne dön">{title}</button>
          <button onClick={() => setOff(off - 1)} className="hover:text-white"><ChevronLeft size={17} /></button>
          <button onClick={() => setOff(off + 1)} className="hover:text-white"><ChevronRight size={17} /></button>
        </div>
      }>
      <div className="flex h-full flex-col justify-center px-[1.15rem] pb-[0.5rem]">
        <div className="grid grid-cols-7 text-center text-[0.85rem] font-medium text-white/90">{DAYS.map((d, i) => <div key={i} className="pb-[0.5rem]">{d}</div>)}</div>
        <div className="grid grid-cols-7 content-start gap-y-[0.15rem] text-center text-[0.9rem] text-white/80">
          {days.map((d) => {
            const isToday = d.getTime() === today.getTime();
            const other = tall && d.getMonth() !== label.getMonth();
            return (
              <div key={d.getTime()} className="flex justify-center">
                <span className={`flex h-[1.8rem] min-w-[2.55rem] items-center justify-center rounded-[0.6rem] ${isToday ? "border border-[rgb(var(--accent-2))] bg-[rgb(var(--accent)/0.55)] font-semibold text-white shadow-[0_0_14px_rgb(var(--accent)/0.6)]" : other ? "text-white/30" : ""}`}>{d.getDate()}</span>
              </div>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}

/* ---------- Monitörler ---------- */
export function MonitorsPanel() {
  const { displays, me, selected, setPanels, selectAll } = useApp();
  return (
    <Panel compact id="monitors" title="Monitörler" icon={<Monitor size={25} strokeWidth={1.5} />}>
      <div className="flex h-full items-start gap-[0.85rem] px-[1.05rem] pt-[0.15rem]">
        {displays.map((d) => {
          const here = d.index === me;
          return (
            <button key={d.id} title={`${d.index}. monitör · ${d.physical.width}×${d.physical.height} · %${Math.round(d.scaleFactor * 100)} · ${d.refreshRate} Hz${selected.size ? "\nSeçili panelleri buraya gönder" : "\nTanımlamak için tıkla"}`}
              onClick={() => {
                if (selected.size) { const p: Record<string, { monitor: number }> = {}; selected.forEach((s) => (p[s] = { monitor: d.index })); setPanels(p); selectAll(); }
                else api.action("identify", d.index);
              }}
              className={`flex h-[2.95rem] min-w-0 flex-1 items-center justify-center gap-[0.5rem] rounded-[0.65rem] border text-[1rem] text-white transition ${here ? "border-[rgb(var(--accent-2))] bg-[rgb(var(--accent)/0.35)] shadow-[0_0_18px_rgb(var(--accent)/0.55),inset_0_0_12px_rgb(var(--accent)/0.25)]" : "border-white/10 bg-white/[0.11] hover:bg-white/[0.16]"}`}>
              <Monitor size={17} strokeWidth={1.6} />
              {d.index}
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

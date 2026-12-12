import { useEffect, useState } from "react";
import { Bell, Monitor, Power, Search, Settings as Cog, Volume2, Wifi, WifiOff, BatteryFull, BatteryCharging } from "lucide-react";
import { Logo } from "./Brand";
import { useApp } from "../state";
import { api } from "../lib/bridge";
import { useClock } from "./Widgets";

export function TopBar() {
  const { ui, setUi, notices, classic, closeAll } = useApp();
  const unread = notices.length > 0;
  return (
    <div className="absolute inset-x-0 top-0 z-20 flex items-center px-[3.9%]" style={{ height: "10.2%" }}>
      <div className="flex items-center gap-[0.8rem]">
        <Logo className="h-[2.35rem] w-[2.7rem] drop-shadow-[0_0_14px_rgba(167,139,250,.55)]" />
        <div className="text-[1.78rem] leading-none tracking-[-0.01em] text-white"><span className="font-bold">MOG</span> <span className="font-normal text-white/90">Desktop</span></div>
        <div className="ml-[1.5rem] h-[1.7rem] w-px bg-white/12" />
      </div>

      <button
        onClick={() => { closeAll(); setUi({ search: true }); }}
        className="group absolute left-[50.3%] top-1/2 flex h-[2.65rem] w-[35.7%] -translate-x-1/2 -translate-y-1/2 items-center gap-[0.9rem] rounded-full border border-[rgb(var(--accent)/0.55)] bg-[rgb(var(--panel-b)/0.5)] px-[1.25rem] text-left shadow-[0_0_22px_rgb(var(--accent)/0.18),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md transition hover:border-[rgb(var(--accent-2))]"
      >
        <Search size={22} strokeWidth={1.5} className="shrink-0 text-white" />
        <span className="flex-1 truncate text-[0.95rem] text-white/80">Dosya, uygulama, proje, belge veya içerik ara…</span>
        <kbd className="rounded-[0.45rem] bg-white/10 px-[0.6rem] py-[0.22rem] font-sans text-[0.78rem] text-white/85">Ctrl + K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-[2.15rem] text-white">
        <button className="relative transition hover:text-[rgb(var(--accent-2))]" title="Bildirimler" onClick={() => { const v = !ui.notif; closeAll(); setUi({ notif: v }); }}>
          <Bell size={25} strokeWidth={1.5} />
          {unread && <span className="absolute -right-[0.15rem] -top-[0.1rem] h-[0.6rem] w-[0.6rem] rounded-full bg-fuchsia-500 shadow-[0_0_8px_#d946ef]" />}
        </button>
        <button className="transition hover:text-[rgb(var(--accent-2))]" title="Ayarlar" onClick={() => { closeAll(); setUi({ settings: "gorunum" }); }}><Cog size={25} strokeWidth={1.5} /></button>
        <button className={`transition hover:text-[rgb(var(--accent-2))] ${classic ? "text-[rgb(var(--accent-2))]" : ""}`} title="Klasik masaüstüne dön (Ctrl+Alt+D)" onClick={() => api.action("classic")}><Monitor size={25} strokeWidth={1.5} /></button>
        <button className="transition hover:text-[rgb(var(--accent-2))]" title="Güç ve oturum" onClick={() => { const v = !ui.power; closeAll(); setUi({ power: v }); }}><Power size={25} strokeWidth={1.5} /></button>
      </div>
    </div>
  );
}

const WinLogo = () => (
  <svg viewBox="0 0 20 20" className="h-[1.2rem] w-[1.2rem]"><path fill="#fff" d="M1 3.100 8.600 2v7H1zM9.600 1.900 19 .5v8.500H9.600zM1 10h7.600v7L1 15.900zM9.600 10H19v9.500l-9.400-1.300z" /></svg>
);

export function BottomBar() {
  const now = useClock();
  const { displays, setUi, closeAll, init } = useApp();
  const [online, setOnline] = useState(navigator.onLine);
  const [bat, setBat] = useState<{ level: number; charging: boolean } | null>(null);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    let b: { level: number; charging: boolean; addEventListener: (t: string, f: () => void) => void; removeEventListener: (t: string, f: () => void) => void } | null = null;
    const upd = () => b && setBat({ level: b.level, charging: b.charging });
    (navigator as unknown as { getBattery?: () => Promise<typeof b> }).getBattery?.().then((x) => { b = x; upd(); b?.addEventListener("levelchange", upd); b?.addEventListener("chargingchange", upd); }).catch(() => {});
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); b?.removeEventListener("levelchange", upd); b?.removeEventListener("chargingchange", upd); };
  }, []);
  const time = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const date = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "short" }).format(now);
  return (
    <div className="absolute inset-x-0 z-20 flex items-center justify-between px-[2.75%] text-[0.82rem] text-white/90" style={{ bottom: "2.1%", height: "4.4%" }}>
      <div className="flex items-center gap-[1.3rem]">
        <button onClick={() => { closeAll(); setUi({ library: { category: "Tümü", q: "" } }); }} title="Tüm kütüphane" className="transition hover:scale-110"><WinLogo /></button>
        <span className="text-[0.92rem]">MOG Desktop {init.version.split(".").slice(0, 2).join(".")}{init.safeMode ? " · Güvenli mod" : ""}</span>
        <span className="h-[1.1rem] w-px bg-white/15" />
        <span>{displays.length} Monitör Aktif</span>
      </div>
      <div className="flex items-center gap-[1.3rem]">
        {online ? <Wifi size={19} strokeWidth={1.6} /> : <WifiOff size={19} strokeWidth={1.6} className="text-white/50" />}
        <Volume2 size={19} strokeWidth={1.6} />
        <div className="flex items-center gap-[0.55rem]">
          {bat?.charging ? <BatteryCharging size={22} strokeWidth={1.5} /> : <BatteryFull size={22} strokeWidth={1.5} />}
          <span>%{bat ? Math.round(bat.level * 100) : 100}</span>
        </div>
        <span className="mx-[0.3rem] h-[1.7rem] w-px bg-white/15" />
        <div className="text-right leading-[1.15]"><div className="text-[0.9rem]">{time}</div><div className="text-[0.72rem] text-white/80">{date}</div></div>
      </div>
    </div>
  );
}

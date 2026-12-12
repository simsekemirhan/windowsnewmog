import { useMemo } from "react";
import { FileText, FolderOpen, Gamepad2, Image as ImageIcon, LayoutGrid } from "lucide-react";
import { ItemIcon, Panel, Tile, TileGrid, useItemMenu } from "./Panel";
import { DocIcon, FolderIcon } from "./Brand";
import { useApp } from "../state";
import { api } from "../lib/bridge";
import { PROJECT_CATEGORIES } from "../lib/theme";
import type { Item } from "../types";

const POPULAR = [/visual studio code|^code$|vs ?code/i, /chrome/i, /discord/i, /spotify/i, /photoshop/i, /capcut/i, /blender/i, /notion/i, /firefox/i, /edge/i, /figma/i, /obs/i, /telegram/i, /whatsapp/i, /vlc/i, /postman/i, /premiere/i, /illustrator/i, /word$|^word/i, /excel/i];

const Empty = ({ text }: { text: string }) => <div className="flex h-full items-center justify-center px-4 pb-4 text-center text-[0.82rem] text-white/45">{text}</div>;

export function AppsPanel() {
  const { index, settings, setUi } = useApp();
  const menu = useItemMenu();
  const list = useMemo(() => {
    const apps = index.items.filter((i) => i.kind === "app");
    const rank = (a: Item) => {
      const p = settings.pinnedApps.indexOf(a.id);
      if (p >= 0) return p - 1000;
      const k = POPULAR.findIndex((r) => r.test(a.name));
      return k >= 0 ? k : 100;
    };
    return apps.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "tr"));
  }, [index.items, settings.pinnedApps]);
  return (
    <Panel id="apps" title="Uygulamalar" icon={<LayoutGrid size={26} strokeWidth={1.5} />} action={{ label: "Tümünü Gör", onClick: () => setUi({ library: { category: "Uygulamalar", q: "" } }) }}>
      <div className="h-full px-[1.7rem] pb-[0.9rem]">
        {list.length === 0 ? <Empty text="Kurulu uygulama bulunamadı. Başlat menüsü taranıyor…" /> : (
          <TileGrid min={5.4}>
            {list.map((a) => (
              <Tile key={a.id} item={a} label={a.name} icon={<ItemIcon item={a} size={128} className="h-full w-full drop-shadow-[0_4px_10px_rgba(0,0,0,.35)]" />} onClick={() => api.open(a.id)} onContext={(e) => menu(e, a)} />
            ))}
          </TileGrid>
        )}
      </div>
    </Panel>
  );
}

export function GamesPanel() {
  const { index, setUi } = useApp();
  const menu = useItemMenu();
  const list = useMemo(() => {
    const g = index.items.filter((i) => i.kind === "game");
    const rank = (i: Item) => (i.isLauncher ? (/steam/i.test(i.name) ? 0 : 2) : 1);
    return g.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "tr"));
  }, [index.items]);
  return (
    <Panel id="games" title="Oyunlar" icon={<Gamepad2 size={26} strokeWidth={1.5} />} action={{ label: "Tümünü Gör", onClick: () => setUi({ library: { category: "Oyunlar", q: "" } }) }}>
      <div className="h-full px-[1.5rem] pb-[0.8rem]">
        {list.length === 0 ? <Empty text="Steam, Epic, Riot, EA, Ubisoft veya Battle.net oyunu bulunamadı." /> : (
          <TileGrid min={4.6}>
            {list.map((g) => (
              <Tile key={g.id} item={g} label={g.name} sub={g.launcher} icon={<ItemIcon item={g} size={128} className="h-full w-full drop-shadow-[0_4px_10px_rgba(0,0,0,.4)]" />} onClick={() => api.open(g.id)} onContext={(e) => menu(e, g)} />
            ))}
          </TileGrid>
        )}
      </div>
    </Panel>
  );
}

export function ProjectsPanel() {
  const { index, itemsById, catOf, setUi } = useApp();
  const menu = useItemMenu();
  const list = useMemo(() => {
    return index.groups
      .map((g) => ({ g, cover: itemsById.get(g.coverId) }))
      .filter((x): x is { g: typeof x.g; cover: Item } => !!x.cover && PROJECT_CATEGORIES.includes(catOf(x.cover) === x.cover.category ? x.g.category : catOf(x.cover)))
      .sort((a, b) => b.g.mtime - a.g.mtime);
  }, [index.groups, itemsById, catOf]);
  return (
    <Panel id="projects" title="Projeler" icon={<FolderOpen size={26} strokeWidth={1.5} />} action={{ label: "Tümünü Gör", onClick: () => setUi({ library: { category: "Projeler", q: "" } }) }}>
      <div className="h-full px-[1.5rem] pb-[0.8rem]">
        {list.length === 0 ? <Empty text="Proje klasörü veya ZIP bulunamadı. Ayarlar'dan klasör ekleyebilirsiniz." /> : (
          <TileGrid min={5}>
            {list.map(({ g, cover }) => (
              <Tile key={g.id} item={cover} label={g.name} sub={`${g.category} · ${g.itemIds.length} öğe`}
                icon={cover.kind === "folder" ? <ItemIcon item={cover} size={128} className="h-full w-full drop-shadow-[0_4px_10px_rgba(0,0,0,.35)]" /> : <FolderIcon className="h-full w-full drop-shadow-[0_4px_10px_rgba(0,0,0,.35)]" />}
                onClick={() => (g.itemIds.length > 1 ? setUi({ library: { category: "Projeler", q: "", groupId: g.id } }) : api.open(cover.id))}
                onContext={(e) => menu(e, cover)} />
            ))}
          </TileGrid>
        )}
      </div>
    </Panel>
  );
}

const DOC_TYPES: { key: string; label: string }[] = [
  { key: "pdf", label: "PDF" }, { key: "word", label: "Word" }, { key: "excel", label: "Excel" }, { key: "ppt", label: "PowerPoint" }, { key: "text", label: "Metin" },
];

export function DocsPanel() {
  const { index, setUi } = useApp();
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const i of index.items) if (i.docType && i.kind === "file") c[i.docType] = (c[i.docType] || 0) + 1;
    return c;
  }, [index.items]);
  const types = DOC_TYPES.filter((t) => t.key !== "text" || counts.text);
  return (
    <Panel id="docs" title="Belgeler" icon={<FileText size={26} strokeWidth={1.5} />} action={{ label: "Tümünü Gör", onClick: () => setUi({ library: { category: "Belgeler", q: "" } }) }}>
      <div className="h-full px-[1.5rem] pb-[0.8rem]">
        <TileGrid min={4.6}>
          {types.map((t) => (
            <Tile key={t.key} label={t.label} sub={`${counts[t.key] || 0} dosya`}
              icon={<DocIcon type={t.key} className={`h-full w-full drop-shadow-[0_4px_10px_rgba(0,0,0,.35)] ${counts[t.key] ? "" : "opacity-45 saturate-50"}`} />}
              onClick={() => setUi({ library: { category: "Belgeler", q: "", docType: t.key } })} />
          ))}
        </TileGrid>
      </div>
    </Panel>
  );
}

export function ImagesPanel() {
  const { index, setUi } = useApp();
  const menu = useItemMenu();
  const list = useMemo(() => index.items.filter((i) => i.media === "image").sort((a, b) => b.mtime - a.mtime).slice(0, 12), [index.items]);
  return (
    <Panel id="images" title="Görseller" icon={<ImageIcon size={26} strokeWidth={1.5} />} action={{ label: "Tümünü Gör", onClick: () => setUi({ library: { category: "Görseller", q: "" } }) }}>
      <div className="h-full px-[1.45rem] pb-[1rem]">
        {list.length === 0 ? <Empty text="Resimler klasöründe görsel bulunamadı." /> : (
          <div className="grid h-full" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(4.4rem, 1fr))", gridTemplateRows: "1fr", gridAutoRows: 0, overflow: "hidden", gap: "0.7rem" }}>
            {list.map((i) => (
              <button key={i.id} title={i.name} onClick={() => api.open(i.id)} onContextMenu={(e) => menu(e, i)} draggable onDragStart={(e) => e.dataTransfer.setData("text/mog-item", i.id)}
                className="group/img relative min-h-0 overflow-hidden rounded-[0.6rem] border border-white/25 bg-white/5 shadow-[0_6px_16px_rgba(0,0,0,.4)] transition hover:border-[rgb(var(--accent-2))] hover:shadow-[0_0_18px_rgb(var(--accent)/0.5)]">
                <ItemIcon item={i} size={192} cover className="h-full w-full transition-transform duration-300 group-hover/img:scale-105" />
              </button>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}

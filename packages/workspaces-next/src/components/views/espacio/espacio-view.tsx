import { queryOptions, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { relativeTime } from "@/components/composer/utils/relative-time";
import { useOpenNewSession } from "@/components/shell/use-open-new-session";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import type { Attachment } from "@/components/views/attachments/attachments-types";
import { attachmentFileUrl } from "@/components/views/attachments/utils/attachment-file-url";
import { useSpacesWelcome } from "@/components/spaces/spaces-welcome";
import { EspacioCreateMenu } from "./espacio-create-menu";
import "@/styles/espacio-view.css";

// Espacio (como ChatGPT Space): todo lo que pasó por tus chats en un solo lugar, por tipo, con tus workspaces como
// espacios. Los archivos salen de /attachments, los mismos de la vista Adjuntos.

type Tab = "suggested" | "images" | "pdf" | "slides" | "sheets" | "sites" | "zip" | "other";
type Section = "all" | "recent";

const TABS: { id: Tab; label: string }[] = [
  { id: "suggested", label: "Sugeridos" },
  { id: "images", label: "Imágenes" },
  { id: "pdf", label: "PDF" },
  { id: "slides", label: "Diapositivas" },
  { id: "sheets", label: "Hojas de cálculo" },
  { id: "sites", label: "Sitios" },
  { id: "zip", label: "Comprimidos" },
  { id: "other", label: "Otros" },
];

const EXTENSIONS: Partial<Record<Tab, string[]>> = {
  slides: ["pptx", "ppt", "key", "odp"],
  sheets: ["xlsx", "xls", "csv", "ods", "numbers"],
  sites: ["html", "htm"],
  zip: ["zip", "rar", "7z", "tar", "gz"],
};

const RECENT_SHOWN = 5;
const SUGGESTED_SHOWN = 3;
const PAGE = 120;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const tabOf = (item: Attachment): Tab => {
  if (item.kind === "image") return "images";
  if (item.kind === "pdf") return "pdf";
  const extension = item.extension.toLowerCase();
  for (const [tab, list] of Object.entries(EXTENSIONS)) if (list?.includes(extension)) return tab as Tab;
  return "other";
};

const espacioQuery = queryOptions({ queryKey: ["espacio", "archivos"], queryFn: ({ signal }) => apiRequest<Attachment[]>("/attachments", { signal }), staleTime: 30_000 });

const Icon = ({ path }: { path: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={path} />
  </svg>
);
// Iconsax outline.
const PATHS = {
  add: "M6 12h12M12 18V6",
  all: "M22 10v5c0 5-2 7-7 7H9c-5 0-7-2-7-7V9c0-5 2-7 7-7h5M22 10h-4c-3 0-4-1-4-4V2l8 8Z",
  recent: "M22 12c0 5.52-4.48 10-10 10S2 17.52 2 12 6.48 2 12 2s10 4.48 10 10ZM15.71 15.18l-3.1-1.85c-.54-.32-.98-1.09-.98-1.72v-4.1",
  folder: "M22 11v6c0 4-1 5-5 5H7c-4 0-5-1-5-5V7c0-4 1-5 5-5h1.5c1.5 0 1.83.44 2.4 1.2l1.5 2c.38.5.6.8 1.6.8h3c4 0 5 1 5 5Z",
  file: "M22 10v5c0 5-2 7-7 7H9c-5 0-7-2-7-7V9c0-5 2-7 7-7h5M22 10h-4c-3 0-4-1-4-4V2l8 8ZM7 13h6M7 17h4",
  search: "M11.5 21a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19ZM22 22l-2-2",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
};

const Thumb = ({ item }: { item: Attachment }) =>
  item.kind === "image" ? (
    <img className="esp-thumb" src={attachmentFileUrl(item)} alt="" loading="lazy" decoding="async" />
  ) : (
    <span className="esp-thumb is-file" data-ext={item.extension.slice(0, 4).toUpperCase()}>
      <Icon path={PATHS.file} />
    </span>
  );

export const EspacioView = () => {
  const files = useQuery(espacioQuery);
  const workspaces = useQuery(workspacesQuery);
  const openWorkspace = useOpenWorkspace();
  const openNewSession = useOpenNewSession();
  const openWelcome = useSpacesWelcome((state) => state.open);
  const [section, setSection] = useState<Section>("all");
  const [tab, setTab] = useState<Tab>("suggested");
  const [search, setSearch] = useState("");
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const [shown, setShown] = useState(PAGE);

  const all = useMemo(() => [...(files.data ?? [])].sort((left, right) => right.at - left.at), [files.data]);
  const list = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return all.filter((item) => {
      if (section === "recent" && Date.now() - item.at > WEEK_MS) return false;
      if (tab !== "suggested" && tabOf(item) !== tab) return false;
      return !needle || item.original.toLowerCase().includes(needle);
    });
  }, [all, section, tab, search]);
  const counts = useMemo(() => {
    const result = new Map<Tab, number>();
    for (const item of all) result.set(tabOf(item), (result.get(tabOf(item)) ?? 0) + 1);
    return result;
  }, [all]);
  const spaces = [...(workspaces.data ?? [])].filter((workspace) => !workspace.archived).sort((a, b) => (b.lastActivity ?? 0) - (a.lastActivity ?? 0)).slice(0, 8);
  const suggested = all.filter((item) => item.kind === "image").slice(0, SUGGESTED_SHOWN);
  const open = (item: Attachment) => window.open(attachmentFileUrl(item), "_blank", "noopener");

  return (
    <section className="espacio-view">
      <aside className="esp-side">
        <button type="button" className="esp-side-title" title="Ver la bienvenida" onClick={openWelcome}>
          Espacio
        </button>
        <button type="button" className="esp-nav" onClick={openNewSession}>
          <Icon path={PATHS.add} />
          Crear
        </button>
        <button type="button" className="esp-nav" aria-current={section === "all" ? "page" : undefined} onClick={() => setSection("all")}>
          <Icon path={PATHS.all} />
          Todo
        </button>
        <button type="button" className="esp-nav" aria-current={section === "recent" ? "page" : undefined} onClick={() => setSection("recent")}>
          <Icon path={PATHS.recent} />
          Esta semana
        </button>

        <div className="esp-side-label">Espacios</div>
        {spaces.map((workspace) => (
          <button type="button" key={workspace.id} className="esp-nav" onClick={() => void openWorkspace(workspace.id)}>
            <span className="esp-dot" style={{ background: workspace.color || "var(--accent)" }} />
            <span className="esp-ellipsis">{workspace.name}</span>
          </button>
        ))}

        <div className="esp-side-label">Recientes</div>
        {all.slice(0, RECENT_SHOWN).map((item) => (
          <button type="button" key={item.name} className="esp-nav is-file" onClick={() => open(item)}>
            <Icon path={PATHS.file} />
            <span className="esp-ellipsis">{item.original}</span>
          </button>
        ))}
      </aside>

      <div className="esp-main">
        <header className="esp-head">
          <h1>{section === "recent" ? "Esta semana" : "Todo"}</h1>
          <label className="esp-search">
            <Icon path={PATHS.search} />
            <input type="search" placeholder="Buscar" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <EspacioCreateMenu />
        </header>

        <div className="esp-bar">
          <div className="esp-tabs" role="tablist" aria-label="Tipo de archivo">
            {TABS.filter((entry) => entry.id === "suggested" || counts.get(entry.id)).map((entry) => (
              <button type="button" role="tab" key={entry.id} aria-selected={tab === entry.id} onClick={() => setTab(entry.id)}>
                {entry.label}
              </button>
            ))}
          </div>
          <div className="esp-layout" role="radiogroup" aria-label="Vista">
            <button type="button" role="radio" aria-checked={layout === "grid"} aria-label="Cuadrícula" onClick={() => setLayout("grid")}>
              <Icon path={PATHS.grid} />
            </button>
            <button type="button" role="radio" aria-checked={layout === "list"} aria-label="Lista" onClick={() => setLayout("list")}>
              <Icon path={PATHS.list} />
            </button>
          </div>
        </div>

        {tab === "suggested" && !search && suggested.length ? (
          <div className="esp-suggested">
            <div className="esp-suggested-title">Lo último que compartiste</div>
            <div className="esp-suggested-row">
              {suggested.map((item) => (
                <button type="button" key={item.name} className="esp-card" onClick={() => open(item)}>
                  <span className="esp-card-art">
                    <img src={attachmentFileUrl(item)} alt="" loading="lazy" />
                  </span>
                  <b className="esp-ellipsis">{item.original}</b>
                  <small>{relativeTime(item.at)}</small>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {files.isPending ? <p className="esp-empty">Cargando…</p> : null}
        {files.isError ? <p className="esp-empty">No se pudieron leer los archivos.</p> : null}
        {!files.isPending && !list.length ? <p className="esp-empty">{search ? `Nada coincide con «${search}».` : "Todavía no hay archivos acá."}</p> : null}

        <div className={layout === "grid" ? "esp-grid" : "esp-list"}>
          {list.slice(0, shown).map((item) => (
            <button type="button" key={item.name} className="esp-row" onClick={() => open(item)} title={item.path}>
              <Thumb item={item} />
              <span className="esp-row-text">
                <b className="esp-ellipsis">{item.original}</b>
                <small>{relativeTime(item.at)}</small>
              </span>
              <span className="esp-owner">
                <i>T</i>Tú
              </span>
            </button>
          ))}
        </div>
        {list.length > shown ? (
          <button type="button" className="esp-more" onClick={() => setShown((count) => count + PAGE)}>
            Mostrar más
          </button>
        ) : null}
      </div>
    </section>
  );
};

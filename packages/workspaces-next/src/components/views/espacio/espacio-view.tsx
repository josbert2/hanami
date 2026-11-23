import { queryOptions, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { relativeTime } from "@/components/composer/utils/relative-time";
import { useOpenNewSession } from "@/components/shell/use-open-new-session";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import type { Attachment } from "@/components/views/attachments/attachments-types";
import { attachmentFileUrl } from "@/components/views/attachments/utils/attachment-file-url";
import { formatBytes } from "@/components/views/attachments/utils/format-bytes";
import { useSpacesWelcome } from "@/components/spaces/spaces-welcome";
import { EspacioCreateMenu } from "./espacio-create-menu";
import { EspacioDropZone, useEspacioDrop } from "./espacio-drop-zone";
import { LoadingImage } from "./espacio-loading-image";
import { EspacioViewer } from "./espacio-viewer";
import { fileTitle, useEspacioFileMenu } from "./espacio-file-menu";
import { useEspacioUpload } from "./use-espacio-upload";
import { Skeleton, SkulletProvider } from "skullet/react";
import "@/styles/espacio-view.css";

// Espacio (como ChatGPT Space): todo lo que pasó por tus chats en un solo lugar, por tipo, con tus workspaces como
// espacios. Los archivos salen de /attachments, los mismos de la vista Adjuntos.

type Tab = "suggested" | "images" | "pdf" | "slides" | "sheets" | "sites" | "zip" | "other";
type Section = "all" | "recent" | "favorites" | `folder:${string}`;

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
const foldersQuery = queryOptions({ queryKey: ["espacio", "carpetas"], queryFn: ({ signal }) => apiRequest<string[]>("/attachments/folders", { signal }), staleTime: 30_000 });

const sectionTitle = (section: Section) =>
  section === "recent" ? "Esta semana" : section === "favorites" ? "Favoritos" : section.startsWith("folder:") ? section.slice(7) : "Todo";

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
  favorite: "M16.82 2H7.18C5.05 2 3.32 3.74 3.32 5.86v14.09c0 1.8 1.29 2.56 2.87 1.69l4.88-2.71c.52-.29 1.36-.29 1.87 0l4.88 2.71c1.58.88 2.87.12 2.87-1.69V5.86C20.68 3.74 18.95 2 16.82 2Z",
  more: "M5 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2ZM19 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2ZM12 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2Z",
  file: "M22 10v5c0 5-2 7-7 7H9c-5 0-7-2-7-7V9c0-5 2-7 7-7h5M22 10h-4c-3 0-4-1-4-4V2l8 8ZM7 13h6M7 17h4",
  search: "M11.5 21a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19ZM22 22l-2-2",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
};

// Lo que Skullet mide para dibujar el esqueleto antes de la primera respuesta (después recuerda la forma real).
const SKULLET_THEME = { dark: { base: "rgba(255, 255, 255, 0.06)", highlight: "rgba(255, 255, 255, 0.22)" }, radius: "6px", animation: "shimmer", speed: "fast" } as const;

const SAMPLE_FILES: Attachment[] = Array.from({ length: 8 }, (_, index) => ({
  name: `muestra-${index}`,
  original: ["Captura de pantalla del panel.png", "Informe trimestral.pdf", "notas-reunion.md", "Logo final.svg", "presupuesto-2026.xlsx", "Pantalla de inicio.png", "contrato.pdf", "fondo.avif"][index] ?? "archivo",
  at: 0,
  size: 1024 * (40 + index * 90),
  extension: "txt",
  kind: "file",
  path: "",
  inDatabase: null,
}));

const Thumb = ({ item }: { item: Attachment }) =>
  item.kind === "image" ? (
    <LoadingImage className="esp-thumb" src={attachmentFileUrl(item)} />
  ) : (
    <span className="esp-thumb is-file" data-ext={item.extension.slice(0, 4).toUpperCase()}>
      <Icon path={PATHS.file} />
    </span>
  );

export const EspacioView = () => {
  const files = useQuery(espacioQuery);
  const savedFolders = useQuery(foldersQuery);
  const workspaces = useQuery(workspacesQuery);
  const openWorkspace = useOpenWorkspace();
  const openNewSession = useOpenNewSession();
  const openWelcome = useSpacesWelcome((state) => state.open);
  const [section, setSection] = useState<Section>("all");
  const [tab, setTab] = useState<Tab>("suggested");
  const [search, setSearch] = useState("");
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const [shown, setShown] = useState(PAGE);
  const [renaming, setRenaming] = useState<string | null>(null);
  const folders = useMemo(() => [...new Set([...(savedFolders.data ?? []), ...(files.data ?? []).flatMap((item) => (item.folder ? [item.folder] : []))])].sort((a, b) => a.localeCompare(b)), [savedFolders.data, files.data]);
  const fileMenu = useEspacioFileMenu({ folders, onRename: (item) => setRenaming(item.name) });
  const openFolder = section.startsWith("folder:") ? section.slice(7) : null;
  const { upload, progress } = useEspacioUpload();
  const drop = useEspacioDrop((dropped) => void upload(dropped, openFolder));
  const rename = (item: Attachment, title: string) => {
    setRenaming(null);
    const next = title.trim();
    if (next && next !== fileTitle(item)) void fileMenu.patch(item, { title: next === item.original ? null : next }).catch(fileMenu.fail("No se pudo renombrar"));
  };

  const all = useMemo(() => [...(files.data ?? [])].sort((left, right) => right.at - left.at), [files.data]);
  const list = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return all.filter((item) => {
      if (section === "recent" && Date.now() - item.at > WEEK_MS) return false;
      if (section === "favorites" && !item.favorite) return false;
      if (section.startsWith("folder:") && item.folder !== section.slice(7)) return false;
      if (tab !== "suggested" && tabOf(item) !== tab) return false;
      return !needle || fileTitle(item).toLowerCase().includes(needle);
    });
  }, [all, section, tab, search]);
  const counts = useMemo(() => {
    const result = new Map<Tab, number>();
    for (const item of all) result.set(tabOf(item), (result.get(tabOf(item)) ?? 0) + 1);
    return result;
  }, [all]);
  const spaces = [...(workspaces.data ?? [])].filter((workspace) => !workspace.archived).sort((a, b) => (b.lastActivity ?? 0) - (a.lastActivity ?? 0)).slice(0, 8);
  const suggested = all.filter((item) => item.kind === "image").slice(0, SUGGESTED_SHOWN);
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const open = (item: Attachment) => setViewing(item);

  return (
    <SkulletProvider mode="dark" reveal="sequence" theme={SKULLET_THEME}>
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
        <button type="button" className="esp-nav" aria-current={section === "favorites" ? "page" : undefined} onClick={() => setSection("favorites")}>
          <Icon path={PATHS.favorite} />
          Favoritos
        </button>

        {folders.length ? <div className="esp-side-label">Carpetas</div> : null}
        {folders.map((folder) => (
          <button type="button" key={folder} className="esp-nav" aria-current={section === `folder:${folder}` ? "page" : undefined} onClick={() => setSection(`folder:${folder}`)}>
            <Icon path={PATHS.folder} />
            <span className="esp-ellipsis">{folder}</span>
          </button>
        ))}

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
            <span className="esp-ellipsis">{fileTitle(item)}</span>
          </button>
        ))}
      </aside>

      <div className="esp-main" {...drop.handlers}>
        <header className="esp-head">
          <h1>{sectionTitle(section)}</h1>
          <label className="esp-search">
            <Icon path={PATHS.search} />
            <input type="search" placeholder="Buscar" value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <EspacioCreateMenu folder={openFolder} />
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

        {!search ? <EspacioDropZone folder={openFolder} isDragging={drop.isDragging} progress={progress} onPick={(picked) => void upload(picked, openFolder)} /> : null}

        {tab === "suggested" && !search && suggested.length ? (
          <div className="esp-suggested">
            <div className="esp-suggested-title">Lo último que compartiste</div>
            <div className="esp-suggested-row">
              {suggested.map((item) => (
                <button type="button" key={item.name} className="esp-card" onClick={() => open(item)}>
                  <span className="esp-card-art">
                    <LoadingImage className="esp-card-img" src={attachmentFileUrl(item)} />
                  </span>
                  <b className="esp-ellipsis">{fileTitle(item)}</b>
                  <small>{relativeTime(item.at)}</small>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {files.isError ? <p className="esp-empty">No se pudieron leer los archivos.</p> : null}
        {!files.isPending && !list.length ? <p className="esp-empty">{search ? `Nada coincide con «${search}».` : "Todavía no hay archivos acá."}</p> : null}

        <Skeleton id={`espacio-${layout}`} label="Cargando archivos" data={files.data ? list.slice(0, shown) : undefined} sample={SAMPLE_FILES}>
          {(rows) => (
        <div className={layout === "grid" ? "esp-grid" : "esp-list"}>
          {rows.map((item) => (
            <div key={item.name} className="esp-row" data-menu-open={fileMenu.targetName === item.name || undefined}>
              {renaming === item.name ? (
                <form
                  className="esp-row-open"
                  onSubmit={(event) => {
                    event.preventDefault();
                    rename(item, new FormData(event.currentTarget).get("title") as string);
                  }}
                >
                  <Thumb item={item} />
                  <input
                    name="title"
                    className="esp-rename"
                    defaultValue={fileTitle(item)}
                    aria-label="Nuevo nombre"
                    maxLength={200}
                    autoFocus
                    onFocus={(event) => event.currentTarget.select()}
                    onBlur={(event) => rename(item, event.currentTarget.value)}
                    onKeyDown={(event) => event.key === "Escape" && setRenaming(null)}
                  />
                </form>
              ) : (
                <button type="button" className="esp-row-open" onClick={() => open(item)} title={item.path}>
                  <Thumb item={item} />
                  <span className="esp-row-text">
                    <b className="esp-ellipsis">{fileTitle(item)}</b>
                    <small>
                      {relativeTime(item.at)} · {formatBytes(item.size)}
                      {item.folder ? ` · ${item.folder}` : ""}
                    </small>
                  </span>
                  <span className="esp-owner">
                    <i>T</i>Tú
                  </span>
                </button>
              )}
              <button
                type="button"
                className="esp-row-more"
                skullet-ignore=""
                aria-label={`Opciones de ${fileTitle(item)}`}
                aria-haspopup="menu"
                onClick={(event) => fileMenu.openFor(item, event.currentTarget)}
              >
                <Icon path={PATHS.more} />
              </button>
            </div>
          ))}
        </div>
          )}
        </Skeleton>
        {list.length > shown ? (
          <button type="button" className="esp-more" onClick={() => setShown((count) => count + PAGE)}>
            Mostrar más
          </button>
        ) : null}
      </div>
      {fileMenu.menu}
      {viewing ? (
        <EspacioViewer
          item={all.find((entry) => entry.name === viewing.name) ?? viewing}
          list={list.some((entry) => entry.name === viewing.name) ? list : all}
          onClose={() => setViewing(null)}
          onMove={setViewing}
          onShare={(item) => {
            setViewing(null);
            fileMenu.share(item);
          }}
          onDownload={fileMenu.download}
          onDelete={(item) => void fileMenu.remove(item).then((isDeleted) => isDeleted && setViewing(null))}
        />
      ) : null}
    </section>
    </SkulletProvider>
  );
};

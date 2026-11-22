import { queryOptions, useQuery } from "@tanstack/react-query";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/api/client";
import { renderMarkdown } from "@/components/thread/markdown/render-markdown";
import "@/styles/refero-view.css";

// Refero: fichas de estilo de sitios reales (paleta, tipografía, espaciado). Salen de ~/.config/react-scan-lens/refero
// (refero.mjs en el servidor); aquí se buscan, se filtran por tema y se abre la ficha completa al lado.

interface ReferoColor {
  name: string;
  value: string;
}

interface ReferoItem {
  id: string;
  name: string;
  tagline: string;
  theme: string;
  colors: ReferoColor[];
  font: string;
}

const referoListQuery = queryOptions({
  queryKey: ["refero"],
  queryFn: ({ signal }) => apiRequest<{ items: ReferoItem[] }>("/refero", { signal }).then((result) => result.items),
  staleTime: 5 * 60_000,
});

const referoDocQuery = (id: string) =>
  queryOptions({
    queryKey: ["refero", id],
    queryFn: ({ signal }) => apiRequest<{ markdown: string }>(`/refero/${id}`, { signal }).then((result) => result.markdown),
    staleTime: Infinity,
  });

const THEMES = [
  { id: "all", label: "Todos" },
  { id: "light", label: "Claros" },
  { id: "dark", label: "Oscuros" },
  { id: "mixed", label: "Mixtos" },
] as const;

type ThemeFilter = (typeof THEMES)[number]["id"];

const numberEs = new Intl.NumberFormat("es");

const ReferoDoc = ({ item, onClose }: { item: ReferoItem; onClose: () => void }) => {
  const doc = useQuery(referoDocQuery(item.id));
  // El título, la frase y el tema ya van en la cabecera del panel: el markdown empieza en la descripción.
  const html = useMemo(() => (doc.data ? renderMarkdown(doc.data.replace(/^# .*\n+(> .*\n+)?(\*\*Theme:\*\*.*\n+)?/, "")) : ""), [doc.data]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <aside className="refero-doc" aria-label={`Ficha de ${item.name}`}>
      <header className="refero-doc-head">
        <div>
          <h2>{item.name}</h2>
          {item.tagline ? <p>{item.tagline}</p> : null}
        </div>
        <button type="button" className="refero-doc-close" onClick={onClose} aria-label="Cerrar la ficha">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </header>
      {item.colors.length ? (
        <div className="refero-doc-colors">
          {item.colors.map((color) => (
            <button key={`${color.name}-${color.value}`} type="button" className="refero-doc-color" onClick={() => void navigator.clipboard?.writeText(color.value)} title={`Copiar ${color.value}`}>
              <span style={{ background: color.value }} />
              <strong>{color.name}</strong>
              <em>{color.value}</em>
            </button>
          ))}
        </div>
      ) : null}
      {doc.isLoading ? <p className="refero-doc-state">Cargando la ficha…</p> : null}
      {doc.isError ? <p className="refero-doc-state">No se pudo abrir esta ficha.</p> : null}
      {html ? <div className="refero-doc-body" dangerouslySetInnerHTML={{ __html: html }} /> : null}
    </aside>
  );
};

export const ReferoView = () => {
  const list = useQuery(referoListQuery);
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState<ThemeFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const words = useDeferredValue(query.trim().toLocaleLowerCase());
  const items = list.data ?? [];
  const counts = useMemo(() => {
    const result: Record<string, number> = { all: items.length };
    for (const item of items) result[item.theme] = (result[item.theme] ?? 0) + 1;
    return result;
  }, [items]);
  const shown = useMemo(
    () => items.filter((item) => (theme === "all" || item.theme === theme) && (!words || `${item.name} ${item.tagline} ${item.font}`.toLocaleLowerCase().includes(words))),
    [items, theme, words],
  );
  const open = items.find((item) => item.id === openId) ?? null;
  return (
    <section className="refero-view" data-open={Boolean(open)}>
      <div className="refero-main">
        <header className="refero-head">
          <div className="refero-title">
            <h1>Refero</h1>
            <span>{list.isSuccess ? `${numberEs.format(items.length)} estilos` : ""}</span>
          </div>
          <div className="refero-tools">
            <label className="refero-search">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M20 20l-3.5-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre, estilo o fuente" aria-label="Buscar estilos" />
            </label>
            <div className="refero-themes" role="tablist" aria-label="Tema">
              {THEMES.map((entry) => (
                <button key={entry.id} type="button" role="tab" aria-selected={theme === entry.id} onClick={() => setTheme(entry.id)}>
                  {entry.label}
                  <span>{counts[entry.id] ?? 0}</span>
                </button>
              ))}
            </div>
          </div>
        </header>
        {list.isLoading ? <p className="refero-state">Cargando estilos…</p> : null}
        {list.isError ? <p className="refero-state">No se pudieron leer los estilos.</p> : null}
        {list.isSuccess && !items.length ? <p className="refero-state">No hay fichas en ~/.config/react-scan-lens/refero.</p> : null}
        {list.isSuccess && items.length && !shown.length ? <p className="refero-state">Nada coincide con «{query}».</p> : null}
        <div className="refero-grid">
          {shown.map((item) => (
            <button key={item.id} type="button" className="refero-card" aria-pressed={item.id === openId} onClick={() => setOpenId(item.id === openId ? null : item.id)}>
              <span className="refero-swatches" aria-hidden="true">
                {item.colors.slice(0, 6).map((color) => (
                  <span key={`${color.name}-${color.value}`} style={{ background: color.value }} />
                ))}
              </span>
              <span className="refero-card-text">
                <strong>{item.name}</strong>
                <em>{item.tagline}</em>
              </span>
              <span className="refero-card-meta">
                <span>{item.font || "—"}</span>
                <span>{THEMES.find((entry) => entry.id === item.theme)?.label.replace(/s$/, "") ?? item.theme}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      {open ? <ReferoDoc key={open.id} item={open} onClose={() => setOpenId(null)} /> : null}
    </section>
  );
};

import { useDeferredValue, useEffect, useRef, useState } from "react";
import { api, usePoll } from "./api";
import { ThemeToggle } from "./ThemeToggle";
import "./referencias.css";

// Referencias (?vista=referencias): the mockups taken apart into fichas that agents look at before designing
// (packages/workspaces/referencias.mjs, MCP buscar_referencias). A gallery like a reference library: even thumbnails,
// type pills with counts, and the ficha's anatomy and decision in a side sheet. A ficha joins from a mockup's
// «⋯ → Agregar a referencias».

export interface Ficha {
  id: string;
  mockupId: string;
  frame: string;
  variante: string | null;
  proyecto: string;
  pedido: string;
  patron: string;
  tipo: string;
  /** a block cut out of a frame (tabla, cabecera, vacío, formulario), with the id of the frame's ficha */
  pieza?: string | null;
  padre?: string | null;
  anatomia: string[];
  decision: string;
  etiquetas: string[];
  ancho: number;
  alto: number;
  creado: string;
}

interface Estado {
  count: number;
  running: { mockupId: string; startedAt: number }[];
}

const POLL_MS = 4000;
const ALL = "";
const capture = (ficha: Ficha) => `/api/referencias/${encodeURIComponent(ficha.id)}/captura`;
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const countBy = (fichas: Ficha[], key: "tipo" | "proyecto") => {
  const counts = new Map<string, number>();
  for (const ficha of fichas) if (ficha[key]) counts.set(ficha[key], (counts.get(ficha[key]) ?? 0) + 1);
  return [...counts].sort((first, second) => second[1] - first[1]);
};

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-3.8-3.8" />
  </svg>
);

const FichaTile = ({ ficha, onOpen }: { ficha: Ficha; onOpen: (ficha: Ficha) => void }) => (
  <button type="button" className="ref-tile" onClick={() => onOpen(ficha)}>
    <span className="ref-thumb">
      <img src={capture(ficha)} alt="" loading="lazy" />
    </span>
    <span className="ref-tile-text">
      <b>{ficha.patron}</b>
      <span>
        {capitalize(ficha.tipo)} · {ficha.proyecto || "Sin proyecto"}
      </span>
    </span>
  </button>
);

const FichaSheet = ({ ficha, onClose, onRemove }: { ficha: Ficha | null; onClose: () => void; onRemove: (ficha: Ficha) => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    setIsConfirming(false);
    if (ficha && !dialog.open) dialog.showModal();
    if (!ficha && dialog.open) dialog.close();
  }, [ficha]);

  return (
    <dialog
      ref={dialogRef}
      className="ref-sheet"
      aria-label={ficha?.patron ?? "Referencia"}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      {ficha ? (
        <div className="ref-sheet-inner">
          <a className="ref-sheet-shot" href={`/api/mockups/${ficha.mockupId}`} target="_blank" rel="noreferrer" title="Abrir el mockup completo">
            <img src={capture(ficha)} alt={`Captura de «${ficha.frame}»`} />
          </a>
          <aside className="ref-sheet-info">
            <header>
              <span className="ref-pill is-static">{capitalize(ficha.tipo)}</span>
              <button type="button" className="btn icon" aria-label="Cerrar" onClick={onClose}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </header>
            <h2>{ficha.patron}</h2>
            <p className="ref-sheet-source">
              {ficha.proyecto || "Sin proyecto"} · {ficha.pieza ? `${capitalize(ficha.pieza)} de ` : ""}
              {ficha.variante ? `${ficha.variante} › ${ficha.frame}` : ficha.frame}
            </p>
            {ficha.decision ? (
              <section>
                <h3>Decisión</h3>
                <p>{ficha.decision}</p>
              </section>
            ) : null}
            {ficha.anatomia.length ? (
              <section>
                <h3>Anatomía</h3>
                <ol className="ref-anatomy">
                  {ficha.anatomia.map((parte) => {
                    const [name, ...rest] = parte.split(":");
                    return (
                      <li key={parte}>
                        {rest.length ? (
                          <>
                            <b>{(name ?? "").trim()}</b>
                            {rest.join(":").trim()}
                          </>
                        ) : (
                          parte
                        )}
                      </li>
                    );
                  })}
                </ol>
              </section>
            ) : null}
            {ficha.pedido ? (
              <section>
                <h3>Del pedido</h3>
                <p className="ref-quiet">{ficha.pedido}</p>
              </section>
            ) : null}
            <footer>
              {isConfirming ? (
                <div className="ref-confirm">
                  <span>¿Quitar de referencias? El mockup no se toca.</span>
                  <button type="button" className="btn ghost" onClick={() => setIsConfirming(false)}>
                    Cancelar
                  </button>
                  <button type="button" className="btn danger" autoFocus onClick={() => onRemove(ficha)}>
                    Quitar
                  </button>
                </div>
              ) : (
                <>
                  <a className="btn primary" href={`/api/mockups/${ficha.mockupId}`} target="_blank" rel="noreferrer">
                    Abrir mockup
                  </a>
                  <a className="btn ghost" href={`/api/referencias/${encodeURIComponent(ficha.id)}/html`} target="_blank" rel="noreferrer">
                    Ver HTML
                  </a>
                  <button type="button" className="btn ghost ref-remove" onClick={() => setIsConfirming(true)}>
                    Quitar…
                  </button>
                </>
              )}
            </footer>
          </aside>
        </div>
      ) : null}
    </dialog>
  );
};

export const ReferenciasView = () => {
  const [texto, setTexto] = useState("");
  const [proyecto, setProyecto] = useState(ALL);
  const [tipo, setTipo] = useState(ALL);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const query = useDeferredValue(texto.trim());
  const todas = usePoll<Ficha[]>("/referencias", POLL_MS * 4);
  const estado = usePoll<Estado>("/referencias/estado", POLL_MS);
  const all = todas.data;
  const running = estado.data?.running.length ?? 0;

  // the search and the filters run here: the list is small and this keeps the grid from blinking on each key
  const words = query.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/\s+/).filter(Boolean);
  const inProject = (all ?? []).filter((ficha) => !proyecto || ficha.proyecto === proyecto);
  const matching = inProject.filter((ficha) => {
    if (!words.length) return true;
    const hay = [ficha.patron, ficha.tipo, ficha.frame, ficha.decision, ...ficha.etiquetas, ...ficha.anatomia].join(" ").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    return words.every((word) => hay.includes(word));
  });
  const shown = matching.filter((ficha) => !tipo || ficha.tipo === tipo);
  const tipos = countBy(matching, "tipo");
  const proyectos = countBy(all ?? [], "proyecto");
  const opened = (all ?? []).find((ficha) => ficha.id === openId) ?? null;
  const isFiltered = Boolean(query || proyecto || tipo);

  const remove = async (ficha: Ficha) => {
    try {
      await api(`/referencias/${encodeURIComponent(ficha.id)}`, { method: "DELETE" });
      setError(null);
      setOpenId(null);
      void todas.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo quitar");
    }
  };
  const clear = () => {
    setTexto("");
    setProyecto(ALL);
    setTipo(ALL);
  };

  return (
    <div className="ref-page">
      <header className="ref-head">
        <nav className="ref-bar">
          <a className="btn ghost" href="/">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
            Mockups
          </a>
          <span className="ref-bar-end">
            {running ? <span className="ref-running">Extrayendo {running === 1 ? "1 mockup" : `${running} mockups`}</span> : null}
            <ThemeToggle />
          </span>
        </nav>
        <div className="ref-hero">
          <h1>
            Referencias <span className="ref-count">{all?.length ?? "—"}</span>
          </h1>
          <p>Cómo ya se resolvió cada patrón. Los agentes las miran antes de diseñar: son criterio, no plantilla.</p>
        </div>
        <div className="ref-search">
          <SearchIcon />
          <input type="search" placeholder="Busca un patrón: tabla de leads, vacío con filtros, wizard…" value={texto} onChange={(event) => setTexto(event.target.value)} aria-label="Buscar referencias" />
          {proyectos.length > 1 ? (
            <select value={proyecto} onChange={(event) => setProyecto(event.target.value)} aria-label="Proyecto">
              <option value={ALL}>Todos los proyectos</option>
              {proyectos.map(([name, count]) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
            </select>
          ) : null}
        </div>
        {tipos.length ? (
          <div className="ref-pills" role="group" aria-label="Tipo">
            <button type="button" className="ref-pill" aria-pressed={!tipo} onClick={() => setTipo(ALL)}>
              Todo <em>{matching.length}</em>
            </button>
            {tipos.map(([name, count]) => (
              <button key={name} type="button" className="ref-pill" aria-pressed={tipo === name} onClick={() => setTipo(tipo === name ? ALL : name)}>
                {capitalize(name)} <em>{count}</em>
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {error || todas.error ? <p className="ref-error">{error ?? todas.error}</p> : null}

      {!all ? (
        <div className="ref-grid" aria-busy="true">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="ref-tile is-skeleton">
              <span className="ref-thumb" />
              <span className="ref-tile-text">
                <i />
                <i />
              </span>
            </div>
          ))}
        </div>
      ) : shown.length ? (
        <div className="ref-grid">
          {shown.map((ficha) => (
            <FichaTile key={ficha.id} ficha={ficha} onOpen={(target) => setOpenId(target.id)} />
          ))}
        </div>
      ) : isFiltered ? (
        <div className="ref-empty">
          <b>Nada coincide.</b>
          <p>Prueba con otra palabra o quita los filtros.</p>
          <button type="button" className="btn ghost" onClick={clear}>
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="ref-empty">
          <b>Todavía no hay referencias.</b>
          <p>Abre un mockup que te guste y en «⋯» elige «Agregar a referencias». Cada variante y estado queda como una ficha.</p>
          <a className="btn primary" href="/">
            Ir a Mockups
          </a>
        </div>
      )}

      <FichaSheet ficha={opened} onClose={() => setOpenId(null)} onRemove={(ficha) => void remove(ficha)} />
    </div>
  );
};

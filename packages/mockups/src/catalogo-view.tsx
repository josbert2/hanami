import { useDeferredValue, useState } from "react";
import { usePoll } from "./api";
import { ThemeToggle } from "./ThemeToggle";
import "./referencias.css";

// Componentes (?vista=componentes): the React pieces the mockups are built from, one group per workspace
// (packages/workspaces/catalogo.mjs). Agents look here before drawing a piece and import it with its path; each tile
// is the component alive (its Ejemplo), served by this same Vite with hot reload.

interface CatalogComponent {
  name: string;
  description: string;
  origin?: string;
  importPath: string;
  hasExample: boolean;
  usedIn: string[];
  updatedAt: number;
}

interface CatalogGroup {
  workspace: string;
  components: CatalogComponent[];
}

const ALL = "";
const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const pageOf = (workspace: string, component: CatalogComponent) => `/api/catalogo/${workspace}/${component.name}`;

const ComponentTile = ({ workspace, component }: { workspace: string; component: CatalogComponent }) => (
  <article className="ref-tile cat-tile">
    <span className="ref-thumb cat-thumb">
      {component.hasExample ? <iframe src={pageOf(workspace, component)} title={component.name} tabIndex={-1} loading="lazy" /> : <span className="cat-no-example">Sin Ejemplo</span>}
    </span>
    <span className="ref-tile-text">
      <b>{component.name}</b>
      {component.description ? <span>{component.description}</span> : null}
      <code className="cat-import">{component.importPath}</code>
      <span>
        {component.usedIn.length ? `En ${component.usedIn.length === 1 ? "1 mockup" : `${component.usedIn.length} mockups`}` : "Sin usar todavía"} ·{" "}
        <a href={`${pageOf(workspace, component)}/codigo`} target="_blank" rel="noreferrer">
          Código
        </a>{" "}
        ·{" "}
        <a href={pageOf(workspace, component)} target="_blank" rel="noreferrer">
          Abrir
        </a>
      </span>
    </span>
  </article>
);

export const CatalogoView = () => {
  const catalog = usePoll<CatalogGroup[]>("/catalogo", 10_000);
  const [texto, setTexto] = useState("");
  const [workspace, setWorkspace] = useState(ALL);
  const words = fold(useDeferredValue(texto)).split(/\s+/).filter(Boolean);
  const groups = (catalog.data ?? [])
    .filter((group) => !workspace || group.workspace === workspace)
    .map((group) => ({ ...group, components: group.components.filter((component) => words.every((word) => fold(`${component.name} ${component.description}`).includes(word))) }))
    .filter((group) => group.components.length);
  const total = catalog.data?.reduce((sum, group) => sum + group.components.length, 0);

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
            <ThemeToggle />
          </span>
        </nav>
        <div className="ref-hero">
          <h1>
            Componentes <span className="ref-count">{total ?? "—"}</span>
          </h1>
          <p>Las piezas en React de los mockups, por workspace. Los agentes las importan y las mejoran en vez de dibujarlas de nuevo.</p>
        </div>
        <div className="ref-search">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="m20 20-3.8-3.8" />
          </svg>
          <input type="search" placeholder="Busca una pieza: tarjeta de sesión, etiqueta de estado…" value={texto} onChange={(event) => setTexto(event.target.value)} aria-label="Buscar componentes" />
          {(catalog.data?.length ?? 0) > 1 ? (
            <select value={workspace} onChange={(event) => setWorkspace(event.target.value)} aria-label="Workspace">
              <option value={ALL}>Todos los workspaces</option>
              {catalog.data?.map((group) => (
                <option key={group.workspace} value={group.workspace}>
                  {group.workspace} ({group.components.length})
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </header>

      {catalog.error ? <p className="ref-error">{catalog.error}</p> : null}

      {!catalog.data ? (
        <div className="ref-grid" aria-busy="true" />
      ) : groups.length ? (
        groups.map((group) => (
          <section key={group.workspace} className="cat-group">
            <h2>{group.workspace}</h2>
            <div className="ref-grid">
              {group.components.map((component) => (
                <ComponentTile key={component.name} workspace={group.workspace} component={component} />
              ))}
            </div>
          </section>
        ))
      ) : total ? (
        <div className="ref-empty">
          <b>Nada coincide.</b>
          <p>Prueba con otra palabra o elige otro workspace.</p>
          <button type="button" className="btn ghost" onClick={() => (setTexto(""), setWorkspace(ALL))}>
            Limpiar filtros
          </button>
        </div>
      ) : (
        <div className="ref-empty">
          <b>Todavía no hay componentes.</b>
          <p>Pide un mockup con /mockup: cada pieza que se repite queda acá, en ~/.cache/agentation/catalogo/&lt;workspace&gt;/.</p>
          <a className="btn primary" href="/">
            Ir a Mockups
          </a>
        </div>
      )}
    </div>
  );
};

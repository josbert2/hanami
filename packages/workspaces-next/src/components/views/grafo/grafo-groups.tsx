import { useMemo, useState } from "react";
import { type GrafoDatos, type GrafoGroup, SMALL_GROUP_SIZE } from "./grafo-data";

const SEARCH_RESULTS = 8;

interface GrafoGroupsProps {
  datos: GrafoDatos;
  groups: GrafoGroup[];
  focused: number | null;
  onFocus: (group: number | null) => void;
  onPick: (node: string) => void;
}

// Left column: a search over nodes and files, then the groups by size (a bar shows each one's weight). Clicking a
// group lights it on the canvas and zooms to it; clicking it again shows everything.
export const GrafoGroups = ({ datos, groups, focused, onFocus, onPick }: GrafoGroupsProps) => {
  const [query, setQuery] = useState("");
  const [isSmallOpen, setSmallOpen] = useState(false);
  const folded = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!folded) return [];
    return datos.nodes
      .filter((node) => node.label.toLowerCase().includes(folded) || node.file?.toLowerCase().includes(folded))
      .sort((first, second) => Number(!first.label.toLowerCase().startsWith(folded)) - Number(!second.label.toLowerCase().startsWith(folded)))
      .slice(0, SEARCH_RESULTS);
  }, [datos.nodes, folded]);
  const matchingGroups = folded ? groups.filter((group) => group.name.toLowerCase().includes(folded)) : groups;
  const big = matchingGroups.filter((group) => group.size >= SMALL_GROUP_SIZE);
  const small = matchingGroups.filter((group) => group.size < SMALL_GROUP_SIZE);
  const colorOf = new Map(groups.map((group) => [group.id, group.color]));

  return (
    <aside className="grafo-side grafo-groups">
      <label className="grafo-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          type="search"
          placeholder="Buscar función, archivo o grupo"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && results[0]) onPick(results[0].id);
          }}
        />
      </label>
      {results.length ? (
        <div className="grafo-results" role="listbox" aria-label="Nodos">
          {results.map((node) => (
            <button key={node.id} type="button" role="option" aria-selected={false} onClick={() => onPick(node.id)}>
              <i style={{ background: colorOf.get(node.group) }} />
              <span>
                <b>{node.label}</b>
                {node.file ? <small>{node.file}</small> : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}
      <div className="grafo-groups-head">
        <span>Grupos</span>
        {focused !== null ? (
          <button type="button" onClick={() => onFocus(null)}>
            Ver todos
          </button>
        ) : (
          <em>{groups.length}</em>
        )}
      </div>
      <ul className="grafo-group-list">
        {big.map((group) => (
          <GroupRow key={group.id} group={group} isFocused={focused === group.id} onFocus={onFocus} />
        ))}
        {small.length ? (
          <li>
            <button type="button" className="grafo-small-toggle" aria-expanded={isSmallOpen} onClick={() => setSmallOpen((value) => !value)}>
              {isSmallOpen ? "Ocultar" : "Ver"} {small.length} grupos sueltos
            </button>
          </li>
        ) : null}
        {isSmallOpen ? small.map((group) => <GroupRow key={group.id} group={group} isFocused={focused === group.id} onFocus={onFocus} />) : null}
      </ul>
    </aside>
  );
};

const GroupRow = ({ group, isFocused, onFocus }: { group: GrafoGroup; isFocused: boolean; onFocus: (group: number | null) => void }) => (
  <li>
    <button type="button" className="grafo-group" aria-pressed={isFocused} onClick={() => onFocus(isFocused ? null : group.id)}>
      <i style={{ background: group.color }} />
      <span className="grafo-group-name">{group.name}</span>
      <em>{group.size}</em>
    </button>
  </li>
);

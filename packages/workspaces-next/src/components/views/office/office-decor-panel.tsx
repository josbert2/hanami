import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { gatherUrl } from "./gather-images";
import type { OfficeMapEngine } from "./map/office-map-engine";
import {
  DECOR_CHIPS,
  DECOR_MAX_H_PX,
  DECOR_MAX_W_PX,
  DECOR_SEARCH_DEBOUNCE_MS,
  DECOR_SHOWN_LIMIT,
} from "./office-constants";
import { gatherCatalogQuery } from "./office-queries";
import { useOfficeStore } from "./office-store";
import type { CatalogEntry } from "./office-types";

const SHEET_PATTERN = /sheet|tileset|items|exploration|consolidation/i;
// Single objects only: the big sprite sheets (the "all hands" boards, tile sets) don't make sense as one piece.
const isPlaceable = (entry: CatalogEntry) =>
  entry.kind !== "avatars" &&
  entry.w <= DECOR_MAX_W_PX &&
  entry.h <= DECOR_MAX_H_PX &&
  !SHEET_PATTERN.test(entry.name);

// Decorar: a panel over the map to search the Gather objects and drop them anywhere (the map engine places them).
export const OfficeDecorPanel = ({
  engine,
  isOpen,
  onClose,
}: {
  engine: OfficeMapEngine | null;
  isOpen: boolean;
  onClose: () => void;
}) => {
  const decor = useOfficeStore((state) => state.decor);
  const catalog = useQuery({ ...gatherCatalogQuery, enabled: isOpen });
  const [typed, setTyped] = useState("");
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState("");
  const [hasOpened, setHasOpened] = useState(false);
  if (isOpen && !hasOpened) setHasOpened(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(typed.trim()), DECOR_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [typed]);

  const entries = (catalog.data ?? []).filter(isPlaceable);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const chipPattern = chip ? new RegExp(chip, "i") : null;
  const found = entries.filter(
    (entry) =>
      (!chipPattern || chipPattern.test(entry.name)) &&
      words.every((word) => entry.name.toLowerCase().includes(word)),
  );
  const shown = found.slice(0, DECOR_SHOWN_LIMIT);
  const isPainted = hasOpened && catalog.isFetched;
  const hint = decor.picked
    ? "Haz clic en el mapa para ponerlo; puedes poner varios. Esc para soltarlo."
    : found.length > shown.length
      ? `${found.length} objetos · mostrando ${shown.length}. Afina la búsqueda para ver más.`
      : `${found.length} objetos. Elige uno y haz clic en el mapa.`;

  return (
    <aside className="office-decor" hidden={!isOpen} aria-label="Decorar la oficina">
      <header>
        <strong>Decorar</strong>
        <button type="button" className="office-decor-close" data-decor-close="" onClick={onClose}>
          Listo
        </button>
      </header>
      <label className="office-decor-search">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7"></circle>
          <path d="m20 20-3.5-3.5"></path>
        </svg>
        <input
          data-decor-search=""
          placeholder="Buscar: planta, sofá, arcade, rug…"
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setTyped(event.target.value)}
        />
      </label>
      <div className="office-decor-chips" data-decor-chips="">
        {isPainted
          ? DECOR_CHIPS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                data-decor-chip={value}
                aria-pressed={value === chip}
                onClick={() => setChip(value)}
              >
                {label}
              </button>
            ))
          : null}
      </div>
      <p className="office-decor-hint" data-decor-hint="">
        {isPainted ? hint : null}
      </p>
      <div className="office-decor-grid" data-decor-grid="">
        {!isPainted ? null : shown.length ? (
          shown.map((entry) => (
            <button
              key={entry.file}
              type="button"
              className={`office-decor-item${decor.picked === entry.file ? " is-on" : ""}`}
              data-decor-file={entry.file}
              title={entry.name}
              onClick={() => engine?.pick(decor.picked === entry.file ? null : entry.file)}
            >
              <img src={gatherUrl(entry.file)} alt="" loading="lazy" />
            </button>
          ))
        ) : (
          <p className="office-decor-empty">
            Nada con ese nombre. Prueba en inglés: «plant», «couch», «lamp».
          </p>
        )}
      </div>
      <footer>
        <span data-decor-count="">
          {!hasOpened
            ? null
            : decor.count
              ? `${decor.count} ${decor.count === 1 ? "objeto puesto" : "objetos puestos"}`
              : "Todavía no pusiste nada"}
        </span>
        <button
          type="button"
          data-decor-delete=""
          disabled={!decor.hasSelection}
          onClick={() => engine?.removeSelected()}
        >
          Quitar el elegido
        </button>
      </footer>
    </aside>
  );
};

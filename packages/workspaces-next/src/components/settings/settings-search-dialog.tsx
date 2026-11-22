import { type ComponentType, type KeyboardEvent, Fragment, useEffect, useMemo, useRef, useState } from "react";
import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";
import { SETTINGS_CATEGORIES, SETTINGS_FOOTER } from "./settings-category-nav";
import "@/styles/settings-search.css";

// Mockup manual-20261122-1940-buscador-ajustes-variantes, variante 4: «Buscar» y «/» abren un modal que busca solo entre
// las opciones (secciones y filas de ajustes), no en el contenido. El índice sale del DOM de Ajustes, que tiene todas
// las secciones montadas: así cada fila trae su valor actual y Espacio cambia el interruptor de verdad.

const RECENT_KEY = "settings-search-recent";
const RECENT_LIMIT = 4;
const SUGGESTIONS = ["Fuente", "Sonidos", "Atajos"];

type Filter = "all" | "sections" | "settings";

interface Hit {
  id: string;
  kind: "section" | "setting";
  section: string;
  sectionLabel: string;
  categoryLabel: string;
  Icon: ComponentType;
  label: string;
  hint: string;
  // A dónde se salta (la fila o el bloque) y de dónde se lee el valor (nada si el bloque tiene varias filas).
  row?: HTMLElement;
  control?: HTMLElement;
}

const SECTIONS = new Map<string, { label: string; categoryLabel: string; Icon: ComponentType }>();
for (const category of SETTINGS_CATEGORIES) for (const item of category.items) SECTIONS.set(item.key, { label: item.label, categoryLabel: category.label, Icon: item.Icon });
for (const item of SETTINGS_FOOTER) SECTIONS.set(item.key, { label: item.label, categoryLabel: "", Icon: item.Icon });

const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Coincide al inicio de palabra: «tema» encuentra «Tema» y «Temas», no «sistema».
const matchAt = (text: string, query: string) => {
  if (!query) return -1;
  const folded = fold(text);
  let index = folded.indexOf(query);
  while (index > 0 && /[a-z0-9]/.test(folded[index - 1] ?? "")) index = folded.indexOf(query, index + 1);
  return index;
};

const Highlight = ({ text, query }: { text: string; query: string }) => {
  const index = matchAt(text, query);
  if (index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length)}
    </>
  );
};

const readIndex = (container: HTMLElement): Hit[] => {
  const hits: Hit[] = [];
  const seen = new Set<string>();
  // Una sección puede venir en varios bloques con la misma clave (Tema y colores tiene varios): una sola fila «Abrir».
  for (const group of container.querySelectorAll<HTMLElement>("[data-settings-section]")) {
    const section = group.dataset.settingsSection ?? "";
    const meta = SECTIONS.get(section);
    if (!meta) continue;
    const base = { section, sectionLabel: meta.label, categoryLabel: meta.categoryLabel, Icon: meta.Icon };
    if (!seen.has(section)) hits.push({ ...base, id: `section:${section}`, kind: "section", label: meta.label, hint: meta.categoryLabel });
    seen.add(section);
    // El título del bloque también es una opción («Temas», «Tipografía»); si el bloque no tiene filas, su control es él.
    const title = group.querySelector("h2")?.textContent?.trim();
    if (title && fold(title) !== fold(meta.label) && !seen.has(`${section}:${title}`)) {
      seen.add(`${section}:${title}`);
      const hasRows = Boolean(group.querySelector(".settings-row"));
      hits.push({ ...base, id: `${section}:${title}`, kind: "setting", label: title, hint: group.querySelector(":scope > p, .settings-group-hint")?.textContent?.trim() ?? "", row: group, control: hasRows ? undefined : group });
    }
    for (const row of group.querySelectorAll<HTMLElement>(".settings-row")) {
      const label = row.querySelector(".settings-label")?.textContent?.trim();
      if (!label || row.closest("[hidden]") !== group.closest("[hidden]")) continue;
      let id = `${section}:${label}`;
      for (let copy = 2; seen.has(id); copy += 1) id = `${section}:${label}:${copy}`;
      seen.add(id);
      hits.push({ ...base, id, kind: "setting", label, hint: row.querySelector(".settings-hint")?.textContent?.trim() ?? "", row, control: row });
    }
  }
  return hits;
};

const switchOf = (row?: HTMLElement) => row?.querySelector<HTMLButtonElement>('[role="switch"]') ?? null;

// El valor que muestra la fila: el interruptor, la opción elegida de un select o de un grupo, o el texto del selector.
const valueOf = (row?: HTMLElement): { text: string; color?: string } | null => {
  if (!row) return null;
  const select = row.querySelector("select");
  if (select) return { text: select.selectedOptions[0]?.textContent?.trim() ?? "" };
  const chosen = row.querySelector<HTMLElement>('[aria-checked="true"]:not([role="switch"]), [aria-pressed="true"]');
  if (chosen) {
    const text = chosen.textContent?.trim() || chosen.getAttribute("aria-label") || chosen.title || "";
    const color = chosen.style.background || chosen.querySelector<HTMLElement>("[style*=background]")?.style.background || undefined;
    return text || color ? { text, color } : null;
  }
  const trigger = row.querySelector<HTMLElement>(".picker-trigger, button[aria-haspopup]");
  const text = trigger?.textContent?.trim() ?? "";
  return text && text.length <= 28 ? { text } : null;
};

const readRecent = (): string[] => {
  try {
    const list = JSON.parse(readStoredText(RECENT_KEY) || "[]");
    return Array.isArray(list) ? list.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
};

const remember = (hit: Hit) => savePref(RECENT_KEY, JSON.stringify([hit.id, ...readRecent().filter((id) => id !== hit.id)].slice(0, RECENT_LIMIT)));

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

const EnterIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M20 5v6a3 3 0 0 1-3 3H5m4-4-4 4 4 4" />
  </svg>
);

const ArrowIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14m-5-5 5 5-5 5" />
  </svg>
);

const Value = ({ hit, tick }: { hit: Hit; tick: number }) => {
  const toggle = switchOf(hit.control);
  if (toggle) return <span className="settings-find-switch" data-on={toggle.getAttribute("aria-checked") === "true"} data-tick={tick} aria-hidden="true" />;
  const value = valueOf(hit.control);
  if (!value) return null;
  return (
    <span className="settings-find-value">
      {value.color ? <i style={{ background: value.color }} /> : null}
      {value.text}
    </span>
  );
};

interface SettingsSearchDialogProps {
  isOpen: boolean;
  containerRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  onGo: (section: string, row?: HTMLElement) => void;
}

export const SettingsSearchDialog = ({ isOpen, containerRef, onClose, onGo }: SettingsSearchDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [index, setIndex] = useState<Hit[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      setIndex(containerRef.current ? readIndex(containerRef.current) : []);
      setQuery("");
      setFilter("all");
      setActiveId(null);
      dialog.showModal();
    } else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const folded = fold(query.trim());
  const matches = useMemo(() => (folded ? index.filter((hit) => matchAt(hit.label, folded) >= 0 || (hit.kind === "section" && matchAt(hit.categoryLabel, folded) >= 0)) : []), [index, folded]);
  const counts = { all: matches.length, sections: matches.filter((hit) => hit.kind === "section").length, settings: matches.filter((hit) => hit.kind === "setting").length };
  const shown = folded ? matches.filter((hit) => filter === "all" || (filter === "sections" ? hit.kind === "section" : hit.kind === "setting")) : readRecent().flatMap((id) => index.find((hit) => hit.id === id) ?? []);

  // Agrupadas por sección, en el orden de Ajustes; la fila de la sección va al final de su grupo como «Abrir la sección».
  const groups = useMemo(() => {
    const bySection = new Map<string, Hit[]>();
    for (const hit of shown) bySection.set(hit.section, [...(bySection.get(hit.section) ?? []), hit]);
    return [...bySection.values()].map((hits) => [...hits.filter((hit) => hit.kind === "setting"), ...hits.filter((hit) => hit.kind === "section")]);
  }, [shown]);
  const ordered = folded ? groups.flat() : shown;
  const active = ordered.find((hit) => hit.id === activeId) ?? ordered[0] ?? null;

  useEffect(() => {
    if (active) listRef.current?.querySelector<HTMLElement>(`[data-hit="${CSS.escape(active.id)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active?.id]);

  const go = (hit: Hit) => {
    remember(hit);
    onClose();
    onGo(hit.section, hit.row);
  };

  const flip = (hit: Hit) => {
    const toggle = switchOf(hit.control);
    if (!toggle) return false;
    toggle.click();
    remember(hit);
    // El interruptor real cambia en el próximo render de React: vuelvo a leerlo después.
    requestAnimationFrame(() => setTick((value) => value + 1));
    return true;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!ordered.length) return;
      const current = active ? ordered.indexOf(active) : -1;
      setActiveId(ordered[(current + (event.key === "ArrowDown" ? 1 : -1) + ordered.length) % ordered.length]?.id ?? null);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (active) go(active);
      else if (folded && !matches.length) setQuery(SUGGESTIONS[0] ?? "");
    } else if (event.key === " " && !folded && active && switchOf(active.control)) {
      // Con texto escrito el espacio es parte de la búsqueda; el interruptor se cambia en el panel.
      event.preventDefault();
      flip(active);
    } else if (event.key === "Tab" && folded) {
      event.preventDefault();
      const order: Filter[] = ["all", "sections", "settings"];
      setFilter(order[(order.indexOf(filter) + (event.shiftKey ? 2 : 1)) % 3] ?? "all");
      setActiveId(null);
    }
  };

  const activeSwitch = switchOf(active?.control);
  const activeValue = activeSwitch ? null : valueOf(active?.control);

  return (
    <dialog
      ref={dialogRef}
      className="settings-find"
      aria-label="Buscar en ajustes"
      closedby="any"
      onClose={onClose}
      onClick={(event) => {
        // Respaldo de closedby: cerrar al tocar fuera del recuadro.
        const box = dialogRef.current?.getBoundingClientRect();
        if (box && event.target === dialogRef.current && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) onClose();
      }}
      onKeyDown={onKeyDown}
    >
      {isOpen ? (
        <>
          <div className="settings-find-q">
            <SearchIcon />
            <input
              autoFocus
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setFilter("all");
                setActiveId(null);
              }}
              placeholder="Busca un ajuste o una sección"
              aria-label="Buscar un ajuste"
              autoComplete="off"
              spellCheck={false}
            />
            {folded && matches.length ? (
              <div className="settings-find-chips" role="tablist" aria-label="Filtro">
                {(
                  [
                    ["all", "Todo"],
                    ["sections", "Secciones"],
                    ["settings", "Ajustes"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={filter === key}
                    tabIndex={-1}
                    onClick={() => {
                      setFilter(key);
                      setActiveId(null);
                    }}
                  >
                    {label} <span>{counts[key]}</span>
                  </button>
                ))}
              </div>
            ) : (
              <kbd>Esc</kbd>
            )}
          </div>

          {folded && !matches.length ? (
            <div className="settings-find-empty">
              <span className="settings-find-empty-icon">
                <SearchIcon />
              </span>
              <h3>Ningún ajuste se llama «{query.trim()}»</h3>
              <p>Busca por lo que quieres cambiar.</p>
              <div className="settings-find-sug">
                {SUGGESTIONS.map((word) => (
                  <button
                    key={word}
                    type="button"
                    className="settings-find-chip"
                    onClick={() => {
                      setQuery(word);
                      setFilter("all");
                    }}
                  >
                    {word}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="settings-find-body" data-side={Boolean(folded && active)}>
              <div className="settings-find-list" ref={listRef} role="listbox" aria-label="Resultados">
                {!folded && shown.length ? <p className="settings-find-gl">Recientes</p> : null}
                {(folded ? groups : [shown]).map((hits) => (
                  <Fragment key={folded ? hits[0]?.section : "recent"}>
                    {folded && hits[0] ? (
                      <p className="settings-find-gl">
                        {hits[0].sectionLabel}
                        {hits[0].categoryLabel ? <span> · {hits[0].categoryLabel}</span> : null}
                      </p>
                    ) : null}
                    {hits.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        role="option"
                        tabIndex={-1}
                        className="settings-find-row"
                        data-hit={hit.id}
                        aria-selected={hit === active}
                        onMouseMove={() => hit !== active && setActiveId(hit.id)}
                        onClick={() => go(hit)}
                      >
                        <span className="settings-find-ic">
                          <hit.Icon />
                        </span>
                        <span className="settings-find-txt">
                          <span className="settings-find-t">{hit.kind === "section" && folded ? <>Abrir <Highlight text={hit.label} query={folded} /></> : <Highlight text={hit.label} query={folded} />}</span>
                          {!folded ? <span className="settings-find-h">{hit.sectionLabel}</span> : null}
                        </span>
                        {hit.kind === "section" ? (
                          <span className="settings-find-go">
                            <ArrowIcon />
                          </span>
                        ) : (
                          <Value hit={hit} tick={tick} />
                        )}
                      </button>
                    ))}
                  </Fragment>
                ))}
                {!folded ? (
                  <>
                    <p className="settings-find-gl">Ir a</p>
                    <div className="settings-find-jump">
                      {SETTINGS_CATEGORIES.map((category) => (
                        <button key={category.key} type="button" className="settings-find-chip" onClick={() => {
                            const hit = index.find((entry) => entry.id === `section:${category.items[0]?.key}`);
                            if (hit) go(hit);
                          }}
                        >
                          {category.label}
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
              {folded && active ? (
                <aside className="settings-find-side">
                  <p className="settings-find-path">
                    {active.categoryLabel ? `${active.categoryLabel} › ` : ""}
                    {active.sectionLabel}
                  </p>
                  <h3>{active.kind === "section" ? active.sectionLabel : active.label}</h3>
                  {active.hint && active.kind === "setting" ? <p className="settings-find-hint">{active.hint}</p> : null}
                  {active.kind === "section" ? (
                    <ul className="settings-find-inside" aria-label="En esta sección">
                      {index
                        .filter((hit) => hit.section === active.section && hit.kind === "setting")
                        .slice(0, 7)
                        .map((hit) => (
                          <li key={hit.id}>{hit.label}</li>
                        ))}
                    </ul>
                  ) : null}
                  {activeSwitch ? (
                    <button type="button" className="settings-find-toggle" data-tick={tick} onClick={() => flip(active)}>
                      <span className="settings-find-switch" data-on={activeSwitch.getAttribute("aria-checked") === "true"} aria-hidden="true" />
                      {activeSwitch.getAttribute("aria-checked") === "true" ? "Activado" : "Desactivado"}
                    </button>
                  ) : activeValue ? (
                    <p className="settings-find-now">
                      Ahora: <Value hit={active} tick={tick} />
                    </p>
                  ) : null}
                  <button type="button" className="settings-find-btn" onClick={() => go(active)}>
                    {active.kind === "section" ? "Abrir la sección" : "Ir al ajuste"}
                    <kbd>
                      <EnterIcon />
                    </kbd>
                  </button>
                </aside>
              ) : null}
            </div>
          )}

          <div className="settings-find-foot">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> Navegar
            </span>
            <span>
              <kbd>
                <EnterIcon />
              </kbd>{" "}
              Ir al ajuste
            </span>
            {folded ? null : (
              <span>
                <kbd>Espacio</kbd> Cambiar
              </span>
            )}
            {folded ? (
              <span>
                <kbd>Tab</kbd> Filtro
              </span>
            ) : null}
            <span className="settings-find-end">
              <kbd>Esc</kbd> Cerrar
            </span>
          </div>
        </>
      ) : null}
    </dialog>
  );
};

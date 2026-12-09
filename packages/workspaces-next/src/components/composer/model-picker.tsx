import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AUTO_MODEL_OPTION, EFFORT_LABELS, PICKER_MENU_GAP_PX, PICKER_VIEWPORT_MARGIN_PX } from "./composer-constants";
import { CheckIcon, ChevronIcon } from "./composer-icons";
import type { ComposerOption, ContextUsage } from "./composer-types";
import { describePickerOption } from "./picker-details";
import { compactTokens } from "./utils/compact-tokens";
import { modelLabel } from "@/components/thread/utils/auto-choice-label";

// Model and effort in one pill (mockup manual-20261116-1200-selector-modelo, variante 3): search, the recent pairs
// first (each one keeps its effort), then every model with stars, the effort of the current one and the context.
const RECENTS_KEY = "lens-ws-next-model-recents";
const FAVORITES_KEY = "lens-ws-next-model-favorites";
const RECENTS_LIMIT = 3;
const MENU_WIDTH_PX = 360;

interface RecentPick {
  model: string;
  effort: string;
}

const readList = <T,>(key: string): T[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
};

const rememberPick = (pick: RecentPick) => {
  const recents = [pick, ...readList<RecentPick>(RECENTS_KEY).filter((recent) => recent.model !== pick.model)].slice(0, RECENTS_LIMIT);
  localStorage.setItem(RECENTS_KEY, JSON.stringify(recents));
};

const StarIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14">
    <path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z"></path>
  </svg>
);

const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15">
    <circle cx="11" cy="11" r="7"></circle>
    <path d="m20 20-3.5-3.5"></path>
  </svg>
);

interface ModelPickerProps {
  models: ComposerOption[];
  efforts: string[];
  model: string;
  effort: string;
  usage: ContextUsage | null;
  contextWindow: number;
  onChange: (changes: Partial<RecentPick>) => void;
  /** With «Automático», what it picked last in this session: the pill shows it instead of a bare «Automático». */
  autoChoice?: { model: string; effort?: string | null; reason?: string | null } | null;
}

export const ModelPicker = ({ models, efforts, model, effort, usage, contextWindow, onChange, autoChoice }: ModelPickerProps) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<{ left: number; top: number } | null>(null);
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>(() => readList<string>(FAVORITES_KEY));
  const [recents, setRecents] = useState<RecentPick[]>([]);

  const allModels = [AUTO_MODEL_OPTION, ...models];
  const labelOf = (modelId: string) => allModels.find((option) => option.id === modelId)?.label ?? modelId;
  const close = (returnFocus = false) => {
    setIsOpen(false);
    setPlacement(null);
    setQuery("");
    if (returnFocus) triggerRef.current?.focus();
  };
  const open = () => {
    setRecents(readList<RecentPick>(RECENTS_KEY).filter((recent) => allModels.some((option) => option.id === recent.model)));
    setIsOpen(true);
  };
  const pick = (next: RecentPick) => {
    rememberPick(next);
    onChange({ model: next.model !== model ? next.model : undefined, effort: next.effort !== effort ? next.effort : undefined });
    close(true);
  };
  const pickEffort = (nextEffort: string) => {
    rememberPick({ model, effort: nextEffort });
    if (nextEffort !== effort) onChange({ effort: nextEffort });
  };
  const toggleFavorite = (modelId: string) => {
    const next = favorites.includes(modelId) ? favorites.filter((id) => id !== modelId) : [...favorites, modelId];
    setFavorites(next);
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  };

  // Above the trigger (the composer sits at the bottom), right-aligned with it.
  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!isOpen || !trigger || !menu || placement) return;
    const rect = trigger.getBoundingClientRect();
    const fitsAbove = rect.top - PICKER_MENU_GAP_PX - menu.offsetHeight >= PICKER_VIEWPORT_MARGIN_PX;
    const top = fitsAbove ? rect.top - PICKER_MENU_GAP_PX - menu.offsetHeight : rect.bottom + PICKER_MENU_GAP_PX;
    const left = Math.max(PICKER_VIEWPORT_MARGIN_PX, Math.min(rect.right - menu.offsetWidth, window.innerWidth - PICKER_VIEWPORT_MARGIN_PX - menu.offsetWidth));
    setPlacement({ left: left + window.scrollX, top: top + window.scrollY });
    searchRef.current?.focus({ preventScroll: true });
  }, [isOpen, placement]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && (menuRef.current?.contains(event.target) || triggerRef.current?.contains(event.target))) return;
      close();
    };
    const onResize = () => close();
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
    };
  }, [isOpen]);

  const words = query.trim().toLowerCase();
  const matches = (modelId: string) => !words || labelOf(modelId).toLowerCase().includes(words);
  const shownRecents = recents.filter((recent) => matches(recent.model));
  const shownModels = allModels.filter((option) => matches(option.id)).toSorted((a, b) => Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)));

  const rowButtons = () => [...(menuRef.current?.querySelectorAll<HTMLButtonElement>(".model-row") ?? [])];
  const onMenuKeyDown = (event: React.KeyboardEvent) => {
    const buttons = rowButtons();
    const current = buttons.findIndex((button) => button === document.activeElement);
    if (event.key === "ArrowDown") buttons[(current + 1) % buttons.length]?.focus();
    else if (event.key === "ArrowUp") (current <= 0 ? searchRef.current : buttons[current - 1])?.focus();
    else if (event.key === "Escape") close(true);
    else if (event.key === "Enter" && document.activeElement === searchRef.current) buttons[0]?.click();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const used = usage ? usage.input + usage.cacheRead + usage.cacheWrite + usage.output : 0;
  const share = (value: number) => `${Math.min(100, (value / contextWindow) * 100)}%`;
  const effortLabel = EFFORT_LABELS[effort] ?? effort;

  const row = (rowModel: string, rowEffort: string | null, key: string) => {
    const isCurrent = rowModel === model && (rowEffort === null || rowEffort === effort);
    const isFavorite = favorites.includes(rowModel);
    const detail = describePickerOption("model", rowModel);
    return (
      <div className={isCurrent ? "model-line is-current" : "model-line"} key={key}>
        <button type="button" className="model-row" onClick={() => pick({ model: rowModel, effort: rowEffort ?? effort })}>
          {detail.icon ? <span className="picker-icon">{detail.icon}</span> : null}
          <span className="model-name">{labelOf(rowModel)}</span>
          {rowEffort ? <span className="model-effort">{EFFORT_LABELS[rowEffort] ?? rowEffort}</span> : null}
          {isCurrent ? <span className="model-check"><CheckIcon /></span> : null}
        </button>
        <button type="button" className={isFavorite ? "model-star is-on" : "model-star"} aria-label={isFavorite ? "Quitar de favoritos" : "Marcar como favorito"} aria-pressed={isFavorite} onClick={() => toggleFavorite(rowModel)}>
          <StarIcon />
        </button>
      </div>
    );
  };

  const menu = isOpen ? (
    <div className="model-menu" ref={menuRef} role="dialog" aria-label="Modelo y esfuerzo" style={{ left: placement?.left ?? 0, top: placement?.top ?? 0, width: MENU_WIDTH_PX, visibility: placement ? undefined : "hidden" }} onKeyDown={onMenuKeyDown}>
      <label className="model-search">
        <SearchIcon />
        <input ref={searchRef} value={query} placeholder="Busca un modelo…" aria-label="Buscar modelo" spellCheck={false} autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
      </label>
      <div className="model-list">
        {shownRecents.length ? (
          <>
            <div className="model-group">Recientes</div>
            {shownRecents.map((recent) => row(recent.model, recent.effort, `recent-${recent.model}`))}
          </>
        ) : null}
        {shownModels.length ? (
          <>
            <div className="model-group">Modelos</div>
            {shownModels.map((option) => row(option.id, null, `model-${option.id}`))}
          </>
        ) : (
          <div className="model-empty">Ningún modelo con ese nombre.</div>
        )}
      </div>
      {efforts.length ? (
        <div className="model-section">
          <div className="model-group">Esfuerzo · {labelOf(model)}</div>
          <div className="model-efforts" role="radiogroup" aria-label="Esfuerzo">
            {efforts.map((option) => (
              <button type="button" key={option} role="radio" aria-checked={option === effort} title={describePickerOption("effort", option).description} onClick={() => pickEffort(option)}>
                {EFFORT_LABELS[option] ?? option}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {usage ? (
        <div className="model-section model-context">
          <div className="model-context-head">
            <span>Contexto</span>
            <span className="model-context-value">
              {compactTokens(used)} de {compactTokens(contextWindow)} · {Math.round((used / contextWindow) * 100)}%
            </span>
          </div>
          <div className="model-context-bar" aria-hidden="true">
            <i className="is-input" style={{ width: share(usage.input) }}></i>
            <i className="is-cache" style={{ width: share(usage.cacheRead + usage.cacheWrite) }}></i>
            <i className="is-output" style={{ width: share(usage.output) }}></i>
          </div>
          <div className="model-context-legend">
            <span><i className="is-input"></i>Entrada {compactTokens(usage.input)}</span>
            <span><i className="is-cache"></i>Caché {compactTokens(usage.cacheRead + usage.cacheWrite)}</span>
            <span><i className="is-output"></i>Salida {compactTokens(usage.output)}</span>
          </div>
        </div>
      ) : null}
    </div>
  ) : null;

  const triggerIcon = describePickerOption("model", model).icon;
  const shownAuto = model === AUTO_MODEL_OPTION.id && autoChoice ? autoChoice : null;
  const autoModelLabel = shownAuto ? (models.find((option) => option.id === shownAuto.model)?.label ?? modelLabel(shownAuto.model)) : "";
  // The hidden native selects stay as the value holders: the side panel reads #model and #effort (composer-setting.ts).
  return (
    <>
      <select id="model" hidden tabIndex={-1} value={model} onChange={(event) => onChange({ model: event.target.value })}>
        {allModels.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <select id="effort" hidden tabIndex={-1} value={effort} onChange={(event) => onChange({ effort: event.target.value })}>
        {efforts.map((option) => (
          <option key={option} value={option}>
            {EFFORT_LABELS[option] ?? option}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="picker-trigger model-trigger"
        ref={triggerRef}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={shownAuto ? `Modelo: Automático, usando ${autoModelLabel}` : `Modelo: ${labelOf(model)}, esfuerzo ${effortLabel}`}
        title={shownAuto ? `Automático eligió ${autoModelLabel}${shownAuto.reason ? `: ${shownAuto.reason}` : ""}` : undefined}
        onClick={() => (isOpen ? close() : open())}
      >
        {triggerIcon ? <span className="picker-icon">{triggerIcon}</span> : null}
        {shownAuto ? (
          <span className="picker-label">
            Auto <span className="model-trigger-auto">{autoModelLabel}</span>
          </span>
        ) : (
          <span className="picker-label">{labelOf(model)}</span>
        )}
        {shownAuto ? (shownAuto.effort ? <span className="model-trigger-effort">{EFFORT_LABELS[shownAuto.effort] ?? shownAuto.effort}</span> : null) : efforts.length ? <span className="model-trigger-effort">{effortLabel}</span> : null}
        <ChevronIcon />
      </button>
      {menu ? createPortal(menu, document.body) : null}
    </>
  );
};

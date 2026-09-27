import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import {
  HOVER_EDITOR_EASING,
  HOVER_EDITOR_FADE_IN_MS,
  HOVER_EDITOR_INSERT_MENU_WIDTH_PX,
  HOVER_EDITOR_PANEL_MIN_HEIGHT_PX,
  HOVER_EDITOR_TOOLBAR_GAP_PX,
} from "~web/constants";
import { ELEMENT_TEMPLATES, type ElementTemplate } from "~web/utils/element-templates";
import { PANEL_BORDER } from "./style-panel";

interface InsertMenuProps {
  anchorX: number;
  anchorY: number;
  onSelect: (elementTemplate: ElementTemplate) => void;
  onClose: () => void;
}

const matchesQuery = (elementTemplate: ElementTemplate, query: string) => {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;
  return `${elementTemplate.label} ${elementTemplate.description} ${elementTemplate.id}`
    .toLowerCase()
    .includes(normalizedQuery);
};

export const InsertMenu = ({ anchorX, anchorY, onSelect, onClose }: InsertMenuProps) => {
  const query = useSignal("");
  const refInput = useRef<HTMLInputElement>(null);
  const visibleTemplates = ELEMENT_TEMPLATES.filter((elementTemplate) =>
    matchesQuery(elementTemplate, query.value),
  );
  const left = Math.max(
    HOVER_EDITOR_TOOLBAR_GAP_PX,
    Math.min(
      anchorX,
      window.innerWidth - HOVER_EDITOR_INSERT_MENU_WIDTH_PX - HOVER_EDITOR_TOOLBAR_GAP_PX,
    ),
  );
  const top = Math.max(
    HOVER_EDITOR_TOOLBAR_GAP_PX,
    Math.min(
      anchorY,
      window.innerHeight - HOVER_EDITOR_PANEL_MIN_HEIGHT_PX - HOVER_EDITOR_TOOLBAR_GAP_PX,
    ),
  );

  useEffect(() => {
    refInput.current?.focus();
  }, []);

  return (
    <div
      className="absolute flex flex-col pointer-events-auto overflow-hidden rounded bg-[#0a0a0a] font-mono text-white shadow-lg text-[12px]"
      style={{
        top,
        left,
        width: HOVER_EDITOR_INSERT_MENU_WIDTH_PX,
        maxHeight: window.innerHeight - top - HOVER_EDITOR_TOOLBAR_GAP_PX,
        border: PANEL_BORDER,
        animation: `hoverEditorPanelIn ${HOVER_EDITOR_FADE_IN_MS}ms ${HOVER_EDITOR_EASING}`,
      }}
    >
      <input
        ref={refInput}
        value={query.value}
        onInput={(event) => {
          query.value = event.currentTarget.value;
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") onClose();
          if (event.key === "Enter" && visibleTemplates[0]) onSelect(visibleTemplates[0]);
        }}
        placeholder="Buscar elemento…"
        className="px-3 py-2.5 bg-transparent text-white outline-none placeholder:text-white/40"
        style={{ borderBottom: PANEL_BORDER }}
      />
      <div className="overflow-y-auto py-1">
        {visibleTemplates.map((elementTemplate) => (
          <button
            key={elementTemplate.id}
            type="button"
            onClick={() => onSelect(elementTemplate)}
            className="flex items-baseline justify-between w-full gap-2 px-3 py-1.5 text-left hover:bg-white/10"
          >
            <span className="font-semibold">{elementTemplate.label}</span>
            <span className="truncate text-[11px] text-white/50">
              {elementTemplate.description}
            </span>
          </button>
        ))}
        {visibleTemplates.length === 0 && (
          <div className="px-3 py-2 text-white/50">Sin resultados</div>
        )}
      </div>
    </div>
  );
};

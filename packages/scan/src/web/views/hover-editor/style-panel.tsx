import { useMemo } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  HOVER_EDITOR_PANEL_MIN_HEIGHT_PX,
  HOVER_EDITOR_PANEL_WIDTH_PX,
  HOVER_EDITOR_TOOLBAR_GAP_PX,
} from "~web/constants";
import { describeElement } from "~web/utils/describe-element";
import { getAppliedStyles, type StyleDeclaration } from "~web/utils/get-applied-styles";

export interface PanelBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface StylePanelProps {
  element: Element;
  box: PanelBox;
  transition: string;
  isPaused: boolean;
  onSelect: (element: Element) => void;
}

interface DeclarationListProps {
  declarations: Array<StyleDeclaration>;
}

const OVERLAY_ATTRIBUTE = "data-react-scan-current";
export const PANEL_BORDER = "1px solid #222";

const isColorValue = (value: string) => !value.startsWith("var(") && CSS.supports("color", value);

export const getPageAttributes = (element: Element) => {
  const isEditableByOverlay = element.getAttribute(OVERLAY_ATTRIBUTE) === "editable";
  return Array.from(element.attributes).filter(
    (attribute) =>
      !attribute.name.startsWith("data-react-scan-") &&
      !(isEditableByOverlay && attribute.name === "contenteditable"),
  );
};

export const getPanelPosition = (box: PanelBox) => {
  const gap = HOVER_EDITOR_TOOLBAR_GAP_PX;
  const maxLeft = window.innerWidth - HOVER_EDITOR_PANEL_WIDTH_PX - gap;
  const maxTop = window.innerHeight - HOVER_EDITOR_PANEL_MIN_HEIGHT_PX - gap;
  const rightSideLeft = box.left + box.width + gap;
  const leftSideLeft = box.left - HOVER_EDITOR_PANEL_WIDTH_PX - gap;
  const sideTop = Math.max(gap, Math.min(box.top, maxTop));

  let top = sideTop;
  let left = rightSideLeft;
  if (rightSideLeft > maxLeft) {
    if (leftSideLeft >= gap) {
      left = leftSideLeft;
    } else {
      left = Math.max(gap, Math.min(box.left, maxLeft));
      const belowTop = box.top + box.height + gap;
      top =
        belowTop <= maxTop
          ? belowTop
          : Math.max(gap, box.top - HOVER_EDITOR_PANEL_MIN_HEIGHT_PX - gap);
    }
  }
  return { top, left, maxHeight: window.innerHeight - top - gap };
};

export const DeclarationList = ({ declarations }: DeclarationListProps) => (
  <>
    {declarations.map((declaration) => (
      <div key={declaration.property} className="break-words">
        <span className="text-[#67d4f5]">{declaration.property}</span>
        {": "}
        {isColorValue(declaration.value) && (
          <span
            className="inline-block w-2.5 h-2.5 mr-1 rounded-full align-middle"
            style={{ background: declaration.value, border: PANEL_BORDER }}
          />
        )}
        <span>{declaration.value}</span>;
      </div>
    ))}
  </>
);

export const StylePanel = ({ element, box, transition, isPaused, onSelect }: StylePanelProps) => {
  const appliedStyles = useMemo(() => getAppliedStyles(element), [element]);
  const computedStyle = getComputedStyle(element);
  const fontFamily = computedStyle.fontFamily.split(",")[0].replace(/["']/g, "").trim();
  const pageAttributes = getPageAttributes(element);
  const parentElement = element.parentElement;
  const nextSibling = element.nextElementSibling;
  const firstChild = element.firstElementChild;
  const position = getPanelPosition(box);

  return (
    <div
      className="absolute pointer-events-auto overflow-y-auto rounded-lg bg-[#0a0a0a] text-white shadow-lg text-[12px] leading-[1.7]"
      style={{ ...position, width: HOVER_EDITOR_PANEL_WIDTH_PX, border: PANEL_BORDER, transition }}
    >
      <div className="flex items-start gap-2 px-3 pt-2.5 pb-2 font-mono text-[11px]">
        <div className="flex-1 min-w-0">
          {parentElement && (
            <div className="truncate text-white/50">{describeElement(parentElement)}</div>
          )}
          <div className="truncate pl-2 text-[#8e61e3]">↳ {describeElement(element)}</div>
          {nextSibling && (
            <div className="truncate pl-2 text-white/50">↳ {describeElement(nextSibling)}</div>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            title="Seleccionar el padre"
            disabled={!parentElement || parentElement === document.body}
            onClick={() => parentElement && onSelect(parentElement)}
            className="flex items-center justify-center w-5 h-5 rounded-full hover:bg-white/10 disabled:opacity-30"
            style={{ border: PANEL_BORDER }}
          >
            <Icon name="icon-chevron-right" size={12} className="-rotate-90" />
          </button>
          <button
            type="button"
            title="Seleccionar el primer hijo"
            disabled={!firstChild}
            onClick={() => firstChild && onSelect(firstChild)}
            className="flex items-center justify-center w-5 h-5 rounded-full hover:bg-white/10 disabled:opacity-30"
            style={{ border: PANEL_BORDER }}
          >
            <Icon name="icon-chevron-right" size={12} className="rotate-90" />
          </button>
        </div>
      </div>

      <div className="px-3 pb-2">
        <div className="text-[14px] font-semibold text-[#8e61e3]">
          {element.tagName.toLowerCase()}
        </div>
        <div className="text-white/80">
          {Math.round(box.width)}×{Math.round(box.height)}
        </div>
        <div className="text-white/80">
          {fontFamily} {computedStyle.fontSize}
        </div>
        {pageAttributes.length > 0 && (
          <details className="text-white/80">
            <summary className="cursor-pointer">{pageAttributes.length} atributos HTML</summary>
            <div className="pl-3 font-mono text-[11px] break-words">
              {pageAttributes.map((attribute) => (
                <div key={attribute.name}>
                  <span className="text-[#67d4f5]">{attribute.name}</span>="{attribute.value}"
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

      {appliedStyles.mediaBlocks.map((mediaBlock) => (
        <div
          key={mediaBlock.condition}
          className="mx-3 mb-2 px-2.5 py-2 rounded-md bg-white/5"
          style={{ border: PANEL_BORDER }}
        >
          <div className="font-semibold text-[#fb7185]">{mediaBlock.condition}</div>
          <DeclarationList declarations={mediaBlock.declarations} />
        </div>
      ))}

      <div className="px-3 py-2">
        {appliedStyles.declarations.length > 0 ? (
          <DeclarationList declarations={appliedStyles.declarations} />
        ) : (
          <div className="text-white/50">Sin CSS aplicado</div>
        )}
      </div>
      <div
        className="sticky bottom-0 z-10 px-3 py-1.5 bg-[#0a0a0a] text-[10px] text-white/50"
        style={{ borderTop: PANEL_BORDER }}
      >
        {isPaused ? (
          <span className="text-[#f5a524]">Congelado · Esc o Shift para soltar</span>
        ) : (
          "Click o Espacio fija · ▲▼ o Alt+rueda navega · Shift pausa · Esc suelta"
        )}
      </div>
    </div>
  );
};

import { useMemo } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  HOVER_EDITOR_CARD_DOCK_CLEARANCE_PX,
  HOVER_EDITOR_CARD_WIDTH_PX,
  HOVER_EDITOR_OUTLINE_COLOR,
  HOVER_EDITOR_PANEL_MIN_HEIGHT_PX,
  HOVER_EDITOR_PANEL_WIDTH_PX,
  HOVER_EDITOR_TOOLBAR_GAP_PX,
} from "~web/constants";
import { describeElement } from "~web/utils/describe-element";
import { getAppliedStyles, type StyleDeclaration } from "~web/utils/get-applied-styles";
import { cn } from "~web/utils/helpers";
import { isDefaultDeclaration } from "~web/utils/is-default-declaration";
import { resolveDeclarationValue } from "~web/utils/resolve-declaration-value";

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

interface CardDeclarationListProps {
  declarations: Array<StyleDeclaration>;
  computedStyle: CSSStyleDeclaration;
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

export const getPanelPosition = (box: PanelBox, panelWidth = HOVER_EDITOR_PANEL_WIDTH_PX) => {
  const gap = HOVER_EDITOR_TOOLBAR_GAP_PX;
  const maxLeft = window.innerWidth - panelWidth - gap;
  const maxTop = window.innerHeight - HOVER_EDITOR_PANEL_MIN_HEIGHT_PX - gap;
  const rightSideLeft = box.left + box.width + gap;
  const leftSideLeft = box.left - panelWidth - gap;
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

const toCustomPropertyName = (value: string) => /^var\((--[\w-]+)\)$/.exec(value.trim())?.[1] ?? null;

const CardDeclarationList = ({ declarations, computedStyle }: CardDeclarationListProps) => (
  <>
    {declarations.map((declaration) => {
      const { value, resolvedValue } = resolveDeclarationValue(computedStyle, declaration.property, declaration.value);
      return (
        <div key={declaration.property} className="lens-card-row">
          <span className="lens-card-key">{declaration.property}</span>
          <span className="lens-card-value">
            {isColorValue(resolvedValue ?? value) && (
              <span className="lens-card-swatch" style={{ background: resolvedValue ?? value }} />
            )}
            {value}
            {resolvedValue && <i>{resolvedValue}</i>}
          </span>
        </div>
      );
    })}
  </>
);

export const StylePanel = ({ element, box, transition, isPaused, onSelect }: StylePanelProps) => {
  const appliedStyles = useMemo(() => getAppliedStyles(element), [element]);
  const computedStyle = getComputedStyle(element);
  const fontFamily = computedStyle.fontFamily.split(",")[0].replace(/["']/g, "").trim();
  const lineHeight = computedStyle.lineHeight === "normal" ? "" : ` / ${computedStyle.lineHeight}`;
  const pageAttributes = getPageAttributes(element);
  const parentElement = element.parentElement;
  const firstChild = element.firstElementChild;
  const ownDeclarations = appliedStyles.declarations.filter((declaration) => !isDefaultDeclaration(declaration));
  const hiddenDeclarations = appliedStyles.declarations.filter(isDefaultDeclaration);
  const colorDeclaration = appliedStyles.declarations.find((declaration) => declaration.property === "color");
  const colorName = colorDeclaration ? (toCustomPropertyName(colorDeclaration.value) ?? colorDeclaration.value) : null;
  const panelPosition = getPanelPosition(box, HOVER_EDITOR_CARD_WIDTH_PX);
  // The inspector's own bar sits at the bottom of the screen; the card stops above it so its footer stays readable.
  const position = { ...panelPosition, maxHeight: panelPosition.maxHeight - HOVER_EDITOR_CARD_DOCK_CLEARANCE_PX };

  return (
    <div
      className="lens-dock lens-card absolute pointer-events-auto overflow-y-auto"
      style={{ ...position, width: HOVER_EDITOR_CARD_WIDTH_PX, transition, "--dock-outline": HOVER_EDITOR_OUTLINE_COLOR }}
    >
      <div className="lens-card-nav">
        <div className="lens-card-crumbs">
          {parentElement && <div className="lens-card-crumb-parent">{describeElement(parentElement)}</div>}
          <div className="lens-card-crumb-current">
            <Icon name="icon-chevron-right" size={11} />
            <span>{describeElement(element)}</span>
          </div>
        </div>
        <div className="lens-card-nav-buttons">
          <button
            type="button"
            title="Seleccionar el padre (↑)"
            aria-label="Seleccionar el padre"
            disabled={!parentElement || parentElement === document.body}
            onClick={() => parentElement && onSelect(parentElement)}
          >
            <Icon name="icon-chevron-right" size={13} className="-rotate-90" />
          </button>
          <button
            type="button"
            title="Seleccionar el primer hijo (↓)"
            aria-label="Seleccionar el primer hijo"
            disabled={!firstChild}
            onClick={() => firstChild && onSelect(firstChild)}
          >
            <Icon name="icon-chevron-right" size={13} className="rotate-90" />
          </button>
        </div>
      </div>

      <div className="lens-card-summary">
        <span>
          {fontFamily} {computedStyle.fontSize}
          {lineHeight}
        </span>
        {colorName && (
          <span>
            <span className="lens-card-swatch" style={{ background: computedStyle.color }} />
            {colorName}
          </span>
        )}
      </div>

      {appliedStyles.mediaBlocks.map((mediaBlock) => (
        <div key={mediaBlock.condition} className="lens-card-media">
          <div className="lens-card-media-head">{mediaBlock.condition}</div>
          <CardDeclarationList declarations={mediaBlock.declarations} computedStyle={computedStyle} />
        </div>
      ))}

      <div className="lens-card-list">
        {ownDeclarations.length > 0 ? (
          <CardDeclarationList declarations={ownDeclarations} computedStyle={computedStyle} />
        ) : (
          <div className="lens-card-row is-empty">
            <span className="lens-card-key">Sin CSS propio</span>
            <span className="lens-card-value">hereda del padre</span>
          </div>
        )}
      </div>

      {hiddenDeclarations.length > 0 && (
        <details className="lens-card-more">
          <summary>
            {hiddenDeclarations.length} por defecto ocultas ·{" "}
            {hiddenDeclarations.map((declaration) => declaration.property).join(", ")}
          </summary>
          <div className="lens-card-list">
            <CardDeclarationList declarations={hiddenDeclarations} computedStyle={computedStyle} />
          </div>
        </details>
      )}

      {pageAttributes.length > 0 && (
        <details className="lens-card-more">
          <summary>{pageAttributes.length} atributos HTML</summary>
          <div className="lens-card-list">
            {pageAttributes.map((attribute) => (
              <div key={attribute.name} className="lens-card-row">
                <span className="lens-card-key">{attribute.name}</span>
                <span className="lens-card-value">{attribute.value}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      <div className={cn("lens-card-foot", isPaused && "is-paused")}>
        {isPaused ? (
          <>
            <b>Congelado</b>
            <span>
              <kbd>Esc</kbd> o <kbd>Shift</kbd> para soltar
            </span>
          </>
        ) : ownDeclarations.length === 0 ? (
          <span>
            <kbd>↑</kbd> sube al padre para ver su CSS
          </span>
        ) : (
          <>
            <span>
              <kbd>Clic</kbd> fija
            </span>
            <span>
              <kbd>↑↓</kbd> navega
            </span>
            <span>
              <kbd>Shift</kbd> pausa
            </span>
            <span>
              <kbd>Esc</kbd> suelta
            </span>
          </>
        )}
      </div>
    </div>
  );
};

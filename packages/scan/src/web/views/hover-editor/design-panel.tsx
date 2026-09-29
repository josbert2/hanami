import { useSignal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  COPY_FEEDBACK_DURATION_MS,
  HOVER_EDITOR_PANEL_COLLAPSED_HEIGHT_PX,
  HOVER_EDITOR_PANEL_COLLAPSED_WIDTH_PX,
  HOVER_EDITOR_PANEL_CONTENT_DELAY_MS,
  HOVER_EDITOR_PANEL_OPEN_MS,
  HOVER_EDITOR_PANEL_WIDTH_PX,
  HOVER_EDITOR_WIDGET_EASING,
} from "~web/constants";
import { describeElement } from "~web/utils/describe-element";
import { exportElementHtml } from "~web/utils/export-element-html";
import {
  formatEditsAsCss,
  formatEditsAsPrompt,
  getElementContext,
} from "~web/utils/format-style-edits";
import { getAppliedStyles } from "~web/utils/get-applied-styles";
import { getMediaConditions } from "~web/utils/get-media-conditions";
import { cn } from "~web/utils/helpers";
import { parseTranslate } from "~web/utils/parse-translate";
import { sendEditorChanges } from "~web/utils/send-editor-changes";
import {
  applyStyleEdit,
  duplicateElement,
  forceElementState,
  getInsertedElements,
  getMovedElements,
  getStyleEdits,
  resetStyleEdits,
  signalStyleEditsVersion,
} from "~web/utils/style-edits";
import {
  type EditorTab,
  editorCommands,
  signalEditorTab,
  signalMockupRequestTarget,
  signalSaveComponentTarget,
} from "~web/state";
import { CodeEditor } from "./code-editor";
import { CodeRules } from "./code-rules";
import { getDestinationLabel, readSavedDestination } from "../toolbar/agentation-send-bar";
import { LENGTH_UNITS, SPACING_UNITS, convertLength } from "~web/utils/convert-length";
import { ColorSwatchButton } from "./color-swatch-button";
import { EditableValue } from "./editable-value";
import { BackgroundSection } from "./background-section";
import { BoxShadowSection } from "./box-shadow-section";
import { TextShadowSection } from "./text-shadow-section";
import { TypographySection } from "./typography-section";
import { findBackgroundAncestor, formatCssColor, isTransparentColor } from "~web/utils/read-css-color";
import { SpacingHandle, type SpacingSide } from "./spacing-handle";
import { SpacingPresets } from "./spacing-presets";
import { RadiusSection } from "./radius-section";
import { SizeSection } from "./size-section";
import { StyleTemplateBar } from "./style-template-bar";
import { FilterSliders } from "./filter-sliders";
import {
  DeclarationList,
  PANEL_BORDER,
  type PanelBox,
  getPageAttributes,
  getPanelPosition,
} from "./style-panel";

interface DesignPanelProps {
  element: Element;
  box: PanelBox;
  transition?: string;
  isEmbedded?: boolean;
  onClose: () => void;
}

interface SectionProps {
  title: string;
  children: ComponentChildren;
  isInitiallyOpen?: boolean;
}

interface FieldProps {
  label: ComponentChildren;
  children: ComponentChildren;
}

interface ColorFieldProps {
  value: string;
  onChange: (value: string) => void;
}

interface CycleFieldProps {
  value: string;
  options: Array<string>;
  onChange: (value: string) => void;
}

interface PanelTabOption {
  id: EditorTab;
  label: string;
}

type PositionAxis = "x" | "y";

const PANEL_TABS: Array<PanelTabOption> = [
  { id: "design", label: "Design" },
  { id: "code", label: "Code" },
  { id: "html", label: "HTML" },
  { id: "chat", label: "Chat" },
];

const POSITION_OPTIONS = ["static", "relative", "absolute", "sticky", "fixed"];
const POSITION_OFFSETS = [
  { property: "top", label: "T" },
  { property: "right", label: "R" },
  { property: "bottom", label: "B" },
  { property: "left", label: "L" },
];

const STATE_OPTIONS = [":hover", ":focus", ":active", ":focus-visible", "::before", "::after"];
const BORDER_STYLE_VALUES = ["none", "solid", "dashed", "dotted", "double"];

const PANEL_CORNER_RADIUS = "12px";
const COLLAPSED_CLIP_PATH = `inset(0 calc(100% - ${HOVER_EDITOR_PANEL_COLLAPSED_WIDTH_PX}px) calc(100% - ${HOVER_EDITOR_PANEL_COLLAPSED_HEIGHT_PX}px) 0 round ${PANEL_CORNER_RADIUS})`;
const EXPANDED_CLIP_PATH = `inset(0 0 0 0 round ${PANEL_CORNER_RADIUS})`;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const elementKeys = new WeakMap<Element, number>();
let nextElementKey = 1;

const getElementKey = (element: Element) => {
  const existingKey = elementKeys.get(element);
  if (existingKey) return existingKey;
  const elementKey = nextElementKey++;
  elementKeys.set(element, elementKey);
  return elementKey;
};

const PANEL_DRAG_AREA_SELECTOR = "[data-panel-drag-area]";

// The widget moves itself on any pointerdown that bubbles up to it; only the header should do that.
const keepDragInsidePanel = (event: PointerEvent) => {
  const target = event.target;
  const isDragArea = target instanceof Element && Boolean(target.closest(PANEL_DRAG_AREA_SELECTOR));
  const isHeaderButton = target instanceof Element && Boolean(target.closest("button"));
  if (!isDragArea || isHeaderButton) event.stopPropagation();
};

const SPACING_SIDES: Array<SpacingSide> = ["top", "right", "bottom", "left"];

const TREE_INDENT_PX = 10;
const MAX_TREE_CHILDREN = 20;

const getAncestors = (element: Element) => {
  const ancestors: Array<Element> = [];
  let currentAncestor = element.parentElement;
  while (currentAncestor && currentAncestor !== document.documentElement) {
    ancestors.unshift(currentAncestor);
    currentAncestor = currentAncestor.parentElement;
  }
  return ancestors;
};

const formatNumber = (value: number) => `${Math.round(value * 100) / 100}`;

const Section = ({ title, children, isInitiallyOpen = true }: SectionProps) => {
  const isOpen = useSignal(isInitiallyOpen);
  return (
    <div className="px-4 py-3" style={{ borderTop: PANEL_BORDER }}>
      <button
        type="button"
        onClick={() => {
          isOpen.value = !isOpen.value;
        }}
        className="flex items-center justify-between w-full text-[#999] hover:text-white transition-colors"
      >
        {title}
        <Icon
          name="icon-chevron-right"
          size={14}
          className={cn("transition-transform", isOpen.value && "rotate-90")}
        />
      </button>
      {isOpen.value && <div className="mt-3">{children}</div>}
    </div>
  );
};

const Field = ({ label, children }: FieldProps) => (
  <div className="flex items-center gap-1.5 min-w-0">
    <span className="w-4 shrink-0 text-white/50">{label}</span>
    {children}
  </div>
);

const ColorField = ({ value, onChange }: ColorFieldProps) => (
  <ColorSwatchButton value={value} onChange={onChange} label={formatCssColor(value)} />
);

const InheritedBackground = ({ element }: { element: Element }) => {
  const backgroundAncestor = findBackgroundAncestor(element);
  if (!backgroundAncestor) return null;
  const ancestorStyle = getComputedStyle(backgroundAncestor);
  const ancestorLabel = `${backgroundAncestor.tagName.toLowerCase()}${
    backgroundAncestor.classList[0] ? `.${backgroundAncestor.classList[0]}` : ""
  }`;
  return (
    <button
      type="button"
      title="Seleccionar el elemento que pinta este fondo"
      onClick={() => editorCommands.selectElement(backgroundAncestor)}
      className="flex items-center gap-2 min-w-0 h-7 px-2 rounded bg-[#141414] text-left text-[11px] text-[#aaa] hover:text-white hover:bg-[#1e1e1e]"
      style={{ border: "1px solid #222" }}
    >
      <span
        className="w-3.5 h-3.5 shrink-0 rounded-sm"
        style={{
          background: ancestorStyle.backgroundImage !== "none" ? ancestorStyle.backgroundImage : ancestorStyle.backgroundColor,
          border: "1px solid #333",
        }}
      />
      <span className="min-w-0 truncate">
        Viene de <span className="text-white">{ancestorLabel}</span>
        {ancestorStyle.backgroundImage === "none" && ` · ${formatCssColor(ancestorStyle.backgroundColor)}`}
      </span>
      <span className="ml-auto shrink-0 text-[#8e61e3]">Ir</span>
    </button>
  );
};

const CycleField = ({ value, options, onChange }: CycleFieldProps) => (
  <button
    type="button"
    title="Click para cambiar"
    onClick={() => onChange(options[(options.indexOf(value) + 1) % options.length])}
    className="px-1 rounded font-semibold hover:bg-white/10"
  >
    {value}
  </button>
);

export const DesignPanel = ({
  element,
  box,
  transition,
  isEmbedded = false,
  onClose,
}: DesignPanelProps) => {
  const activeTab = signalEditorTab;
  const refPanel = useRef<HTMLDivElement>(null);
  const refContent = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isEmbedded || prefersReducedMotion()) return;
    refPanel.current?.animate(
      [{ clipPath: COLLAPSED_CLIP_PATH }, { clipPath: EXPANDED_CLIP_PATH }],
      {
        duration: HOVER_EDITOR_PANEL_OPEN_MS,
        easing: HOVER_EDITOR_WIDGET_EASING,
      },
    );
    refContent.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: HOVER_EDITOR_PANEL_CONTENT_DELAY_MS,
      delay: HOVER_EDITOR_PANEL_CONTENT_DELAY_MS,
      easing: HOVER_EDITOR_WIDGET_EASING,
      fill: "backwards",
    });
  }, []);

  const closeWithMotion = () => {
    const panel = refPanel.current;
    if (!panel || isEmbedded || prefersReducedMotion()) {
      onClose();
      return;
    }
    refContent.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: HOVER_EDITOR_PANEL_CONTENT_DELAY_MS / 2,
      fill: "forwards",
    });
    panel
      .animate([{ clipPath: EXPANDED_CLIP_PATH }, { clipPath: COLLAPSED_CLIP_PATH }], {
        duration: HOVER_EDITOR_PANEL_OPEN_MS,
        easing: HOVER_EDITOR_WIDGET_EASING,
        fill: "forwards",
      })
      .finished.then(onClose, onClose);
  };
  const copyFeedback = useSignal<string | null>(null);
  const selectedMedia = useSignal<string | null>(null);
  const selectedState = useSignal<string | null>(null);
  const chatInstruction = useSignal("");
  const isSendingChanges = useSignal(false);
  const editsVersion = signalStyleEditsVersion.value;
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const appliedStyles = useMemo(() => getAppliedStyles(element), [element, editsVersion]);
  const mediaConditions = useMemo(() => getMediaConditions(), []);
  const styleEdits = getStyleEdits();
  const insertedElements = getInsertedElements();
  const movedElements = getMovedElements();
  const changeCount = styleEdits.length + insertedElements.length + movedElements.length;
  const computedStyle = getComputedStyle(element);
  const editableElement = element instanceof HTMLElement ? element : null;
  const fontFamily = computedStyle.fontFamily.split(",")[0].replace(/["']/g, "").trim();
  const position = getPanelPosition(box);
  const scope = { media: selectedMedia.value, state: selectedState.value };
  const isSelectedMediaActive = selectedMedia.value
    ? window.matchMedia(selectedMedia.value).matches
    : true;

  useEffect(() => {
    if (!editableElement) return;
    return () => forceElementState(editableElement, null);
  }, [editableElement]);

  // Tokens like var(--text-xs) don't fit the fields and can't be dragged; show what they resolve to.
  const readDeclared = (property: string) => {
    const declaredValue = appliedStyles.longhands.get(property);
    return declaredValue && !declaredValue.includes("var(")
      ? declaredValue
      : computedStyle.getPropertyValue(property);
  };
  const readDeclaredOrAuto = (property: string) => {
    const declaredValue = appliedStyles.longhands.get(property);
    if (!declaredValue) return "auto";
    return declaredValue.includes("var(") ? computedStyle.getPropertyValue(property) : declaredValue;
  };
  const readComputedNumber = (property: string) =>
    Number.parseFloat(computedStyle.getPropertyValue(property)) || 0;

  const refPreviewOriginals = useRef(new Map<string, { value: string; priority: string }>());
  // Hover previews write straight to the inline style and put the original back; only a click becomes an edit.
  const previewProperty = (property: string) => (value: string | null) => {
    if (!editableElement) return;
    const previewOriginals = refPreviewOriginals.current;
    if (value === null) {
      const original = previewOriginals.get(property);
      if (!original) return;
      editableElement.style.setProperty(property, original.value, original.priority);
      if (!original.value) editableElement.style.removeProperty(property);
      previewOriginals.delete(property);
      return;
    }
    if (!previewOriginals.has(property)) {
      previewOriginals.set(property, {
        value: editableElement.style.getPropertyValue(property),
        priority: editableElement.style.getPropertyPriority(property),
      });
    }
    editableElement.style.setProperty(property, value, "important");
  };

  const editProperty = (property: string) => (value: string) => {
    if (editableElement) applyStyleEdit(editableElement, property, value, scope);
  };

  const editPosition = (axis: PositionAxis) => (value: string) => {
    const targetPosition = Number.parseFloat(value);
    if (!editableElement || Number.isNaN(targetPosition)) return;
    const currentTranslate = parseTranslate(editableElement.style.translate);
    const delta = targetPosition - (axis === "x" ? box.left : box.top);
    const nextTranslate =
      axis === "x"
        ? `${currentTranslate.x + delta}px ${currentTranslate.y}px`
        : `${currentTranslate.x}px ${currentTranslate.y + delta}px`;
    applyStyleEdit(editableElement, "translate", nextTranslate);
  };

  const selectState = (state: string | null) => {
    selectedState.value = state;
    if (editableElement) forceElementState(editableElement, state);
  };

  const showFeedback = (feedback: string) => {
    copyFeedback.value = feedback;
    setTimeout(() => {
      copyFeedback.value = null;
    }, COPY_FEEDBACK_DURATION_MS * 2);
  };

  const copyToClipboard = (text: string, feedback: string) => {
    navigator.clipboard.writeText(text).then(
      () => showFeedback(feedback),
      () => showFeedback("No se pudo copiar"),
    );
  };

  const buildChatPrompt = () => {
    const { selector, componentName } = getElementContext(element);
    const currentCss = appliedStyles.declarations
      .map((declaration) => `  ${declaration.property}: ${declaration.value};`)
      .join("\n");
    const pendingEdits = styleEdits.length
      ? `\n\nCambios que ya probé en el navegador:\n${formatEditsAsCss(styleEdits)}`
      : "";
    const componentLine = componentName ? ` que renderiza el componente <${componentName}>` : "";
    return `${chatInstruction.value.trim()}\n\nElemento: \`${selector}\`${componentLine}.\nCSS actual:\n\`\`\`css\n${selector} {\n${currentCss}\n}\n\`\`\`${pendingEdits}`;
  };

  const sendChangesToAgent = () => {
    isSendingChanges.value = true;
    sendEditorChanges(element, readSavedDestination(), chatInstruction.value)
      .then(
        () => showFeedback(`Enviado a ${getDestinationLabel(readSavedDestination())}`),
        () => showFeedback("No se pudo conectar con Agentation"),
      )
      .finally(() => {
        isSendingChanges.value = false;
      });
  };

  const convertUnit = (property: string) => (unit: string) =>
    editableElement ? convertLength(editableElement, property, unit) : "";

  const renderSpacingHandles = (kind: "margin" | "padding") =>
    editableElement
      ? SPACING_SIDES.map((side) => (
          <SpacingHandle
            key={`${kind}-${side}`}
            element={editableElement}
            property={`${kind}-${side}`}
            side={side}
            kind={kind}
            declaredValue={readDeclared(`${kind}-${side}`)}
            onChange={editProperty(`${kind}-${side}`)}
          />
        ))
      : null;

  const renderLength = (property: string, readValue = readDeclared) => (
    <EditableValue
      value={readValue(property)}
      onChange={editProperty(property)}
      fallbackNumber={readComputedNumber(property)}
      units={property.startsWith("padding") ? SPACING_UNITS : LENGTH_UNITS}
      onUnitChange={convertUnit(property)}
    />
  );

  return (
    <div
      ref={refPanel}
      onPointerDown={keepDragInsidePanel}
      className={cn(
        "hover-editor-panel pointer-events-auto overflow-y-auto text-white text-[12px]",
        isEmbedded
          ? "relative flex-1 w-full h-full bg-[#0a0a0a]"
          : "absolute rounded bg-[#0a0a0a] shadow-lg font-mono",
      )}
      style={
        isEmbedded
          ? undefined
          : { ...position, width: HOVER_EDITOR_PANEL_WIDTH_PX, border: PANEL_BORDER, transition }
      }
    >
      <div ref={refContent}>
        <div data-panel-drag-area="" className="flex items-start gap-2 px-4 pt-3 cursor-move">
          <div className="flex-1 min-w-0">
            <div className="truncate text-[14px] font-semibold text-white">
              {describeElement(element)}
            </div>
            <div className="flex items-center gap-1.5 text-white/80">
              <Icon name="icon-ruler" size={12} />
              {formatNumber(box.width)}×{formatNumber(box.height)}
            </div>
            <div className="flex items-center gap-1.5 text-white/80">
              <Icon name="icon-type" size={12} />
              <span className="underline">
                {fontFamily} {computedStyle.fontSize}
              </span>
            </div>
          </div>
          <button
            type="button"
            title="Duplicar"
            onClick={() => editableElement && duplicateElement(editableElement)}
            className="flex items-center justify-center w-6 h-6 rounded-md hover:bg-white/10"
          >
            <Icon name="icon-duplicate" size={14} />
          </button>
          <button
            type="button"
            title="Pedir mockup a Claude"
            onClick={() => {
              signalMockupRequestTarget.value = element;
            }}
            className="flex items-center justify-center w-6 h-6 rounded-md hover:bg-white/10"
          >
            <Icon name="icon-images" size={14} />
          </button>
          <button
            type="button"
            title="Guardar en la galería de componentes"
            onClick={() => {
              signalSaveComponentTarget.value = element;
            }}
            className="flex items-center gap-1 h-6 px-1.5 rounded-md text-[11px] text-[#cdb8ff] bg-[#8e61e3]/15 hover:bg-[#8e61e3]/30"
          >
            <Icon name="icon-layers" size={13} />
            Guardar
          </button>
          <button
            type="button"
            title="Exportar a HTML"
            onClick={() => exportElementHtml(element)}
            className="flex items-center justify-center w-6 h-6 rounded-md hover:bg-white/10"
          >
            <Icon name="icon-external-link" size={14} />
          </button>
          <button
            type="button"
            title="Eliminar (se puede restablecer)"
            onClick={() => {
              if (!editableElement) return;
              applyStyleEdit(editableElement, "display", "none");
              closeWithMotion();
            }}
            className="flex items-center justify-center w-6 h-6 rounded-md hover:bg-white/10"
          >
            <Icon name="icon-trash" size={14} />
          </button>
          <button
            type="button"
            title="Cerrar"
            onClick={closeWithMotion}
            className="flex items-center justify-center w-6 h-6 rounded-md hover:bg-white/10"
          >
            <Icon name="icon-close" size={14} />
          </button>
        </div>

        <div className="flex gap-5 px-4 mt-3 text-[13px]">
          {PANEL_TABS.map((panelTab) => (
            <button
              key={panelTab.id}
              type="button"
              onClick={() => {
                activeTab.value = panelTab.id;
              }}
              className={cn(
                "flex items-center gap-1.5 pb-2 transition-colors",
                activeTab.value === panelTab.id
                  ? "text-white"
                  : "text-white/50 hover:text-white/80",
              )}
              style={{
                borderBottom: `2px solid ${activeTab.value === panelTab.id ? "#8e61e3" : "transparent"}`,
              }}
            >
              {panelTab.label}
              {panelTab.id === "chat" && (
                <span className="px-1 rounded-sm bg-[#8e61e3]/20 text-[9px] font-medium leading-4 text-[#b8a2f0]">
                  NEW
                </span>
              )}
            </button>
          ))}
        </div>

        {activeTab.value === "design" && (
          <div style={{ borderTop: PANEL_BORDER }}>
            <StyleTemplateBar element={element} />
            <div className="flex flex-col px-4 pt-1 pb-3">
              <label
                className="relative flex items-center justify-between px-1 py-3 cursor-pointer hover:bg-[#141414] transition-colors"
                style={{
                  borderBottom: "1px solid #1a1a1a",
                }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-white/70">
                    <Icon name="icon-devices" size={14} />
                    Media:
                    {!isSelectedMediaActive && (
                      <span className="text-[10px] text-white/50">(no aplica al ancho actual)</span>
                    )}
                  </div>
                  <div className="mt-1 truncate text-[13px] text-white">
                    {selectedMedia.value ?? "Auto - None"}
                  </div>
                </div>
                <Icon name="icon-chevron-right" size={14} className="rotate-90 text-white/70" />
                <select
                  value={selectedMedia.value ?? ""}
                  onChange={(event) => {
                    selectedMedia.value = event.currentTarget.value || null;
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                >
                  <option value="">Auto - None</option>
                  {mediaConditions.map((mediaCondition) => (
                    <option key={mediaCondition} value={mediaCondition}>
                      {mediaCondition}
                    </option>
                  ))}
                </select>
              </label>
              <label
                className="relative flex items-center justify-between px-1 py-3 cursor-pointer hover:bg-[#141414] transition-colors"
                style={{
                  borderBottom: "1px solid #1a1a1a",
                }}
              >
                <div className="flex items-center gap-2">
                  <Icon name="icon-target" size={14} className="text-white/70" />
                  State or pseudo
                  <span className="text-[13px] text-[#8e61e3]">
                    {selectedState.value ?? "None"}
                  </span>
                </div>
                <Icon name="icon-chevron-right" size={14} className="rotate-90 text-white/70" />
                <select
                  value={selectedState.value ?? ""}
                  onChange={(event) => selectState(event.currentTarget.value || null)}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                >
                  <option value="">None</option>
                  {STATE_OPTIONS.map((stateOption) => (
                    <option key={stateOption} value={stateOption}>
                      {stateOption}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-x-2 gap-y-4 px-4 pt-1 pb-4">
              <Field label="X">
                <EditableValue value={`${formatNumber(box.left)}px`} onChange={editPosition("x")} />
              </Field>
              <Field label="Y">
                <EditableValue value={`${formatNumber(box.top)}px`} onChange={editPosition("y")} />
              </Field>
              <Field label="∠">
                <EditableValue
                  value={computedStyle.rotate === "none" ? "0deg" : computedStyle.rotate}
                  onChange={editProperty("rotate")}
                  defaultUnit="deg"
                />
              </Field>
              <Field label="W">{renderLength("width", readDeclaredOrAuto)}</Field>
              <Field label="H">{renderLength("height", readDeclaredOrAuto)}</Field>
              <Field label="◜">
                <EditableValue
                  value={readDeclared("border-top-left-radius")}
                  onChange={editProperty("border-radius")}
                  units={SPACING_UNITS}
                  onUnitChange={convertUnit("border-top-left-radius")}
                  min={0}
                />
              </Field>
            </div>

            <Section title="Positioning">
              <div
                role="radiogroup"
                aria-label="position"
                className="flex gap-0.5 p-0.5 rounded bg-[#141414]"
                style={{ border: PANEL_BORDER }}
              >
                {POSITION_OPTIONS.map((positionOption) => {
                  const isSelected = computedStyle.position === positionOption;
                  return (
                    <button
                      key={positionOption}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => editProperty("position")(positionOption)}
                      className={cn(
                        "flex-auto h-7 px-1.5 rounded-[3px] text-[11px] transition-colors",
                        isSelected
                          ? "bg-[#8e61e3] text-white"
                          : "text-[#999] hover:text-white hover:bg-[#1e1e1e]",
                      )}
                    >
                      {positionOption}
                    </button>
                  );
                })}
              </div>
              {computedStyle.position !== "static" && (
                <div className="grid grid-cols-4 gap-x-2 gap-y-3 pt-3">
                  {POSITION_OFFSETS.map((positionOffset) => (
                    <Field key={positionOffset.property} label={positionOffset.label}>
                      {renderLength(positionOffset.property, readDeclaredOrAuto)}
                    </Field>
                  ))}
                  <Field label="Z">
                    <EditableValue
                      value={computedStyle.zIndex}
                      onChange={editProperty("z-index")}
                      defaultUnit=""
                    />
                  </Field>
                </div>
              )}
            </Section>

            <Section title="Spacing">
              <div
                className="relative px-3 py-3 rounded-lg text-center"
                style={{ border: PANEL_BORDER }}
              >
                <div className="absolute left-2 top-1 text-[10px] italic text-white/60">Margin</div>
                {renderSpacingHandles("margin")}
                <div className="py-1">{renderLength("margin-top")}</div>
                <div className="flex items-center gap-2">
                  <div className="w-14">{renderLength("margin-left")}</div>
                  <div
                    className="relative flex-1 px-2 py-1 rounded bg-[#141414]"
                    style={{ border: "1px solid #222" }}
                  >
                    {renderSpacingHandles("padding")}
                    <div className="py-1">{renderLength("padding-top")}</div>
                    <div className="flex items-center justify-between">
                      {renderLength("padding-left")}
                      <span className="text-[10px] italic text-white/60">Padding</span>
                      {renderLength("padding-right")}
                    </div>
                    <div className="py-1">{renderLength("padding-bottom")}</div>
                  </div>
                  <div className="w-14">{renderLength("margin-right")}</div>
                </div>
                <div className="py-1">{renderLength("margin-bottom")}</div>
              </div>
              <SpacingPresets editProperty={editProperty} />
            </Section>

            <Section title="Size">
              <SizeSection
                readDeclared={readDeclared}
                readComputedNumber={readComputedNumber}
                editProperty={editProperty}
                previewProperty={previewProperty}
              />
            </Section>

            <Section title="Radius">
              <RadiusSection computedStyle={computedStyle} editProperty={editProperty} />
            </Section>

            <Section title="Typography">
              <TypographySection
                computedStyle={computedStyle}
                readDeclared={readDeclared}
                readComputedNumber={readComputedNumber}
                editProperty={editProperty}
                convertUnit={convertUnit}
                previewProperty={previewProperty}
              />
            </Section>

            <Section title="Text shadow" isInitiallyOpen={false}>
              <TextShadowSection
                key={getElementKey(element)}
                textShadow={computedStyle.textShadow}
                onChange={editProperty("text-shadow")}
              />
            </Section>

            <Section title="Background" isInitiallyOpen={false}>
              <div className="flex flex-col gap-2">
                <Field label="●">
                  <ColorField
                    value={computedStyle.backgroundColor}
                    onChange={editProperty("background-color")}
                  />
                </Field>
                {isTransparentColor(computedStyle.backgroundColor) &&
                  computedStyle.backgroundImage === "none" && <InheritedBackground element={element} />}
                <Field label="α">
                  <EditableValue
                    value={computedStyle.opacity}
                    onChange={editProperty("opacity")}
                    defaultUnit=""
                    step={0.05}
                    min={0}
                    max={1}
                  />
                </Field>
              </div>
              <div className="pt-3">
                <BackgroundSection
                  key={getElementKey(element)}
                  backgroundImage={computedStyle.backgroundImage}
                  backgroundBlendMode={computedStyle.backgroundBlendMode}
                  onImageChange={editProperty("background-image")}
                  onBlendModeChange={editProperty("background-blend-mode")}
                  onColorChange={editProperty("background-color")}
                />
              </div>
            </Section>

            <Section title="Border" isInitiallyOpen={false}>
              <div className="grid grid-cols-2 gap-x-2 gap-y-2">
                <Field label="W">
                  <EditableValue
                    value={computedStyle.borderTopWidth}
                    onChange={editProperty("border-width")}
                    min={0}
                  />
                </Field>
                <Field label="S">
                  <CycleField
                    value={computedStyle.borderTopStyle}
                    options={BORDER_STYLE_VALUES}
                    onChange={editProperty("border-style")}
                  />
                </Field>
                <Field label="●">
                  <ColorField
                    value={computedStyle.borderTopColor}
                    onChange={editProperty("border-color")}
                  />
                </Field>
                <Field label="◜">
                  <EditableValue
                    value={readDeclared("border-top-left-radius")}
                    onChange={editProperty("border-radius")}
                    units={SPACING_UNITS}
                    onUnitChange={convertUnit("border-top-left-radius")}
                    min={0}
                  />
                </Field>
              </div>
            </Section>

            <Section title="Box shadow" isInitiallyOpen={false}>
              <BoxShadowSection
                key={getElementKey(element)}
                boxShadow={computedStyle.boxShadow}
                onChange={editProperty("box-shadow")}
              />
            </Section>

            <Section title="Filters" isInitiallyOpen={false}>
              <FilterSliders filter={computedStyle.filter} onChange={editProperty("filter")} />
            </Section>
          </div>
        )}

        {activeTab.value === "code" && (
          <div className="px-4 py-3" style={{ borderTop: PANEL_BORDER }}>
            {editableElement && (
              <CodeEditor
                key={getElementKey(element)}
                element={editableElement}
                appliedStyles={appliedStyles}
              />
            )}
            <details className="mt-4 group">
              <summary className="flex items-center gap-1.5 cursor-pointer list-none text-[#999] hover:text-white">
                <Icon
                  name="icon-chevron-right"
                  size={11}
                  className="transition-transform group-open:rotate-90"
                />
                Reglas de origen
              </summary>
              <div className="mt-3">
                <CodeRules matchedRules={appliedStyles.matchedRules} />
              </div>
            </details>
          </div>
        )}

        {activeTab.value === "html" && (
          <div className="px-4 py-3 font-mono leading-[1.7]" style={{ borderTop: PANEL_BORDER }}>
            <div className="mb-1 text-[#999]">Estructura</div>
            {getAncestors(element).map((ancestor, depth) => (
              <button
                key={`ancestor-${depth}`}
                type="button"
                onClick={() => editorCommands.selectElement(ancestor)}
                className="block w-full truncate text-left text-white/50 hover:text-white"
                style={{ paddingLeft: depth * TREE_INDENT_PX }}
              >
                {describeElement(ancestor)}
              </button>
            ))}
            <div
              className="truncate font-semibold text-[#8e61e3]"
              style={{ paddingLeft: getAncestors(element).length * TREE_INDENT_PX }}
            >
              ↳ {describeElement(element)}
            </div>
            {Array.from(element.children)
              .slice(0, MAX_TREE_CHILDREN)
              .map((child, childIndex) => (
                <button
                  key={`child-${childIndex}`}
                  type="button"
                  onClick={() => editorCommands.selectElement(child)}
                  className="block w-full truncate text-left text-white/70 hover:text-white"
                  style={{ paddingLeft: (getAncestors(element).length + 1) * TREE_INDENT_PX }}
                >
                  {describeElement(child)}
                </button>
              ))}
            <div className="mt-3 text-[#999]">Atributos</div>
          </div>
        )}
        {activeTab.value === "html" && (
          <div className="px-4 pb-3 font-mono leading-[1.7] break-words">
            {getPageAttributes(element).map((attribute) => (
              <div key={attribute.name}>
                <span className="text-[#67d4f5]">{attribute.name}</span>="{attribute.value}"
              </div>
            ))}
          </div>
        )}

        {activeTab.value === "chat" && (
          <div className="flex flex-col gap-2 px-4 py-3" style={{ borderTop: PANEL_BORDER }}>
            <textarea
              value={chatInstruction.value}
              onInput={(event) => {
                chatInstruction.value = event.currentTarget.value;
              }}
              onKeyDown={(event) => event.stopPropagation()}
              placeholder="Describe el cambio, por ejemplo: hazlo más compacto y con el texto a la izquierda"
              rows={4}
              className="w-full px-2.5 py-2 rounded bg-[#141414] text-white outline-none resize-none placeholder:text-white/40"
              style={{ border: PANEL_BORDER }}
            />
            <button
              type="button"
              disabled={!chatInstruction.value.trim()}
              onClick={() => copyToClipboard(buildChatPrompt(), "Prompt copiado")}
              className="h-9 rounded bg-[#1e1e1e] hover:bg-[#262626] transition-colors disabled:opacity-40"
            >
              Copiar prompt con el contexto del elemento
            </button>
            <div className="text-white/50">
              Incluye el selector, el componente de React, el CSS actual y los cambios que probaste.
            </div>
          </div>
        )}

        {(changeCount > 0 || copyFeedback.value) && (
          <div
            className="sticky bottom-0 px-4 py-3 bg-[#0a0a0a]"
            style={{ borderTop: PANEL_BORDER }}
          >
            <div className="mb-2 font-semibold">
              {changeCount} {changeCount === 1 ? "cambio" : "cambios"}
              {copyFeedback.value && (
                <span className="ml-2 font-normal text-[#8e61e3]">{copyFeedback.value}</span>
              )}
            </div>
            {changeCount > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => copyToClipboard(formatEditsAsCss(styleEdits), "CSS copiado")}
                  className="px-2.5 h-8 rounded bg-[#1e1e1e] hover:bg-[#262626] transition-colors"
                >
                  Copiar CSS
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(
                      formatEditsAsPrompt(styleEdits, insertedElements, movedElements),
                      "Prompt copiado",
                    )
                  }
                  className="px-2.5 h-8 rounded bg-[#1e1e1e] hover:bg-[#262626] transition-colors"
                >
                  Copiar para IA
                </button>
                <button
                  type="button"
                  disabled={isSendingChanges.value || styleEdits.length === 0}
                  onClick={sendChangesToAgent}
                  className="flex items-center gap-1.5 px-2.5 h-8 rounded bg-[#8e61e3] text-white hover:bg-[#7c4fd6] transition-colors disabled:opacity-40"
                >
                  <Icon name="icon-send" size={12} />
                  Enviar a {getDestinationLabel(readSavedDestination())}
                </button>
                <button
                  type="button"
                  onClick={resetStyleEdits}
                  className="px-2.5 h-8 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e] transition-colors"
                >
                  Restablecer
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// Lens' CSS Pro panel (packages/scan hover-editor) for an element that lives in the emulated page: the same sections,
// fed with snapshots from css-pro/page.ts and sending every edit back over the lab socket.
import { useSignal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { render } from "preact";
import { Icon } from "~web/components/icon";
import { SvgSprite } from "~web/components/svg-sprite";
import { LENGTH_UNITS, SPACING_UNITS } from "~web/utils/convert-length";
import { cn } from "~web/utils/helpers";
import { parseTranslate } from "~web/utils/parse-translate";
import { formatCssColor, isTransparentColor } from "~web/utils/read-css-color";
import { BackgroundSection } from "~web/views/hover-editor/background-section";
import { BoxShadowSection } from "~web/views/hover-editor/box-shadow-section";
import { CodeRules } from "~web/views/hover-editor/code-rules";
import { ColorSwatchButton } from "~web/views/hover-editor/color-swatch-button";
import { EditableValue } from "~web/views/hover-editor/editable-value";
import { FilterSliders } from "~web/views/hover-editor/filter-sliders";
import { RadiusSection } from "~web/views/hover-editor/radius-section";
import { SizeSection } from "~web/views/hover-editor/size-section";
import { SpacingPresets } from "~web/views/hover-editor/spacing-presets";
import { DeclarationList, PANEL_BORDER } from "~web/views/hover-editor/style-panel";
import { TextShadowSection } from "~web/views/hover-editor/text-shadow-section";
import { TypographySection } from "~web/views/hover-editor/typography-section";
import lensStyles from "../../scan/src/web/assets/css/styles.css";
import type { CssProPanelProps } from "./types";

interface SectionProps {
  title: string;
  children: ComponentChildren;
  isInitiallyOpen?: boolean;
}

interface FieldProps {
  label: ComponentChildren;
  children: ComponentChildren;
}

type PanelTab = "design" | "code";
type PositionAxis = "x" | "y";

const PANEL_TABS: Array<{ id: PanelTab; label: string }> = [
  { id: "design", label: "Design" },
  { id: "code", label: "Code" },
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
const VERTICAL_PERCENT_PROPERTIES = new Set(["height", "min-height", "max-height", "top", "bottom"]);

const formatNumber = (value: number) => `${Math.round(value * 100) / 100}`;

const toKebabCase = (propertyName: string) => propertyName.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

// The sections read a CSSStyleDeclaration; a snapshot of one answers both computedStyle.fontSize and getPropertyValue.
const createComputedStyle = (computed: Record<string, string>) =>
  new Proxy(
    {},
    {
      get: (_target, key) => {
        if (key === "getPropertyValue") return (property: string) => computed[property] ?? "";
        return typeof key === "string" ? (computed[toKebabCase(key)] ?? "") : undefined;
      },
    },
  ) as CSSStyleDeclaration;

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
        <Icon name="icon-chevron-right" size={14} className={cn("transition-transform", isOpen.value && "rotate-90")} />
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

const CssProPanel = (props: CssProPanelProps) => {
  const { snapshot } = props;
  const activeTab = useSignal<PanelTab>("design");
  const selectedMedia = useSignal<string | null>(null);
  const selectedState = useSignal<string | null>(null);
  const computedStyle = createComputedStyle(snapshot.computed);
  const scope = { media: selectedMedia.value, state: selectedState.value };
  const isSelectedMediaActive = !selectedMedia.value || snapshot.activeMediaConditions.includes(selectedMedia.value);

  // Tokens like var(--text-xs) don't fit the fields and can't be dragged; show what they resolve to.
  const readDeclared = (property: string) => {
    const declaredValue = snapshot.longhands[property];
    return declaredValue && !declaredValue.includes("var(") ? declaredValue : computedStyle.getPropertyValue(property);
  };
  const readDeclaredOrAuto = (property: string) => {
    const declaredValue = snapshot.longhands[property];
    if (!declaredValue) return "auto";
    return declaredValue.includes("var(") ? computedStyle.getPropertyValue(property) : declaredValue;
  };
  const readComputedNumber = (property: string) => Number.parseFloat(computedStyle.getPropertyValue(property)) || 0;

  const editProperty = (property: string) => (value: string) => props.onEdit(property, value, scope);
  const previewProperty = (property: string) => (value: string | null) => props.onPreview(property, value);

  // Same math as convertLength in Lens, with the sizes the page measured for this element.
  const convertUnit = (property: string) => (unit: string) => {
    if (unit === "auto") return "auto";
    const pixels = readComputedNumber(property);
    if (unit === "calc") return `calc(${formatNumber(pixels)}px)`;
    const context = snapshot.lengthContext;
    const unitSizes: Record<string, number> = {
      "%":
        property === "font-size"
          ? context.parentFontSize / 100
          : (VERTICAL_PERCENT_PROPERTIES.has(property) ? context.parentHeight : context.parentWidth) / 100,
      em: property === "font-size" ? context.parentFontSize : context.fontSize,
      rem: context.rootFontSize,
      vw: context.viewportWidth / 100,
      vh: context.viewportHeight / 100,
    };
    const unitSize = unitSizes[unit] ?? 1;
    return `${formatNumber(unitSize ? pixels / unitSize : 0)}${unit}`;
  };

  const editPosition = (axis: PositionAxis) => (value: string) => {
    const targetPosition = Number.parseFloat(value);
    if (Number.isNaN(targetPosition)) return;
    const currentTranslate = parseTranslate(computedStyle.translate === "none" ? "" : computedStyle.translate);
    const delta = targetPosition - (axis === "x" ? snapshot.box.left : snapshot.box.top);
    props.onEdit(
      "translate",
      axis === "x"
        ? `${currentTranslate.x + delta}px ${currentTranslate.y}px`
        : `${currentTranslate.x}px ${currentTranslate.y + delta}px`,
      { media: null, state: null },
    );
  };

  const selectState = (state: string | null) => {
    selectedState.value = state;
    props.onSetState(state);
  };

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
    <div className="css-pro text-white text-[12px] font-mono">
      <div className="flex gap-5 px-4 pt-3 text-[13px]">
        {PANEL_TABS.map((panelTab) => (
          <button
            key={panelTab.id}
            type="button"
            onClick={() => {
              activeTab.value = panelTab.id;
            }}
            className={cn(
              "flex items-center gap-1.5 pb-2 transition-colors",
              activeTab.value === panelTab.id ? "text-white" : "text-white/50 hover:text-white/80",
            )}
            style={{ borderBottom: `2px solid ${activeTab.value === panelTab.id ? "#8e61e3" : "transparent"}` }}
          >
            {panelTab.label}
          </button>
        ))}
      </div>

      {activeTab.value === "design" && (
        <div style={{ borderTop: PANEL_BORDER }}>
          <div className="flex flex-col px-4 pt-1 pb-3">
            <label
              className="relative flex items-center justify-between px-1 py-3 cursor-pointer hover:bg-[#141414] transition-colors"
              style={{ borderBottom: "1px solid #1a1a1a" }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-white/70">
                  <Icon name="icon-devices" size={14} />
                  Media:
                  {!isSelectedMediaActive && <span className="text-[10px] text-white/50">(no aplica al ancho actual)</span>}
                </div>
                <div className="mt-1 truncate text-[13px] text-white">{selectedMedia.value ?? "Auto - None"}</div>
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
                {snapshot.mediaConditions.map((mediaCondition) => (
                  <option key={mediaCondition} value={mediaCondition}>
                    {mediaCondition}
                  </option>
                ))}
              </select>
            </label>
            <label
              className="relative flex items-center justify-between px-1 py-3 cursor-pointer hover:bg-[#141414] transition-colors"
              style={{ borderBottom: "1px solid #1a1a1a" }}
            >
              <div className="flex items-center gap-2">
                <Icon name="icon-target" size={14} className="text-white/70" />
                State or pseudo
                <span className="text-[13px] text-[#8e61e3]">{selectedState.value ?? "None"}</span>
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
              <EditableValue value={`${formatNumber(snapshot.box.left)}px`} onChange={editPosition("x")} />
            </Field>
            <Field label="Y">
              <EditableValue value={`${formatNumber(snapshot.box.top)}px`} onChange={editPosition("y")} />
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
            <div role="radiogroup" aria-label="position" className="flex gap-0.5 p-0.5 rounded bg-[#141414]" style={{ border: PANEL_BORDER }}>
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
                      isSelected ? "bg-[#8e61e3] text-white" : "text-[#999] hover:text-white hover:bg-[#1e1e1e]",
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
                  <EditableValue value={computedStyle.zIndex} onChange={editProperty("z-index")} defaultUnit="" />
                </Field>
              </div>
            )}
          </Section>

          <Section title="Spacing">
            <div className="relative px-3 py-3 rounded-lg text-center" style={{ border: PANEL_BORDER }}>
              <div className="absolute left-2 top-1 text-[10px] italic text-white/60">Margin</div>
              <div className="py-1">{renderLength("margin-top")}</div>
              <div className="flex items-center gap-2">
                <div className="w-14">{renderLength("margin-left")}</div>
                <div className="relative flex-1 px-2 py-1 rounded bg-[#141414]" style={{ border: "1px solid #222" }}>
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
            <TextShadowSection key={snapshot.nodeId} textShadow={computedStyle.textShadow} onChange={editProperty("text-shadow")} />
          </Section>

          <Section title="Background" isInitiallyOpen={false}>
            <div className="flex flex-col gap-2">
              <Field label="●">
                <ColorSwatchButton
                  value={computedStyle.backgroundColor}
                  onChange={editProperty("background-color")}
                  label={formatCssColor(computedStyle.backgroundColor)}
                />
              </Field>
              {isTransparentColor(computedStyle.backgroundColor) &&
                computedStyle.backgroundImage === "none" &&
                snapshot.inheritedBackground && (
                  <button
                    type="button"
                    title="Seleccionar el elemento que pinta este fondo"
                    onClick={() => {
                      const ancestorNodeId = snapshot.inheritedBackground?.nodeId;
                      if (ancestorNodeId) props.onSelectNode(ancestorNodeId);
                    }}
                    className="flex items-center gap-2 min-w-0 h-7 px-2 rounded bg-[#141414] text-left text-[11px] text-[#aaa] hover:text-white hover:bg-[#1e1e1e]"
                    style={{ border: "1px solid #222" }}
                  >
                    <span
                      className="w-3.5 h-3.5 shrink-0 rounded-sm"
                      style={{
                        background:
                          snapshot.inheritedBackground.backgroundImage !== "none"
                            ? snapshot.inheritedBackground.backgroundImage
                            : snapshot.inheritedBackground.backgroundColor,
                        border: "1px solid #333",
                      }}
                    />
                    <span className="min-w-0 truncate">
                      Viene de <span className="text-white">{snapshot.inheritedBackground.label}</span>
                      {snapshot.inheritedBackground.backgroundImage === "none" &&
                        ` · ${formatCssColor(snapshot.inheritedBackground.backgroundColor)}`}
                    </span>
                    <span className="ml-auto shrink-0 text-[#8e61e3]">Ir</span>
                  </button>
                )}
              <Field label="α">
                <EditableValue value={computedStyle.opacity} onChange={editProperty("opacity")} defaultUnit="" step={0.05} min={0} max={1} />
              </Field>
            </div>
            <div className="pt-3">
              <BackgroundSection
                key={snapshot.nodeId}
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
                <EditableValue value={computedStyle.borderTopWidth} onChange={editProperty("border-width")} min={0} />
              </Field>
              <Field label="S">
                <button
                  type="button"
                  title="Click para cambiar"
                  onClick={() =>
                    editProperty("border-style")(
                      BORDER_STYLE_VALUES[(BORDER_STYLE_VALUES.indexOf(computedStyle.borderTopStyle) + 1) % BORDER_STYLE_VALUES.length],
                    )
                  }
                  className="px-1 rounded font-semibold hover:bg-white/10"
                >
                  {computedStyle.borderTopStyle}
                </button>
              </Field>
              <Field label="●">
                <ColorSwatchButton
                  value={computedStyle.borderTopColor}
                  onChange={editProperty("border-color")}
                  label={formatCssColor(computedStyle.borderTopColor)}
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
            <BoxShadowSection key={snapshot.nodeId} boxShadow={computedStyle.boxShadow} onChange={editProperty("box-shadow")} />
          </Section>

          <Section title="Filters" isInitiallyOpen={false}>
            <FilterSliders filter={computedStyle.filter} onChange={editProperty("filter")} />
          </Section>
        </div>
      )}

      {activeTab.value === "code" && (
        <div className="px-4 py-3 leading-[1.7]" style={{ borderTop: PANEL_BORDER }}>
          <div className="mb-2 text-[#999]">CSS aplicado</div>
          <DeclarationList declarations={snapshot.declarations} />
          <div className="mt-4 mb-2 text-[#999]">Reglas de origen</div>
          <CodeRules matchedRules={snapshot.matchedRules} />
        </div>
      )}

      {snapshot.changeCount > 0 && (
        <div className="sticky bottom-0 px-4 py-3 bg-[#141414]" style={{ borderTop: PANEL_BORDER }}>
          <div className="mb-2 font-semibold">
            {snapshot.changeCount} {snapshot.changeCount === 1 ? "cambio" : "cambios"}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => props.onCopy(snapshot.editsCss, "CSS copiado")}
              className="px-2.5 h-8 rounded bg-[#1e1e1e] hover:bg-[#262626] transition-colors"
            >
              Copiar CSS
            </button>
            <button
              type="button"
              onClick={props.onReset}
              className="px-2.5 h-8 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e] transition-colors"
            >
              Restablecer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const PANEL_ROOT_ID = "css-pro-root";

// Parsed once when the lab preloads this module, instead of on every element the panel opens for.
const lensStyleSheet = new CSSStyleSheet();
lensStyleSheet.replaceSync(`${lensStyles}\n:host{display:block}\n.css-pro{min-height:100%}`);

export const mountCssPro = (host: HTMLElement, props: CssProPanelProps) => {
  let shadowRoot = host.shadowRoot;
  if (!shadowRoot) {
    shadowRoot = host.attachShadow({ mode: "open" });
    shadowRoot.adoptedStyleSheets = [lensStyleSheet];
    const panelRoot = document.createElement("div");
    panelRoot.id = PANEL_ROOT_ID;
    shadowRoot.append(panelRoot);
  }
  const panelRoot = shadowRoot.getElementById(PANEL_ROOT_ID);
  if (!panelRoot) return;
  render(
    <>
      <SvgSprite />
      <CssProPanel {...props} />
    </>,
    panelRoot,
  );
};

export const unmountCssPro = (host: HTMLElement) => {
  const panelRoot = host.shadowRoot?.getElementById(PANEL_ROOT_ID);
  if (panelRoot) render(null, panelRoot);
};

import { FONT_SIZE_SLIDER_MAX_PX, FONT_SIZE_SLIDER_MIN_PX } from "~web/constants";
import { useSignal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import { formatCssColor } from "~web/utils/read-css-color";
import { cn } from "~web/utils/helpers";
import { ColorSwatchButton } from "./color-swatch-button";
import { EditableValue } from "./editable-value";

interface TypographySectionProps {
  computedStyle: CSSStyleDeclaration;
  readDeclared: (property: string) => string;
  readComputedNumber: (property: string) => number;
  editProperty: (property: string) => (value: string) => void;
  convertUnit: (property: string) => (unit: string) => string;
  previewProperty: (property: string) => (value: string | null) => void;
}

interface SegmentOption {
  value: string;
  title: string;
  content: ComponentChildren;
}

interface SegmentedControlProps {
  value: string;
  options: Array<SegmentOption>;
  onChange: (value: string) => void;
  ariaLabel: string;
}

interface FontPickerProps {
  value: string;
  onChange: (value: string) => void;
}

interface LabeledFieldProps {
  icon: ComponentChildren;
  title: string;
  children: ComponentChildren;
}

interface FontWeightOption {
  value: string;
  label: string;
}

interface AlignIconProps {
  lines: Array<[number, number]>;
}

const PANEL_BORDER = "1px solid #222";
const FONT_LIST_MAX_HEIGHT_PX = 220;
const PAGE_FONT_SCAN_LIMIT = 400;

const FONT_WEIGHTS: Array<FontWeightOption> = [
  { value: "100", label: "100 · Thin" },
  { value: "200", label: "200 · Extra Light" },
  { value: "300", label: "300 · Light" },
  { value: "400", label: "400 · Normal" },
  { value: "500", label: "500 · Medium" },
  { value: "600", label: "600 · Semi Bold" },
  { value: "700", label: "700 · Bold" },
  { value: "800", label: "800 · Extra Bold" },
  { value: "900", label: "900 · Black" },
];

const COMMON_FONT_STACKS = [
  "system-ui, -apple-system, sans-serif",
  "Inter, sans-serif",
  "Roboto, sans-serif",
  "Helvetica, Arial, sans-serif",
  "Arial, sans-serif",
  "Verdana, sans-serif",
  "Trebuchet MS, sans-serif",
  "Georgia, serif",
  "Times New Roman, serif",
  "Courier New, monospace",
  "ui-monospace, monospace",
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
];

const SIZE_UNITS = ["px", "%", "em", "rem"];
const LETTER_SPACING_UNITS = ["px", "em", "rem"];

const AlignIcon = ({ lines }: AlignIconProps) => (
  <svg width="13" height="12" viewBox="0 0 14 12" fill="currentColor" aria-hidden="true">
    {lines.map(([start, width], lineIndex) => (
      <rect key={lineIndex} x={start} y={lineIndex * 3.3} width={width} height="1.6" rx="0.8" />
    ))}
  </svg>
);

const TEXT_ALIGN_OPTIONS: Array<SegmentOption> = [
  {
    value: "left",
    title: "Izquierda",
    content: <AlignIcon lines={[[0, 9], [0, 14], [0, 9], [0, 14]]} />,
  },
  {
    value: "center",
    title: "Centro",
    content: <AlignIcon lines={[[2.5, 9], [0, 14], [2.5, 9], [0, 14]]} />,
  },
  {
    value: "right",
    title: "Derecha",
    content: <AlignIcon lines={[[5, 9], [0, 14], [5, 9], [0, 14]]} />,
  },
  {
    value: "justify",
    title: "Justificado",
    content: <AlignIcon lines={[[0, 14], [0, 14], [0, 14], [0, 14]]} />,
  },
];

const DECORATION_LINE_OPTIONS: Array<SegmentOption> = [
  { value: "none", title: "Sin decoración", content: "–" },
  { value: "underline", title: "Subrayado", content: <span className="underline">U</span> },
  { value: "line-through", title: "Tachado", content: <span className="line-through">S</span> },
  {
    value: "underline line-through",
    title: "Subrayado y tachado",
    content: (
      <span className="text-[11px]" style={{ textDecoration: "underline line-through" }}>
        U+S
      </span>
    ),
  },
];

const DECORATION_STYLE_OPTIONS: Array<SegmentOption> = [
  {
    value: "solid",
    title: "Sólido",
    content: (
      <svg width="15" height="14" viewBox="0 0 15 14" fill="currentColor" aria-hidden="true">
        <rect y="5.5" width="15" height="3" />
      </svg>
    ),
  },
  {
    value: "dashed",
    title: "Guiones",
    content: (
      <svg width="15" height="14" viewBox="0 0 15 14" fill="currentColor" aria-hidden="true">
        <rect y="5.5" width="6" height="3" />
        <rect y="5.5" x="9" width="6" height="3" />
      </svg>
    ),
  },
  {
    value: "dotted",
    title: "Puntos",
    content: (
      <svg width="15" height="14" viewBox="0 0 15 14" fill="currentColor" aria-hidden="true">
        <rect y="5.5" width="3" height="3" />
        <rect y="5.5" x="6" width="3" height="3" />
        <rect y="5.5" x="12" width="3" height="3" />
      </svg>
    ),
  },
  {
    value: "wavy",
    title: "Ondulado",
    content: (
      <svg width="16" height="14" viewBox="0 0 16 14" fill="none" aria-hidden="true">
        <path
          d="M1 8c1.5-2.5 3-2.5 4.5 0s3 2.5 4.5 0 3-2.5 4.5 0"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>
    ),
  },
];

const FontSizeIcon = () => (
  <svg width="17" height="15" viewBox="0 0 17 15" fill="currentColor" aria-hidden="true">
    <path d="M6.33 11L9.168 3.3H10.147L12.974 11H11.995L11.291 9.02H8.013L7.298 11H6.33ZM8.288 8.272H11.016L9.652 4.466L8.288 8.272Z" />
    <path d="M0.27 11L2.592 4.7H3.393L5.706 11H4.905L4.329 9.38H1.647L1.062 11H0.27ZM1.872 8.768H4.104L2.988 5.654L1.872 8.768Z" />
  </svg>
);

const LineHeightIcon = () => (
  <svg width="14" height="16" viewBox="0 0 14 16" fill="none" aria-hidden="true">
    <path
      transform="translate(0.5, 0)"
      d="M3.33 12L6.168 4.3H7.147L9.974 12H8.995L8.291 10.02H5.013L4.298 12H3.33ZM5.288 9.272H8.016L6.652 5.466L5.288 9.272Z"
      fill="currentColor"
    />
    <line y1="15.5" x2="14" y2="15.5" stroke="currentColor" />
    <line y1="0.5" x2="14" y2="0.5" stroke="currentColor" />
  </svg>
);

const LetterSpacingIcon = () => (
  <svg width="15" height="14" viewBox="0 0 15 14" fill="none" aria-hidden="true">
    <path
      d="M4.33 11L7.168 3.3H8.147L10.974 11H9.995L9.291 9.02H6.013L5.298 11H4.33ZM6.288 8.272H9.016L7.652 4.466L6.288 8.272Z"
      fill="currentColor"
    />
    <line x1="0.5" y1="1" x2="0.5" y2="14" stroke="currentColor" />
    <line x1="14.5" y1="1" x2="14.5" y2="14" stroke="currentColor" />
  </svg>
);

const SegmentedControl = ({ value, options, onChange, ariaLabel }: SegmentedControlProps) => (
  <div
    role="radiogroup"
    aria-label={ariaLabel}
    className="flex gap-0.5 h-8 p-0.5 rounded bg-[#141414]"
    style={{ border: PANEL_BORDER }}
  >
    {options.map((option) => {
      const isSelected = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={isSelected}
          title={option.title}
          onClick={() => onChange(option.value)}
          className={cn(
            "flex flex-1 items-center justify-center rounded-[3px] transition-colors",
            isSelected
              ? "bg-[#8e61e3] text-white"
              : "text-[#999] hover:text-white hover:bg-[#1e1e1e]",
          )}
        >
          {option.content}
        </button>
      );
    })}
  </div>
);

const LabeledField = ({ icon, title, children }: LabeledFieldProps) => (
  <div
    className="flex items-center gap-2 h-8 px-2 rounded bg-[#141414] min-w-0"
    style={{ border: PANEL_BORDER }}
    title={title}
  >
    <span className="flex shrink-0 text-[#ccc]">{icon}</span>
    {children}
  </div>
);

const stripQuotes = (fontName: string) => fontName.trim().replace(/^["']|["']$/g, "");

const readPrimaryFamily = (fontFamily: string) => stripQuotes(fontFamily.split(",")[0] ?? "");

const collectPageFonts = () => {
  const fontStacks = new Set<string>();
  document.fonts.forEach((fontFace) => fontStacks.add(stripQuotes(fontFace.family)));
  const pageElements = document.body.querySelectorAll("*");
  const scannedCount = Math.min(pageElements.length, PAGE_FONT_SCAN_LIMIT);
  for (let elementIndex = 0; elementIndex < scannedCount; elementIndex++) {
    fontStacks.add(getComputedStyle(pageElements[elementIndex]).fontFamily);
  }
  return [...fontStacks];
};

const FontPicker = ({ value, onChange }: FontPickerProps) => {
  const isOpen = useSignal(false);
  const query = useSignal("");
  const fontStacks = [
    ...new Set([value, ...(isOpen.value ? collectPageFonts() : []), ...COMMON_FONT_STACKS]),
  ];
  const normalizedQuery = query.value.trim().toLowerCase();
  const matchingFonts = fontStacks.filter((fontStack) =>
    fontStack.toLowerCase().includes(normalizedQuery),
  );

  const choose = (fontStack: string) => {
    onChange(fontStack);
    isOpen.value = false;
    query.value = "";
  };

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        title="Fuente"
        onClick={() => {
          isOpen.value = !isOpen.value;
        }}
        className="flex items-center gap-2 h-8 px-2 rounded bg-[#141414] text-left hover:bg-[#1a1a1a]"
        style={{ border: `1px solid ${isOpen.value ? "#8e61e3" : "#222"}` }}
      >
        <span className="flex-1 min-w-0 truncate text-white" style={{ fontFamily: value }}>
          {value}
        </span>
        <Icon
          name="icon-chevron-right"
          size={11}
          className={cn(
            "shrink-0 text-[#777] transition-transform",
            isOpen.value ? "-rotate-90" : "rotate-90",
          )}
        />
      </button>
      {isOpen.value && (
        <div className="rounded bg-[#141414] overflow-hidden" style={{ border: PANEL_BORDER }}>
          <input
            value={query.value}
            placeholder="Buscar o escribir una fuente…"
            onInput={(event) => {
              query.value = event.currentTarget.value;
            }}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter" && query.value.trim()) choose(query.value.trim());
              if (event.key === "Escape") isOpen.value = false;
            }}
            ref={(inputElement) => inputElement?.focus()}
            className="w-full h-8 px-2 bg-transparent text-white outline-none placeholder:text-[#555]"
            style={{ borderBottom: PANEL_BORDER }}
          />
          <div
            className="overflow-y-auto"
            style={{ maxHeight: FONT_LIST_MAX_HEIGHT_PX, scrollbarWidth: "thin" }}
          >
            {matchingFonts.map((fontStack) => (
              <button
                key={fontStack}
                type="button"
                title={fontStack}
                onClick={() => choose(fontStack)}
                className={cn(
                  "flex items-center justify-between gap-2 w-full px-2 py-1.5 text-left hover:bg-[#1e1e1e]",
                  fontStack === value && "text-[#cdb8ff]",
                )}
              >
                <span className="truncate text-[13px]" style={{ fontFamily: fontStack }}>
                  {readPrimaryFamily(fontStack)}
                </span>
                {fontStack === value && <Icon name="icon-check" size={10} className="shrink-0" />}
              </button>
            ))}
            {matchingFonts.length === 0 && (
              <div className="px-2 py-2 text-[11px] text-[#666]">
                Enter para usar «{query.value}»
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const TAILWIND_FONT_SIZES = [
  { label: "xs", px: 12 },
  { label: "sm", px: 14 },
  { label: "base", px: 16 },
  { label: "lg", px: 18 },
  { label: "xl", px: 20 },
  { label: "2xl", px: 24 },
  { label: "3xl", px: 30 },
  { label: "4xl", px: 36 },
];

const FontSizeSlider = ({ fontSizePx, onChange }: { fontSizePx: number; onChange: (value: string) => void }) => {
  const fillPercent =
    ((Math.min(Math.max(fontSizePx, FONT_SIZE_SLIDER_MIN_PX), FONT_SIZE_SLIDER_MAX_PX) - FONT_SIZE_SLIDER_MIN_PX) /
      (FONT_SIZE_SLIDER_MAX_PX - FONT_SIZE_SLIDER_MIN_PX)) *
    100;
  return (
    <div className="col-span-2 flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={FONT_SIZE_SLIDER_MIN_PX}
          max={FONT_SIZE_SLIDER_MAX_PX}
          step={1}
          value={Math.round(fontSizePx)}
          aria-label="Tamaño de la fuente"
          onInput={(event) => onChange(`${event.currentTarget.value}px`)}
          className="hover-editor-range flex-1"
          style={{ "--range-fill": `${fillPercent}%` }}
        />
        <span className="w-10 shrink-0 text-right tabular-nums text-[11px] text-[#ccc]">{Math.round(fontSizePx)}px</span>
      </div>
      <div className="flex gap-0.5">
        {TAILWIND_FONT_SIZES.map((fontSize) => (
          <button
            key={fontSize.label}
            type="button"
            title={`text-${fontSize.label} · ${fontSize.px}px`}
            onClick={() => onChange(`${fontSize.px}px`)}
            className={cn(
              "flex-1 h-5 rounded text-[10px] transition-colors",
              Math.round(fontSizePx) === fontSize.px
                ? "bg-[#8e61e3]/25 text-[#cdb8ff]"
                : "text-[#777] hover:text-white hover:bg-[#1e1e1e]",
            )}
          >
            {fontSize.label}
          </button>
        ))}
      </div>
    </div>
  );
};

interface FontWeightPickerProps {
  value: string;
  onChange: (value: string) => void;
  onPreview: (value: string | null) => void;
}

// A native <select> gives no hover events, so this list previews each weight on the element while the pointer is over it.
const FontWeightPicker = ({ value, onChange, onPreview }: FontWeightPickerProps) => {
  const isOpen = useSignal(false);
  const refPicker = useRef<HTMLDivElement>(null);
  const selectedWeight = FONT_WEIGHTS.find((fontWeight) => fontWeight.value === value);

  useEffect(() => {
    if (!isOpen.value) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (refPicker.current && event.composedPath().includes(refPicker.current)) return;
      onPreview(null);
      isOpen.value = false;
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onPreview(null);
      isOpen.value = false;
    };
    document.addEventListener("pointerdown", closeOnOutside, true);
    document.addEventListener("keydown", closeOnEscape, true);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside, true);
      document.removeEventListener("keydown", closeOnEscape, true);
    };
  }, [isOpen.value]);

  return (
    <div ref={refPicker} className="relative min-w-0">
      <button
        type="button"
        title="Grosor"
        aria-haspopup="listbox"
        aria-expanded={isOpen.value}
        onClick={() => {
          isOpen.value = !isOpen.value;
        }}
        className="flex items-center w-full h-8 pl-2 pr-6 rounded bg-[#141414] text-left text-white outline-none cursor-pointer"
        style={{ border: `1px solid ${isOpen.value ? "#8e61e3" : "#222"}` }}
      >
        <span className="truncate">{selectedWeight?.label ?? value}</span>
      </button>
      <Icon
        name="icon-chevron-right"
        size={11}
        className="absolute right-2 top-1/2 -translate-y-1/2 rotate-90 text-[#777] pointer-events-none"
      />
      {isOpen.value && (
        <div
          role="listbox"
          aria-label="Grosor"
          onPointerLeave={() => onPreview(null)}
          className="absolute left-0 top-full z-10 flex flex-col w-full mt-1 py-1 rounded bg-[#0a0a0a] shadow-2xl"
          style={{ border: "1px solid #222" }}
        >
          {FONT_WEIGHTS.map((fontWeight) => (
            <button
              key={fontWeight.value}
              type="button"
              role="option"
              aria-selected={fontWeight.value === value}
              onPointerEnter={() => onPreview(fontWeight.value)}
              onClick={() => {
                onPreview(null);
                onChange(fontWeight.value);
                isOpen.value = false;
              }}
              className={cn(
                "flex items-center justify-between h-7 px-2 text-left hover:bg-[#1e1e1e]",
                fontWeight.value === value ? "text-[#cdb8ff]" : "text-[#ccc]",
              )}
              style={{ fontWeight: Number(fontWeight.value) }}
            >
              {fontWeight.label}
              {fontWeight.value === value && <span className="text-[10px]">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const TypographySection = ({
  computedStyle,
  readDeclared,
  readComputedNumber,
  editProperty,
  convertUnit,
  previewProperty,
}: TypographySectionProps) => {
  const decorationLine = computedStyle.textDecorationLine || "none";
  const hasBackgroundImage = computedStyle.backgroundImage !== "none";
  const isBackgroundClippedToText =
    computedStyle.backgroundClip === "text" ||
    computedStyle.getPropertyValue("-webkit-background-clip") === "text";

  const toggleBackgroundAsTextColor = () => {
    const shouldClip = !isBackgroundClippedToText;
    editProperty("-webkit-background-clip")(shouldClip ? "text" : "border-box");
    editProperty("background-clip")(shouldClip ? "text" : "border-box");
    editProperty("-webkit-text-fill-color")(shouldClip ? "transparent" : "currentcolor");
  };

  return (
    <div className="flex flex-col gap-2">
      <FontPicker value={computedStyle.fontFamily} onChange={editProperty("font-family")} />

      <div className="grid grid-cols-2 gap-2">
        <FontWeightPicker
          value={computedStyle.fontWeight}
          onChange={editProperty("font-weight")}
          onPreview={previewProperty("font-weight")}
        />

        <LabeledField icon={<FontSizeIcon />} title="Tamaño (arrastra para cambiar)">
          <EditableValue
            value={readDeclared("font-size")}
            onChange={editProperty("font-size")}
            units={SIZE_UNITS}
            onUnitChange={convertUnit("font-size")}
            fallbackNumber={readComputedNumber("font-size")}
            min={0}
          />
        </LabeledField>

        <div
          className="flex items-center h-8 px-2 rounded bg-[#141414] min-w-0"
          style={{ border: PANEL_BORDER }}
        >
          <ColorSwatchButton
            value={computedStyle.color}
            onChange={editProperty("color")}
            label={formatCssColor(computedStyle.color)}
            swatchSize={14}
            className="min-w-0 truncate"
          />
        </div>

        <FontSizeSlider
          fontSizePx={readComputedNumber("font-size")}
          onChange={editProperty("font-size")}
        />

        <LabeledField icon={<LineHeightIcon />} title="Interlineado">
          <EditableValue
            value={readDeclared("line-height")}
            onChange={editProperty("line-height")}
            fallbackNumber={1.2}
            defaultUnit=""
            step={0.1}
            min={0}
          />
        </LabeledField>

        <SegmentedControl
          ariaLabel="text-align"
          value={computedStyle.textAlign === "start" ? "left" : computedStyle.textAlign}
          options={TEXT_ALIGN_OPTIONS}
          onChange={editProperty("text-align")}
        />

        <LabeledField icon={<LetterSpacingIcon />} title="Espaciado entre letras">
          <EditableValue
            value={readDeclared("letter-spacing")}
            onChange={editProperty("letter-spacing")}
            units={LETTER_SPACING_UNITS}
            onUnitChange={convertUnit("letter-spacing")}
            step={0.1}
          />
        </LabeledField>

        <SegmentedControl
          ariaLabel="text-decoration-line"
          value={decorationLine}
          options={DECORATION_LINE_OPTIONS}
          onChange={editProperty("text-decoration-line")}
        />

        {decorationLine !== "none" && (
          <SegmentedControl
            ariaLabel="text-decoration-style"
            value={computedStyle.textDecorationStyle}
            options={DECORATION_STYLE_OPTIONS}
            onChange={editProperty("text-decoration-style")}
          />
        )}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={isBackgroundClippedToText}
        disabled={!hasBackgroundImage && !isBackgroundClippedToText}
        title={hasBackgroundImage ? undefined : "Primero agrega un fondo con degradado o imagen"}
        onClick={toggleBackgroundAsTextColor}
        className="flex items-center gap-2 pt-1 text-left disabled:opacity-40"
      >
        <span
          className={cn(
            "relative w-7 h-4 shrink-0 rounded-full transition-colors",
            isBackgroundClippedToText ? "bg-[#8e61e3]" : "bg-[#2a2a2a]",
          )}
        >
          <span
            className="absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform"
            style={{ transform: isBackgroundClippedToText ? "translateX(12px)" : "none" }}
          />
        </span>
        <span className="text-[#ccc]">Usar el fondo como color del texto</span>
      </button>
    </div>
  );
};

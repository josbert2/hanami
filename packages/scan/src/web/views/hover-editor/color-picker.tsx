import { useSignal } from "@preact/signals";
import { useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import { HOVER_EDITOR_COLOR_PALETTE_HEIGHT_PX } from "~web/constants";
import {
  type ColorFormat,
  type Hsva,
  formatColor,
  hsvaToRgba,
  parseColor,
  rgbaToHsva,
} from "~web/utils/color";
import { cn } from "~web/utils/helpers";

interface ColorPickerProps {
  value: string;
  onChange: (value: string) => void;
}

interface EyeDropperResult {
  sRGBHex: string;
}

interface EyeDropperInstance {
  open: () => Promise<EyeDropperResult>;
}

interface EyeDropperConstructor {
  new (): EyeDropperInstance;
}

const COLOR_FORMATS: Array<ColorFormat> = ["HEXA", "RGBA", "HSLA"];

const SWATCHES = [
  "rgba(0, 0, 0, 0.5)",
  "#000000",
  "#474747",
  "#8f8f8f",
  "#d6d6d6",
  "#ffffff",
  "#8e61e3",
  "#ef4444",
  "#f59e0b",
  "#22c55e",
  "#3b82f6",
];

const clampRatio = (value: number) => Math.min(1, Math.max(0, value));

export const getEyeDropper = (): EyeDropperConstructor | null => {
  const eyeDropper: unknown = Reflect.get(window, "EyeDropper");
  return typeof eyeDropper === "function" ? (eyeDropper as EyeDropperConstructor) : null;
};

const trackPointer = (
  event: PointerEvent,
  surface: HTMLElement,
  onMove: (ratioX: number, ratioY: number) => void,
) => {
  event.preventDefault();
  const update = (pointerEvent: PointerEvent) => {
    const rect = surface.getBoundingClientRect();
    onMove(
      clampRatio((pointerEvent.clientX - rect.left) / rect.width),
      clampRatio((pointerEvent.clientY - rect.top) / rect.height),
    );
  };
  update(event);
  const handlePointerUp = () => {
    document.removeEventListener("pointermove", update);
    document.removeEventListener("pointerup", handlePointerUp);
  };
  document.addEventListener("pointermove", update);
  document.addEventListener("pointerup", handlePointerUp);
};

export const ColorPicker = ({ value, onChange }: ColorPickerProps) => {
  const initialRgba = parseColor(value) ?? { red: 0, green: 0, blue: 0, alpha: 0.5 };
  const hsva = useSignal<Hsva>(rgbaToHsva(initialRgba));
  const colorFormat = useSignal<ColorFormat>("RGBA");
  const previousColor = useRef(value);
  const draft = useSignal<string | null>(null);
  const refPalette = useRef<HTMLDivElement>(null);
  const refHue = useRef<HTMLDivElement>(null);
  const refOpacity = useRef<HTMLDivElement>(null);
  const EyeDropper = getEyeDropper();

  const rgba = hsvaToRgba(hsva.value);
  const opaqueColor = `rgb(${rgba.red}, ${rgba.green}, ${rgba.blue})`;
  const formattedColor = formatColor(rgba, colorFormat.value);

  const commitHsva = (nextHsva: Hsva) => {
    hsva.value = nextHsva;
    draft.value = null;
    onChange(formatColor(hsvaToRgba(nextHsva), colorFormat.value));
  };

  const commitText = (text: string) => {
    const parsedColor = parseColor(text);
    if (!parsedColor) return;
    commitHsva(rgbaToHsva(parsedColor));
  };

  const pickWithEyeDropper = async () => {
    if (!EyeDropper) return;
    try {
      const result = await new EyeDropper().open();
      commitText(result.sRGBHex);
    } catch {
      return;
    }
  };

  return (
    <div className="flex flex-col gap-2.5 pt-1">
      <div
        ref={refPalette}
        onPointerDown={(event) =>
          refPalette.current &&
          trackPointer(event, refPalette.current, (ratioX, ratioY) =>
            commitHsva({ ...hsva.value, saturation: ratioX, value: 1 - ratioY }),
          )
        }
        className="relative w-full rounded cursor-crosshair"
        style={{
          height: HOVER_EDITOR_COLOR_PALETTE_HEIGHT_PX,
          background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsva.value.hue}, 100%, 50%))`,
        }}
      >
        <span
          className="absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none"
          style={{
            left: `${hsva.value.saturation * 100}%`,
            top: `${(1 - hsva.value.value) * 100}%`,
            background: opaqueColor,
            border: "2px solid #fff",
            boxShadow: "0 0 0 1px rgba(0, 0, 0, 0.4)",
          }}
        />
      </div>

      <div className="flex items-center gap-2.5">
        <div className="relative w-7 h-7 shrink-0 overflow-hidden rounded-full hover-editor-checkerboard">
          <span className="absolute inset-0" style={{ background: formattedColor }} />
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <div
            ref={refHue}
            onPointerDown={(event) =>
              refHue.current &&
              trackPointer(event, refHue.current, (ratioX) =>
                commitHsva({ ...hsva.value, hue: ratioX * 359 }),
              )
            }
            className="relative h-2.5 rounded-full cursor-pointer"
            style={{
              background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
            }}
          >
            <span
              className="absolute top-1/2 w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none"
              style={{
                left: `${(hsva.value.hue / 359) * 100}%`,
                background: `hsl(${hsva.value.hue}, 100%, 50%)`,
                border: "2px solid #fff",
              }}
            />
          </div>
          <div
            ref={refOpacity}
            onPointerDown={(event) =>
              refOpacity.current &&
              trackPointer(event, refOpacity.current, (ratioX) =>
                commitHsva({ ...hsva.value, alpha: ratioX }),
              )
            }
            className="relative h-2.5 rounded-full cursor-pointer hover-editor-checkerboard"
          >
            <span
              className="absolute inset-0 rounded-full"
              style={{ background: `linear-gradient(to right, transparent, ${opaqueColor})` }}
            />
            <span
              className="absolute top-1/2 w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none"
              style={{
                left: `${hsva.value.alpha * 100}%`,
                background: formattedColor,
                border: "2px solid #fff",
              }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[previousColor.current, ...SWATCHES].map((swatch, swatchIndex) => (
          <button
            key={`${swatch}-${swatchIndex}`}
            type="button"
            title={swatchIndex === 0 ? "Color anterior" : swatch}
            onClick={() => commitText(swatch)}
            className={cn(
              "relative w-4 h-4 overflow-hidden rounded-full hover-editor-checkerboard transition-transform hover:scale-110",
              swatchIndex === 0 && "ring-1 ring-[#8e61e3]",
            )}
          >
            <span className="absolute inset-0" style={{ background: swatch }} />
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          value={draft.value ?? formattedColor}
          spellcheck={false}
          onInput={(event) => {
            draft.value = event.currentTarget.value;
          }}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") commitText(event.currentTarget.value);
          }}
          onBlur={(event) => commitText(event.currentTarget.value)}
          className="flex-1 min-w-0 px-2 py-1 rounded bg-[#141414] text-white outline-none"
          style={{ border: "1px solid #222" }}
        />
        {EyeDropper && (
          <button
            type="button"
            title="Tomar un color de la pantalla"
            onClick={pickWithEyeDropper}
            className="flex items-center justify-center w-7 h-7 rounded bg-[#141414] text-[#999] hover:text-white"
            style={{ border: "1px solid #222" }}
          >
            <Icon name="icon-pipette" size={13} />
          </button>
        )}
      </div>

      <div className="flex gap-1">
        {COLOR_FORMATS.map((formatOption) => (
          <button
            key={formatOption}
            type="button"
            onClick={() => {
              colorFormat.value = formatOption;
              draft.value = null;
              onChange(formatColor(rgba, formatOption));
            }}
            className={cn(
              "flex-1 py-1 rounded text-[10px] transition-colors",
              colorFormat.value === formatOption
                ? "bg-[#8e61e3]/20 text-[#b8a2f0]"
                : "text-[#888] hover:text-white hover:bg-[#1e1e1e]",
            )}
          >
            {formatOption}
          </button>
        ))}
      </div>
    </div>
  );
};

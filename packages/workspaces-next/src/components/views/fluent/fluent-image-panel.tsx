import { useState } from "react";
import { log } from "@/utils/log";
import { FLUENT_DEFAULT_PALETTE_SIZE, FLUENT_MAX_STOPS, FLUENT_MIN_STOPS } from "./fluent-constants";
import { extractPalette } from "./utils/extract-palette";

interface FluentImagePanelProps {
  onUse: (stops: string[]) => void;
}

// A photo in, its colours out: the palette it extracts becomes the gradient's colours.
export const FluentImagePanel = ({ onUse }: FluentImagePanelProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [count, setCount] = useState(FLUENT_DEFAULT_PALETTE_SIZE);
  const [palette, setPalette] = useState<string[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);

  const read = async (next: File, size = count) => {
    if (!next.type.startsWith("image/")) return;
    setFile(next);
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(next);
    });
    try {
      setPalette(await extractPalette(next, size));
    } catch (error) {
      log("warn", "fluent", "no se pudo leer la imagen", { error: error instanceof Error ? error.message : String(error) });
    }
  };

  return (
    <>
      <div className="fl-section">
        <h2 className="fl-heading">Imagen</h2>
        <label
          className={`fl-drop${isDragOver ? " is-over" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragOver(false);
            const dropped = event.dataTransfer.files[0];
            if (dropped) void read(dropped);
          }}
        >
          {previewUrl ? <img src={previewUrl} alt="Imagen elegida" /> : <span>Suelta una foto aquí o haz clic para elegirla</span>}
          <input type="file" accept="image/*" hidden onChange={(event) => event.target.files?.[0] && void read(event.target.files[0])} />
        </label>
      </div>
      {palette.length ? (
        <div className="fl-section">
          <h2 className="fl-heading">
            Paleta <span>{palette.length} colores</span>
          </h2>
          <div className="fl-palette">
            {palette.map((color, index) => (
              <span key={`${color}${index}`} style={{ background: color }} title={color} />
            ))}
          </div>
          <label className="fl-slider" style={{ "--fill": `${((count - FLUENT_MIN_STOPS) / (FLUENT_MAX_STOPS - FLUENT_MIN_STOPS)) * 100}%` } as React.CSSProperties}>
            <span>Colores</span>
            <input
              type="range"
              min={FLUENT_MIN_STOPS}
              max={FLUENT_MAX_STOPS}
              value={count}
              onChange={(event) => {
                const next = Number(event.target.value);
                setCount(next);
                if (file) void read(file, next);
              }}
            />
            <em>{count}</em>
          </label>
          <button type="button" className="fl-btn is-primary" onClick={() => onUse(palette)}>
            Usar estos colores
          </button>
        </div>
      ) : null}
    </>
  );
};

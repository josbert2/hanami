import { CloseX } from "@/components/icons/close-x";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/views/agents/utils/escape-html";
import { deletePalette, palettesQuery, projectTokensQuery, savePalette } from "./studio-queries";
import type { Palette, PaletteColor } from "./studio-types";

const SWATCHES_SHOWN = 8;
const NEW_PALETTE: Palette = {
  id: "",
  name: "",
  colors: [
    { name: "primary", value: "#6d5efc" },
    { name: "background", value: "#0f1012" },
    { name: "surface", value: "#17181b" },
    { name: "border", value: "#2a2c31" },
    { name: "text", value: "#f2f2f3" },
    { name: "muted", value: "#8b8d94" },
    { name: "success", value: "#2fb37a" },
    { name: "danger", value: "#e5484d" },
  ],
};
const HEX = /^#[0-9a-f]{6}$/i;

const Swatches = ({ colors }: { colors: PaletteColor[] }) => (
  <span className="sx-swatches" aria-hidden="true">
    {colors.slice(0, SWATCHES_SHOWN).map((color) => (
      <span key={color.name} className="sx-swatch" style={{ background: color.value }} />
    ))}
  </span>
);

const PaletteEditor = ({ initial, onDone }: { initial: Palette; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const [palette, setPalette] = useState(initial);
  const [isSaving, setIsSaving] = useState(false);
  const setColor = (index: number, change: Partial<PaletteColor>) => setPalette((current) => ({ ...current, colors: current.colors.map((color, position) => (position === index ? { ...color, ...change } : color)) }));
  const save = async () => {
    setIsSaving(true);
    try {
      await savePalette({ ...palette, name: palette.name.trim() || "Mi paleta" });
      await queryClient.invalidateQueries({ queryKey: palettesQuery.queryKey });
      onDone();
    } catch (error) {
      notify({ kind: "error", title: "No se pudo guardar la paleta", body: error instanceof Error ? escapeHtml(error.message) : "" });
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <div className="sx-palette-editor">
      <input className="sx-input" placeholder="Nombre de la paleta" value={palette.name} onChange={(event) => setPalette({ ...palette, name: event.target.value })} autoFocus />
      {palette.colors.map((color, index) => (
        <div className="sx-color-row" key={index}>
          <input type="color" className="sx-color-well" value={HEX.test(color.value) ? color.value : "#000000"} onChange={(event) => setColor(index, { value: event.target.value })} aria-label={`Color de ${color.name}`} />
          <input className="sx-input sx-mono" value={color.name} onChange={(event) => setColor(index, { name: event.target.value })} aria-label="Nombre del token" />
          <input className="sx-input sx-mono sx-color-value" value={color.value} onChange={(event) => setColor(index, { value: event.target.value })} aria-label="Valor" />
          <button type="button" className="sx-icon-button" aria-label="Quitar color" onClick={() => setPalette({ ...palette, colors: palette.colors.filter((_, position) => position !== index) })}>
            <CloseX />
          </button>
        </div>
      ))}
      <div className="sx-row">
        <button type="button" className="sx-button is-quiet" onClick={() => setPalette({ ...palette, colors: [...palette.colors, { name: `color-${palette.colors.length + 1}`, value: "#888888" }] })}>
          Agregar color
        </button>
        <span className="sx-spacer" />
        <button type="button" className="sx-button is-quiet" onClick={onDone}>
          Cancelar
        </button>
        <button type="button" className="sx-button is-primary" disabled={isSaving} onClick={save}>
          Guardar
        </button>
      </div>
    </div>
  );
};

// Palettes: the project's own tokens, the user's saved ones (global) and "none" (Claude reads the repo's CSS).
export const PalettePicker = ({ workspaceId, value, onChange }: { workspaceId: string; value: string; onChange: (paletteId: string) => void }) => {
  const queryClient = useQueryClient();
  const palettes = useQuery(palettesQuery).data ?? [];
  const tokens = useQuery(projectTokensQuery(workspaceId)).data ?? null;
  const [editing, setEditing] = useState<Palette | null>(null);
  const remove = async (palette: Palette) => {
    await deletePalette(palette.id).catch(() => {});
    if (value === palette.id) onChange("");
    void queryClient.invalidateQueries({ queryKey: palettesQuery.queryKey });
  };
  if (editing) return <PaletteEditor initial={editing} onDone={() => setEditing(null)} />;
  return (
    <div className="sx-palettes" role="radiogroup" aria-label="Paleta">
      <button type="button" role="radio" aria-checked={value === ""} className="sx-palette" onClick={() => onChange("")}>
        <span className="sx-palette-name">Automática</span>
        <span className="sx-palette-hint">Claude usa el CSS del proyecto</span>
      </button>
      {tokens && (
        <button type="button" role="radio" aria-checked={value === "proyecto"} className="sx-palette" onClick={() => onChange("proyecto")} title={tokens.source}>
          <span className="sx-palette-name">Tokens del proyecto</span>
          <Swatches colors={tokens.colors} />
        </button>
      )}
      {palettes.map((palette) => (
        <div key={palette.id} className="sx-palette-wrap">
          <button type="button" role="radio" aria-checked={value === palette.id} className="sx-palette" onClick={() => onChange(palette.id)}>
            <span className="sx-palette-name">{palette.name}</span>
            <Swatches colors={palette.colors} />
          </button>
          <span className="sx-palette-tools">
            <button type="button" className="sx-link" onClick={() => setEditing(palette)}>
              Editar
            </button>
            <button type="button" className="sx-link" onClick={() => void remove(palette)}>
              Borrar
            </button>
          </span>
        </div>
      ))}
      <div className="sx-row">
        <button type="button" className="sx-button is-quiet" onClick={() => setEditing(NEW_PALETTE)}>
          Nueva paleta
        </button>
        {tokens && (
          <button type="button" className="sx-button is-quiet" onClick={() => setEditing({ id: "", name: "Copia de los tokens", colors: tokens.colors })}>
            Partir de los tokens
          </button>
        )}
      </div>
    </div>
  );
};

import type { CSSProperties, ReactNode } from "react";
import { CloseIcon } from "./icons";
import type { Palette, Superpower } from "./style-packs";
import "./style-packs.css";

// The pieces Superpowers and Paletas are drawn with, in the home (dark) and in the composer (light).

export const PowerSeal = ({ power, size = 28 }: { power: Superpower; size?: number }) => (
  <span className="sp-seal" aria-hidden="true" style={{ "--sp": power.color, "--size": `${size}px` } as CSSProperties}>
    {power.name.trim().charAt(0).toUpperCase()}
  </span>
);

export const PowerChip = ({ power, isFromProject = false, onRemove }: { power: Superpower; isFromProject?: boolean; onRemove?: () => void }) => (
  <span className="sp-chip" style={{ "--sp": power.color } as CSSProperties}>
    <PowerSeal power={power} size={22} />
    {power.name}
    {isFromProject ? <small>· del proyecto</small> : null}
    {onRemove ? (
      <button type="button" aria-label={`Quitar ${power.name}`} onClick={onRemove}>
        <CloseIcon />
      </button>
    ) : null}
  </span>
);

const tokenOf = (palette: Palette, name: string) => palette.tokens.find((token) => token.name === name)?.value;

// One block per token, the accent wider.
export const PaletteStrip = ({ palette, height = 36, radius = 12 }: { palette: Palette; height?: number; radius?: number }) => (
  <span className="pl-strip" aria-hidden="true" style={{ height, borderRadius: radius }}>
    {palette.tokens.map((token) => (
      <span key={token.name} title={`${token.name} ${token.value}`} style={{ flex: token.name === "acento" ? 2 : 1, background: token.value }} />
    ))}
  </span>
);

export const PaletteChip = ({ palette, isFromProject = false }: { palette: Palette; isFromProject?: boolean }) => (
  <span className="pl-chip">
    <PaletteStrip palette={palette} height={20} radius={999} />
    {palette.name}
    {isFromProject ? <small>· del proyecto</small> : null}
  </span>
);

// A piece of interface painted with the palette, so it shows how it reads and not only its colours.
export const PalettePreview = ({ palette }: { palette: Palette }) => {
  const ink = tokenOf(palette, "tinta") ?? "#2a2a2b";
  const success = tokenOf(palette, "éxito") ?? "#00a862";
  const successInk = tokenOf(palette, "éxito tinta");
  const style = {
    "--pl-bg": tokenOf(palette, "fondo") ?? "#f3f3f2",
    "--pl-surface": tokenOf(palette, "superficie") ?? "#ffffff",
    "--pl-ink": ink,
    "--pl-text": tokenOf(palette, "texto") ?? ink,
    "--pl-accent": tokenOf(palette, "acento") ?? tokenOf(palette, "info tinta") ?? ink,
    "--pl-on-accent": palette.isDark ? "#111111" : "#ffffff",
    // Pills come as background + ink; a palette with one green gets a soft tint of it.
    "--pl-pill": successInk ? success : `color-mix(in srgb, ${success} 14%, transparent)`,
    "--pl-pill-ink": successInk ?? success,
  } as CSSProperties;
  return (
    <span className="pl-preview" aria-hidden="true" style={style}>
      <span className="pl-preview-row">
        <span>
          <b>Nicolás Fuentes</b>
          <small>Cotización N° 2 · $28.000</small>
        </span>
        <i>Ganado</i>
      </span>
      <span className="pl-preview-actions">
        <i>Guardar</i>
        <i>Cancelar</i>
      </span>
    </span>
  );
};

export const PowerCard = ({ power, usedIn, action }: { power: Superpower; usedIn: string[]; action?: ReactNode }) => (
  <article className="pack-card">
    <header>
      <PowerSeal power={power} size={34} />
      <b>{power.name}</b>
      <span className="pack-card-action">{action}</span>
    </header>
    <p>{power.phrase}</p>
    <div className="pack-skills">
      {power.skills.map((skill) => (
        <code key={skill}>{skill}</code>
      ))}
    </div>
    <small>{usedIn.length ? `En ${usedIn.join(", ")}` : "Ningún proyecto lo usa todavía"}</small>
  </article>
);

export const PaletteCard = ({ palette, usedIn, action }: { palette: Palette; usedIn: string[]; action?: ReactNode }) => (
  <article className="pack-card">
    <header>
      <b>{palette.name}</b>
      {palette.isProposal ? <span className="pack-tag">Propuesta</span> : null}
      <span className="pack-card-action">{action}</span>
    </header>
    <PaletteStrip palette={palette} />
    <PalettePreview palette={palette} />
    <small>
      {palette.source} · {usedIn.length ? `en ${usedIn.join(", ")}` : "sin proyecto"}
    </small>
  </article>
);

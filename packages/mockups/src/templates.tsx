import { useState } from "react";
import { Popover, usePopover } from "./popover";
import type { WorkspaceDesignSystem } from "./types";

// What kind of thing Mochi makes (the template) and whose look it wears (the design system): the project's own, none
// (Mochi proposes one), or a ready-made one with its fonts, colors and radius.

const PAPER = "M 15 9 L 39 9 L 49 19 L 49 53 Q 49 55 47 55 L 17 55 Q 15 55 15 53 Z";
const FOLD = '<path d="M 39 9 L 49 19 L 39 19 Z" fill="var(--tpl-fold)" stroke="var(--tpl-line)"/>';
const bar = (x: number, y: number, width: number, height: number, fill: string) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${fill}"/>`;
const INK_STRONG = "var(--tpl-ink-strong)";
const INK = "var(--tpl-ink)";
const INK_SOFT = "var(--tpl-ink-soft)";
const CACTUS = "var(--tpl-cactus)";
const HEATHER = "var(--tpl-heather)";
const CLAY = "var(--tpl-clay)";
const box = (x: number, y: number, width: number, height: number, radius: number) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="var(--tpl-paper)" stroke="var(--tpl-line)"/>`;
const textLines = (x: number, ys: number[], widths: number[]) => ys.map((y, index) => bar(x, y, widths[index] ?? 24, 2, INK)).join("");

export interface MockupTemplate {
  id: string;
  label: string;
  /** What the request says about the format; empty for «En blanco». */
  ask: string;
  art: string;
}

export const TEMPLATES: MockupTemplate[] = [
  { id: "blank", label: "En blanco", ask: "", art: `<path d="${PAPER}" fill="var(--tpl-paper)"/><path d="M 49 19 L 49 53 Q 49 55 47 55 L 17 55 Q 15 55 15 53 L 15 9 L 39 9 L 49 19 L 39 19 L 39 9" fill="none" stroke="var(--tpl-line)" stroke-linejoin="round"/>` },
  {
    id: "mobile",
    label: "App móvil",
    ask: "Formato: pantallas de app móvil a 390 px, dentro de un marco de teléfono.",
    art: `${box(21, 7, 22, 50, 5)}<rect x="24" y="11.5" width="16" height="9" rx="1.5" fill="${CACTUS}"/>${bar(24, 24, 12, 2, INK)}${bar(24, 28, 16, 2, INK_SOFT)}${bar(24, 32, 14, 2, INK_SOFT)}${bar(24, 37.5, 11, 5, CACTUS)}<rect x="24" y="45.5" width="16" height="4.5" rx="1.5" fill="var(--tpl-fill)"/>${bar(27.5, 53, 9, 1.5, INK_SOFT)}`,
  },
  {
    id: "slides",
    label: "Presentación",
    ask: "Formato: presentación de diapositivas 16:9, una debajo de otra, cada una en su data-frame.",
    art: `${box(7, 21, 44, 27, 3)}${box(12, 15, 44, 27, 3)}${bar(17, 21, 15, 3.5, INK_STRONG)}${bar(17, 27.5, 11, 2, INK)}${bar(17, 31.5, 13, 2, INK)}<rect x="36" y="21" width="15" height="15" rx="2" fill="${HEATHER}" opacity="0.45"/><circle cx="18.5" cy="38" r="1.4" fill="${HEATHER}"/>${bar(22, 37, 8, 1.8, INK_SOFT)}`,
  },
  {
    id: "document",
    label: "Documento",
    ask: "Formato: documento de lectura (tamaño carta, márgenes generosos, jerarquía tipográfica clara).",
    art: `<path d="${PAPER}" fill="var(--tpl-paper)" stroke="var(--tpl-line)"/>${FOLD}${bar(20, 17, 13, 3.2, INK_STRONG)}${textLines(20, [25, 29, 33, 39, 43], [24, 24, 18, 24, 20])}${bar(20, 48.5, 10, 3, CACTUS)}`,
  },
  {
    id: "wireframe",
    label: "Wireframe",
    ask: "Formato: wireframe en escala de grises, cajas y texto real, sin color ni imágenes; foco en estructura y flujo.",
    art: `${box(9, 11, 46, 42, 4)}${bar(14, 17, 14, 3, INK)}<rect x="14" y="24" width="36" height="13" rx="2" fill="none" stroke="${INK}" stroke-dasharray="2.5 2.5"/><path d="M 14 24 L 50 37 M 50 24 L 14 37" stroke="${INK_SOFT}"/>${bar(14, 41, 22, 2, INK)}${bar(14, 45, 17, 2, INK)}<rect x="38" y="43.5" width="12" height="5.5" rx="2.75" fill="none" stroke="${INK}"/>`,
  },
  {
    id: "animation",
    label: "Animación",
    ask: "Formato: animación o microinteracción en CSS, con los estados clave lado a lado y la animación en bucle.",
    art: `${box(9, 9, 46, 31, 4)}<circle cx="32" cy="24.5" r="8.5" fill="${HEATHER}" opacity="0.35"/><path d="M 29.5 20 L 29.5 29 L 37 24.5 Z" fill="${HEATHER}"/>${bar(9, 46, 46, 4, "var(--tpl-fill)")}${bar(9, 46, 19, 4, HEATHER)}<circle cx="28" cy="48" r="3.6" fill="${HEATHER}" stroke="var(--tpl-paper)" stroke-width="1.4"/>`,
  },
  {
    id: "ui",
    label: "Pantallas web",
    ask: "Formato: pantallas web de escritorio a 1280 px.",
    art: `${box(14, 9, 41, 30, 3)}${box(9, 17, 41, 32, 3)}<rect x="13" y="22" width="9" height="22" rx="1.5" fill="var(--tpl-fill)"/>${bar(26, 23, 13, 3, CACTUS)}${bar(26, 29, 20, 2, INK)}${bar(26, 33, 16, 2, INK)}${bar(26, 38.5, 12, 5, CLAY)}`,
  },
  {
    id: "landing",
    label: "Landing",
    ask: "Formato: landing completa de marketing (hero, prueba social, beneficios, precios y cierre), a 1280 px.",
    art: `${box(9, 8, 46, 48, 4)}${bar(14, 13, 8, 2, INK)}${bar(40, 13, 10, 2, INK_SOFT)}${bar(20, 20, 24, 4, INK_STRONG)}${bar(24, 27, 16, 2, INK)}${bar(27, 32, 10, 4, CLAY)}<rect x="14" y="40" width="10" height="11" rx="1.5" fill="var(--tpl-fill)"/><rect x="27" y="40" width="10" height="11" rx="1.5" fill="var(--tpl-fill)"/><rect x="40" y="40" width="10" height="11" rx="1.5" fill="${CACTUS}" opacity="0.55"/>`,
  },
  {
    id: "dashboard",
    label: "Dashboard",
    ask: "Formato: dashboard de datos con KPIs, gráficos y una tabla, con datos verosímiles del proyecto.",
    art: `${box(9, 11, 46, 42, 4)}<rect x="14" y="16" width="10" height="7" rx="1.5" fill="var(--tpl-fill)"/><rect x="27" y="16" width="10" height="7" rx="1.5" fill="var(--tpl-fill)"/><rect x="40" y="16" width="10" height="7" rx="1.5" fill="${CACTUS}" opacity="0.6"/><path d="M 14 38 L 21 32 L 27 35 L 34 28 L 41 31 L 50 26" fill="none" stroke="${HEATHER}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>${bar(14, 43, 36, 2, INK)}${bar(14, 47, 30, 2, INK_SOFT)}`,
  },
  {
    id: "email",
    label: "Email HTML",
    ask: "Formato: email HTML de 600 px, con tablas y estilos en línea, compatible con clientes de correo.",
    art: `${box(13, 11, 38, 42, 4)}<circle cx="19.5" cy="18.5" r="2.6" fill="${HEATHER}"/>${bar(24.5, 15.5, 17, 2.4, INK_STRONG)}${bar(24.5, 19.5, 12, 1.8, INK)}<line x1="13" y1="25" x2="51" y2="25" stroke="var(--tpl-line)"/>${textLines(18, [29, 33, 37], [28, 28, 21])}${bar(22, 43.5, 20, 5.5, CLAY)}`,
  },
  {
    id: "diagram",
    label: "Diagrama",
    ask: "Formato: diagrama de flujo o arquitectura con cajas y conectores en SVG, rotulado en español.",
    art: `<path d="M 22 22 L 32 30 M 42 22 L 32 30 M 32 36 L 32 42" stroke="${INK}" stroke-width="1.4"/>${box(13, 13, 17, 9, 2)}${box(34, 13, 17, 9, 2)}${box(23.5, 28, 17, 9, 2)}<rect x="23.5" y="42" width="17" height="9" rx="2" fill="${HEATHER}"/>${bar(17, 16.5, 9, 2, INK)}${bar(38, 16.5, 9, 2, INK)}${bar(27.5, 31.5, 9, 2, INK)}`,
  },
  {
    id: "flier",
    label: "Afiche",
    ask: "Formato: afiche o flyer vertical (proporción A4), con un titular grande y una imagen protagonista.",
    art: `<rect x="16" y="8" width="32" height="48" rx="2.5" fill="var(--tpl-paper)" stroke="var(--tpl-line)"/>${bar(20, 13, 18, 3.4, INK_STRONG)}<rect x="20" y="20" width="24" height="16" rx="1.5" fill="${CACTUS}"/><circle cx="26" cy="25.5" r="2.2" fill="var(--tpl-paper)"/><path d="M 20 33 L 27 27 L 32 31 L 37 27.5 L 44 33.5 L 44 36 L 20 36 Z" fill="${INK_SOFT}"/>${bar(20, 40, 20, 2, INK)}${bar(20, 44, 16, 2, INK)}`,
  },
  {
    id: "pairing",
    label: "Color y tipografía",
    ask: "Formato: lámina de identidad con pares tipográficos, paleta con sus tonos y ejemplos de uso (botón, tarjeta, titular).",
    art: `${box(11, 11, 42, 42, 4)}<text x="17" y="34" font-family="Newsreader, Georgia, serif" font-size="17" fill="${INK_STRONG}">Aa</text>${bar(36, 20, 11, 2.2, INK)}${bar(36, 25, 8, 2.2, INK)}<rect x="16" y="40" width="8" height="8" rx="2" fill="${CLAY}"/><rect x="27" y="40" width="8" height="8" rx="2" fill="${HEATHER}"/><rect x="38" y="40" width="8" height="8" rx="2" fill="${CACTUS}"/>`,
  },
];

const BLANK = TEMPLATES[0] as MockupTemplate;
export const templateOf = (templateId: string): MockupTemplate => TEMPLATES.find((template) => template.id === templateId) ?? BLANK;

export const TemplateGrid = ({ value, onChange }: { value: string; onChange: (templateId: string) => void }) => {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <div className="tpl">
      <button type="button" className="tpl-head" aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)}>
        <span>Plantilla</span>
        {!isOpen ? <em>{templateOf(value).label}</em> : null}
        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
          <path d="m6 15 6-6 6 6" />
        </svg>
      </button>
      {isOpen ? (
        <div className="tpl-grid" role="radiogroup" aria-label="Plantilla">
          {TEMPLATES.map((template) => (
            <button key={template.id} type="button" role="radio" aria-checked={value === template.id} className="tpl-tile" onClick={() => onChange(template.id)}>
              <span className="tpl-well">
                <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true" dangerouslySetInnerHTML={{ __html: template.art }} />
              </span>
              <span className="tpl-label">{template.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};

export interface DesignSystem {
  id: string;
  label: string;
  fonts: string;
  /** Google Fonts families for the preview. */
  family: string;
  heading: string;
  body: string;
  background: string;
  surface: string;
  text: string;
  accent: string;
  radius: number;
}

export const PROJECT_SYSTEM = "project";
export const NO_SYSTEM = "none";

export const DESIGN_SYSTEMS: DesignSystem[] = [
  { id: "modernist", label: "Modernista", fonts: "Archivo", family: "Archivo:wght@400;600;800", heading: "Archivo", body: "Archivo", background: "#f3f2f2", surface: "#eae9e9", text: "#201e1d", accent: "#ec3013", radius: 0 },
  { id: "classical", label: "Clásico", fonts: "Cormorant Garamond / Lora", family: "Cormorant+Garamond:wght@400;600&family=Lora:wght@400;600", heading: "Cormorant Garamond", body: "Lora", background: "#f3f2f2", surface: "#eae9e9", text: "#201f1d", accent: "#b68235", radius: 4 },
  { id: "nocturne", label: "Nocturno", fonts: "Inter", family: "Inter:wght@400;500;600", heading: "Inter", body: "Inter", background: "#161826", surface: "#232532", text: "#e9e9ed", accent: "#9184d9", radius: 8 },
  { id: "organic", label: "Orgánico", fonts: "Caprasimo / Figtree", family: "Caprasimo&family=Figtree:wght@400;600", heading: "Caprasimo", body: "Figtree", background: "#f5ead8", surface: "#ebddc5", text: "#201e1d", accent: "#c67139", radius: 16 },
  { id: "broadsheet", label: "Periódico", fonts: "Source Serif 4", family: "Source+Serif+4:wght@400;600", heading: "Source Serif 4", body: "Source Serif 4", background: "#f3f2f2", surface: "#eae9e9", text: "#201e1d", accent: "#0088b0", radius: 2 },
  { id: "industry", label: "Industrial", fonts: "Barlow Condensed / Barlow", family: "Barlow:wght@400;500&family=Barlow+Condensed:wght@600", heading: "Barlow Condensed", body: "Barlow", background: "#f2f2f3", surface: "#e9e9ea", text: "#1d1f20", accent: "#5980a6", radius: 4 },
];

/** The request line for the chosen design system (the project's is written by the caller, with its own wording). */
export const designSystemLine = (systemId: string) => {
  const system = DESIGN_SYSTEMS.find((item) => item.id === systemId);
  if (!system) return "";
  return `Sistema de diseño «${system.label}»: titulares en ${system.heading}, texto en ${system.body} (Google Fonts), fondo ${system.background}, superficies ${system.surface}, texto ${system.text}, acento ${system.accent}, radio ${system.radius}px. Úsalo tal cual en vez de los estilos del proyecto; el contenido y los datos siguen siendo los del proyecto.`;
};

const radiusPx = (value: string | undefined, fallback: number) => {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? (value?.includes("rem") ? parsed * 16 : parsed) : fallback;
};

// The workspace's saved system drawn with the same preview card as the ready-made ones.
const asPreview = (system: WorkspaceDesignSystem, name: string): DesignSystem => {
  const heading = system.fonts.heading || system.fonts.body || "system-ui";
  const body = system.fonts.body || heading;
  const families = [...new Set([heading, body])].map((family) => `${family.replace(/ /g, "+")}:wght@400;600`).join("&family=");
  return {
    id: PROJECT_SYSTEM,
    label: name,
    fonts: heading === body ? heading : `${heading} / ${body}`,
    family: families,
    heading,
    body,
    background: system.colors.background ?? "#ffffff",
    surface: system.colors.surface ?? "#f3f3f2",
    text: system.colors.text ?? "#1d1d1f",
    accent: system.colors.accent ?? system.palette[0]?.value ?? "#1d1d1f",
    radius: radiusPx(system.radius.medium ?? system.radius.small, 8),
  };
};

/** The request line that pins a new mockup to the workspace's saved system. */
export const projectSystemLine = (system: WorkspaceDesignSystem | null | undefined) => {
  if (!system) return "";
  const parts: string[] = [];
  if (system.fonts.heading || system.fonts.body) parts.push(`titulares en ${system.fonts.heading || system.fonts.body}, texto en ${system.fonts.body || system.fonts.heading}`);
  const colors = Object.entries(system.colors).map(([key, value]) => `${key} ${value}`);
  if (colors.length) parts.push(`colores: ${colors.join(", ")}`);
  const radius = Object.entries(system.radius).map(([key, value]) => `${key} ${value}`);
  if (radius.length) parts.push(`radios: ${radius.join(", ")}`);
  if (system.components.length) parts.push(`componentes: ${system.components.join("; ")}`);
  if (system.rules.length) parts.push(`reglas: ${system.rules.join("; ")}`);
  return parts.length ? `Sistema de diseño guardado del proyecto (úsalo tal cual): ${parts.join(". ")}.` : "";
};

const previewDocument = (system: DesignSystem) => `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${system.family}&display=block"><style>
*{box-sizing:border-box}html,body{margin:0}body{width:400px;height:314px;padding:18px;background:${system.background};color:${system.text};font:400 15px/1.5 "${system.body}",sans-serif;overflow:hidden}
.k{font-size:12px;color:${system.accent};margin-bottom:6px}h1{margin:0 0 12px;font:600 44px/1.05 "${system.heading}",serif;letter-spacing:-0.015em}
.s{display:flex;gap:6px;margin:14px 0}.s i{flex:1;height:24px;border-radius:${system.radius * 0.35}px;border:1px solid #8080803f}
.d{display:grid;grid-template-columns:3fr 2fr;gap:12px}.c{background:${system.surface};border-radius:${system.radius}px;padding:14px}.c p{margin:0;font-size:14px;opacity:.85}
.b{display:inline-block;margin-top:12px;padding:7px 14px;border-radius:${system.radius}px;background:${system.accent};color:${system.background};font:600 13px "${system.heading}",sans-serif}
.m{border-radius:${system.radius * 0.5}px;background:color-mix(in srgb,${system.accent} 30%,${system.surface})}
</style></head><body><div class="k">${system.fonts}</div><h1>${system.label}</h1><div class="s">${[8, 18, 32, 50, 70, 100, 80, 60, 40].map((mix) => `<i style="background:color-mix(in srgb,${system.accent} ${mix}%,${mix > 70 ? "#000" : "#fff"})"></i>`).join("")}</div><div class="d"><div class="c"><p>Una idea clara, dicha en pocas palabras.</p><span class="b">Continuar</span></div><div class="m"></div></div></body></html>`;

const systemLabel = (systemId: string) => (systemId === PROJECT_SYSTEM ? "Del proyecto" : systemId === NO_SYSTEM ? "Ninguno" : (DESIGN_SYSTEMS.find((system) => system.id === systemId)?.label ?? "Del proyecto"));

interface DesignSystemPickerProps {
  value: string;
  onChange: (systemId: string) => void;
  workspaceName: string;
  /** The workspace's own system, once Mochi built it. */
  system: WorkspaceDesignSystem | null;
  isBuilding: boolean;
  buildError: string;
  onBuild: () => void;
}

export const DesignSystemPicker = ({ value, onChange, workspaceName, system, isBuilding, buildError, onBuild }: DesignSystemPickerProps) => {
  const control = usePopover();
  const pick = (systemId: string) => {
    onChange(systemId);
    control.close();
  };
  return (
    <>
      <button ref={control.triggerRef} type="button" className="ds-trigger" aria-expanded={control.isOpen} aria-controls={control.panelId} onClick={control.toggle}>
        <span className="ds-trigger-text">
          <span className="ds-trigger-label">Sistema de diseño</span>
          <b>{systemLabel(value)}</b>
        </span>
        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
          <path d="m6 15 6-6 6 6" />
        </svg>
      </button>
      <Popover control={control} label="Sistema de diseño" side="top" className="popover-ds">
        <div className="ds-project" data-ready={Boolean(system) || undefined}>
          {system ? (
            <button type="button" className="ds-card ds-card-project" aria-pressed={value === PROJECT_SYSTEM} onClick={() => pick(PROJECT_SYSTEM)}>
              <span className="ds-preview" aria-hidden="true">
                <iframe title="" srcDoc={previewDocument(asPreview(system, workspaceName || "Proyecto"))} sandbox="" loading="lazy" tabIndex={-1} />
              </span>
              <span className="ds-name">Del proyecto · {workspaceName}</span>
              <span className="ds-meta">{system.summary || `${system.fonts.body} · ${Object.keys(system.colors).length} colores`}</span>
            </button>
          ) : (
            <div className="ds-setup">
              <span>Arma el sistema de diseño de {workspaceName || "este workspace"} para que cada mockup salga con sus colores, tipografía y componentes.</span>
              <button type="button" className="btn primary" disabled={isBuilding} onClick={onBuild}>
                {isBuilding ? "Mochi está leyendo el proyecto…" : "Armar el sistema de diseño"}
              </button>
            </div>
          )}
          {system ? (
            <button type="button" className="ds-rebuild" disabled={isBuilding} onClick={onBuild}>
              {isBuilding ? "Leyendo el proyecto…" : "Volver a leer el proyecto"}
            </button>
          ) : null}
          {buildError ? (
            <p className="ds-error" role="alert">
              {buildError}
            </p>
          ) : null}
        </div>
        <div className="ds-own">
          <button type="button" className="ds-own-option" aria-pressed={value === PROJECT_SYSTEM} onClick={() => pick(PROJECT_SYSTEM)}>
            <b>Del proyecto</b>
            <span>{system ? "Con el sistema guardado." : `Mochi lee el código de ${workspaceName || "este proyecto"} al crear.`}</span>
          </button>
          <button type="button" className="ds-own-option" aria-pressed={value === NO_SYSTEM} onClick={() => pick(NO_SYSTEM)}>
            <b>Ninguno</b>
            <span>Mochi propone una dirección nueva.</span>
          </button>
        </div>
        <div className="ds-grid">
          {DESIGN_SYSTEMS.map((system) => (
            <button key={system.id} type="button" className="ds-card" aria-pressed={value === system.id} onClick={() => pick(system.id)}>
              <span className="ds-preview" aria-hidden="true">
                <iframe title="" srcDoc={previewDocument(system)} sandbox="" loading="lazy" tabIndex={-1} />
              </span>
              <span className="ds-name">{system.label}</span>
            </button>
          ))}
        </div>
      </Popover>
    </>
  );
};

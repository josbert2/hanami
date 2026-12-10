import { CloseX } from "@/components/icons/close-x";
import { useEffect, useMemo, useRef, useState } from "react";
import { notify } from "@/components/notify/notify";
import { type BackgroundTemplate, BUILTIN_TEMPLATES } from "./backgrounds-templates";
import { BUILTIN_BACKGROUND_NAMES, EXPORT_FLASH_MS, GL_FLOAT, GL_FLOAT_VEC4, GL_INT, HIDDEN_UNIFORM, IMPORTED_BACKGROUNDS_STORAGE_KEY, SPEED_MAX, SPEED_STEP, TEMPLATE_SWATCH_COLORS, USER_TEMPLATES_STORAGE_KEY } from "./backgrounds-constants";
import { buildExport } from "./utils/build-export";
import { hexToRgba } from "./utils/hex-to-rgba";
import { parseGrabShaders } from "./utils/parse-grab-shaders";
import { type ImportedBackground, readImported, readUserTemplates } from "./utils/read-saved-backgrounds";
import { rgbaToHex } from "./utils/rgba-to-hex";
import { sliderRange } from "./utils/slider-range";
import { useMochiPremium } from "@/utils/mochi-scripts";

// The colors a template shows on its chip: the palette it sets, or the shader's current one.
const swatchOf = (values: Record<string, number[]>, fallback: string[]) => {
  const colors = values["u_colors[0]"];
  const count = values.u_colors_length?.[0] ?? (colors ? colors.length / 4 : 0);
  return colors ? Array.from({ length: Math.min(count, TEMPLATE_SWATCH_COLORS) }, (_, index) => rgbaToHex(colors.slice(index * 4, index * 4 + 4))) : fallback;
};

const labelOf = (name: string) => name.replace(/^u_/, "").replace(/\[0\]$/, "").replace(/([a-z])([A-Z])/g, "$1 $2");

// «Fondos»: live WebGL shaders (vendor/mochi-premium.js) with their controls built from the shader's own uniforms,
// so any background captured with section-grab (consola) becomes a generator: import its js/grab-shaders.js, tweak,
// export a snippet.
export const BackgroundsView = () => {
  const [imported, setImported] = useState<ImportedBackground[]>(readImported);
  const [currentId, setCurrentId] = useState("gradiente");
  const [values, setValues] = useState<Record<string, number[]>>({});
  const [speed, setSpeed] = useState(1);
  const [isCopied, setIsCopied] = useState(false);
  const [userTemplates, setUserTemplates] = useState<BackgroundTemplate[]>(readUserTemplates);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backgroundRef = useRef<PremiumBackground | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const library = useMochiPremium();

  useEffect(() => {
    try {
      localStorage.setItem(IMPORTED_BACKGROUNDS_STORAGE_KEY, JSON.stringify(imported));
    } catch {}
  }, [imported, library]);

  const description = useMemo(() => library?.describe(currentId) ?? null, [library, currentId, imported]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !library) return;
    const background = library.mount(canvas, currentId);
    backgroundRef.current = background;
    setValues({});
    setSpeed(1);
    setTemplateId(null);
    return () => {
      background?.destroy();
      backgroundRef.current = null;
    };
  }, [library, currentId, imported]);

  useEffect(() => {
    try {
      localStorage.setItem(USER_TEMPLATES_STORAGE_KEY, JSON.stringify(userTemplates));
    } catch {}
  }, [userTemplates]);

  const change = (name: string, value: number[]) => {
    backgroundRef.current?.set(name, value);
    setValues((current) => ({ ...current, [name]: value }));
    setTemplateId(null);
  };

  // A template starts from the shader's own values, so nothing from the previous one stays behind.
  const applyTemplate = (template: BackgroundTemplate) => {
    const background = backgroundRef.current;
    if (!background || !description) return;
    for (const [name, uniform] of Object.entries(description.uniforms)) {
      if (description.ritmos && name in description.ritmos) continue;
      background.set(name, template.values[name] ?? uniform.valor);
    }
    background.setSpeed(template.speed);
    setValues(template.values);
    setSpeed(template.speed);
    setTemplateId(template.id);
  };

  const saveTemplate = () => {
    const name = window.prompt("Nombre del template", `Mi fondo ${userTemplates.length + 1}`)?.trim();
    if (!name) return;
    const fallback = description ? swatchOf(Object.fromEntries(Object.entries(description.uniforms).map(([key, uniform]) => [key, uniform.valor])), []) : [];
    const template: BackgroundTemplate = { id: `mio-${Date.now().toString(36)}`, name, backgroundId: currentId, values, speed, swatch: swatchOf(values, fallback) };
    setUserTemplates((current) => [...current, template]);
    setTemplateId(template.id);
    notify({ kind: "info", title: `Template «${name}» guardado` });
  };

  const templates = [...BUILTIN_TEMPLATES, ...userTemplates].filter((template) => template.backgroundId === currentId);
  const valueOf = (name: string, uniform: PremiumUniform) => values[name] ?? uniform.valor;

  const controls = description
    ? Object.entries(description.uniforms).filter(([name]) => !HIDDEN_UNIFORM.test(name) && !(description.ritmos && name in description.ritmos) && !description.resolucion?.includes(name))
    : [];

  const importFile = async (file: File) => {
    const specs = parseGrabShaders(await file.text());
    if (!specs.length) return notify({ kind: "error", title: "No encontré shaders", body: "Elige el js/grab-shaders.js de un ZIP de section-grab (consola)." });
    const stamp = Date.now().toString(36);
    const added = specs.map((spec, index) => ({ id: `importado-${stamp}-${index}`, name: `${file.name.replace(/\.js$/, "")} ${index + 1}`, spec }));
    for (const background of added) library?.register(background.id, background.spec);
    setImported((current) => [...current, ...added]);
    setCurrentId(added[0]?.id ?? currentId);
    notify({ kind: "info", title: `${added.length} fondo${added.length === 1 ? "" : "s"} importado${added.length === 1 ? "" : "s"}` });
  };

  const copyExport = async () => {
    const runtime = await fetch("/vendor/mochi-premium.js").then((response) => response.text());
    const importedSpec = imported.find((background) => background.id === currentId)?.spec ?? null;
    await navigator.clipboard.writeText(buildExport(runtime, currentId, importedSpec, values, speed));
    setIsCopied(true);
    window.setTimeout(() => setIsCopied(false), EXPORT_FLASH_MS);
  };

  const backgrounds = [...(library?.backgrounds ?? []).filter((id) => id in BUILTIN_BACKGROUND_NAMES).map((id) => ({ id, name: BUILTIN_BACKGROUND_NAMES[id] ?? id })), ...imported.map(({ id, name }) => ({ id, name }))];

  return (
    <section className="bg-view">
      <header className="bg-header">
        <div>
          <h1>Fondos</h1>
          <p>Shaders en vivo. Los controles salen del propio shader; importa los que copies con section-grab (consola).</p>
        </div>
        <div className="bg-header-actions">
          <input ref={fileRef} type="file" accept=".js,text/javascript" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); event.target.value = ""; }} />
          <button type="button" className="bg-btn" onClick={() => fileRef.current?.click()}>
            Importar grab-shaders.js
          </button>
          <button type="button" className="bg-btn is-primary" disabled={!library} onClick={() => void copyExport()}>
            {isCopied ? "Copiado" : "Copiar código"}
          </button>
        </div>
      </header>
      {library ? null : <p className="bg-empty">No cargó vendor/mochi-premium.js.</p>}
      <div className="bg-cols">
        <nav className="bg-list" aria-label="Fondos">
          {backgrounds.map((background) => (
            <button key={background.id} type="button" className="bg-item" aria-current={background.id === currentId} onClick={() => setCurrentId(background.id)}>
              {background.name}
              {background.id in BUILTIN_BACKGROUND_NAMES ? null : (
                <span
                  role="button"
                  tabIndex={0}
                  className="bg-item-remove"
                  aria-label={`Quitar ${background.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setImported((current) => current.filter((candidate) => candidate.id !== background.id));
                    if (background.id === currentId) setCurrentId("gradiente");
                  }}
                >
                  <CloseX />
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="bg-center">
          <div className="bg-templates" role="group" aria-label="Templates">
            {templates.map((template) => (
              <button key={template.id} type="button" className="bg-template" aria-pressed={template.id === templateId} onClick={() => applyTemplate(template)}>
                <span className="bg-template-swatch">
                  {template.swatch.slice(0, TEMPLATE_SWATCH_COLORS).map((color, index) => (
                    <i key={index} style={{ background: color }} />
                  ))}
                </span>
                {template.name}
                {template.id.startsWith("mio-") ? (
                  <span
                    role="button"
                    tabIndex={0}
                    className="bg-item-remove"
                    aria-label={`Borrar ${template.name}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setUserTemplates((current) => current.filter((candidate) => candidate.id !== template.id));
                    }}
                  >
                    <CloseX />
                  </span>
                ) : null}
              </button>
            ))}
            <button type="button" className="bg-template is-save" onClick={saveTemplate}>
              + Guardar como template
            </button>
          </div>
        <div className="bg-preview">
          <canvas key={`${currentId}-${imported.length}`} ref={canvasRef} className="bg-canvas" aria-label="Vista previa del fondo" />
        </div>
        </div>
        <aside className="bg-controls" aria-label="Controles">
          <label className="bg-control">
            <span>
              velocidad <em>{speed.toFixed(2)}</em>
            </span>
            <input type="range" min={0} max={SPEED_MAX} step={SPEED_STEP} value={speed} onChange={(event) => { const next = Number(event.target.value); setSpeed(next); backgroundRef.current?.setSpeed(next); }} />
          </label>
          {controls.map(([name, uniform]) => {
            const value = valueOf(name, uniform);
            if (uniform.tipo === GL_FLOAT_VEC4 && /color/i.test(name)) {
              const length = description?.uniforms[`${name.replace(/\[0\]$/, "")}_length`]?.valor[0] ?? value.length / 4;
              return (
                <div key={name} className="bg-control">
                  <span>{labelOf(name)}</span>
                  <div className="bg-colors">
                    {Array.from({ length }, (_, index) => (
                      <input
                        key={index}
                        type="color"
                        aria-label={`Color ${index + 1}`}
                        value={rgbaToHex(value.slice(index * 4, index * 4 + 4))}
                        onChange={(event) => { const next = [...value]; next.splice(index * 4, 4, ...hexToRgba(event.target.value)); change(name, next); }}
                      />
                    ))}
                  </div>
                </div>
              );
            }
            if (uniform.tipo !== GL_FLOAT && uniform.tipo !== GL_INT) return null;
            const current = value[0] ?? 0;
            const range = sliderRange(uniform.valor[0] ?? 0);
            return (
              <label key={name} className="bg-control">
                <span>
                  {labelOf(name)} <em>{Number.isInteger(current) ? current : current.toFixed(2)}</em>
                </span>
                <input type="range" min={range.min} max={range.max} step={uniform.tipo === GL_INT ? 1 : range.step} value={current} onChange={(event) => change(name, [Number(event.target.value)])} />
              </label>
            );
          })}
        </aside>
      </div>
    </section>
  );
};

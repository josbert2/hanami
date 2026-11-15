import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { gatherUrl } from "@/components/views/office/gather-images";
import { LENS_LAYOUT, LENS_LAYOUT_ID, officeTemplatesQuery, useChosenOfficeTemplateId, useOfficeTemplateStore } from "./team-office-layout";

const STYLE_NAMES: Record<string, string> = { Startup: "Startup", Eco: "Eco", Antique: "Clásica", Zen: "Zen" };
const DESK_TYPE_NAMES: Record<string, string> = { Open: "Abiertos", Hybrid: "Híbridos", Private: "Privados" };
const SIZES = [10, 20, 50, 80, 100, 150];
const LENS_PREVIEW_WIDTH_PX = 240;

const Chips = ({ label, options, value, onChange }: { label: string; options: readonly (readonly [string, string])[]; value: string; onChange: (value: string) => void }) => (
  <div className="tot-filter" role="radiogroup" aria-label={label}>
    <span>{label}</span>
    {options.map(([optionValue, optionLabel]) => (
      <button key={optionValue} type="button" role="radio" aria-checked={value === optionValue} className="tst-chip" onClick={() => onChange(optionValue)}>
        {optionLabel}
      </button>
    ))}
  </div>
);

// Plantillas: Gather's 61 office plans (and Lens' own) to use as this workspace's office, filtered like Gather's
// onboarding by style, kind of desks and size.
export const TeamOfficeTemplates = ({ workspaceId, onClose }: { workspaceId: string; onClose: () => void }) => {
  const templates = useQuery(officeTemplatesQuery);
  const currentId = useChosenOfficeTemplateId(workspaceId);
  const [style, setStyle] = useState("");
  const [deskType, setDeskType] = useState("");
  const [size, setSize] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopImmediatePropagation();
      onClose();
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  const shown = (templates.data ?? []).filter((template) => (!style || template.style === style) && (!deskType || template.deskType === deskType) && (!size || template.desks === Number(size)));
  const use = (templateId: string) => {
    useOfficeTemplateStore.getState().choose(workspaceId, templateId);
    onClose();
  };

  return (
    <div className="tot-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="tot" role="dialog" aria-modal="true" aria-label="Plantillas de oficina">
        <header className="tot-head">
          <div>
            <b>Plantillas de oficina</b>
            <span>Elige el plano de la oficina de este workspace. Lo que construyas en el Estudio queda guardado con cada plano.</span>
          </div>
          <button type="button" className="toa-icon" aria-label="Cerrar" onClick={onClose}>
            <svg fill="none" viewBox="0 0 14 14" aria-hidden="true">
              {CLOSE_X_PATHS}
            </svg>
          </button>
        </header>
        <div className="tot-filters">
          <Chips label="Estilo" value={style} onChange={setStyle} options={[["", "Todos"], ...Object.entries(STYLE_NAMES)]} />
          <Chips label="Escritorios" value={deskType} onChange={setDeskType} options={[["", "Todos"], ...Object.entries(DESK_TYPE_NAMES)]} />
          <Chips label="Tamaño" value={size} onChange={setSize} options={[["", "Todos"], ...SIZES.map((count) => [String(count), String(count)] as const)]} />
        </div>
        <div className="tot-grid">
          {!style && !deskType && !size ? (
            <button type="button" className={`tot-card${currentId === LENS_LAYOUT_ID ? " is-on" : ""}`} onClick={() => use(LENS_LAYOUT_ID)}>
              <span className="tot-thumb is-lens">
                <span className="tof" style={{ width: LENS_PREVIEW_WIDTH_PX, height: (LENS_LAYOUT.height * LENS_PREVIEW_WIDTH_PX) / LENS_LAYOUT.width }}>
                  <span className="map" style={{ display: "block", width: LENS_LAYOUT.width, height: LENS_LAYOUT.height, transform: `scale(${LENS_PREVIEW_WIDTH_PX / LENS_LAYOUT.width})`, transformOrigin: "top left" }} dangerouslySetInnerHTML={{ __html: LENS_LAYOUT.mapHtml ?? "" }} />
                </span>
              </span>
              <b>Oficina de Lens</b>
              <span>Con escritorios para los agentes y salas</span>
              {currentId === LENS_LAYOUT_ID ? <i className="tot-badge">En uso</i> : null}
            </button>
          ) : null}
          {templates.isPending ? <span className="toa-muted">Cargando plantillas…</span> : null}
          {templates.isFetched && !shown.length ? <span className="toa-muted">Ninguna plantilla con esos filtros. Prueba con «Todos» en alguno.</span> : null}
          {shown.map((template) => (
            <button key={template.id} type="button" className={`tot-card${currentId === template.id ? " is-on" : ""}`} onClick={() => use(template.id)}>
              <span className="tot-thumb">
                <img src={gatherUrl(template.thumb)} alt="" loading="lazy" />
              </span>
              <b>
                {STYLE_NAMES[template.style] ?? template.style} · {template.desks} escritorios
              </b>
              <span>{DESK_TYPE_NAMES[template.deskType] ?? template.deskType}</span>
              {currentId === template.id ? <i className="tot-badge">En uso</i> : null}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

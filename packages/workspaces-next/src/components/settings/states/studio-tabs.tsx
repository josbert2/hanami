import { STUDIO_TABS } from "./states-constants";
import { setStudioTab, toggleStudioUnify } from "./states-store";
import type { StudioTab } from "./states-types";
import { ArrowIcon } from "./studio-icons";

interface StudioTabsProps {
  tab: StudioTab;
  isUnified: boolean;
}

export const StudioTabs = ({ tab, isUnified }: StudioTabsProps) => (
  <div className="st-tabs" role="tablist" aria-label="Secciones de Estados">
    {STUDIO_TABS.map((item) => (
      <button key={item.id} type="button" className="st-tab" role="tab" data-st-tab={item.id} aria-selected={tab === item.id} onClick={() => setStudioTab(item.id)}>
        {item.label}
      </button>
    ))}
    <div className="st-unify">
      <button type="button" className="switch" role="switch" data-st-unify="" aria-checked={isUnified} aria-label="Unificar colores de estado" onClick={toggleStudioUnify}>
        <i></i>
      </button>
      <span>
        <b>Unificar colores de estado</b>
        <small>{isUnified ? "Un color por estado en la barra, la isla, Mochi y el mensaje fijado" : "Hoy Trabajando sale en lima, cian y azul"}</small>
      </span>
      <span className="st-was" aria-hidden="true">
        <i style={{ background: "#c6f432" }}></i>
        <i style={{ background: "#22d3ee" }}></i>
        <i style={{ background: "#3b9eff" }}></i>
        <ArrowIcon />
        <i style={{ background: "var(--state-working)" }}></i>
      </span>
    </div>
  </div>
);

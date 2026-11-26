import { useQuery } from "@tanstack/react-query";
import { doopQuery } from "@/components/settings/integrations/doop-group";
import { useCurrentView } from "@/hooks/use-current-view";
import { useGoToView } from "@/hooks/use-go-to-view";
import type { View } from "@/views";
import { NAV_FOOT_ICONS } from "./nav-foot-icons";
import { RAIL_ITEMS } from "./rail-items";

// Mockup manual-20261121-2200-pie-riel-disenador: Oficina, Director y Diseño salen del pie de la barra lateral y quedan
// al final del riel, en el grupo Vistas. Mismos íconos y handlers que tenían en el pie. Copiar (section-grab) también.
const VIEWS: View[] = ["office", "director", "doop", "refero", "copy"];
const VIEW_ITEMS = VIEWS.flatMap((view) => RAIL_ITEMS.filter((item) => item.view === view));

export const ToolRailViews = () => {
  const currentView = useCurrentView();
  const goToView = useGoToView();
  // Diseño abre Doop en su URL (una ventana llamada "doop", así otro clic trae la misma).
  const doopUrl = useQuery(doopQuery).data?.webUrl ?? "http://localhost:4300";
  return (
    <div className="tool-rail-views" role="group" aria-label="Vistas">
      {VIEW_ITEMS.map((item) =>
        item.view === "doop" ? (
          <a key={item.view} className="tool-rail-btn" data-view={item.view} href={doopUrl} target="doop" rel="noopener" aria-label={item.label} data-tip={`${item.title} · ${doopUrl}`}>
            {NAV_FOOT_ICONS[item.view] ?? item.icon}
          </a>
        ) : (
          <button key={item.view} type="button" className="tool-rail-btn" data-view={item.view} aria-current={item.view === currentView} aria-label={item.label} data-tip={item.title} onClick={() => void goToView(item.view)}>
            {NAV_FOOT_ICONS[item.view] ?? item.icon}
          </button>
        ),
      )}
    </div>
  );
};

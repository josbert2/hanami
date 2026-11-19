import { RAIL_ITEMS } from "@/components/shell/rail-items";
import { useGoToView } from "@/hooks/use-go-to-view";
import type { View } from "@/views";

const TOOL_VIEWS: View[] = ["ecosistema", "mockups", "doop", "riser", "bunker", "notes", "tabs", "copy"];
const TOOL_ITEMS = TOOL_VIEWS.flatMap((view) => RAIL_ITEMS.filter((item) => item.view === view));

// «Herramientas» at the foot of the settings menu: these open their own view, they aren't settings sections.
export const SettingsToolsNav = () => {
  const goToView = useGoToView();
  return (
    <div className="settings-nav-tools" role="group" aria-label="Herramientas">
      <span className="settings-nav-heading">Herramientas</span>
      {TOOL_ITEMS.map((item) => (
        <button key={item.view} type="button" className="settings-nav-item" title={item.title} onClick={() => void goToView(item.view)}>
          {item.icon}
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  );
};

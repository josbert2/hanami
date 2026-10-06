import { SettingsView } from "@/components/settings/settings-view";
import { useBodyView } from "@/hooks/use-body-view";
import { useCurrentView } from "@/hooks/use-current-view";
import { Rail } from "./rail";
import { Sidebar } from "./sidebar";
import { ViewPlaceholder } from "./view-placeholder";

export const AppShell = () => {
  const currentView = useCurrentView();
  useBodyView(currentView);
  return (
    <div className="app">
      <Rail currentView={currentView} />
      <Sidebar />
      <main className="main" id="main" />
      {currentView === "workspaces" ? null : currentView === "settings" ? <SettingsView /> : <ViewPlaceholder view={currentView} />}
    </div>
  );
};

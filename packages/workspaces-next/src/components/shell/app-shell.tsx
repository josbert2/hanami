import { EdgeNotes } from "@/components/edgenotes/edgenotes";
import { AfkLayer } from "@/components/settings/general/afk/afk-layer";
import { useBodyView } from "@/hooks/use-body-view";
import { useCurrentView } from "@/hooks/use-current-view";
import { Conversation } from "./conversation";
import { Rail } from "./rail";
import { Sidebar } from "./sidebar";
import { CurrentView } from "./current-view";

export const AppShell = () => {
  const currentView = useCurrentView();
  useBodyView(currentView);
  return (
    <div className="app">
      <Rail currentView={currentView} />
      <Sidebar />
      <Conversation />
      <CurrentView view={currentView} />
      <EdgeNotes />
      <AfkLayer />
    </div>
  );
};

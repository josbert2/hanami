import { useNavigate } from "@tanstack/react-router";
import { useSessionTabsStore } from "@/components/thread/session-tabs-store";
import "@/styles/settings-open-tabs.css";

// Ajustes tapa el hilo y sus pestañas: esta tira deja a mano las sesiones abiertas para volver de un clic.
export const SettingsOpenTabs = () => {
  const tabs = useSessionTabsStore((state) => state.tabs);
  const lastActiveSessionId = useSessionTabsStore((state) => state.lastActiveSessionId);
  const navigate = useNavigate();
  if (!tabs.length) return null;
  return (
    <nav className="settings-open-tabs" aria-label="Pestañas abiertas">
      {tabs.map((tab) => (
        <button
          key={tab.sessionId}
          type="button"
          className="settings-open-tab"
          aria-current={tab.sessionId === lastActiveSessionId}
          title={tab.title}
          onClick={() => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: tab.workspaceId, sessionId: tab.sessionId } })}
        >
          {tab.title || "Sesión"}
        </button>
      ))}
    </nav>
  );
};

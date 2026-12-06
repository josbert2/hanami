// Must run before anything reads localStorage: it scopes preferences to the active profile.
import "./live/profile-scope";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { queryClient } from "./query-client";
import { profilesQuery, sessionsQuery, syncStatusQuery, workspacesQuery } from "./api/queries";
import { readStoredText } from "./utils/read-stored-text";
import { startPrefsMirror } from "./live/prefs-mirror";
import { installUiSounds } from "./components/notify/utils/ui-sounds";
import { router } from "./router";
import "./styles/app.css";
import "./styles/squircles.css";
import "./styles/sidebar-nav.css";
import "./styles/composer-notices.css";
import "./styles/context-nudge.css";
import "./styles/sidebar-mini.css";
import "./styles/vault.css";
import "./styles/desktop.css";
import "./styles/btw-sheet.css";
import "./styles/composer-glass.css";
import "./styles/composer-premium.css";
import "./styles/notices-minimal.css";
import "./styles/palette-glass.css";
import "./styles/subagent-card.css";
import "./styles/permission-term.css";
import "./styles/sidebar-session-card.css";
import "./styles/sidebar-group-live.css";
import "./styles/sidebar-card-motion.css";
import "./styles/local-file-chip.css";
import "./styles/sidebar-premium.css";
import "./styles/bot-working.css";
import "./styles/bot-delegation.css";
import "./styles/nav-head-premium.css";
import "./styles/barra-premium.css";
import "./styles/surface-menu.css";

startPrefsMirror();
installUiSounds();

// Lo que la primera pantalla siempre pide, pedido ya y en paralelo: antes salía en cadena (sesiones → redirección →
// cuenta de Sync → shell → workspaces) y la app quedaba casi un segundo esperando entre una tanda y la otra.
void queryClient.prefetchQuery(syncStatusQuery);
void queryClient.prefetchQuery(workspacesQuery);
void queryClient.prefetchQuery(profilesQuery);
const openWorkspaceId = readStoredText("lens-ws-current");
if (openWorkspaceId) void queryClient.prefetchQuery(sessionsQuery(openWorkspaceId));

const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}

import { createRootRoute, createRoute, createRouter, notFound, redirect } from "@tanstack/react-router";
import { workspacesQuery } from "./api/queries";
import { useDialogsStore } from "./components/dialogs/dialogs-store";
import { queryClient } from "./query-client";
import { readStoredText } from "./utils/read-stored-text";
import { savePref } from "./utils/save-pref";
import { sessionToOpen } from "./utils/session-to-open";
import { isView } from "./views";
import { RootLayout } from "./routes/root-layout";

const rootRoute = createRootRoute({ component: RootLayout });
// A deep link (the Lens new tab makes them): ?workspace=<id>&session=<id> opens that place, ?new=workspace the create
// dialog. An unknown workspace falls back to the saved one. The redirects leave the parameters out of the URL.
const readDeepLink = async (searchStr: string) => {
  const params = new URLSearchParams(searchStr);
  if (params.get("new") === "workspace") useDialogsStore.getState().openNewWorkspace();
  const workspaceId = params.get("workspace");
  if (!workspaceId) return { workspaceId: null, sessionId: null, hasParams: params.has("new") };
  const workspaces = await queryClient.ensureQueryData(workspacesQuery).catch(() => []);
  const isKnown = workspaces.some((workspace) => workspace.id === workspaceId);
  return { workspaceId: isKnown ? workspaceId : null, sessionId: isKnown ? params.get("session") : null, hasParams: true };
};

// "/" reopens the workspace you had open (the legacy keeps it in lens-ws-current too), on its current session.
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: async ({ location }) => {
    const link = await readDeepLink(location.searchStr);
    if (link.workspaceId) savePref("lens-ws-current", link.workspaceId);
    if (link.workspaceId && link.sessionId) throw redirect({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: link.workspaceId, sessionId: link.sessionId }, replace: true });
    const savedWorkspaceId = link.workspaceId ?? readStoredText("lens-ws-current");
    if (!savedWorkspaceId) {
      if (link.hasParams) throw redirect({ to: "/", replace: true });
      return;
    }
    const sessionId = await sessionToOpen(savedWorkspaceId);
    if (sessionId) throw redirect({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: savedWorkspaceId, sessionId }, replace: true });
    throw redirect({ to: "/w/$workspaceId", params: { workspaceId: savedWorkspaceId }, replace: true });
  },
});
const workspaceRoute = createRoute({ getParentRoute: () => rootRoute, path: "/w/$workspaceId" });
const sessionRoute = createRoute({ getParentRoute: () => rootRoute, path: "/w/$workspaceId/s/$sessionId" });
const viewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/$view",
  beforeLoad: ({ params }) => {
    if (!isView(params.view) || params.view === "workspaces") throw notFound();
  },
});

export const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute, workspaceRoute, sessionRoute, viewRoute]), defaultPreload: "intent" });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

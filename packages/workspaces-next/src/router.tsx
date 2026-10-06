import { createRootRoute, createRoute, createRouter, notFound, redirect } from "@tanstack/react-router";
import { readStoredText } from "./utils/read-stored-text";
import { sessionToOpen } from "./utils/session-to-open";
import { isView } from "./views";
import { RootLayout } from "./routes/root-layout";

const rootRoute = createRootRoute({ component: RootLayout });
// "/" reopens the workspace you had open (the legacy keeps it in lens-ws-current too), on its current session.
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: async () => {
    const savedWorkspaceId = readStoredText("lens-ws-current");
    if (!savedWorkspaceId) return;
    const sessionId = await sessionToOpen(savedWorkspaceId);
    if (sessionId) throw redirect({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: savedWorkspaceId, sessionId } });
    throw redirect({ to: "/w/$workspaceId", params: { workspaceId: savedWorkspaceId } });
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

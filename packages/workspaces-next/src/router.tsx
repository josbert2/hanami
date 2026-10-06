import { createRootRoute, createRoute, createRouter, notFound } from "@tanstack/react-router";
import { isView } from "./views";
import { RootLayout } from "./routes/root-layout";

const rootRoute = createRootRoute({ component: RootLayout });
const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
const viewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/$view",
  beforeLoad: ({ params }) => {
    if (!isView(params.view) || params.view === "workspaces") throw notFound();
  },
});

export const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute, viewRoute]), defaultPreload: "intent" });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

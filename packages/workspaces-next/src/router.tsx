import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { FoundationCheck } from "./routes/foundation-check";
import { RootLayout } from "./routes/root-layout";

const rootRoute = createRootRoute({ component: RootLayout });
const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/", component: FoundationCheck });

export const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute]), defaultPreload: "intent" });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

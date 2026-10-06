import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";
import { NotificationHost } from "@/components/notify/notification-host";
import { ConfirmDialog } from "@/components/side-panel/confirm-dialog";
import { queryClient } from "@/query-client";
import "@/styles/app.css";
import { AfkLayer } from "../afk/afk-layer";
import { TmpSettingsMarkup } from "./tmp-settings-markup";

const section = new URLSearchParams(location.search).get("section") ?? "general";

const Harness = () => (
  <>
    <div className="app">
      <section className="settings" id="settings">
        <TmpSettingsMarkup isSectionShown={(key) => key === section} isNavCurrent={(key) => key === section} />
      </section>
    </div>
    <AfkLayer />
    <ConfirmDialog />
    <NotificationHost />
  </>
);

const router = createRouter({ routeTree: createRootRoute({ component: Harness }), history: createMemoryHistory({ initialEntries: ["/settings"] }) });
const rootElement = document.getElementById("root");
if (rootElement) {
  createRoot(rootElement).render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

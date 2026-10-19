// Must run before anything reads localStorage: it scopes preferences to the active profile.
import "./live/profile-scope";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { queryClient } from "./query-client";
import { startPrefsMirror } from "./live/prefs-mirror";
import { router } from "./router";
import "./styles/app.css";
import "./styles/squircles.css";
import "./styles/sidebar-nav.css";
import "./styles/composer-notices.css";
import "./styles/sidebar-mini.css";
import "./styles/video-split.css";
import "./styles/vault.css";
import "./styles/desktop.css";

startPrefsMirror();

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

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { CatalogoView } from "./catalogo-view";
import { ReferenciasView } from "./referencias-view";
import { loadPrefs } from "./prefs-store";
import "./styles.css";

const root = document.getElementById("root");
const view = new URLSearchParams(location.search).get("vista");
// The preferences come from Workspaces' SQLite before the first paint, so the app opens where you left it.
if (root)
  void loadPrefs().then(() =>
    createRoot(root).render(
    <StrictMode>
      {view === "referencias" ? <ReferenciasView /> : view === "componentes" ? <CatalogoView /> : <App />}
    </StrictMode>,
    ),
  );

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { loadPrefs } from "./prefs-store";
import "./styles.css";

const root = document.getElementById("root");
// The preferences come from Workspaces' SQLite before the first paint, so the app opens where you left it.
if (root)
  void loadPrefs().then(() =>
    createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
    ),
  );

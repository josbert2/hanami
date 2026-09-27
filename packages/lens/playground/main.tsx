// react-scan local (packages/scan), compilado en modo watch.
import { scan } from "react-scan";
import { Agentation } from "agentation";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./playground.css";

scan({ enabled: true });

createRoot(document.getElementById("root")!).render(
  <>
    <App />
    <Agentation endpoint="http://localhost:4747" appName="react-scan playground" />
  </>,
);

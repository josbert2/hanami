import { Agentation } from "agentation";
import { createRoot } from "react-dom/client";

// Agentation's toolbar on the app itself, so you can point at what to change here and send it to a Claude session
// (the agentation MCP on :4747). Only on this machine: a phone or another PC opening Workspaces doesn't get it.
const AGENTATION_ENDPOINT = "http://localhost:4747";

export const mountAgentation = () => {
  if (!["127.0.0.1", "localhost"].includes(window.location.hostname)) return;
  const host = document.createElement("div");
  host.id = "agentation-root";
  document.body.append(host);
  createRoot(host).render(<Agentation endpoint={AGENTATION_ENDPOINT} />);
};

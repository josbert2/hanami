import { AGENTATION_ENDPOINT, OWN_AGENTATION_MOUNT_TIMEOUT_MS, OWN_AGENTATION_POLL_MS } from "~web/constants";
import { isAgentationMounted } from "./agentation-bridge";

interface OwnAgentation {
  host: HTMLElement;
  unmount: () => void;
}

const OWN_HOST_ID = "react-scan-own-agentation";
const PORTAL_SELECTOR = "[data-agentation-portal]";

let ownAgentation: OwnAgentation | null = null;

const waitUntilMounted = () =>
  new Promise<boolean>((resolve) => {
    const startedAt = Date.now();
    const check = () => {
      if (isAgentationMounted()) return resolve(true);
      if (Date.now() - startedAt > OWN_AGENTATION_MOUNT_TIMEOUT_MS) return resolve(false);
      window.setTimeout(check, OWN_AGENTATION_POLL_MS);
    };
    check();
  });

// The app mounted its own Agentation after all (a route that loads it): ours steps aside so there are never two.
const removeWhenAppBringsItsOwn = () => {
  const intervalId = window.setInterval(() => {
    if (!ownAgentation) return window.clearInterval(intervalId);
    if (document.querySelectorAll(PORTAL_SELECTOR).length < 2) return;
    ownAgentation.unmount();
    ownAgentation.host.remove();
    ownAgentation = null;
    window.clearInterval(intervalId);
  }, OWN_AGENTATION_POLL_MS * 10);
};

// Apps decide where they load Agentation (Wasin only inside its dashboard). The lens brings one along so
// annotating works on every screen; it runs on the app's own React, which the app's bundler resolves.
export const ensureAgentationMounted = async () => {
  if (isAgentationMounted()) return true;
  try {
    const [reactDomClient, react, agentationModule] = await Promise.all([
      import("react-dom/client"),
      import("react"),
      import("agentation"),
    ]);
    if (isAgentationMounted()) return true;
    const host = document.createElement("div");
    host.id = OWN_HOST_ID;
    document.body.appendChild(host);
    const root = reactDomClient.createRoot(host);
    const OwnAgentationToolbar = () => agentationModule.Agentation({ endpoint: AGENTATION_ENDPOINT });
    root.render(react.createElement(OwnAgentationToolbar));
    ownAgentation = { host, unmount: () => root.unmount() };
    removeWhenAppBringsItsOwn();
  } catch {
    return false;
  }
  return waitUntilMounted();
};

import { AGENTATION_PORTAL_SELECTOR } from "~web/constants";

// Agentation renders its toolbar inside a shadow root under its portal, so `closest` alone can't see past the shadow boundary.
export const isAgentationElement = (element: unknown) => {
  if (!(element instanceof Element)) return false;
  const rootNode = element.getRootNode();
  const hostElement = rootNode instanceof ShadowRoot ? rootNode.host : element;
  return Boolean(hostElement.closest(AGENTATION_PORTAL_SELECTOR));
};

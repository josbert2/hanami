import type { NalaSnapshot } from "@/components/nala/nala-types";

// The corner iframe is same-origin, so her engine's debug snapshot (window.__nalaDebug) can be read directly.
export const readNalaSnapshot = (): NalaSnapshot | null => {
  const frameWindow = document.querySelector<HTMLIFrameElement>("iframe.nala-corner")?.contentWindow;
  if (!frameWindow) return null;
  try {
    const readSnapshot: unknown = Reflect.get(frameWindow, "__nalaDebug");
    return typeof readSnapshot === "function" ? readSnapshot() : null;
  } catch {
    return null;
  }
};

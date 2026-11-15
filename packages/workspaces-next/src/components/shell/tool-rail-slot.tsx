import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

export const RAIL_SLOTS = { agents: "tool-rail-agents", code: "tool-rail-code", run: "tool-rail-run" } as const;

// Renders its children inside one of the right bar's slots (they keep their props, state and handlers: only the DOM
// moves). Until the bar is on screen, nothing shows.
export const RailSlot = ({ slot, children }: { slot: keyof typeof RAIL_SLOTS; children: ReactNode }) => {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const find = () => setHost(document.getElementById(RAIL_SLOTS[slot]));
    find();
    if (document.getElementById(RAIL_SLOTS[slot])) return;
    const observer = new MutationObserver(() => document.getElementById(RAIL_SLOTS[slot]) && (find(), observer.disconnect()));
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [slot]);
  return host ? createPortal(children, host) : null;
};

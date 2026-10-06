import { useLiveEvent } from "@/live/use-live-event";
import { useSidePanelStore } from "./side-panel-store";
import type { Terminal } from "./side-panel-types";
import { isRecord } from "./utils/is-record";

const isTerminal = (value: unknown): value is Terminal =>
  isRecord(value) &&
  typeof value.id === "string" &&
  typeof value.workspaceId === "string" &&
  typeof value.command === "string";

// The terminals' live events: a terminal started or changed, a chunk of its output, or one removed.
export const useSidePanelLiveEvents = () => {
  useLiveEvent("terminal", (event) => {
    if (isTerminal(event.terminal)) useSidePanelStore.getState().receiveTerminal(event.terminal);
  });
  useLiveEvent("terminal-output", (event) => {
    if (typeof event.id === "string" && typeof event.chunk === "string")
      useSidePanelStore.getState().appendTerminalOutput(event.id, event.chunk);
  });
  useLiveEvent("terminal-removed", (event) => {
    if (typeof event.id === "string") useSidePanelStore.getState().removeTerminal(event.id);
  });
};

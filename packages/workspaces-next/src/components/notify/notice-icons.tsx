import type { ReactNode } from "react";
import type { NotifyKind } from "./notify-types";

export const LIVE_NOTICE_ICONS: Partial<Record<NotifyKind, ReactNode>> = {
  mentor: (
    <svg viewBox="0 0 24 24" width="14" height="14">
      <path d="M3.5 20.5l11-11M12.5 7.5l2-2 4 4-2 2"></path>
      <path d="M9 2.5l.6 1.6 1.6.6-1.6.6L9 6.9l-.6-1.6-1.6-.6 1.6-.6z"></path>
    </svg>
  ),
  finished: (
    <svg viewBox="0 0 24 24" width="14" height="14">
      <path d="M20 6 9 17l-5-5"></path>
    </svg>
  ),
  approval: (
    <svg viewBox="0 0 24 24" width="14" height="14">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path>
    </svg>
  ),
  question: (
    <svg viewBox="0 0 24 24" width="14" height="14">
      <circle cx="12" cy="12" r="9"></circle>
      <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"></path>
    </svg>
  ),
  error: (
    <svg viewBox="0 0 24 24" width="14" height="14">
      <circle cx="12" cy="12" r="9"></circle>
      <path d="M12 8v4M12 16h.01"></path>
    </svg>
  ),
};

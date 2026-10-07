import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSessionTabsStore } from "./session-tabs-store";
import { SESSION_TAB_NOTICE_MS } from "./thread-constants";

// The notice after closing a tab (or when one had to go over the cap), centered over the thread right above the
// composer, with «Deshacer» when the close can be undone.
export const SessionTabsNotice = ({ onUndo }: { onUndo: () => void }) => {
  const notice = useSessionTabsStore((state) => state.notice);
  const hideNotice = useSessionTabsStore((state) => state.hideNotice);
  const [host, setHost] = useState<HTMLElement | null>(null);
  // The text stays while the notice fades out.
  const [shown, setShown] = useState(notice);
  if (notice && notice !== shown) setShown(notice);

  useEffect(() => setHost(document.getElementById("thread")), []);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(hideNotice, SESSION_TAB_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice, hideNotice]);
  useEffect(() => hideNotice, [hideNotice]);

  if (!host) return null;
  return createPortal(
    <div className={`tabbar-notice${notice ? " is-on" : ""}`} role="status" aria-live="polite">
      <span className="tabbar-notice-text">{shown?.text}</span>
      {shown?.canUndo ? (
        <button
          type="button"
          className="tabbar-notice-undo"
          tabIndex={notice ? 0 : -1}
          onClick={() => {
            hideNotice();
            onUndo();
          }}
        >
          Deshacer
        </button>
      ) : null}
    </div>,
    host,
  );
};

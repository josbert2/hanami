import { useState } from "react";
import { MAX_VISIBLE_NOTICES } from "./composer-constants";
import { NOTICE_ICONS } from "./composer-icons";
import type { ComposerNotice } from "./composer-types";

interface ComposerNoticesProps {
  notices: ComposerNotice[];
  onAction: (noticeId: string) => void;
  onDismiss: (noticeId: string) => void;
}

// Heads-ups docked on top of the composer: up to three, the rest fold into "+N avisos más".
export const ComposerNotices = ({ notices, onAction, onDismiss }: ComposerNoticesProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const overflow = !isExpanded && notices.length > MAX_VISIBLE_NOTICES ? notices.length - (MAX_VISIBLE_NOTICES - 1) : 0;
  const shown = overflow ? notices.slice(0, MAX_VISIBLE_NOTICES - 1) : notices;
  return (
    <div className="composer-notices" id="composer-notices">
      {shown.map((notice) => (
        <div className="notice" data-notice={notice.id} key={notice.id}>
          <span className="notice-icon">{NOTICE_ICONS[notice.icon]}</span>
          <strong>{notice.title}</strong>
          <span className="notice-text">{notice.text}</span>
          <span className="spacer"></span>
          {notice.action ? (
            <button type="button" className="notice-action" data-notice-action={notice.id} onClick={() => onAction(notice.id)}>
              {notice.action}
            </button>
          ) : null}
          {notice.dismiss ? (
            <button type="button" className="notice-dismiss" data-notice-dismiss={notice.id} aria-label="Descartar" onClick={() => onDismiss(notice.id)}>
              ✕
            </button>
          ) : null}
        </div>
      ))}
      {overflow ? (
        <button type="button" className="notice notice-more" data-notices-more onClick={() => setIsExpanded(true)}>
          +{overflow} aviso{overflow === 1 ? "" : "s"} más
        </button>
      ) : isExpanded && notices.length > MAX_VISIBLE_NOTICES ? (
        <button type="button" className="notice notice-more" data-notices-more onClick={() => setIsExpanded(false)}>
          Mostrar menos
        </button>
      ) : null}
    </div>
  );
};

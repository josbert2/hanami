import { LiveNoticeRow } from "@/components/notify/live-notice-row";
import { useNotifyStore } from "@/components/notify/notify-store";
import { useLiveNotices } from "@/components/notify/use-live-notices";
import { useState } from "react";
import { DEMO_NOTICES, MAX_VISIBLE_NOTICES } from "./composer-constants";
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
  const { notices: liveNotices, keyedId } = useLiveNotices();
  const demoNotices = useNotifyStore((store) => store.demoNotices);
  // Live notices (permissions, questions, finished runs) come first, then the "Ver ejemplos" samples while they
  // show; all share the "+N avisos más" fold.
  const entries = [
    ...liveNotices.map((notice) => ({ key: `live-${notice.renderKey}`, node: <LiveNoticeRow key={`live-${notice.renderKey}`} notice={notice} isKeyed={notice.id === keyedId} /> })),
    ...[...(demoNotices ? DEMO_NOTICES : []), ...notices].map((notice) => ({
      key: notice.id,
      node: (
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
      ),
    })),
  ];
  const overflow = !isExpanded && entries.length > MAX_VISIBLE_NOTICES ? entries.length - (MAX_VISIBLE_NOTICES - 1) : 0;
  const shown = overflow ? entries.slice(0, MAX_VISIBLE_NOTICES - 1) : entries;
  return (
    <div className="composer-notices" id="composer-notices">
      {shown.map((entry) => entry.node)}
      {overflow ? (
        <button type="button" className="notice notice-more" data-notices-more onClick={() => setIsExpanded(true)}>
          +{overflow} aviso{overflow === 1 ? "" : "s"} más
        </button>
      ) : isExpanded && entries.length > MAX_VISIBLE_NOTICES ? (
        <button type="button" className="notice notice-more" data-notices-more onClick={() => setIsExpanded(false)}>
          Mostrar menos
        </button>
      ) : null}
    </div>
  );
};

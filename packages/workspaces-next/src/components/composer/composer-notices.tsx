import { LiveNoticeRow } from "@/components/notify/live-notice-row";
import { useNotifyStore } from "@/components/notify/notify-store";
import { useLiveNotices } from "@/components/notify/use-live-notices";
import { DEMO_NOTICES } from "./composer-constants";
import { NOTICE_ICONS } from "./composer-icons";
import type { ComposerNotice } from "./composer-types";

interface ComposerNoticesProps {
  notices: ComposerNotice[];
  onAction: (noticeId: string, isSecondary?: boolean) => void;
  onDismiss: (noticeId: string) => void;
}

// Heads-ups docked on top of the composer. Two or more make a stack (styles/composer-notices.css): the first one docked,
// the rest peeking behind it, and hovering or focusing the stack lays them all out.
export const ComposerNotices = ({ notices, onAction, onDismiss }: ComposerNoticesProps) => {
  const { notices: liveNotices, keyedId } = useLiveNotices();
  const demoNotices = useNotifyStore((store) => store.demoNotices);
  // Live notices (permissions, questions, finished runs) come first, then the "Ver ejemplos" samples while they
  // show.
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
          {notice.secondaryAction ? (
            <button type="button" className="notice-action" data-notice-action={`${notice.id}-secondary`} onClick={() => onAction(notice.id, true)}>
              {notice.secondaryAction}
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
  const isStack = entries.length > 1;
  return (
    <div className={isStack ? "composer-notices is-stack" : "composer-notices"} id="composer-notices">
      {entries.map((entry) => entry.node)}
    </div>
  );
};

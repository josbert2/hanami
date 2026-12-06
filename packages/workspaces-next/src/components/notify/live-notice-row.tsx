import { memo } from "react";
import { KeyHint } from "./key-hint";
import { LIVE_NOTICE_ICONS } from "./notice-icons";
import { dismissNotification } from "./notify";
import type { ShownNotice } from "./notify-types";

interface LiveNoticeRowProps {
  notice: ShownNotice;
  isKeyed: boolean;
}

// One notification docked above the composer (the default "composer" style), same markup as the legacy's notices.
export const LiveNoticeRow = memo(({ notice, isKeyed }: LiveNoticeRowProps) => (
  <div className="notice" data-notice={notice.id} data-kind={notice.kind}>
    <span className="notice-icon">{LIVE_NOTICE_ICONS[notice.kind]}</span>
    <strong>{notice.title}</strong>
    <span className="notice-text" dangerouslySetInnerHTML={{ __html: notice.body }} />
    <span className="spacer"></span>
    {notice.actions.map((action, actionIndex) => (
      <button
        type="button"
        key={action.label}
        className={`notice-action${action.tone ? ` is-${action.tone}` : ""}`}
        data-live-notice={notice.id}
        data-live-action={actionIndex}
        onClick={() => {
          action.run();
          dismissNotification(notice.id);
        }}
      >
        {action.label}
        <KeyHint isShown={isKeyed} actionIndex={actionIndex} />
      </button>
    ))}
    <button type="button" className="notice-dismiss" data-notice-dismiss={notice.id} aria-label="Descartar" onClick={() => dismissNotification(notice.id)}>
      ✕
    </button>
  </div>
));

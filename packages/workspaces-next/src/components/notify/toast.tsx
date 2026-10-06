import { memo } from "react";
import { Mochi } from "@/components/mochi/mochi";
import { KeyHint } from "./key-hint";
import { dismissNotification } from "./notify";
import { MOCHI_FOR, TOAST_MOCHI_PX } from "./notify-constants";
import type { ShownNotice } from "./notify-types";

interface ToastProps {
  notice: ShownNotice;
  isKeyed: boolean;
}

export const Toast = memo(({ notice, isKeyed }: ToastProps) => (
  <div className={`toast is-${notice.kind}${notice.isLeaving ? " is-leaving" : ""}`}>
    <Mochi sizePx={TOAST_MOCHI_PX} state={MOCHI_FOR[notice.kind] ?? "idle"} />
    <div className="toast-body">
      <div className="toast-title">
        <strong>{notice.title}</strong>
        <button type="button" className="toast-close" aria-label="Cerrar aviso" onClick={() => dismissNotification(notice.id)}>
          ✕
        </button>
      </div>
      {notice.body ? <div className="toast-text" dangerouslySetInnerHTML={{ __html: notice.body }} /> : null}
      {notice.actions.length ? (
        <div className="toast-actions">
          {notice.actions.map((action, actionIndex) => (
            <button
              type="button"
              key={action.label}
              className={`toast-action${action.tone ? ` is-${action.tone}` : ""}`}
              data-action={actionIndex}
              onClick={() => {
                action.run();
                dismissNotification(notice.id);
              }}
            >
              {action.label}
              <KeyHint isShown={isKeyed && notice.keys} actionIndex={actionIndex} />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  </div>
));

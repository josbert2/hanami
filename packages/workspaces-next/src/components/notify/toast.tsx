import { useQuery } from "@tanstack/react-query";
import { memo } from "react";
import { workspacesQuery } from "@/api/queries";
import { Mochi } from "@/components/mochi/mochi";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { mochiOutfitFor } from "@/utils/mochi-outfit-for";
import { KeyHint } from "./key-hint";
import { dismissNotification } from "./notify";
import { MOCHI_FOR, TOAST_MOCHI_PX } from "./notify-constants";
import type { ShownNotice } from "./notify-types";

interface ToastProps {
  notice: ShownNotice;
  isKeyed: boolean;
}

const KIND_LABEL: Partial<Record<ShownNotice["kind"], string>> = { finished: "Terminó", approval: "Pide permiso", question: "Pregunta", error: "Error" };

// A notice about a workspace wears that workspace's Mochi (its color and accessories) on a tile of its color,
// with the workspace and what happened as a chip, so you know whose it is before reading.
export const Toast = memo(({ notice, isKeyed }: ToastProps) => {
  const { data: workspaces } = useQuery({ ...workspacesQuery, enabled: Boolean(notice.workspaceId) });
  const workspace = notice.workspaceId ? workspaces?.find((candidate) => candidate.id === notice.workspaceId) : undefined;
  const kindLabel = KIND_LABEL[notice.kind];
  return (
    <div className={`toast is-${notice.kind}${workspace ? " has-ws" : ""}${notice.isLeaving ? " is-leaving" : ""}`} style={workspace ? { "--ws": workspace.color } : undefined}>
      <span className="toast-mochi">
        <Mochi sizePx={TOAST_MOCHI_PX} state={MOCHI_FOR[notice.kind] ?? "idle"} color={workspace ? mochiColorFor(workspace) : ""} outfit={workspace ? mochiOutfitFor(workspace) : ""} />
      </span>
      <div className="toast-body">
        {workspace ? (
          <div className="toast-meta">
            <i className="toast-ws-dot" />
            <span className="toast-ws">{workspace.name}</span>
            {kindLabel ? <span className="toast-kind">{kindLabel}</span> : null}
          </div>
        ) : null}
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
  );
});

import type { Workspace } from "@/api/types";
import { relativeTime } from "@/utils/relative-time";
import { SessionTabIcon, SessionTabState, TAB_SHORTCUT_KEYS } from "./session-tab-parts";
import { isBusyStatus, SESSION_TAB_STATUS_LABEL, type SessionTabStatus } from "./use-session-tab-statuses";

export interface SessionTabCardData {
  key: string;
  left: number;
  top: number;
  title: string;
  workspace: Workspace | undefined;
  status: SessionTabStatus;
  activity: string;
  lastModified: number;
  number: string;
  isDraft: boolean;
  foreignProfile?: string;
}

// Hovering a tab: the whole title, its workspace and branch, and what is going on in it.
export const SessionTabCard = ({ card }: { card: SessionTabCardData | null }) => {
  const label = card ? SESSION_TAB_STATUS_LABEL[card.status] : "";
  const branch = card?.workspace?.git?.branch;
  return (
    <div className={`tabbar-card${card ? " is-on" : ""}`} aria-hidden="true" style={card ? { left: card.left, top: card.top } : undefined}>
      {card ? (
        <>
          <div className="tabbar-card-head">
            <SessionTabIcon workspace={card.workspace} />
            <span>{card.workspace?.name}</span>
            {branch ? (
              <>
                <span>·</span>
                <span className="mono">{branch}</span>
              </>
            ) : null}
          </div>
          <div className="tabbar-card-title">{card.title}</div>
          {card.foreignProfile ? <div className="tabbar-card-status is-quiet">Es del perfil {card.foreignProfile}: la ves aquí, pero no queda en tus pestañas.</div> : null}
          {label ? (
            <div className="tabbar-card-status">
              <SessionTabState status={card.status} />
              <span>
                {label}
                {card.activity && isBusyStatus(card.status) ? ` · ${card.activity}` : ""}
              </span>
            </div>
          ) : (
            <div className="tabbar-card-status is-quiet">{card.isDraft && !card.foreignProfile ? "Borrador: aún no le pides nada" : card.lastModified ? `Última actividad ${relativeTime(card.lastModified)}` : "Sin actividad nueva"}</div>
          )}
          <div className="tabbar-card-foot">
            {card.number ? (
              <>
                {TAB_SHORTCUT_KEYS.map((key) => (
                  <kbd key={key}>{key}</kbd>
                ))}
                <kbd>{card.number}</kbd>
                <span>&nbsp;·&nbsp;</span>
              </>
            ) : null}
            <span>clic con la rueda o Supr para cerrar</span>
          </div>
        </>
      ) : null}
    </div>
  );
};

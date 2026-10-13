import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError, apiRequest } from "@/api/client";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { notify } from "@/components/notify/notify";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { useFavicon } from "@/hooks/use-favicon";
import { useNow } from "@/hooks/use-now";
import "@/styles/settings-workspaces.css";
import { relativeTime } from "@/utils/relative-time";
import { settingsWorkspacesQuery } from "../general/general-queries";
import type { SettingsWorkspace } from "../general/general-types";

interface Commit {
  sha: string;
  author: string;
  at: number;
  subject: string;
}

interface Overview {
  isRepo: boolean;
  commits: Commit[];
  activity: number[];
  devUrl: string;
  devUp: boolean | null;
}

interface Remote {
  upstream: string | null;
  ahead: number;
  behind: number;
}

const OVERVIEW_STALE_MS = 60_000;
const overviewQuery = (workspaceId: string) => ({
  queryKey: ["workspaces", workspaceId, "overview"],
  queryFn: () => apiRequest<Overview>(`/workspaces/${workspaceId}/overview`),
  staleTime: OVERVIEW_STALE_MS,
});
const remoteQuery = (workspaceId: string) => ({
  queryKey: ["workspaces", workspaceId, "remote"],
  queryFn: () => apiRequest<Remote>(`/workspaces/${workspaceId}/remote`),
  staleTime: OVERVIEW_STALE_MS,
});

const shortUrl = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

const BranchIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="6" cy="6" r="2.4" />
    <circle cx="6" cy="18" r="2.4" />
    <circle cx="18" cy="8" r="2.4" />
    <path d="M6 8.4v7.2M18 10.4c0 4-6 3-11 5.6" />
  </svg>
);

const GearIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const PullIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
  </svg>
);

const OpenIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M14 4h6v6M20 4l-8.5 8.5M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" />
  </svg>
);

const ChatIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8.5 19H8c-4 0-6-1-6-6V8c0-4 2-6 6-6h8c4 0 6 2 6 6v5c0 4-2 6-6 6h-.5a1 1 0 0 0-.8.4l-1.5 2c-.66.88-1.74.88-2.4 0l-1.5-2a1.1 1.1 0 0 0-.8-.4Z" />
    <path d="M7 8h10M7 13h6" />
  </svg>
);

const WorkspaceIcon = ({ workspace }: { workspace: SettingsWorkspace }) => {
  const favicon = useFavicon(workspace.id);
  return (
    <span className="wso-icon" style={{ "--c": workspace.color }}>
      {workspace.icon !== "letter" && favicon ? <img src={favicon} alt="" /> : (workspace.name[0] ?? "?").toUpperCase()}
    </span>
  );
};

// Commits per day for two weeks, oldest first: brighter, more commits.
const Heat = ({ activity }: { activity: number[] }) => {
  const most = Math.max(1, ...activity);
  return (
    <div className="wso-heat" role="img" aria-label={`${activity.reduce((total, day) => total + day, 0)} commits en 14 días`}>
      {activity.map((count, index) => (
        <i key={index} title={`${count} commit${count === 1 ? "" : "s"}`} style={{ opacity: count ? 0.3 + (0.7 * count) / most : undefined }} data-empty={count ? undefined : ""} />
      ))}
    </div>
  );
};

interface Reasons {
  behind: number;
  dirty: number;
  isDevDown: boolean;
}

const reasonText = ({ behind, dirty, isDevDown }: Reasons, branch: string, devUrl: string) =>
  [
    behind ? `${behind} commit${behind === 1 ? "" : "s"} nuevo${behind === 1 ? "" : "s"} en origin/${branch}` : "",
    dirty ? `${dirty} cambio${dirty === 1 ? "" : "s"} sin commitear` : "",
    isDevDown ? `${shortUrl(devUrl)} no responde` : "",
  ]
    .filter(Boolean)
    .join(" · ");

interface CardProps {
  workspace: SettingsWorkspace;
  overview: Overview | undefined;
  remote: Remote | undefined;
  reasons: Reasons;
  now: number;
}

const WorkspaceCard = ({ workspace, overview, remote, reasons, now }: CardProps) => {
  const queryClient = useQueryClient();
  const openWorkspace = useOpenWorkspace();
  const openSettings = useDialogsStore((state) => state.openWorkspaceSettings);
  const [isPulling, setIsPulling] = useState(false);
  const branch = workspace.git?.branch ?? "";
  const needsYou = Boolean(reasons.behind || reasons.dirty || reasons.isDevDown);
  const last = overview?.commits[0];

  const pull = async () => {
    setIsPulling(true);
    try {
      await apiRequest(`/workspaces/${workspace.id}/remote/pull`, { method: "POST" });
      notify({ kind: "info", title: `${workspace.name} al día`, body: `Bajé los cambios de origin/${branch}` });
    } catch (error) {
      notify({ kind: "error", title: `No pude bajar los cambios de ${workspace.name}`, body: error instanceof ApiError ? error.message : String(error) });
    } finally {
      setIsPulling(false);
      void queryClient.invalidateQueries({ queryKey: ["workspaces", workspace.id] });
      void queryClient.invalidateQueries({ queryKey: settingsWorkspacesQuery.queryKey });
    }
  };

  return (
    <article className="wso-card" data-attention={needsYou || undefined}>
      <header>
        <WorkspaceIcon workspace={workspace} />
        <div className="wso-who">
          <b>{workspace.name}</b>
          {branch ? (
            <span className="wso-chip">
              <BranchIcon />
              {branch}
              {remote?.ahead ? <em>↑{remote.ahead}</em> : null}
            </span>
          ) : (
            <span className="wso-chip is-muted">{overview && !overview.isRepo ? "Sin git" : "…"}</span>
          )}
        </div>
        <button type="button" className="wso-btn is-icon" aria-label={`Ajustes de ${workspace.name}`} title="Ajustes del workspace" onClick={() => openSettings(workspace.id)}>
          <GearIcon />
        </button>
      </header>
      {needsYou ? (
        <p className="wso-why">
          <i />
          {reasonText(reasons, branch, overview?.devUrl ?? "")}
        </p>
      ) : null}
      {overview ? <Heat activity={overview.activity} /> : <div className="wso-heat is-loading" />}
      <div className="wso-last">
        {last ? (
          <>
            <code>{last.sha.slice(0, 7)}</code>
            <span title={last.subject}>{last.subject}</span>
            <small>
              {last.author} · {relativeTime(last.at, now)}
            </small>
          </>
        ) : (
          <span className="wso-muted">{overview && !overview.isRepo ? "Sin historia de git" : overview ? "Todavía sin commits" : "Leyendo la historia…"}</span>
        )}
      </div>
      <footer>
        <span className="wso-meta">
          <ChatIcon />
          {workspace.sessionCount ?? 0} · {workspace.lastActivity ? relativeTime(workspace.lastActivity, now) : "sin sesiones"}
        </span>
        {overview?.devUrl ? (
          <a className="wso-url" href={overview.devUrl} target="_blank" rel="noreferrer">
            <i data-up={overview.devUp ? "" : undefined} />
            {shortUrl(overview.devUrl)}
          </a>
        ) : (
          <span className="wso-url is-muted">Sin URL de dev</span>
        )}
      </footer>
      {needsYou ? (
        <div className="wso-actions">
          <button type="button" className="wso-btn is-primary" onClick={() => void openWorkspace(workspace.id)}>
            <OpenIcon />
            Abrir
          </button>
          {reasons.behind ? (
            <button type="button" className="wso-btn is-hot" disabled={isPulling} onClick={() => void pull()}>
              <PullIcon />
              {isPulling ? "Bajando…" : "Bajar cambios"}
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
};

// Ajustes → Workspaces: every project with its branch, what's off (behind the remote, uncommitted changes, the dev
// server down) and the last commit; the ones that need you first.
export const WorkspacesOverview = () => {
  const now = useNow();
  const workspaces = useQuery(settingsWorkspacesQuery);
  const shown = (workspaces.data ?? []).filter((workspace) => !workspace.archived);
  const overviews = useQueries({ queries: shown.map((workspace) => overviewQuery(workspace.id)) });
  const remotes = useQueries({ queries: shown.map((workspace) => ({ ...remoteQuery(workspace.id), enabled: Boolean(workspace.git?.branch) })) });

  const cards = shown.map((workspace, index) => {
    const overview = overviews[index]?.data;
    const remote = remotes[index]?.data;
    const reasons: Reasons = { behind: remote?.behind ?? 0, dirty: workspace.git?.dirtyFiles ?? 0, isDevDown: overview?.devUp === false };
    return { workspace, overview, remote, reasons, needsYou: Boolean(reasons.behind || reasons.dirty || reasons.isDevDown) };
  });
  const needYou = cards.filter((card) => card.needsYou);
  const calm = cards.filter((card) => !card.needsYou);

  if (workspaces.isLoading) return <div className="wso-grid is-loading">{[0, 1, 2].map((index) => <div key={index} className="wso-card is-skeleton" />)}</div>;

  const group = (title: string, list: typeof cards) =>
    list.length ? (
      <>
        <h3 className="wso-group">
          {title} <em>{list.length}</em>
        </h3>
        <div className="wso-grid">
          {list.map((card) => (
            <WorkspaceCard key={card.workspace.id} workspace={card.workspace} overview={card.overview} remote={card.remote} reasons={card.reasons} now={now} />
          ))}
        </div>
      </>
    ) : null;

  return (
    <div className="wso">
      {group("Te necesitan", needYou)}
      {group("Al día", calm)}
    </div>
  );
};


import { useSidePanelStore } from "@/components/side-panel/side-panel-store";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { profilesQuery, workspacesQuery } from "@/api/queries";
import { SYNC_PANEL_BOTTOM_NUDGE_PX, SYNC_PANEL_GAP_PX, SYNC_PANEL_HIDE_MS, SYNC_PANEL_MIN_BOTTOM_PX, SYNC_RECHECK_MS } from "./sync-dot-constants";
import { markRemoteFresh, pullRemote, pushBranch, remoteQuery } from "./sync-dot-queries";
import type { SyncRepo } from "./sync-dot-types";
import { SyncPanelBody } from "./sync-panel-body";
import type { SyncAction } from "./sync-row";
import { syncDotLabel, syncDotState, syncRepoOf } from "./utils/sync-repos";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";

interface PanelPlacement {
  left: number;
  bottom: number;
}

// The rail dot sums up every workspace's repo: green when all are committed and in step with their remotes, amber
// when any has changes to commit or commits to push or pull, gray without repos. Hovering it lists the ones waiting.
export const SyncDot = () => {
  const queryClient = useQueryClient();
  const openWorkspace = useOpenWorkspace();
  const workspaces = useQuery(workspacesQuery);
  const profiles = useQuery(profilesQuery);
  const dotRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef(0);
  const checkedAtRef = useRef(0);
  const [placement, setPlacement] = useState<PanelPlacement | null>(null);
  const [busy, setBusy] = useState<Record<string, string>>({});

  const repoWorkspaces = useMemo(() => {
    const ids = profiles.data?.profiles.find((profile) => profile.id === profiles.data.activeId)?.workspaceIds;
    const all = workspaces.data ?? [];
    return (Array.isArray(ids) ? all.filter((workspace) => ids.includes(workspace.id)) : all).filter((workspace) => workspace.git);
  }, [workspaces.data, profiles.data]);
  const remotes = useQueries({ queries: repoWorkspaces.map((workspace) => remoteQuery(workspace.id)) });
  const repos = repoWorkspaces.map((workspace, index) => syncRepoOf(workspace, remotes[index]?.data ?? null));

  useEffect(() => () => window.clearTimeout(hideTimerRef.current), []);

  const isOpen = placement !== null;
  const hidePanel = () => setPlacement(null);
  const recheckRemotes = ({ fresh }: { fresh: boolean }) => {
    checkedAtRef.current = Date.now();
    for (const workspace of repoWorkspaces) {
      const { queryKey } = remoteQuery(workspace.id);
      if (fresh) {
        markRemoteFresh(workspace.id);
        void queryClient.resetQueries({ queryKey, exact: true });
      } else void queryClient.refetchQueries({ queryKey, exact: true });
    }
  };
  const openPanel = () => {
    window.clearTimeout(hideTimerRef.current);
    const box = dotRef.current?.getBoundingClientRect();
    if (!box) return;
    setPlacement({ left: box.right + SYNC_PANEL_GAP_PX, bottom: Math.max(SYNC_PANEL_MIN_BOTTOM_PX, window.innerHeight - box.bottom - SYNC_PANEL_BOTTOM_NUDGE_PX) });
    if (Date.now() - checkedAtRef.current > SYNC_RECHECK_MS) recheckRemotes({ fresh: false });
  };
  const closePanelSoon = () => {
    window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(hidePanel, SYNC_PANEL_HIDE_MS);
  };
  const keepPanel = () => window.clearTimeout(hideTimerRef.current);

  const refreshRepo = async (workspaceId: string) => {
    await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
    markRemoteFresh(workspaceId);
    await queryClient.refetchQueries({ queryKey: remoteQuery(workspaceId).queryKey, exact: true });
  };
  const runBusy = async <Result,>(workspaceId: string, label: string, request: () => Promise<Result>) => {
    setBusy((current) => ({ ...current, [workspaceId]: label }));
    try {
      return await request();
    } finally {
      setBusy(({ [workspaceId]: _done, ...rest }) => rest);
      await refreshRepo(workspaceId);
    }
  };
  const runAction = async (repo: SyncRepo, action: SyncAction) => {
    const { workspace, remote } = repo;
    if (busy[workspace.id]) return;
    if (action === "commit") {
      hidePanel();
      await openWorkspace(workspace.id);
      // Like the legacy: the commit happens in the side panel's GitHub surface of that workspace.
      useSidePanelStore.getState().setOpen(true);
      useSidePanelStore.getState().setSurface("github");
      return;
    }
    if (action === "pull" && remote) {
      const count = remote.behind;
      const isConfirmed = await confirmAction({
        title: `¿Traigo ${count} cambio${count === 1 ? "" : "s"} de ${remote.upstream} a ${workspace.name}?`,
        detail: (
          <p>
            Es un <code>git pull --ff-only</code>: solo avanza tu rama, no mezcla ni pisa nada. Si tienes cambios que chocan o las ramas se separaron, git no hace nada y te dice por qué.
          </p>
        ),
        confirmLabel: "Traer cambios",
      });
      if (!isConfirmed) return;
      const result = await runBusy(workspace.id, `Bajando ${count}…`, () => pullRemote(workspace.id));
      notify(
        result.ok
          ? { kind: "finished", title: `${workspace.name} quedó al día`, body: `Tu rama avanzó hasta ${escapeHtml(remote.upstream)}.` }
          : { kind: "error", title: `Git no pudo traer los cambios a ${workspace.name}`, body: `<code>${escapeHtml(result.output ?? "")}</code>` },
      );
      return;
    }
    if (action === "push") {
      const target = remote?.upstream ?? `origin/${repo.branch}`;
      const isConfirmed = await confirmAction({
        title: `¿Subo ${repo.branch} de ${workspace.name} a GitHub?`,
        detail: (
          <p>
            {remote?.ahead ? `${remote.ahead} ${remote.ahead === 1 ? "commit" : "commits"}` : "La rama"} a <b className="mono">{target}</b>.
          </p>
        ),
        confirmLabel: "Push",
      });
      if (!isConfirmed) return;
      const result = await runBusy(workspace.id, "Subiendo…", () => pushBranch(workspace.id));
      notify(
        result.ok
          ? { kind: "finished", title: `${workspace.name} subido`, body: `Tus commits ya están en ${escapeHtml(target)}.` }
          : { kind: "error", title: `Git no pudo subir ${workspace.name}`, body: `<code>${escapeHtml(result.output ?? "")}</code>` },
      );
    }
  };

  return (
    <>
      <span
        ref={dotRef}
        className="rail-status"
        id="rail-status"
        role="button"
        tabIndex={0}
        aria-label={syncDotLabel(repos)}
        data-sync={syncDotState(repos)}
        onMouseEnter={openPanel}
        onMouseLeave={closePanelSoon}
        onFocus={openPanel}
        onBlur={closePanelSoon}
        onClick={(event) => {
          event.stopPropagation();
          if (isOpen) hidePanel();
          else openPanel();
        }}
      >
        <i />
      </span>
      {createPortal(
        <div
          ref={panelRef}
          className="sync-panel"
          hidden={!isOpen}
          role="dialog"
          aria-label="Sincronización de los repositorios"
          style={placement ? { left: `${placement.left}px`, bottom: `${placement.bottom}px` } : undefined}
          onMouseEnter={keepPanel}
          onMouseLeave={() => {
            if (!panelRef.current?.contains(document.activeElement)) closePanelSoon();
          }}
          onFocus={keepPanel}
          onBlur={(event) => {
            if (!(event.relatedTarget instanceof Node && panelRef.current?.contains(event.relatedTarget))) closePanelSoon();
          }}
        >
          {isOpen ? (
            <SyncPanelBody
              repos={repos}
              busy={busy}
              onOpen={(workspaceId) => {
                hidePanel();
                void openWorkspace(workspaceId);
              }}
              onAction={(repo, action) => void runAction(repo, action)}
              onRefresh={() => recheckRemotes({ fresh: true })}
            />
          ) : null}
        </div>,
        document.body,
      )}
    </>
  );
};

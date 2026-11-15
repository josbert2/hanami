import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import { notify } from "@/components/notify/notify";
import { markRemoteFresh, pullRemote, remoteQuery } from "@/components/sync-dot/sync-dot-queries";
import type { RemoteStatus } from "@/components/sync-dot/sync-dot-types";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useAppCommand } from "@/stores/app-commands-store";
import { BranchChipIcon } from "./composer-icons";
import { REMOTE_MENU_EDGE_PX, REMOTE_MENU_GAP_PX } from "./composer-constants";
import { composerWorkspaceQuery } from "./composer-queries";
import type { ComposerWorkspace } from "./composer-types";
import { relativeTime } from "./utils/relative-time";

interface BranchChipProps {
  workspaceId: string;
  git: ComposerWorkspace["git"];
}

interface MenuPlacement {
  left: number;
  bottom: number;
}

const plural = (count: number) => (count === 1 ? "" : "s");

const RemoteMenuBody = ({ branch, remote }: { branch: string; remote: RemoteStatus | null | undefined }) => {
  if (remote === undefined) return <div className="remote-head">Buscando cambios en el remoto…</div>;
  if (!remote?.upstream) {
    return (
      <div className="remote-head">
        La rama <b>{branch}</b> no sigue a ninguna rama remota.
      </div>
    );
  }
  return (
    <>
      <div className="remote-head">
        {remote.behind ? (
          <>
            <b>{remote.behind}</b> commit{plural(remote.behind)} en <code>{remote.upstream}</code> que no tienes
          </>
        ) : (
          <>
            Estás al día con <code>{remote.upstream}</code>
          </>
        )}
        {remote.ahead ? ` · tienes ${remote.ahead} sin subir` : ""}
      </div>
      {remote.incoming.length ? (
        <div className="remote-list">
          {remote.incoming.map((commit, index) => (
            <div className="remote-commit" key={commit.sha ?? index}>
              <code>{commit.sha}</code>
              <span>{commit.subject}</span>
              <small>{`${commit.author ?? ""} · ${commit.at ? relativeTime(commit.at) : ""}`}</small>
            </div>
          ))}
        </div>
      ) : null}
      <div className="remote-actions">
        {remote.behind ? (
          <button type="button" className="gh-fix" data-remote-pull="">
            {`Traer ${remote.behind} cambio${plural(remote.behind)}`}
          </button>
        ) : null}
        <button type="button" className="gh-fix is-quiet" data-remote-refresh="">
          Buscar de nuevo
        </button>
      </div>
    </>
  );
};

// Branch name, how many files have uncommitted changes and "↓ N" when the remote has commits you don't; a click
// lists them, with a fast-forward pull that asks first.
export const BranchChip = ({ workspaceId, git }: BranchChipProps) => {
  const queryClient = useQueryClient();
  const remote = useQuery({ ...remoteQuery(workspaceId), enabled: Boolean(git) }).data;
  const [placement, setPlacement] = useState<MenuPlacement | null>(null);
  const [menuRemote, setMenuRemote] = useState<RemoteStatus | null | undefined>(undefined);
  const behind = remote?.behind ?? 0;

  useEffect(() => {
    if (!placement) return;
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(".remote-menu, #branch-chip")) return;
      setPlacement(null);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [placement]);

  const loadFresh = async () => {
    setMenuRemote(undefined);
    markRemoteFresh(workspaceId);
    const fresh = await queryClient.fetchQuery({ ...remoteQuery(workspaceId), staleTime: 0 }).catch(() => null);
    setMenuRemote(fresh);
  };

  const openMenu = (chip: HTMLElement) => {
    const box = chip.getBoundingClientRect();
    setPlacement({ left: Math.max(REMOTE_MENU_EDGE_PX, box.left), bottom: window.innerHeight - box.top + REMOTE_MENU_GAP_PX });
    void loadFresh();
  };

  // "Ver" on the new-commits notice: on the next tick, so that click doesn't count as one outside the menu.
  useAppCommand("remoteMenu", () => {
    const chip = document.getElementById("branch-chip");
    if (git && chip) window.setTimeout(() => openMenu(chip));
  });

  const pull = async () => {
    const upstream = menuRemote?.upstream;
    const count = menuRemote?.behind ?? 0;
    setPlacement(null);
    const isConfirmed = await confirmAction({
      title: `¿Traigo ${count} cambio${plural(count)} de ${upstream}?`,
      detail: (
        <p>
          Es un <code>git pull --ff-only</code>: solo avanza tu rama, no mezcla ni pisa nada. Si tienes cambios que chocan o las ramas se separaron, git no hace nada y te dice por qué.
        </p>
      ),
      confirmLabel: "Traer cambios",
    });
    if (!isConfirmed) return;
    const result = await pullRemote(workspaceId);
    if (result.remote) queryClient.setQueryData(remoteQuery(workspaceId).queryKey, result.remote);
    void queryClient.invalidateQueries({ queryKey: composerWorkspaceQuery(workspaceId).queryKey });
    void queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
    notify(
      result.ok
        ? { kind: "finished", title: "Cambios traídos", body: `Tu rama quedó al día con ${escapeHtml(upstream)}.` }
        : { kind: "error", title: "Git no pudo traer los cambios", body: `<code>${escapeHtml(result.output)}</code>` },
    );
  };

  return (
    <>
      <span
        className="branch-chip"
        id="branch-chip"
        title={behind ? `${remote?.upstream} tiene ${behind} commit${plural(behind)} que no tienes · clic para verlos` : "Rama actual del proyecto"}
        hidden={!git}
        style={{ cursor: "pointer" }}
        onClick={(event) => (placement ? setPlacement(null) : openMenu(event.currentTarget))}
      >
        <BranchChipIcon />
        <span id="branch-name">{git?.branch ?? ""}</span>
        <span className="branch-dirty" id="branch-dirty" hidden={!git?.dirtyFiles} title={git?.dirtyFiles ? `${git.dirtyFiles} archivo${plural(git.dirtyFiles)} sin commit` : undefined}>
          {git?.dirtyFiles ? `${git.dirtyFiles} cambio${plural(git.dirtyFiles)}` : ""}
        </span>
        <span className="branch-behind" id="branch-behind" hidden={!behind}>
          {behind ? `↓ ${behind}` : ""}
        </span>
      </span>
      {createPortal(
        <div
          className="remote-menu"
          hidden={!placement}
          style={placement ? { left: `${placement.left}px`, bottom: `${placement.bottom}px` } : undefined}
          onClick={(event) => {
            if (!(event.target instanceof Element)) return;
            if (event.target.closest("[data-remote-refresh]")) return void loadFresh();
            if (event.target.closest("[data-remote-pull]")) void pull();
          }}
        >
          {placement ? <RemoteMenuBody branch={git?.branch ?? ""} remote={menuRemote} /> : null}
        </div>,
        document.body,
      )}
    </>
  );
};

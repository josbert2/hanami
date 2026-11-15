import { CloseX } from "@/components/icons/close-x";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Workspace } from "@/api/types";
import { BRANCH_LABEL_MAX_CHARS } from "./environment-constants";
import { CloseIcon, CloudUploadIcon, FileDiffIcon, FolderIcon, GitBranchIcon, PinIcon, ServerIcon, VsCodeIcon, WrenchIcon } from "./environment-icons";
import { BranchMenu, EditorMenu, PushMenu, WorktreeMenu } from "./environment-menus";
import { ActionRow, InfoRow, SplitRow } from "./environment-rows";
import type { Environment, EnvironmentMenu, GitEnvironment } from "./environment-types";
import type { EnvironmentActions } from "./use-environment-actions";
import { truncateMiddle } from "./utils/truncate-middle";

interface EnvironmentPanelProps {
  workspace: Workspace;
  environment: UseQueryResult<Environment>;
  actions: EnvironmentActions;
  menu: EnvironmentMenu | null;
  onMenu: (menu: EnvironmentMenu | null) => void;
  isPinned: boolean;
  onTogglePin: () => void;
  onClose: () => void;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

const machineLabel = (environment: Environment) => (environment.wsl ? `WSL · ${environment.wsl}` : environment.machine);

interface PinControls {
  isPinned: boolean;
  onTogglePin: () => void;
  onClose: () => void;
}

// Top right of the panel: «Fijar» keeps it floating and open (no Esc, no click outside); pinned, an X closes it.
const PinButtons = ({ isPinned, onTogglePin, onClose }: PinControls) => (
  <span className="env-pin-group">
    <button
      type="button"
      id="env-pin"
      className={`env-pin${isPinned ? " is-on" : ""}`}
      aria-pressed={isPinned}
      aria-label={isPinned ? "Desfijar el panel" : "Fijar el panel (queda flotante y abierto)"}
      data-tip={isPinned ? "Desfijar" : "Fijar: queda flotante y abierto"}
      onClick={onTogglePin}
    >
      <PinIcon />
    </button>
    {isPinned ? (
      <button type="button" id="env-close" className="env-pin" aria-label="Cerrar el panel" data-tip="Cerrar" onClick={onClose}>
        <CloseIcon />
      </button>
    ) : null}
  </span>
);

const MachineRow = ({ workspace, environment, pin }: { workspace: Workspace; environment?: Environment; pin: PinControls }) => (
  <InfoRow
    icon={<ServerIcon />}
    label={environment?.isGit ? environment.repo : workspace.name}
    meta={environment ? machineLabel(environment) : null}
    title={environment ? `${environment.machine}${environment.wsl ? ` (WSL ${environment.wsl})` : ""} · ${environment.path}` : undefined}
    trailing={<PinButtons {...pin} />}
  />
);

const ChangesMeta = ({ environment }: { environment: GitEnvironment }) => {
  const { added, removed, files } = environment.changes;
  if (!files) return <>Sin cambios</>;
  // Only new (untracked) files or mode changes: no lines to count yet.
  if (!added && !removed) return <>{files} sin commit</>;
  return (
    <span className="env-diffstat">
      <span className="env-plus">+{added}</span>
      <span className="env-minus">−{removed}</span>
    </span>
  );
};

const GitRows = ({ workspace, environment, actions, menu, onMenu }: Omit<EnvironmentPanelProps, "environment" | keyof PinControls> & { environment: GitEnvironment }) => {
  const toggle = (next: EnvironmentMenu) => onMenu(menu === next ? null : next);
  const close = () => onMenu(null);
  const { push, changes } = environment;
  const branchLabel = environment.detached ? `HEAD desacoplado · ${environment.head ?? "?"}` : truncateMiddle(environment.branch ?? "", BRANCH_LABEL_MAX_CHARS);
  return (
    <>
      <SplitRow
        id="env-setup-worktree"
        icon={<WrenchIcon />}
        label="Preparar worktree"
        title={`Una rama nueva desde ${environment.branch ?? environment.head} en su propia carpeta`}
        isBusy={actions.busy === "worktree"}
        isDisabled={!environment.head}
        onClick={() => {
          close();
          void actions.setupWorktree(environment);
        }}
        menuLabel="Más opciones de worktree"
        isMenuOpen={menu === "worktree"}
        onMenu={() => toggle("worktree")}
        menu={<WorktreeMenu workspaceId={workspace.id} environment={environment} actions={actions} onDone={close} />}
      />
      <div className="env-sep" role="separator" />
      <SplitRow
        id="env-branch"
        icon={<GitBranchIcon />}
        label={<span className={environment.detached ? "env-detached" : "env-mono"}>{branchLabel}</span>}
        title={environment.detached ? `No estás en ninguna rama (commit ${environment.head}). Elige una para volver.` : `${environment.branch} · clic para cambiar de rama`}
        isBusy={actions.busy === "branch"}
        onClick={() => toggle("branch")}
        menuLabel="Cambiar de rama"
        isMenuOpen={menu === "branch"}
        onMenu={() => toggle("branch")}
        menu={<BranchMenu workspaceId={workspace.id} environment={environment} actions={actions} onDone={close} />}
      />
      <SplitRow
        id="env-push"
        icon={<CloudUploadIcon />}
        label={push.ahead ? (
          <>
            Push <span className="env-count">· {push.ahead}</span>
          </>
        ) : (
          "Push"
        )}
        meta={push.behind ? <span className="env-count">↓ {push.behind}</span> : null}
        title={push.canPush ? `Subir ${plural(push.ahead, "commit")} a ${push.upstream ?? `origin/${environment.branch}`}` : (push.reason ?? undefined)}
        isDisabled={!push.canPush}
        isBusy={actions.busy === "push"}
        onClick={() => {
          close();
          void actions.push(environment);
        }}
        menuLabel="Remoto: traer cambios o buscar de nuevo"
        isMenuOpen={menu === "push"}
        isMenuDisabled={!environment.hasRemote || environment.detached}
        onMenu={() => toggle("push")}
        menu={<PushMenu environment={environment} actions={actions} onDone={close} />}
      />
      <ActionRow
        id="env-changes"
        icon={<FileDiffIcon />}
        label="Cambios"
        meta={<ChangesMeta environment={environment} />}
        title={changes.files ? `${plural(changes.files, "archivo")} sin commitear · ver el diff` : "No hay cambios sin commitear"}
        isDisabled={!changes.files}
        onClick={() => {
          close();
          actions.openChanges();
        }}
      />
    </>
  );
};

// The panel itself: machine and folder, open in an editor and worktrees; under the line, the branch, push and the
// uncommitted diff. Git rows give way to "No es un repositorio git" in a folder without git.
export const EnvironmentPanel = ({ workspace, environment, actions, menu, onMenu, isPinned, onTogglePin, onClose }: EnvironmentPanelProps) => {
  const pin = { isPinned, onTogglePin, onClose };
  const data = environment.data;
  const toggle = (next: EnvironmentMenu) => onMenu(menu === next ? null : next);
  const close = () => onMenu(null);
  const vscode = data?.editors.find((editor) => editor.id === "vscode");

  if (!data) {
    return (
      <>
        <MachineRow workspace={workspace} pin={pin} />
        {environment.isError ? (
          <div className="env-state is-error" role="alert">
            <b>No pude leer el entorno</b>
            <span>{environment.error.message}</span>
            <button type="button" className="env-state-retry" onClick={() => void environment.refetch()}>
              Reintentar
            </button>
          </div>
        ) : (
          <div className="env-state is-loading" aria-live="polite">
            <span className="env-skeleton" />
            <span className="env-skeleton is-short" />
            <span className="env-sr">Leyendo el repo…</span>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <MachineRow workspace={workspace} environment={data} pin={pin} />
      {data.isGit && data.worktree ? <InfoRow icon={<FolderIcon />} label={data.worktree.name} meta="Worktree" title={`${data.root}\nRepo principal: ${data.worktree.mainPath}`} /> : null}
      <SplitRow
        id="env-open-editor"
        icon={<VsCodeIcon />}
        label="Abrir en VS Code"
        title={vscode?.available ? `code ${data.path}` : "VS Code no está en el PATH del servidor"}
        isDisabled={!vscode?.available}
        isBusy={actions.busy === "editor"}
        onClick={() => {
          close();
          if (vscode) void actions.openEditor(vscode);
        }}
        menuLabel="Abrir con otro editor"
        isMenuOpen={menu === "editor"}
        onMenu={() => toggle("editor")}
        menu={<EditorMenu editors={data.editors} path={data.path} actions={actions} onDone={close} />}
      />
      {data.isGit ? (
        <GitRows workspace={workspace} environment={data} actions={actions} menu={menu} onMenu={onMenu} />
      ) : (
        <>
          <div className="env-sep" role="separator" />
          <InfoRow icon={<GitBranchIcon />} label="No es un repositorio git" isDisabled title={data.path} />
        </>
      )}
      {actions.failure ? (
        <div className="env-failure" role="alert">
          <div className="env-failure-head">
            <b>{actions.failure.title}</b>
            <button type="button" className="env-failure-close" aria-label="Cerrar el error" onClick={actions.clearFailure}>
              <CloseX />
            </button>
          </div>
          <pre>{actions.failure.output}</pre>
        </div>
      ) : null}
    </>
  );
};

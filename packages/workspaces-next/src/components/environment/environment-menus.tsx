import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { relativeTime } from "@/components/composer/utils/relative-time";
import { BRANCH_FILTER_MIN, BRANCH_LABEL_MAX_CHARS } from "./environment-constants";
import { CheckIcon, CloudDownloadIcon, CodeIcon, CopyIcon, FolderIcon, FolderOpenIcon, PlusIcon, RefreshIcon, TerminalIcon, VsCodeIcon } from "./environment-icons";
import { branchesQuery } from "./environment-queries";
import { MenuItem } from "./environment-rows";
import type { EditorId, EnvironmentEditor, GitEnvironment } from "./environment-types";
import type { EnvironmentActions } from "./use-environment-actions";
import { truncateMiddle } from "./utils/truncate-middle";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const baseName = (path: string) => path.split("/").filter(Boolean).pop() ?? path;

const EDITOR_ICONS: Record<EditorId, () => React.JSX.Element> = {
  vscode: () => <VsCodeIcon size={16} />,
  cursor: CodeIcon,
  windsurf: CodeIcon,
  zed: CodeIcon,
  files: FolderOpenIcon,
  terminal: TerminalIcon,
};

export const EditorMenu = ({ editors, path, actions, onDone }: { editors: EnvironmentEditor[]; path: string; actions: EnvironmentActions; onDone: () => void }) => {
  // Editors that aren't installed only show when there are few, so the menu doesn't fill with gray rows.
  const shown = editors.filter((editor) => editor.available || editor.id === "cursor");
  return (
    <div className="env-menu" role="menu" aria-label="Abrir con">
      {shown.map((editor) => {
        const Icon = EDITOR_ICONS[editor.id];
        return (
          <MenuItem
            key={editor.id}
            icon={<Icon />}
            label={editor.label}
            meta={editor.available ? null : "No instalado"}
            isDisabled={!editor.available}
            onSelect={() => {
              onDone();
              void actions.openEditor(editor);
            }}
          />
        );
      })}
      <div className="env-menu-sep" />
      <MenuItem
        icon={<CopyIcon />}
        label="Copiar ruta"
        title={path}
        onSelect={() => {
          onDone();
          actions.copyPath(path);
        }}
      />
    </div>
  );
};

export const WorktreeMenu = ({ workspaceId, environment, actions, onDone }: { workspaceId: string; environment: GitEnvironment; actions: EnvironmentActions; onDone: () => void }) => {
  const list = useQuery(branchesQuery(workspaceId));
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const worktrees = list.data?.worktrees ?? [];
  return (
    <div className="env-menu" role="menu" aria-label="Worktrees">
      <MenuItem
        icon={<PlusIcon />}
        label="Nuevo worktree…"
        meta={environment.branch ? `desde ${truncateMiddle(environment.branch, 14)}` : null}
        onSelect={() => {
          onDone();
          void actions.setupWorktree(environment);
        }}
      />
      <div className="env-menu-sep" />
      <div className="env-menu-head">Worktrees de {environment.repo}</div>
      {list.isPending ? <div className="env-menu-note">Buscando…</div> : null}
      {list.isError ? <div className="env-menu-note is-error">{list.error.message}</div> : null}
      {worktrees.map((worktree) => {
        const isHere = worktree.path === environment.root;
        const registered = workspaces.find((candidate) => candidate.path === worktree.path);
        return (
          <MenuItem
            key={worktree.path}
            icon={<FolderIcon />}
            label={worktree.isMain ? `${baseName(worktree.path)} (principal)` : baseName(worktree.path)}
            meta={worktree.branch ? truncateMiddle(worktree.branch, 16) : "desacoplado"}
            isChecked={isHere}
            isDisabled={isHere}
            title={`${worktree.path}${isHere ? " · estás aquí" : registered ? ` · ir al workspace ${registered.name}` : " · abrir en VS Code"}`}
            onSelect={() => {
              onDone();
              if (registered) actions.goToWorkspace(registered.id);
              else void actions.openDefaultEditor(environment.editors, worktree.path);
            }}
          />
        );
      })}
    </div>
  );
};

export const BranchMenu = ({ workspaceId, environment, actions, onDone }: { workspaceId: string; environment: GitEnvironment; actions: EnvironmentActions; onDone: () => void }) => {
  const list = useQuery(branchesQuery(workspaceId));
  const [filter, setFilter] = useState("");
  const branches = list.data?.branches ?? [];
  const shown = filter ? branches.filter((branch) => branch.name.toLowerCase().includes(filter.toLowerCase())) : branches;
  return (
    <div className="env-menu is-branches" role="menu" aria-label="Cambiar de rama">
      {branches.length > BRANCH_FILTER_MIN ? (
        <input className="env-menu-filter" type="text" placeholder="Buscar rama" value={filter} autoFocus spellCheck={false} onChange={(event) => setFilter(event.target.value)} />
      ) : null}
      {list.isPending ? <div className="env-menu-note">Buscando ramas…</div> : null}
      {list.isError ? <div className="env-menu-note is-error">{list.error.message}</div> : null}
      {list.isSuccess && !shown.length ? <div className="env-menu-note">{filter ? "Ninguna rama coincide" : "El repo no tiene ramas"}</div> : null}
      <div className="env-menu-scroll">
        {shown.map((branch) => (
          <MenuItem
            key={branch.name}
            icon={branch.isCurrent ? <CheckIcon /> : null}
            label={truncateMiddle(branch.name, BRANCH_LABEL_MAX_CHARS - 4)}
            meta={branch.worktreePath ? "otro worktree" : branch.at ? relativeTime(branch.at) : null}
            isChecked={branch.isCurrent}
            isDisabled={branch.isCurrent || Boolean(branch.worktreePath)}
            title={branch.worktreePath ? `${branch.name} · abierta en ${branch.worktreePath}` : branch.name}
            onSelect={() => {
              void actions.checkout(environment, branch.name).then((isDone) => isDone && onDone());
            }}
          />
        ))}
      </div>
    </div>
  );
};

export const PushMenu = ({ environment, actions, onDone }: { environment: GitEnvironment; actions: EnvironmentActions; onDone: () => void }) => {
  const { upstream, behind, ahead } = environment.push;
  return (
    <div className="env-menu" role="menu" aria-label="Remoto">
      <div className="env-menu-head">
        {upstream ? (
          <>
            Sigue a <code>{upstream}</code>
            {ahead || behind ? ` · ↑${ahead} ↓${behind}` : " · al día"}
          </>
        ) : (
          "La rama todavía no existe en el remoto"
        )}
      </div>
      {upstream ? (
        <MenuItem
          icon={<CloudDownloadIcon />}
          label={behind ? `Traer ${plural(behind, "cambio")}` : "Traer cambios"}
          meta="--ff-only"
          isDisabled={!behind}
          title={behind ? `git pull --ff-only desde ${upstream}` : "No hay nada nuevo que traer (según el último fetch)"}
          onSelect={() => {
            onDone();
            void actions.pull(environment);
          }}
        />
      ) : null}
      <MenuItem
        icon={<RefreshIcon />}
        label="Buscar en el remoto"
        meta="fetch"
        isDisabled={!upstream}
        onSelect={() => {
          onDone();
          void actions.fetchRemote();
        }}
      />
    </div>
  );
};

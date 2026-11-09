import { TerminalIcon } from "./thread-icons";

interface PermissionActionsProps {
  cwd: string | undefined;
  canAlwaysAllow: boolean;
  alwaysLabel?: string;
  hasKeys: boolean;
  onChoose: (choice: string) => void;
}

export const PermissionActions = ({ cwd, canAlwaysAllow, alwaysLabel, hasKeys, onChoose }: PermissionActionsProps) => (
  <div className="perm-foot">
    <span className="perm-cwd">
      {cwd ? (
        <>
          <TerminalIcon />
          <span>{cwd}</span>
        </>
      ) : null}
    </span>
    <button type="button" className="perm-btn is-ghost deny" data-choice="deny" onClick={() => onChoose("deny")}>
      Rechazar
      {hasKeys ? (
        <>
          {" "}
          <kbd>Esc</kbd>
        </>
      ) : null}
    </button>
    {canAlwaysAllow ? (
      <button type="button" className="perm-btn is-quiet always" data-choice="always" title={alwaysLabel ? `No vuelve a preguntar por los comandos que empiezan con «${alwaysLabel}» en esta sesión` : undefined} onClick={() => onChoose("always")}>
        {alwaysLabel ? (
          <>
            Siempre <code>{alwaysLabel}</code>
          </>
        ) : (
          "Permitir siempre"
        )}
      </button>
    ) : null}
    <button type="button" className="perm-btn is-primary allow" data-choice="allow" onClick={() => onChoose("allow")}>
      Permitir
      {hasKeys ? (
        <>
          {" "}
          <kbd>↵</kbd>
        </>
      ) : null}
    </button>
  </div>
);

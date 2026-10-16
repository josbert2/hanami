import { Popover, usePopover } from "./popover";
import { relativeTime } from "./time";
import type { MockupVersion, Run } from "./types";

// The reason saved with a version is the change sent; the lines the app adds (scope, skills, agents) are dropped.
const reasonOf = (reason: string) =>
  reason
    .split("\n")
    .filter((line) => line.trim() && !/^(Cambia solo «|Carga con la herramienta Skill|Además, revisa las skills|Pásale este pedido)/.test(line))
    .join(" · ");

interface BoardBarProps {
  versions: MockupVersion[];
  version: number | null;
  updatedAt: number | undefined;
  onPickVersion: (version: number | null) => void;
  onRestore: (version: number) => void;
  run: Run | undefined;
}

// Over the selected artboard: Mochi working on it (and what it's doing), and the versions the mockup went through,
// to look at any of them right on the canvas and go back to the current one.
export const BoardBar = ({ versions, version, updatedAt, onPickVersion, onRestore, run }: BoardBarProps) => {
  const control = usePopover();
  const isWorking = run?.state === "working" || run?.state === "approval";
  const total = versions.length + 1;
  const label = version ? `v${version} de ${total}` : `Actual · v${total}`;

  return (
    <div className="board-bar">
      {isWorking ? (
        <span className="board-working" title={run?.activity ?? ""}>
          <i aria-hidden="true" />
          {run?.state === "approval" ? "Te pregunta algo" : (run?.activity ?? "Mochi trabajando…")}
        </span>
      ) : null}
      <button ref={control.triggerRef} type="button" className="board-versions" data-old={version !== null || undefined} aria-haspopup="listbox" aria-expanded={control.isOpen} onClick={control.toggle}>
        <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
          <path d="M12 7v5l3 2M3.5 12a8.5 8.5 0 1 0 2.5-6M3 4v4h4" />
        </svg>
        {label}
        <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <Popover control={control} label="Versiones" side="bottom" align="end" className="popover-versions">
        <div className="board-version-list" role="listbox" aria-label="Versiones">
          <button type="button" role="option" aria-selected={version === null} onClick={() => (onPickVersion(null), control.close())}>
            <b>Actual · v{total}</b>
            <small>{updatedAt ? `editada ${relativeTime(updatedAt)}` : "la de ahora"}</small>
          </button>
          {[...versions].reverse().map((item) => (
            <button key={item.version} type="button" role="option" aria-selected={version === item.version} onClick={() => (onPickVersion(item.version), control.close())}>
              <b>v{item.version}</b>
              <small>
                {relativeTime(item.savedAt)}
                {reasonOf(item.reason) ? ` · ${reasonOf(item.reason)}` : ""}
              </small>
            </button>
          ))}
          {!versions.length ? <p className="board-version-empty">Todavía no hay versiones anteriores: se guarda una antes de cada cambio.</p> : null}
        </div>
        {version ? (
          <div className="board-version-foot">
            <button type="button" className="btn line" onClick={() => (onRestore(version), control.close())}>
              Volver a la v{version}
            </button>
          </div>
        ) : null}
      </Popover>
    </div>
  );
};

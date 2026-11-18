import { type AnimationEvent, memo, useMemo } from "react";
import { Mochi } from "@/components/mochi/mochi";
import { renderMarkdown } from "./markdown/render-markdown";
import { PermissionActions } from "./permission-actions";
import { PERMISSION_MOCHI_PX } from "./thread-constants";
import { EyeIcon, PermFolderIcon, ShieldTickIcon } from "./thread-icons";
import type { ShellToken, ThreadPermission } from "./thread-types";
import { useEnterClass } from "./use-enter-class";
import { highlightShell, isReadOnlyStep, outputTarget, splitShellSteps } from "./utils/shell-steps";

interface PermissionCardProps {
  permission: ThreadPermission;
  onChoose: (permissionId: string, choice: string) => void;
}

const SHELL_CLASSES: Record<ShellToken["kind"], string> = { "": "", space: "", op: "sh-op", cmd: "sh-cmd", str: "sh-str", flag: "sh-flag", path: "sh-path" };

const ShellStep = ({ step }: { step: string }) => (
  <code>
    {highlightShell(step).map((token, index) =>
      SHELL_CLASSES[token.kind] ? (
        <span key={index} className={SHELL_CLASSES[token.kind]}>
          {token.text}
        </span>
      ) : (
        token.text
      ),
    )}
  </code>
);

const PermissionMochi = () => <Mochi state="approval" sizePx={PERMISSION_MOCHI_PX} />;

// Plan mode: the plan Claude proposes, readable, with "Implementar" to let it go ahead.
const PlanCard = ({ permission, onChoose, enterClass, onAnimationEnd }: PermissionCardProps & { enterClass: string; onAnimationEnd: (event: AnimationEvent) => void }) => {
  const planHtml = useMemo(() => renderMarkdown(String(permission.input?.plan ?? "")), [permission.input?.plan]);
  return (
    <div className={`permission plan-card${enterClass}`} onAnimationEnd={onAnimationEnd} data-permission={permission.id}>
      <div className="plan-head">
        <svg viewBox="0 0 24 24" width="15" height="15">
          <path d="M9 4h6M9 4a2 2 0 0 0-2 2v0H5v15h14V6h-2a2 2 0 0 0-2-2" />
          <path d="m9 13 2 2 4-4" />
        </svg>
        Plan propuesto
      </div>
      <div className="plan-body message-assistant" dangerouslySetInnerHTML={{ __html: planHtml }} />
      <div className="permission-actions">
        <button type="button" className="allow" data-choice="allow" onClick={() => onChoose(permission.id, "allow")}>
          Implementar
        </button>
        <button type="button" className="deny" data-choice="deny" onClick={() => onChoose(permission.id, "deny")}>
          Seguir planeando
        </button>
      </div>
    </div>
  );
};

const homeShort = (path: string) => path.replace(/^\/home\/[^/]+/, "~");

// Reads like a terminal window: the folder and the risk on top, the command as the biggest thing, and where its output goes. Rechazar and Permitir share the width; "always" sits apart below so it is not pressed by accident.
const BashPermission = ({ permission, onChoose, enterClass, onAnimationEnd }: PermissionCardProps & { enterClass: string; onAnimationEnd: (event: AnimationEvent) => void }) => {
  let steps = splitShellSteps(String(permission.input?.command ?? ""));
  let cwd = permission.cwd ? homeShort(permission.cwd) : "";
  const leadingCd = steps[0]?.match(/^cd\s+(.+)$/);
  if (leadingCd && steps.length > 1) {
    cwd = homeShort((leadingCd[1] ?? "").replace(/^["']|["']$/g, ""));
    steps = steps.slice(1);
  }
  const isReadOnly = steps.every(isReadOnlyStep);
  const output = outputTarget(steps);
  const description = permission.input?.description;
  const choose = (choice: string) => onChoose(permission.id, choice);
  return (
    <div className={`permission perm-card perm-term${enterClass}`} onAnimationEnd={onAnimationEnd} data-permission={permission.id}>
      <div className="perm-bar">
        {cwd ? (
          <>
            <PermFolderIcon />
            <span title={cwd}>{cwd}</span>
          </>
        ) : (
          <span>Terminal</span>
        )}
        {isReadOnly ? (
            <span className="perm-chip is-read">
              <EyeIcon />
              Solo lectura
            </span>
          ) : (
            <span className="perm-chip is-write">Puede cambiar archivos</span>
          )}
        <span className="perm-chip is-tool">Bash</span>
      </div>
      <div className="perm-body">
        <div className="perm-what">
          <span>{steps.length === 1 ? "Mochi quiere ejecutar" : `Mochi quiere ejecutar ${steps.length} pasos`}</span>
          <b>{description || (steps.length === 1 ? "Un comando" : `${steps.length} comandos`)}</b>
        </div>
        <div className="perm-steps">
          {steps.map((step, index) => (
            <div key={index} className="perm-step">
              <span className={steps.length === 1 ? "perm-n is-prompt" : "perm-n"}>{steps.length === 1 ? "$" : index + 1}</span>
              <ShellStep step={step} />
            </div>
          ))}
          {output ? (
            <div className="perm-out">
              salida → <span>{output}</span>
            </div>
          ) : null}
        </div>
      </div>
      <div className="perm-foot">
        <button type="button" className="perm-btn is-quiet deny" data-choice="deny" onClick={() => choose("deny")}>
          Rechazar <kbd>Esc</kbd>
        </button>
        <button type="button" className="perm-btn is-primary allow" data-choice="allow" onClick={() => choose("allow")}>
          Permitir <kbd>↵</kbd>
        </button>
      </div>
      {permission.canAlwaysAllow ? (
        <button type="button" className="perm-always always" data-choice="always" onClick={() => choose("always")}>
          <ShieldTickIcon />
          {permission.alwaysLabel ? (
            <span>
              Permitir siempre <code>{permission.alwaysLabel}</code> en esta sesión
            </span>
          ) : (
            <span>Permitir siempre en esta sesión</span>
          )}
        </button>
      ) : null}
    </div>
  );
};

export const PermissionCard = memo(({ permission, onChoose }: PermissionCardProps) => {
  const { enterClass, onAnimationEnd } = useEnterClass(permission.id);
  if (permission.toolName === "ExitPlanMode") return <PlanCard permission={permission} onChoose={onChoose} enterClass={enterClass} onAnimationEnd={onAnimationEnd} />;
  if (permission.toolName === "Bash" && permission.input?.command) return <BashPermission permission={permission} onChoose={onChoose} enterClass={enterClass} onAnimationEnd={onAnimationEnd} />;
  const detail = permission.summary || JSON.stringify(permission.input, null, 2);
  return (
    <div className={`permission perm-card${enterClass}`} onAnimationEnd={onAnimationEnd} data-permission={permission.id}>
      <div className="perm-head">
        <PermissionMochi />
        <div className="perm-what">
          <b>Mochi quiere usar {permission.toolName}</b>
          <span>Necesita tu permiso para seguir</span>
        </div>
        <span className="perm-chip is-tool">{permission.toolName}</span>
      </div>
      <pre className="perm-detail">{detail ?? ""}</pre>
      <PermissionActions cwd={permission.cwd} canAlwaysAllow={Boolean(permission.canAlwaysAllow)} hasKeys={false} onChoose={(choice) => onChoose(permission.id, choice)} />
    </div>
  );
});

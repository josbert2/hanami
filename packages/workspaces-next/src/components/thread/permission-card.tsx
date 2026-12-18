import { type AnimationEvent, memo, useMemo } from "react";
import { Mochi } from "@/components/mochi/mochi";
import { renderMarkdown } from "./markdown/render-markdown";
import { PermissionActions } from "./permission-actions";
import { PERMISSION_MOCHI_PX } from "./thread-constants";
import { EyeIcon } from "./thread-icons";
import type { ThreadPermission } from "./thread-types";
import { useEnterClass } from "./use-enter-class";
import { ShellCode } from "./shell-code";
import { isReadOnlyStep, outputTarget, splitShellSteps } from "./utils/shell-steps";

interface PermissionCardProps {
  permission: ThreadPermission;
  onChoose: (permissionId: string, choice: string) => void;
}

const ShellStep = ({ step }: { step: string }) => (
  <code>
    <ShellCode command={step} />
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

// Variante 3 of manual-20261209-1057: a terminal window. The folder and the risk in its bar, the description as a
// comment, each step behind a $ and where the output goes; the answer sits in a bar below. «Permitir siempre» is a
// quiet button next to Permitir; Enter still only allows once.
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
  const intro = steps.length === 1 ? "Mochi quiere ejecutar un comando" : `Mochi quiere ejecutar ${steps.length} pasos`;
  return (
    <div className={`permission perm-card perm-term${enterClass}`} onAnimationEnd={onAnimationEnd} data-permission={permission.id}>
      <div className="perm-bar">
        <span className="perm-lights" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="perm-cwd-path" title={cwd || undefined}>
          {cwd || "Terminal"}
        </span>
        {isReadOnly ? (
          <span className="perm-chip is-read">
            <EyeIcon />
            Solo lectura
          </span>
        ) : (
          <span className="perm-chip is-write">Puede cambiar archivos</span>
        )}
      </div>
      <div className="perm-body">
        <div className="perm-steps">
          <span className="perm-comment"># {description ? `${intro}: ${description}` : intro}</span>
          {steps.map((step, index) => (
            // Steps can repeat (`ls` twice), so the position keys them.
            // eslint-disable-next-line react/no-array-index-key
            <div key={index} className="perm-step">
              <span className="perm-n is-prompt">$</span>
              <ShellStep step={step} />
            </div>
          ))}
          {output ? <div className="perm-out">→ {output}</div> : null}
        </div>
      </div>
      <div className="perm-foot">
        <span className="perm-ask">¿Lo dejas correr?</span>
        <button type="button" className="perm-btn is-quiet deny" data-choice="deny" title="Esc" onClick={() => choose("deny")}>
          Rechazar
        </button>
        {permission.canAlwaysAllow ? (
          <button
            type="button"
            className="perm-btn is-quiet always"
            data-choice="always"
            title={permission.alwaysLabel === "este comando exacto" ? "No vuelve a preguntar por este mismo comando en esta sesión" : permission.alwaysLabel ? `No vuelve a preguntar por los comandos que empiezan con ${permission.alwaysLabel} en esta sesión` : "No vuelve a preguntar en esta sesión"}
            onClick={() => choose("always")}
          >
            Permitir siempre
          </button>
        ) : null}
        <button type="button" className="perm-btn is-primary allow" data-choice="allow" title="Enter" onClick={() => choose("allow")}>
          Permitir
        </button>
      </div>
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

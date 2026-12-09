import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { Permission } from "@/api/types";
import { notify } from "@/components/notify/notify";
import type { RichPermission } from "@/components/notify/notify-types";
import { toRichPermission } from "@/components/notify/utils/rich-permission";
import { apiRequest } from "@/api/client";
import { useIslandExtrasStore } from "./island-extras-store";
import type { IslandModel } from "./utils/build-island-model";
import { stateColor } from "./utils/state-color";
import { runSteps } from "./utils/run-steps";
import { commandPlan } from "./utils/command-steps";
import { DONE_CHECK_PATH, STATE_GLYPHS } from "@/components/thread/session-tab-parts";
import { useThreadStore } from "@/components/thread/thread-store";
import { prefetchSession } from "@/components/thread/thread-queries";
import { formatTook } from "./utils/format-took";

interface IslandGlobeProps {
  model: IslandModel | null;
  isShown: boolean;
  // Set when the session is in another profile's workspace: the globe still warns, but says whose it is.
  profileName?: string;
  permissions: Record<string, Permission>;
  onOpenPermission: (permission: RichPermission) => void;
  onExpand: () => void;
}

interface GlobeContent {
  activity: string;
  isCommand: boolean;
  permission: RichPermission | null;
}

const PERMISSION_LABELS = { allow: "Permitir", always: "Permitir siempre", deny: "Rechazar" } as const;
type PermissionChoice = keyof typeof PERMISSION_LABELS;
const IN_THREAD_TOOLS = ["AskUserQuestion", "ExitPlanMode"];
// The run's states that read as steps (variante 2 of manual-20261118-1600-globo-mochi); water and music keep their line.
const STEP_STATES = new Set(["working", "approval", "finished", "error", "stopped"]);
const DONE_STEPS = 2;
const NO_ITEMS: never[] = [];
const GLOBE_ACTION_SELECTOR = "[data-globe-permission], [data-globe-open-run], [data-globe-water], [data-globe-music]";

// «mcp__tareas__listar_tareas» reads as «tareas · listar_tareas», like the steps above it.
const toolLabel = (name: string) => name.replace(/^mcp__/, "").replaceAll("__", " · ");

const globeContent = (model: IslandModel, permissions: Record<string, Permission>): GlobeContent => {
  const content: GlobeContent = { activity: model.activity, isCommand: false, permission: null };
  if (model.state !== "approval") return content;
  const pending = Object.values(permissions).flatMap((candidate) => {
    const permission = candidate.runId === model.featured.runId ? toRichPermission(candidate) : null;
    return permission ? [permission] : [];
  });
  const permission = pending.find((candidate) => !IN_THREAD_TOOLS.includes(candidate.toolName)) ?? pending[0] ?? null;
  if (!permission) return content;
  if (permission.toolName === "AskUserQuestion") return { ...content, permission, activity: permission.question || model.activity };
  if (permission.toolName === "ExitPlanMode") return { ...content, permission, activity: "Propuso un plan para que lo revises" };
  const isCommand = permission.toolName === "Bash" && Boolean(permission.command);
  return { permission, isCommand, activity: isCommand ? permission.command : `Quiere usar ${toolLabel(permission.toolName)} ${permission.summary}`.trim() };
};

// Mochi in the corner is only a bubble: what the header pill says (and a waiting permission's buttons) goes in a
// globe above it, its tail pointing down at Mochi. Hidden at rest.
export const IslandGlobe = ({ model, isShown, profileName, permissions, onOpenPermission, onExpand }: IslandGlobeProps) => {
  const [isAnswering, setIsAnswering] = useState(false);
  const isMusicPlaying = useIslandExtrasStore((state) => state.music.isPlaying);
  const content = model && isShown ? globeContent(model, permissions) : null;
  const featured = model?.featured;
  const itemsKey = featured?.runId ? (featured.sessionId ?? `run:${featured.runId}`) : "";
  const items = useThreadStore((state) => (itemsKey ? (state.itemsByKey[itemsKey] ?? NO_ITEMS) : NO_ITEMS));
  const isSteps = Boolean(model && content && featured?.runId && STEP_STATES.has(model.state));
  const steps = isSteps && featured ? runSteps(items, featured.runId, DONE_STEPS) : [];
  const startedAt = featured ? model?.liveStarts[featured.runId] : undefined;
  // A tab opened mid-run only has the steps it saw live: the session's recent transcript fills in the ones before.
  const queryClient = useQueryClient();
  const prefetchKey = isSteps && featured?.sessionId ? `${featured.workspaceId}/${featured.sessionId}` : "";
  useEffect(() => {
    const [workspaceId, sessionId] = prefetchKey.split("/");
    if (workspaceId && sessionId) prefetchSession(queryClient, workspaceId, sessionId);
  }, [prefetchKey, queryClient]);
  const answer = (permissionId: string, choice: PermissionChoice) => {
    setIsAnswering(true);
    apiRequest(`/permissions/${permissionId}`, { method: "POST", body: { choice } })
      .catch(() => notify({ kind: "error", title: "No se pudo responder el permiso", body: "Vuelve a intentarlo o ábrelo en su sesión." }))
      .finally(() => setIsAnswering(false));
  };
  const permission = content?.permission;
  const plan = content?.isCommand ? commandPlan(content.activity) : null;
  // Variante 3 of manual-20261209-1056: a command of several steps continues the timeline, one numbered line per step.
  const stepsPlan = plan && plan.steps.length > 1 ? plan : null;
  const actions = !model || !content ? null : model.state === "approval" && permission ? (
    permission.toolName === "AskUserQuestion" || permission.toolName === "ExitPlanMode" ? (
      <button type="button" className="toast-action is-primary" data-globe-open-run={permission.id} onClick={() => onOpenPermission(permission)}>
        {permission.toolName === "AskUserQuestion" ? "Responder" : "Ver plan"}
      </button>
    ) : (
      // «Permitir siempre» only when the tool brought a rule to save.
      (["allow", ...(permission.canAlwaysAllow ? ["always"] : []), "deny"] as PermissionChoice[]).map((choice) => (
        <button type="button" key={choice} className={`toast-action${choice === "allow" ? " is-primary" : ""}`} data-globe-permission={permission.id} data-choice={choice} disabled={isAnswering} onClick={() => answer(permission.id, choice)}>
          {PERMISSION_LABELS[choice]}
        </button>
      ))
    )
  ) : model.state === "water" ? (
    <>
      <button type="button" className="toast-action is-primary" data-globe-water="drank" onClick={() => useIslandExtrasStore.getState().onWater("drank")}>
        Listo
      </button>
      <button type="button" className="toast-action" data-globe-water="snooze" onClick={() => useIslandExtrasStore.getState().onWater("snooze")}>
        10 min
      </button>
      <button type="button" className="toast-action" data-globe-water="mute" title="Apaga el recordatorio; se vuelve a activar en Ocio" onClick={() => useIslandExtrasStore.getState().onWater("mute")}>
        No mostrar más
      </button>
    </>
  ) : model.state === "music" ? (
    <button type="button" className="toast-action" data-globe-music="toggle" onClick={() => useIslandExtrasStore.getState().onMusic("toggle")}>
      {isMusicPlaying ? "Pausar" : "Seguir"}
    </button>
  ) : null;
  const dotColor = model?.state === "water" ? "var(--cyan)" : (stateColor(model?.state ?? "") ?? "var(--dim)");
  return (
    <div
      className={`island-globe${isShown ? " is-shown" : ""}`}
      id="island-globe"
      inert={!isShown}
      style={isShown ? { "--globe-dot": dotColor } : undefined}
      onClick={(event) => {
        if (!(event.target instanceof Element) || !event.target.closest(GLOBE_ACTION_SELECTOR)) onExpand();
      }}
    >
      {isSteps && model && content ? (
        // A list and a command can't sit in a button: the globe's own click opens the detail, the hidden button keeps it on Tab.
        <div className="island-globe-open is-steps">
          <strong className="island-globe-head">
            <span id="island-globe-title">{`${profileName ? `Perfil ${profileName} · ` : ""}${model.panelWorkspace}`}</span>
            {startedAt && model.isFeaturedLive ? <small>{formatTook(Date.now() - startedAt)}</small> : null}
          </strong>
          <ul className={`island-globe-steps${stepsPlan ? " is-timeline" : ""}`}>
            {steps.map((step, index) => (
              // Labels repeat ("Leyó 1 archivo" twice), so the position keys them.
              // eslint-disable-next-line react/no-array-index-key
              <li key={`${index}-${step}`} className="is-done">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={DONE_CHECK_PATH} />
                </svg>
                <span>{step}</span>
              </li>
            ))}
            <li className={`is-now is-${model.attention || (model.isSub ? "subagent" : model.state)}`}>
              {model.state === "working" ? (
                <i className="island-globe-ring" aria-hidden="true" />
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {(STATE_GLYPHS[model.attention === "question" ? "question" : model.state === "approval" ? "approval" : model.state === "finished" ? "unread" : "error"] ?? [DONE_CHECK_PATH]).map((path) => (
                    <path key={path.slice(0, 24)} d={path} />
                  ))}
                </svg>
              )}
              {stepsPlan ? (
                <span id="island-globe-activity">
                  Espera tu permiso para {stepsPlan.steps.length} pasos
                  {stepsPlan.folder ? <small>en {stepsPlan.folder}</small> : null}
                </span>
              ) : (
                <span id="island-globe-activity">{content.isCommand ? "Quiere ejecutar" : content.activity || model.title}</span>
              )}
              {plan?.isReadOnly ? <em className="island-globe-pill">Solo lectura</em> : null}
            </li>
            {stepsPlan
              ? stepsPlan.steps.map((step, index) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <li key={`${index}-${step.code}`} className={`is-next${step.isReadOnly ? "" : " is-writes"}`} title={step.isReadOnly ? undefined : "Cambia archivos"}>
                    <i className="island-globe-mark">{index + 1}</i>
                    <span>
                      <b>{step.label}</b>
                      <code>{step.code}</code>
                    </span>
                  </li>
                ))
              : null}
          </ul>
          {stepsPlan ? null : content.isCommand ? (
            <pre className="island-globe-cmd">{content.activity}</pre>
          ) : null}
          <button type="button" className="visually-hidden">
            Abrir el detalle
          </button>
        </div>
      ) : (
      <button type="button" className="island-globe-open">
        <strong className="island-globe-title">
          <i aria-hidden="true"></i>
          <span id="island-globe-title">{isShown ? `${profileName ? `Perfil ${profileName} · ` : ""}${model?.title ?? ""}` : null}</span>
        </strong>
        <span className={`island-globe-activity${content?.isCommand ? " mono" : ""}`} id="island-globe-activity" hidden={isShown && !content?.activity}>
          {content?.activity}
        </span>
        <span className="visually-hidden">. Abrir el detalle</span>
      </button>
      )}
      <div className="island-globe-actions" id="island-globe-actions" hidden={!actions}>
        {actions}
      </div>
    </div>
  );
};

import { useState } from "react";
import type { Permission } from "@/api/types";
import { notify } from "@/components/notify/notify";
import type { RichPermission } from "@/components/notify/notify-types";
import { toRichPermission } from "@/components/notify/utils/rich-permission";
import { apiRequest } from "@/api/client";
import { useIslandExtrasStore } from "./island-extras-store";
import type { IslandModel } from "./utils/build-island-model";
import { stateColor } from "./utils/state-color";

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
const GLOBE_ACTION_SELECTOR = "[data-globe-permission], [data-globe-open-run], [data-globe-water], [data-globe-music]";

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
  return { permission, isCommand, activity: isCommand ? permission.command : `Quiere usar ${permission.toolName} ${permission.summary}`.trim() };
};

// Mochi in the corner is only a bubble: what the header pill says (and a waiting permission's buttons) goes in a
// globe above it, its tail pointing down at Mochi. Hidden at rest.
export const IslandGlobe = ({ model, isShown, profileName, permissions, onOpenPermission, onExpand }: IslandGlobeProps) => {
  const [isAnswering, setIsAnswering] = useState(false);
  const isMusicPlaying = useIslandExtrasStore((state) => state.music.isPlaying);
  const content = model && isShown ? globeContent(model, permissions) : null;
  const answer = (permissionId: string, choice: PermissionChoice) => {
    setIsAnswering(true);
    apiRequest(`/permissions/${permissionId}`, { method: "POST", body: { choice } })
      .catch(() => notify({ kind: "error", title: "No se pudo responder el permiso", body: "Vuelve a intentarlo o ábrelo en su sesión." }))
      .finally(() => setIsAnswering(false));
  };
  const permission = content?.permission;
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
      <div className="island-globe-actions" id="island-globe-actions" hidden={!actions}>
        {actions}
      </div>
    </div>
  );
};

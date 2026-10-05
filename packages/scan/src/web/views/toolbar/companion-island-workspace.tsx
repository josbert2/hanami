import type { ComponentChildren } from "preact";
import { useSignal } from "@preact/signals";
import { cn } from "~web/utils/helpers";
import {
  answerWorkspacePermission,
  openInWorkspaces,
  refreshWorkspaceLens,
  signalIsWorkspacesUnreachable,
  signalWorkspaceLens,
} from "~web/utils/workspaces-bridge";
import { Big, IslandButton, Row } from "./companion-island-views";

export type WorkspaceIslandMode = "permission" | "working" | "finished" | "error" | "offline";

interface WorkspaceIslandPanelProps {
  onCollapse: () => void;
}

const formatChanges = (files: number, add: number, del: number) =>
  files ? `${files === 1 ? "1 archivo" : `${files} archivos`} · +${add} −${del}` : "Sin cambios en archivos";

const formatDuration = (startedAt: number) => {
  const minutes = Math.max(0, Math.round((Date.now() - startedAt) / 60000));
  return minutes < 1 ? "recién" : `hace ${minutes} min`;
};

export const readWorkspaceIslandMode = (): WorkspaceIslandMode | null => {
  if (signalIsWorkspacesUnreachable.value) return "offline";
  const lens = signalWorkspaceLens.value;
  if (!lens?.workspace) return null;
  if (lens.permissions?.length) return "permission";
  if (lens.run && lens.run.state !== "idle") return "working";
  if (lens.lastRun?.state === "error") return "error";
  if (lens.lastRun?.state === "finished") return "finished";
  return null;
};

const Line = (props: { children: ComponentChildren; tone?: "red" }) => (
  <div
    className={cn(
      "line-clamp-2 text-[13px] leading-[1.35]",
      props.tone === "red" ? "text-[#fca5a5]" : "text-[#9398A1]",
    )}
  >
    {props.children}
  </div>
);

export const WorkspaceIslandPanel = (props: WorkspaceIslandPanelProps) => {
  const isAnswering = useSignal(false);
  const mode = readWorkspaceIslandMode();
  const lens = signalWorkspaceLens.value;
  const workspaceName = lens?.workspace?.name ?? "Workspaces";

  const answer = async (
    permissionId: string,
    choice: "allow" | "always" | "deny" | "answer",
    answers?: Record<string, string>,
  ) => {
    if (isAnswering.peek()) return;
    isAnswering.value = true;
    try {
      await answerWorkspacePermission(permissionId, choice, answers);
    } finally {
      isAnswering.value = false;
    }
  };

  if (mode === "offline") {
    return (
      <>
        <Big>No encuentro Workspaces</Big>
        <Line>No responde en localhost:4360. Tus anotaciones siguen yendo a Agentation.</Line>
        <Row>
          <IslandButton isPrimary onClick={() => void refreshWorkspaceLens()}>
            Reintentar
          </IslandButton>
          <IslandButton onClick={() => openInWorkspaces()}>Abrir Workspaces</IslandButton>
        </Row>
      </>
    );
  }

  const permission = lens?.permissions?.[0];
  if (mode === "permission" && permission) {
    const question = permission.questions?.[0];
    if (question) {
      return (
        <>
          <Big>{question.question}</Big>
          <Line>{workspaceName} necesita que elijas antes de seguir.</Line>
          <Row>
            {(question.options ?? []).slice(0, 4).map((option) => (
              <IslandButton
                key={option.label}
                onClick={() =>
                  void answer(permission.id, "answer", { [question.question]: option.label })
                }
              >
                {option.label}
              </IslandButton>
            ))}
            <IslandButton onClick={() => openInWorkspaces()}>Otra…</IslandButton>
          </Row>
        </>
      );
    }
    return (
      <>
        <Big>{workspaceName} pide permiso</Big>
        <Line>{permission.summary || permission.toolName}</Line>
        <Row>
          <IslandButton isPrimary onClick={() => void answer(permission.id, "allow")}>
            Permitir
          </IslandButton>
          {permission.canAlwaysAllow && (
            <IslandButton onClick={() => void answer(permission.id, "always")}>
              Siempre en esta sesión
            </IslandButton>
          )}
          <IslandButton onClick={() => void answer(permission.id, "deny")}>Rechazar</IslandButton>
        </Row>
      </>
    );
  }

  if (mode === "working" && lens?.run) {
    const pedidos = lens.pedidos;
    return (
      <>
        <Big>{lens.run.activity || "Trabajando…"}</Big>
        <Line>
          «{lens.run.title}» · {formatDuration(lens.run.startedAt)}
          {pedidos && pedidos.pending > 0 ? ` · ${pedidos.pending} en cola` : ""}
        </Line>
        <Row>
          <IslandButton onClick={() => openInWorkspaces()}>Ver en Workspaces</IslandButton>
        </Row>
      </>
    );
  }

  if (mode === "error" && lens?.lastRun) {
    return (
      <>
        <Big>Se detuvo con un error</Big>
        <Line tone="red">{lens.lastRun.errorText || `«${lens.lastRun.title}» no terminó.`}</Line>
        <Row>
          <IslandButton isPrimary onClick={() => openInWorkspaces()}>
            Ver en Workspaces
          </IslandButton>
          <IslandButton onClick={props.onCollapse}>OK</IslandButton>
        </Row>
      </>
    );
  }

  if (mode === "finished" && lens?.lastRun) {
    return (
      <>
        <Big>Listo: {lens.lastRun.title}</Big>
        <Line>{formatChanges(lens.lastRun.files, lens.lastRun.add, lens.lastRun.del)}</Line>
        <Row>
          <IslandButton isPrimary onClick={() => window.location.reload()}>
            Recargar y ver
          </IslandButton>
          <IslandButton onClick={() => openInWorkspaces()}>Ver en Workspaces</IslandButton>
          <IslandButton onClick={props.onCollapse}>OK</IslandButton>
        </Row>
      </>
    );
  }

  return (
    <>
      <Big>Conectado a {workspaceName}</Big>
      <Line>Lo que anotes con «Enviar» llega a su sesión en Workspaces.</Line>
    </>
  );
};

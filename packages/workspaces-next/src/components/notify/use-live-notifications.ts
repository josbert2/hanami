import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { workspacesQuery } from "@/api/queries";
import type { Run } from "@/api/types";
import type { TextItem } from "@/components/thread/thread-types";
import { useThreadStore } from "@/components/thread/thread-store";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useRunsStore } from "@/live/runs-store";
import { useLiveEvent } from "@/live/use-live-event";
import { focusApp } from "@/utils/focus-app";
import { answerPermission } from "@/components/thread/thread-queries";
import { DESKTOP_COMMAND_CHARS, MS_PER_SECOND, OPEN_DIFF_DELAY_MS } from "./notify-constants";
import { dismissNotification, notify } from "./notify";
import type { NotifyAction, RichPermission, RunLike } from "./notify-types";
import { speakText } from "./speak-text";
import { useOpenRunSession } from "./use-open-run-session";
import { isAgentNotifying } from "./utils/agent-profile-of";
import { agentVoiceOf } from "./utils/agent-voice-of";
import { desktopNotify } from "./utils/desktop-notify";
import { lastTurnChanges } from "./utils/last-turn-changes";
import { playCue } from "./utils/play-cue";
import { toRichPermission } from "./utils/rich-permission";

const IN_THREAD_TOOLS = ["AskUserQuestion", "ExitPlanMode"];
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// The legacy's notifyRunEnded and notifyPermission: a run that ends while you watched it live, and a permission or
// question that arrives, become notices (with Mochi's cue); a resolved permission takes its notice away.
export const useLiveNotifications = () => {
  const queryClient = useQueryClient();
  const openRunSession = useOpenRunSession();
  const currentWorkspaceId = useCurrentWorkspaceId();
  const currentWorkspaceIdRef = useRef(currentWorkspaceId);
  currentWorkspaceIdRef.current = currentWorkspaceId;
  const openRunRef = useRef(openRunSession);
  openRunRef.current = openRunSession;

  const workspaceOf = (workspaceId: string) => queryClient.getQueryData(workspacesQuery.queryKey)?.find((workspace) => workspace.id === workspaceId);
  const workspaceName = (workspaceId: string) => workspaceOf(workspaceId)?.name ?? "Workspace";
  const workspaceNameRef = useRef(workspaceName);
  workspaceNameRef.current = workspaceName;
  const workspaceOfRef = useRef(workspaceOf);
  workspaceOfRef.current = workspaceOf;

  useEffect(() => {
    const openRun = (run: RunLike) => void openRunRef.current(run);
    const openRunAndDiff = async (run: RunLike) => {
      await openRunRef.current(run);
      window.setTimeout(() => [...document.querySelectorAll<HTMLElement>("#messages .changes-open")].at(-1)?.click(), OPEN_DIFF_DELAY_MS);
    };
    const speakLastAnswer = (run: Run) => {
      const voice = agentVoiceOf(workspaceOfRef.current(run.workspaceId));
      if (run.state !== "finished" || voice.voice === "off") return;
      const items = useThreadStore.getState().itemsByKey[run.sessionId ?? `run:${run.runId}`] ?? [];
      const lastAnswer = items.findLast((item): item is TextItem => item.kind === "text" && item.role === "assistant");
      if (lastAnswer) speakText(lastAnswer.text, voice);
    };
    const notifyRunEnded = (run: Run) => {
      speakLastAnswer(run);
      if (!isAgentNotifying(workspaceOfRef.current(run.workspaceId))) return;
      playCue(run.state === "error" ? "error" : run.state === "finished" ? "finished" : "");
      const name = workspaceNameRef.current(run.workspaceId);
      if (run.state === "error") {
        notify({ id: `run-${run.runId}`, workspaceId: run.workspaceId, kind: "error", title: `${name} se detuvo con un error`, body: escapeHtml(run.title ?? ""), actions: [{ label: "Abrir", run: () => openRun(run) }], onOpen: () => openRun(run) });
        return;
      }
      if (run.state !== "finished") return;
      const changes = lastTurnChanges(useThreadStore.getState().itemsByKey[run.sessionId ?? `run:${run.runId}`] ?? []);
      const seconds = Math.max(1, Math.round((Date.now() - (run.startedAt ?? 0)) / MS_PER_SECOND));
      const body = changes.count
        ? `Listo en ${seconds} s · ${plural(changes.count, "archivo")} <span class="add">+${changes.add}</span> <span class="del">−${changes.del}</span>`
        : `Listo en ${seconds} s · ${escapeHtml(run.title ?? "")}`;
      const openAction: NotifyAction = { label: "Abrir", run: () => openRun(run) };
      const diffAction: NotifyAction = { label: "Ver diff", tone: "primary", run: () => void openRunAndDiff(run) };
      notify({
        id: `run-${run.runId}`,
        workspaceId: run.workspaceId,
        kind: "finished",
        title: `${name} terminó`,
        body,
        actions: changes.count ? [diffAction, openAction] : [openAction],
        onOpen: () => openRun(run),
      });
    };
    // Only a run seen live that then ends notifies; the runs a reconnect ("hello") drops don't.
    return useRunsStore.subscribe((next, previous) => {
      for (const runId of Object.keys(previous.runs)) {
        const ended = next.finishedRuns[runId];
        if (!next.runs[runId] && ended && ended !== previous.finishedRuns[runId]) notifyRunEnded(ended);
      }
    });
  }, []);

  const notifyPermission = (permission: RichPermission) => {
    const name = workspaceName(permission.workspaceId);
    // In the open workspace the full card shows (in the thread or above the composer): no one-line notice too.
    if (permission.workspaceId === currentWorkspaceIdRef.current && document.body.dataset.view === "workspaces" && !IN_THREAD_TOOLS.includes(permission.toolName)) {
      playCue("attention");
      desktopNotify(`${name} necesita permiso`, permission.toolName === "Bash" ? permission.command.slice(0, DESKTOP_COMMAND_CHARS) : permission.toolName, focusApp);
      return;
    }
    if (!isAgentNotifying(workspaceOf(permission.workspaceId))) return;
    playCue("attention");
    const run: RunLike = useRunsStore.getState().runs[permission.runId] ?? { runId: permission.runId, workspaceId: permission.workspaceId, sessionId: permission.sessionId };
    const openRun = () => void openRunRef.current(run);
    const id = `permission-${permission.id}`;
    if (permission.toolName === "ExitPlanMode") {
      notify({ id, workspaceId: permission.workspaceId, kind: "question", title: `${name} propuso un plan`, body: "Revísalo y elige si lo implementa.", persistent: true, actions: [{ label: "Ver plan", tone: "primary", run: openRun }], onOpen: openRun });
      return;
    }
    if (permission.toolName === "AskUserQuestion") {
      notify({ id, workspaceId: permission.workspaceId, kind: "question", title: `${name} te hizo una pregunta`, body: escapeHtml(permission.question), persistent: true, actions: [{ label: "Responder", tone: "primary", run: openRun }], onOpen: openRun });
      return;
    }
    const detail = permission.toolName === "Bash" ? `Quiere correr <code>${escapeHtml(permission.command)}</code>` : `Quiere usar ${escapeHtml(permission.toolName)} ${escapeHtml(permission.summary)}`;
    notify({
      id,
      workspaceId: permission.workspaceId,
      kind: "approval",
      title: `${name} necesita permiso`,
      body: detail,
      persistent: true,
      actions: [
        { label: "Permitir", tone: "warn", run: () => void answerPermission(permission.id, { choice: "allow" }) },
        // Saves the tool's suggested rule (e.g. that command) so it doesn't ask again.
        ...(permission.canAlwaysAllow ? [{ label: "Permitir siempre", run: () => void answerPermission(permission.id, { choice: "always" }) }] : []),
        { label: "Rechazar", run: () => void answerPermission(permission.id, { choice: "deny" }) },
        { label: "Abrir", run: openRun },
      ],
      keys: true,
      onOpen: openRun,
    });
  };

  useLiveEvent("permission", (event) => {
    const permission = toRichPermission(event.permission);
    if (permission) notifyPermission(permission);
  });
  useLiveEvent("permission-resolved", (event) => {
    if (typeof event.permissionId === "string") dismissNotification(`permission-${event.permissionId}`);
  });
  // A pedido that reaches a session (pedido-in) gets its own cue, wherever you are.
  useLiveEvent("items", (event) => {
    if (Array.isArray(event.items) && event.items.some((item: unknown) => typeof item === "object" && item !== null && "kind" in item && item.kind === "pedido-in")) playCue("pedido");
  });
};

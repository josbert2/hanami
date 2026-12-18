import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useNavigate } from "@tanstack/react-router";
import { workspacesQuery } from "@/api/queries";
import { useLiveConnectionStore } from "@/live/live-connection-store";
import { useRunsStore } from "@/live/runs-store";
import { addComposerFiles, addPastedText } from "./add-files";
import { AttachmentList } from "./attachment-list";
import { BranchChip } from "./branch-chip";
import { WorkflowActivo } from "./workflow-activo";
import { CodeSearchChip } from "@/components/code-search/code-search-chip";
import { CiteButton } from "./cite-button";
import { COMPACT_SUGGEST_PERCENT, COMPACT_SUGGEST_TOKENS, DEFAULT_CONTEXT_WINDOW_TOKENS, DEFAULT_RUN_MODE, FLAGSHIP_MODEL, MENU_CLOSE_AFTER_BLUR_MS, QUICK_ACTIONS } from "./composer-constants";
import { AttachIcon, FolderIcon } from "./composer-icons";
import { PotetoSuggestionCard } from "./poteto-suggestion";
import { VerifyChip } from "./verify-chip";
import { continueInNewSession } from "./utils/continue-in-new-session";
import { ComposerMenu } from "./composer-menu";
import { ColeccionActiva } from "./coleccion-activa";
import { reconnectLiveNow } from "@/live/live-events";
import { ComposerNotices } from "./composer-notices";
import { agentLibraryQuery, composerConfigQuery, composerWorkspaceQuery, patchWorkspace } from "./composer-queries";
import { stopRun } from "@/api/stop-run";
import { ComposerQueue } from "./composer-queue";
import { WorkflowStepper } from "./workflow-stepper";
import { QueueModeMenu } from "./queue-mode-menu";
import { busySendOf, composerActions, useComposerStore } from "./composer-store";
import type { ComposerNotice, ComposerSettingKey, ComposerSettings, ComposerWorkspace, ContextUsage, MenuRow, QueueItem, SentRun } from "./composer-types";
import { ContextMeter } from "./context-meter";
import { DictateButton } from "./dictate-button";
import { ImprovePromptButton } from "./improve-prompt-button";
import { ModelPicker } from "./model-picker";
import { PickerSelect } from "./picker-select";
import { describePickerOption } from "./picker-details";
import { QuickActions } from "./quick-actions";
import { BUNKER_QUICK_ACTIONS, isBunkerPath } from "@/components/views/bunker/bunker-constants";
import { SendButton } from "./send-button";
import { StashBadge, StashMenu } from "./stash-controls";
import { ModePicker } from "./mode-picker";
import { SkillsPicker } from "./skills-picker";
import { TareasPicker } from "./tareas-picker";
import { FluidSweep } from "./fluid-sweep";
import { BOT_MENTION, type BotTaskResult, useComposerActions } from "./use-composer-actions";
import { botImage, botsQuery } from "@/components/bots/bots-query";
import { BotIcon } from "@/components/bots/bot-icons";
import { useComposerLiveEvents } from "./use-composer-live-events";
import { useComposerMenu } from "./use-composer-menu";
import { rememberPrompt, usePromptHistory } from "./use-prompt-history";
import { useStash } from "./use-stash";
import { useDraftPersistence } from "./use-draft-persistence";
import { useStashShortcut } from "./use-stash-shortcut";
import { agentAppliesTo } from "./utils/compose-message-text";
import { autosizePrompt } from "./utils/autosize-prompt";
import { compactTokens } from "./utils/compact-tokens";
import { PROMPT_ELEMENT_ID } from "./utils/prompt-element";
import { ComposerBeam } from "./composer-beam";
import { ComposerDropzone } from "./composer-dropzone";
import { useComposerDropTarget } from "./use-file-drop";
import { useAppCommand } from "@/stores/app-commands-store";
import { btwQuestionOf, useBtwStore } from "@/components/btw/btw-store";

export interface ComposerProps {
  workspaceId: string;
  sessionId: string | null;
  runId?: string | null;
  sessionPrompts?: string[];
  sessionUsage?: ContextUsage | null;
  isSidePanelOpen?: boolean;
  ownDropTarget?: boolean;
  /** Keep a draft per chat (the main conversation; the team chats share the box as before). */
  keepsDrafts?: boolean;
  onSent?: (run: SentRun, imageUrls: string[]) => void;
}

const EMPTY_PROMPTS: string[] = [];
const EMPTY_QUEUE: QueueItem[] = [];

const settingsOf = (workspace: ComposerWorkspace | undefined, fallback: ComposerSettings): ComposerSettings => ({
  model: workspace?.model ?? fallback.model,
  effort: workspace?.effort ?? fallback.effort,
  access: workspace?.access ?? fallback.access,
  mode: workspace?.mode ?? fallback.mode,
});

export const Composer = ({ workspaceId, sessionId, runId, sessionPrompts = EMPTY_PROMPTS, sessionUsage = null, isSidePanelOpen = false, ownDropTarget = true, keepsDrafts = false, onSent }: ComposerProps) => {
  const queryClient = useQueryClient();
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasConnectedRef = useRef(false);

  const { data: config } = useQuery(composerConfigQuery);
  const { data: workspace } = useQuery(composerWorkspaceQuery(workspaceId));
  const { data: workspaces } = useQuery(workspacesQuery);
  const { data: agentLibrary = [] } = useQuery(agentLibraryQuery);
  const agents = agentLibrary.filter((agent) => agentAppliesTo(agent, workspaceId));
  const workspaceName = workspace?.name ?? workspaces?.find((candidate) => candidate.id === workspaceId)?.name ?? "";
  const isBunker = isBunkerPath(workspaces?.find((candidate) => candidate.id === workspaceId)?.path);
  // A bot's chat: no workspace shortcuts (quick actions, folder, repos, tests) and it talks to the bot by name.
  const isBot = Boolean(workspaces?.find((candidate) => candidate.id === workspaceId)?.bot);

  const rememberedRunId = useComposerStore((state) => state.runIdByWorkspace[workspaceId] ?? null);
  const candidateRunId = sessionId ? null : runId === undefined ? rememberedRunId : runId;
  const viewKey = sessionId ?? (candidateRunId ? `run:${candidateRunId}` : null);
  const busySend = useComposerStore((state) => busySendOf(state, viewKey));
  const run = useRunsStore((state) =>
    Object.values(state.runs).find((candidate) => candidate.workspaceId === workspaceId && (candidate.sessionId ? candidate.sessionId === sessionId : candidate.runId === candidateRunId)),
  );
  const { text, queue, liveUsage, windowByModel, agentationPending, isCompactDismissed } = useComposerStore(
    useShallow((state) => ({
      text: state.text,
      queue: (viewKey ? state.queues[viewKey] : undefined) ?? EMPTY_QUEUE,
      liveUsage: viewKey ? state.usageByKey[viewKey] : undefined,
      windowByModel: state.windowByModel,
      agentationPending: state.agentationPending[workspaceId] ?? 0,
      isCompactDismissed: Boolean(viewKey && state.dismissedCompact[viewKey]),
    })),
  );
  const connectionStatus = useLiveConnectionStore((state) => state.status);
  if (connectionStatus === "open") hasConnectedRef.current = true;

  const fallbackSettings: ComposerSettings = { model: config?.models[0]?.id ?? "", effort: config?.efforts[0] ?? "", access: config?.access[0]?.id ?? "", mode: DEFAULT_RUN_MODE };
  const settings = settingsOf(workspace, fallbackSettings);
  const isArchived = Boolean(sessionId && workspace?.archivedSessions?.includes(sessionId));

  const unarchiveCurrent = async () => {
    if (!sessionId || !workspace?.archivedSessions?.includes(sessionId)) return;
    const archivedSessions = workspace.archivedSessions.filter((archivedId) => archivedId !== sessionId);
    queryClient.setQueryData(composerWorkspaceQuery(workspaceId).queryKey, (current) => (current ? { ...current, archivedSessions } : current));
    await patchWorkspace(workspaceId, { archivedSessions });
    void queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
  };

  // «Bot»: a quién le pasas la tarea. Sin bot corre aquí; con uno (o «El indicado») el servidor ve si le toca.
  const bots = useQuery({ ...botsQuery, enabled: !isBot }).data?.bots.filter((bot) => bot.active !== false) ?? [];
  const [delegateBot, setDelegateBot] = useState("");
  const [botResult, setBotResult] = useState<BotTaskResult | null>(null);
  const chosenBot = delegateBot && delegateBot !== "auto" && !bots.some((bot) => bot.id === delegateBot) ? "" : delegateBot;
  const actions = useComposerActions({ workspaceId, sessionId, viewKey, viewedRunId: run?.runId ?? null, settings, agents, onBeforeSend: () => void unarchiveCurrent(), onSent, delegateBot: chosenBot, onBotResult: setBotResult });
  useComposerLiveEvents(workspaceId, actions.onRunEnded);
  const taskRequest = useComposerStore((state) => state.taskRequest);
  useEffect(() => {
    if (!taskRequest) return;
    composerActions().clearTaskRequest();
    actions.sendTasks(taskRequest.texts);
  }, [taskRequest]);
  const history = usePromptHistory(sessionPrompts);
  const stash = useStash(workspaceId);
  useDraftPersistence(keepsDrafts ? (sessionId ?? `nuevo:${workspaceId}`) : null);
  useStashShortcut(stash.stashDraft);
  useAppCommand("stashMenu", stash.openMenu);
  const composerMenu = useComposerMenu(workspaceId);
  const fileDrop = useComposerDropTarget();
  const navigate = useNavigate();

  // Like the legacy one, the empty prompt keeps its rows="3" height until there's text to fit.
  const hasSizedPrompt = useRef(false);
  useLayoutEffect(() => {
    if (!hasSizedPrompt.current && !text) return;
    hasSizedPrompt.current = true;
    autosizePrompt(promptRef.current);
  }, [text]);

  const usage = liveUsage ?? sessionUsage;
  const contextWindow = usage ? (usage.contextWindow ?? (usage.model ? windowByModel[usage.model] : undefined) ?? DEFAULT_CONTEXT_WINDOW_TOKENS) : DEFAULT_CONTEXT_WINDOW_TOKENS;
  const usedTokens = usage ? usage.input + usage.cacheRead + usage.cacheWrite + usage.output : 0;
  const usedPercent = Math.round(Math.min(1, usedTokens / contextWindow) * 100);
  const isCompactSuggested = Boolean(usage) && (usedPercent >= COMPACT_SUGGEST_PERCENT || usedTokens >= COMPACT_SUGGEST_TOKENS) && !run && !isCompactDismissed;
  // What «Automático» is using: the live run's pick, else this session's last one, else the model of its last answer.
  const lastAutoRun = useRunsStore((state) =>
    sessionId ? Object.values(state.finishedRuns).findLast((candidate) => candidate.sessionId === sessionId && candidate.autoModel) : undefined,
  );
  const autoRun = run?.autoModel ? run : lastAutoRun;
  const autoChoice = autoRun?.model ? { model: autoRun.model, effort: autoRun.autoEffort, reason: autoRun.autoReason } : usage?.model ? { model: usage.model } : null;
  const modelLabel = usage?.model ? (config?.models.find((model) => model.id === usage.model)?.label ?? usage.model) : "—";

  const notices: ComposerNotice[] = [];
  if (connectionStatus !== "open" && hasConnectedRef.current) notices.push({ id: "offline", icon: "offline", title: "Sin conexión con Lens", text: connectionStatus === "connecting" ? "conectando…" : "reintentando…", action: "Reconectar" });
  if (agentationPending) notices.push({ id: "agentation", icon: "agentation", title: `${agentationPending} anotación${agentationPending === 1 ? "" : "es"} de Agentation`, text: "Claude las toma en cuanto esté libre" });
  if (isArchived) notices.push({ id: "archived", icon: "archived", title: "Esta sesión está archivada", text: "Manda un mensaje para reabrirla", action: "Reabrir" });
  if (botResult) notices.push({ id: "bot", icon: "bot", title: botResult.ok ? (botResult.bot ? `Se lo pasé a ${botResult.bot.name}` : "Bot") : "Ningún bot la toma", text: botResult.reason, ...(botResult.ok && botResult.workspaceId ? { action: "Ver" } : {}), dismiss: true });
  if (isCompactSuggested) notices.push({ id: "compact", icon: "compact", title: "Retomar con menos contexto", text: `${compactTokens(usedTokens)} tokens de antes`, action: "Compactar", dismiss: true });

  const setPromptText = (nextText: string) => {
    composerActions().setText(nextText);
    requestAnimationFrame(() => promptRef.current?.setSelectionRange(nextText.length, nextText.length));
  };

  const [sweepKey, setSweepKey] = useState(0);
  const changeSetting = (key: ComposerSettingKey, value: string, canSweep = true) => {
    queryClient.setQueryData(composerWorkspaceQuery(workspaceId).queryKey, (current) => (current ? { ...current, [key]: value } : current));
    void patchWorkspace(workspaceId, { [key]: value });
    if (canSweep && key === "model" && value === FLAGSHIP_MODEL) setSweepKey((current) => current + 1);
  };

  const pickMenuRow = (row: MenuRow) => {
    const prompt = promptRef.current;
    if (!prompt) return;
    const before = prompt.value.slice(0, prompt.selectionStart).replace(/(^|\s)[@/][^\s]*$/, "$1");
    const after = prompt.value.slice(prompt.selectionStart);
    const inserted = row.kind === "attach" ? before : before + (row.insert ?? "");
    composerActions().setText(inserted + after);
    requestAnimationFrame(() => {
      prompt.setSelectionRange(inserted.length, inserted.length);
      prompt.focus();
    });
    composerMenu.close();
    if (row.kind === "attach") fileInputRef.current?.click();
  };

  const handleMenuKey = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const { menu } = composerMenu;
    if (!menu.kind) return false;
    const activeRow = menu.rows[menu.active];
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && menu.rows.length) composerMenu.step(event.key === "ArrowDown" ? 1 : -1);
    else if (((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") && activeRow) pickMenuRow(activeRow);
    else if (event.key === "Escape") composerMenu.close();
    else return false;
    event.preventDefault();
    return true;
  };

  // "/btw <pregunta>": a side question in the "Al margen" sheet. Never sent to the thread, and it doesn't touch a run
  // in progress. Only in a session (there's no context to read before the first message).
  const openBtw = (rawText: string) => {
    const question = btwQuestionOf(rawText);
    if (question === null) return false;
    if (!sessionId) {
      alert("/btw necesita una sesión con mensajes: escríbele algo primero.");
      return true;
    }
    useBtwStore.getState().open({ workspaceId, sessionId, model: settings.model }, question);
    rememberPrompt(rawText);
    composerActions().setText("");
    composerMenu.close();
    return true;
  };

  const onPromptKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (handleMenuKey(event)) return;
    if (history.handleKey(event, setPromptText)) return;
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (openBtw(event.currentTarget.value)) return;
      // «@bot:id» va al bot aunque Claude esté trabajando aquí: no entra a la cola ni corrige el rumbo.
      if (chosenBot || BOT_MENTION.test(event.currentTarget.value)) void actions.sendPrompt(event.currentTarget.value);
      else if (run && busySend === "now") actions.interruptWithPrompt();
      else if (run && busySend === "steer") void actions.steerWithPrompt();
      else if (run) actions.enqueuePrompt();
      else void actions.sendPrompt(event.currentTarget.value);
    }
  };

  const onPaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = [...event.clipboardData.files];
    if (files.length) {
      event.preventDefault();
      addComposerFiles(files);
      return;
    }
    if (addPastedText(event.clipboardData.getData("text/plain"))) event.preventDefault();
  };

  const onNoticeAction = (noticeId: string, isSecondary = false) => {
    if (noticeId === "compact" && isSecondary && sessionId) {
      void continueInNewSession(workspaceId, sessionId, navigate);
      return;
    }
    if (noticeId === "bot" && botResult?.workspaceId) {
      setBotResult(null);
      // «Ver» abre el chat donde el bot hace la tarea; si todavía no tiene sesión, su página.
      const { runs, finishedRuns } = useRunsStore.getState();
      const sessionOfRun = botResult.runId ? (runs[botResult.runId] ?? finishedRuns[botResult.runId])?.sessionId : null;
      if (sessionOfRun) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: botResult.workspaceId, sessionId: sessionOfRun } });
      else void navigate({ to: "/w/$workspaceId", params: { workspaceId: botResult.workspaceId } });
      return;
    }
    if (noticeId === "offline") reconnectLiveNow();
    if (noticeId === "archived") void unarchiveCurrent();
    if (noticeId === "compact" && viewKey) {
      composerActions().dismissCompact(viewKey);
      void actions.sendPrompt("/compact");
    }
  };

  const placeholder = run
    ? busySend === "steer"
      ? "Claude está trabajando · Enter le pasa tu corrección sin cortarlo"
      : `Claude está trabajando · Enter ${busySend === "now" ? "corta y envía" : "encola"} tu mensaje`
    : isBot
      ? `Escríbele a ${workspaceName}…`
      : isSidePanelOpen
      ? `Pídele algo en ${workspaceName}…`
      : `Pídele algo a Mochi en ${workspaceName}…  ( / comandos · @ archivos y apps )`;

  return (
    <form
      className={isBot ? "composer is-bot" : "composer"}
      id="composer"
      onSubmit={(event) => {
        event.preventDefault();
        if (openBtw(composerActions().text)) return;
        if (run && !chosenBot && !BOT_MENTION.test(composerActions().text)) void stopRun(run.runId);
        else void actions.sendPrompt(composerActions().text);
      }}
    >
      <ComposerQueue
        queue={queue}
        onSendNow={actions.sendQueuedNow}
        onEdit={(item) => {
          actions.removeQueued(item);
          setPromptText(item.text);
          promptRef.current?.focus();
        }}
        onRemove={actions.removeQueued}
      />
      <QuickActions actions={isBunker ? BUNKER_QUICK_ACTIONS : QUICK_ACTIONS} isHidden={Boolean(run) || isBot} onPick={(prompt) => void actions.sendPrompt(prompt)} />
      <ComposerNotices notices={notices} onAction={onNoticeAction} onDismiss={(noticeId) => (noticeId === "bot" ? setBotResult(null) : noticeId === "compact" && viewKey && composerActions().dismissCompact(viewKey))} />
      <WorkflowStepper sessionId={sessionId ?? null} />
      {/* Last, so its tab sits right on the composer's top edge. */}
      <PotetoSuggestionCard workspaceId={workspaceId} sessionId={sessionId ?? null} />
      {/* The shell: a darker tray that holds the lit card and the strip under it (Claude's composer contrast). */}
      <div className="composer-shell">
      <ComposerBeam run={run} isWelcome={!sessionId}>
      <div className="composer-box relative isolate" {...(ownDropTarget ? fileDrop.dropHandlers : {})}>
        <FluidSweep playKey={sweepKey} />
        {ownDropTarget && fileDrop.isShown ? <ComposerDropzone isShown isOn={fileDrop.isOn} /> : null}
        <ComposerMenu menu={composerMenu.menu} onPick={pickMenuRow} onHover={composerMenu.hover} onLeave={composerMenu.disengage} />
        <div className="composer-field">
          {/* The saved drafts, in the box's top-right corner (the branch lives in the strip under the box). */}
          <div className="composer-corner">
            <StashBadge count={stash.stashes.length} onToggle={() => (stash.isMenuOpen ? stash.setIsMenuOpen(false) : stash.openMenu())} />
            {isBot ? null : <ImprovePromptButton workspaceId={workspaceId} text={text} onReplace={setPromptText} />}
          </div>
          <AttachmentList />
          <ColeccionActiva workspaceId={workspaceId} text={text} />
          <WorkflowActivo text={text} />
          <label className="visually-hidden" htmlFor={PROMPT_ELEMENT_ID}>
            Mensaje para Claude
          </label>
          <textarea
            id={PROMPT_ELEMENT_ID}
            ref={promptRef}
            rows={3}
            placeholder={placeholder}
            value={text}
            onChange={(event) => {
              composerActions().setText(event.target.value);
              history.noteInput(event.target.value);
              void composerMenu.update(event.target.value, event.target.selectionStart);
            }}
            onKeyDown={onPromptKeyDown}
            onPaste={onPaste}
            onBlur={() => window.setTimeout(composerMenu.close, MENU_CLOSE_AFTER_BLUR_MS)}
          ></textarea>
        </div>
        <div className="composer-row">
          <button type="button" className="attach" id="attach" aria-label="Adjuntar imagen" onClick={() => fileInputRef.current?.click()}>
            <AttachIcon />
          </button>
          <input
            type="file"
            id="file-input"
            ref={fileInputRef}
            multiple
            hidden
            onChange={(event) => {
              if (event.target.files) addComposerFiles([...event.target.files]);
              event.target.value = "";
            }}
          />
          <PickerSelect
            id="access"
            label="Acceso"
            title="Acceso"
            options={config?.access ?? []}
            value={settings.access}
            describe={(value) => describePickerOption("access", value)}
            onChange={(value) => changeSetting("access", value)}
            tone={settings.access === "full" ? "warn" : undefined}
          />
          {!isBot && bots.length ? (
            <PickerSelect
              id="bot"
              label="Bot"
              title="Pasar la tarea a un bot"
              options={[{ id: "", label: "Sin bot" }, { id: "auto", label: "El indicado" }, ...bots.map((bot) => ({ id: bot.id, label: bot.name }))]}
              value={chosenBot}
              describe={(value) => {
                const bot = bots.find((entry) => entry.id === value);
                if (bot) return { icon: <img className="picker-bot-face" src={botImage(bot)} alt="" />, description: bot.description || "Sin descripción" };
                return { icon: <BotIcon />, description: value === "auto" ? "Workspaces elige el bot que sabe de esto. Si ninguno encaja, no se manda." : "La tarea corre aquí, en este workspace." };
              }}
              onChange={(value) => {
                setDelegateBot(value);
                setBotResult(null);
              }}
              tone={chosenBot ? "bot" : undefined}
            />
          ) : null}
          <span className="spacer"></span>
          <ContextMeter key={sessionId ?? "draft"} usage={usage} contextWindow={contextWindow} modelLabel={modelLabel} onNewSession={sessionId && !run ? () => void continueInNewSession(workspaceId, sessionId, navigate) : undefined} />
          <ModelPicker
            models={config?.models ?? []}
            efforts={config?.efforts ?? []}
            model={settings.model}
            effort={settings.effort}
            usage={usage}
            contextWindow={contextWindow}
            autoChoice={autoChoice}
            onChange={(changes) => {
              if (changes.effort) changeSetting("effort", changes.effort);
              if (changes.model) changeSetting("model", changes.model);
            }}
          />
          <DictateButton
            onTranscript={(transcript) => {
              const current = composerActions().text;
              setPromptText(current ? `${current.trimEnd()} ${transcript}` : transcript);
              promptRef.current?.focus();
            }}
          />
          {run || queue.length ? <QueueModeMenu viewKey={viewKey} /> : null}
          <SendButton isRunning={Boolean(run)} />
        </div>
        <StashMenu stashes={stash.stashes} isOpen={stash.isMenuOpen} onRestore={stash.restore} onRemove={stash.remove} onClose={() => stash.setIsMenuOpen(false)} />
      </div>
      </ComposerBeam>
      {/* Under the box, like Claude's composer: where it runs (folder and branch) on the left, Tareas and the run mode on the right. */}
      <div className="composer-foot">
        <span className="composer-foot-place" title={workspaceName}>
          <FolderIcon />
          <span className="composer-foot-name">{workspaceName}</span>
        </span>
        <BranchChip workspaceId={workspaceId} git={workspace?.git} />
        <CodeSearchChip />
        <VerifyChip workspaceId={workspaceId} />
        <span className="spacer"></span>
        <TareasPicker workspace={workspace} />
        <SkillsPicker workspaceId={workspaceId} />
        <ModePicker workspaceId={workspaceId} settings={settings} fallback={fallbackSettings} onChange={(key, value) => changeSetting(key, value, false)} onEnableFast={() => setSweepKey((current) => current + 1)} />
      </div>
      </div>
      <CiteButton />
    </form>
  );
};

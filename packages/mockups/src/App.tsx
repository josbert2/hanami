import { useEffect, useRef, useState } from "react";
import { pageUrl, restoreVersion, runMockupAction, sessionUrl, useMockupInfo, useMockups, useRun, useWorkspaces, WORKSPACES_URL, useAgents, fileMockup, useRunsList, sendToSession } from "./api";
import { Compose } from "./Compose";
import { DEFAULT_SKILLS, DEVICES, MODE_LABELS, agentsLine, skillsLine } from "./constants";
import { DeviceIcon } from "./DeviceIcon";
import { drawPins, findFrames, isolateFrame, startPicking } from "./frame-tools";
import { History } from "./History";
import { ChevronIcon, PlusIcon } from "./icons";
import { useModelChoice } from "./model-picker";
import { SegIndicator } from "./SegIndicator";
import { SelectMenu } from "./select-menu";
import { ThemeToggle } from "./ThemeToggle";
import { WorkspaceIcon } from "./workspace-icon";
import { WorkspacePicker } from "./workspace-picker";
import { WorkingCanvas, WorkingStrip } from "./working-canvas";
import { ArtboardCanvas } from "./artboard-canvas";
import { BoardBar } from "./board-bar";
import { getPref, setPref, usePref } from "./prefs-store";
import { SendToWorkspaces } from "./send-to-workspaces";
import { useRunMode } from "./mode-picker";
import { DitherField, DitherMark } from "./dither-field";
import { MockupsHome } from "./mockups-home";
import { paletteLine, superpowerSkills, usePalettes, useSuperpowers, useWorkspaceStyle, type WorkspaceStyle } from "./style-packs";
import type { MockupItem, Run } from "./types";
import { MockupMenu } from "./mockup-menu";
import { MockupThumb } from "./mockup-thumb";
import { NewMockup } from "./NewMockup";
import { relativeTime } from "./time";
import { MockupOutline } from "./mockup-outline";
import { RunCard } from "./run-card";
import { ApplyChangesCard } from "./apply-changes-card";
import type { ImagePayload, MockupFrame, MockupNote } from "./types";
import { isTypingTarget } from "./utils/is-typing-target";

const PENDING_KEY = "pending";
// The run a mockup action started (implement, vary, edit), followed in the left column across reloads.
const ACTION_RUN_KEY = "actionRun";
// The last action run you closed (so a finished one doesn't come back), and how long a finished one stays shown.
const ACTION_DISMISSED_KEY = "actionRunDismissed";
// Mockups that went to code: when, and the run that did it (its session gets the later changes).
const IMPLEMENTED_KEY = "implemented";
const ACTION_SHOWN_AFTER_END_MS = 60 * 60 * 1000;

interface ImplementedEntry {
  at: number;
  runId: string;
}
const PENDING_SLACK_MS = 5000;

interface PendingMockup {
  runId: string;
  since: number;
  request: string;
  /** Where it was asked: only that workspace shows «Creando». */
  workspaceId: string | null;
}

// A mockup being made survives a reload: the canvas keeps showing its progress until it's registered.
const readPendingMockup = (): PendingMockup | null => {
  try {
    const value: unknown = getPref(PENDING_KEY, null);
    return value && typeof value === "object" && "runId" in value && typeof value.runId === "string" && "since" in value && typeof value.since === "number" ? { runId: value.runId, since: value.since, request: "request" in value && typeof value.request === "string" ? value.request : "", workspaceId: "workspaceId" in value && typeof value.workspaceId === "string" ? value.workspaceId : null } : null;
  } catch {
    return null;
  }
};

const VIEW_KEY = "view";
const WORKSPACE_KEY = "workspace";
const SELECTED_KEY = "open";
const HOME_KEY = "home";
const FRESH_MS = 4000;
const TOAST_MS = 4500;
// «Libre» draws the mockup at this width when there's less room, scaled down to fit (mockups are made for desktop).
const NATURAL_WIDTH = 1280;
const RECENTS = 4;
// The live page set by hand for each mockup (when it has none of its own), for the «En vivo» view.
const LIVE_URLS_KEY = "liveUrls";
const isWebUrl = (value: string) => /^https?:\/\//i.test(value.trim());
// A change asked on the whole mockup: something new gets its own artboards, an adjustment changes what's there.
const NEW_REQUEST_RULE = "Si esto es un pedido nuevo (otra pantalla, un estado, un modal, una sección o un componente que el mockup no tiene), no cambies ni borres los cuadros que ya existen: agrégalo como cuadro(s) nuevo(s), cada uno en su contenedor con data-frame=\"<nombre claro>\", después de los actuales. Si es un ajuste de algo que ya está, cámbialo en su lugar.";
// Waiting for a new mockup: a run that ended gets this long to register it; one missing from the server's list (it
// restarted) this long since the request; checked this often.
const AFTER_END_MS = 20_000;
const RUN_GONE_MS = 90_000;
const STALL_CHECK_MS = 5000;
const CURRENT_VERSION = "now";

// Mandar a Mockups (Mochi's panel on a page): ?nuevo=1&ws=…&idea=…&desde=… opens «Nuevo mockup» on that workspace with
// the idea and the page written in. Read once, then dropped from the address so a reload doesn't open it again.
const readLaunch = () => {
  const params = new URLSearchParams(location.search);
  if (params.get("nuevo") !== "1") return null;
  history.replaceState(null, "", location.pathname);
  return { workspaceId: params.get("ws") || null, sessionId: params.get("sesion") || "", idea: params.get("idea")?.trim() ?? "", page: params.get("desde")?.trim() ?? "" };
};
const LAUNCH = readLaunch();

// Lens Mockups, the canvas first: the open mockup fills the window and everything else floats over it (title, the
// recent ones, the dock with variants and widths, and a chat-like composer for the changes the agent makes live).
export const App = () => {
  const workspaces = useWorkspaces().data ?? [];
  const workspaceId = usePref<string | null>(WORKSPACE_KEY, null);
  const activeWorkspaceId = workspaceId && workspaces.some((workspace) => workspace.id === workspaceId) ? workspaceId : (workspaces[0]?.id ?? null);
  const list = useMockups(activeWorkspaceId);
  const allMockups = list.data ?? [];
  const mockups = allMockups.filter((mockup) => !mockup.archived);
  const archivedMockups = allMockups.filter((mockup) => mockup.archived);
  const selectedId = usePref<string | null>(SELECTED_KEY, null);
  const current = mockups.find((mockup) => mockup.id === selectedId) ?? mockups.find((mockup) => mockup.workspaceId === activeWorkspaceId) ?? mockups[0] ?? null;
  const info = useMockupInfo(current?.id ?? null);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const framesRef = useRef<MockupFrame[]>([]);
  const scrollRef = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [stamp, setStamp] = useState(0);
  const [loads, setLoads] = useState(0);
  const [frames, setFrames] = useState<string[]>([]);
  // The page's own width (three variants side by side can be wider than 1280): «Libre» fits all of it.
  const [contentWidth, setContentWidth] = useState(NATURAL_WIDTH);
  const [frameLabel, setFrameLabel] = useState<string | null>(null);
  const [device, setDevice] = useState<(typeof DEVICES)[number]["id"]>("auto");
  const [version, setVersion] = useState<number | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [notes, setNotes] = useState<MockupNote[]>([]);
  const [change, setChange] = useState("");
  const [skills, setSkills] = useState<string[]>(DEFAULT_SKILLS);
  const [editAgents, setEditAgents] = useState<string[]>([]);
  const agentList = useAgents().data ?? [];
  const modelChoice = useModelChoice();
  const runMode = useRunMode();
  const [isSending, setIsSending] = useState(false);
  const [pending] = useState(readPendingMockup);
  const [runId, setRunId] = useState<string | null>(pending?.runId ?? null);
  const [pendingRequest, setPendingRequest] = useState(pending?.request ?? "");
  const [freshAt, setFreshAt] = useState(0);
  const [isNew, setIsNew] = useState(Boolean(LAUNCH));
  useEffect(() => {
    if (LAUNCH?.workspaceId) setPref(WORKSPACE_KEY, LAUNCH.workspaceId);
  }, []);
  const [pendingSince, setPendingSince] = useState(pending?.since ?? 0);
  const [pendingWorkspaceId, setPendingWorkspaceId] = useState<string | null>(pending?.workspaceId ?? null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  // Vista previa: every panel hides and only the mockup stays, with one small button (or Esc) to bring them back.
  const [isPreview, setIsPreview] = useState(false);
  const storedViewMode = usePref<string>(VIEW_KEY, "canvas");
  const viewMode = storedViewMode === "page" || storedViewMode === "live" ? storedViewMode : "canvas";
  const pickViewMode = (mode: "page" | "canvas" | "live") => setPref(VIEW_KEY, mode);
  // «En vivo»: the real page the mockup is about (its own page, or one you set for it), next to the mockup's views.
  const liveUrls = usePref<Record<string, string>>(LIVE_URLS_KEY, {});
  const [liveDraft, setLiveDraft] = useState("");
  const isHome = usePref<boolean>(HOME_KEY, true);
  const [toast, setToast] = useState<{ kind: "info" | "error"; text: string; url?: string } | null>(null);
  const run = useRun(runId);
  // «Creando» belongs to the workspace it was asked in: elsewhere the app looks as usual while it keeps waiting.
  // Older saved ones have no workspace: the run itself says where it runs.
  const pendingIn = pendingWorkspaceId ?? (run && run.runId === runId ? run.workspaceId : null);
  const isPendingHere = !pendingIn || pendingIn === activeWorkspaceId;
  const waitingSince = pendingSince && isPendingHere ? pendingSince : 0;

  const say = (kind: "info" | "error", text: string) => setToast({ kind, text });
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const pickWorkspace = (id: string) => setPref(WORKSPACE_KEY, id);

  // Archived, restored or deleted from a «⋯» menu: reload, and leave it if it was the open one.
  const menuFor = (item: MockupItem, className?: string) => (
    <MockupMenu
      mockupId={item.id}
      title={item.request}
      isArchived={item.archived}
      className={className}
      onError={(text) => say("error", text)}
      onNotice={(text) => say("info", text)}
      onChanged={(change) => {
        list.reload();
        if (change !== "restored" && item.id === current?.id) setPref(SELECTED_KEY, null);
        say("info", change === "deleted" ? "Mockup eliminado: quedó en la papelera" : change === "archived" ? "Mockup archivado" : "Mockup de vuelta en la lista");
      }}
    />
  );

  const select = (mockupId: string) => {
    setPref(SELECTED_KEY, mockupId);
    setPref(HOME_KEY, false);
    setIsNew(false);
    setFrameLabel(null);
    setVersion(null);
    setNotes([]);
    setChange("");
    setIsPicking(false);
    setRunId(null);
    setIsHistoryOpen(false);
    scrollRef.current = 0;
  };

  // A mockup asked for here shows up in the history when the agent registers it: open it then.
  useEffect(() => {
    if (!pendingSince) return;
    const askedIn = pendingIn ?? activeWorkspaceId;
    // Only a mockup from this request: newer than the ask and filed in its workspace (or in none, when the agent
    // registered it from the mockups folder). Another session's new mockup in another workspace is not ours.
    const made = mockups.find((mockup) => mockup.createdAt >= pendingSince && (!mockup.workspaceId || mockup.workspaceId === askedIn));
    if (made) {
      setPendingSince(0);
      setPendingWorkspaceId(null);
      setPref(PENDING_KEY, null);
      // Agents sometimes register from the mockups folder, so it lands in «Sin workspace»: file it where it was asked.
      if (askedIn && made.workspaceId !== askedIn) void fileMockup(made.id, askedIn).then(() => list.reload());
      if (askedIn === activeWorkspaceId) select(made.id);
      else say("info", `Tu mockup «${made.request.slice(0, 60)}» está listo en ${workspaces.find((workspace) => workspace.id === askedIn)?.name ?? "su workspace"}.`);
    }
  }, [mockups, pendingSince, pendingIn]);

  // A run that ended without registering a mockup, or that vanished (the server restarted under it): stop waiting and
  // say so, instead of «Generando» forever.
  useEffect(() => {
    if (!pendingSince) return;
    const check = () => {
      const hasEnded = Boolean(run && run.state !== "working" && run.state !== "approval");
      const isGone = !run && Date.now() - pendingSince > RUN_GONE_MS;
      const endedLongAgo = hasEnded && Date.now() - (run?.endedAt ?? 0) > AFTER_END_MS;
      if (!isGone && !endedLongAgo) return;
      setPendingSince(0);
      setRunId(null);
      setPref(PENDING_KEY, null);
      setToast({ kind: "error", text: isGone ? "La corrida se cortó antes de crear el mockup. Pídelo de nuevo con «Nuevo mockup»." : "La corrida terminó sin crear el mockup. Mira la sesión o pídelo de nuevo." });
    };
    check();
    const timer = window.setInterval(check, STALL_CHECK_MS);
    return () => window.clearInterval(timer);
  }, [pendingSince, run?.state, run?.endedAt]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(([entry]) => entry && setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(stage);
    return () => observer.disconnect();
  }, [current?.id, isNew]);

  // Live: the file changed (an agent is editing it) → reload the page where it was, keeping the frame on show.
  const updatedAt = info.data?.updatedAt;
  useEffect(() => {
    if (!updatedAt) return;
    if (!stamp) return setStamp(updatedAt);
    if (updatedAt === stamp) return;
    scrollRef.current = iframeRef.current?.contentDocument?.scrollingElement?.scrollTop ?? 0;
    setStamp(updatedAt);
    setFreshAt(Date.now());
  }, [updatedAt, stamp]);
  useEffect(() => setStamp(0), [current?.id]);
  useEffect(() => {
    if (!freshAt) return;
    const timer = window.setTimeout(() => setFreshAt(0), FRESH_MS);
    return () => window.clearTimeout(timer);
  }, [freshAt]);

  const openNew = () => {
    setPref(HOME_KEY, false);
    setIsNew(true);
    setIsHistoryOpen(false);
    setIsPicking(false);
  };

  // Escape leaves «nuevo mockup» only when the focus isn't in one of its fields, so a half-written brief isn't lost.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const isTyping = isTypingTarget(event.target);
      if (event.key === "Escape") {
        setIsPreview(false);
        setIsPicking(false);
        setIsHistoryOpen(false);
        if (!isTyping) setIsNew(false);
        return;
      }
      if (event.key.toLowerCase() !== "n" || isTyping || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      event.preventDefault();
      openNew();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const frameDocument = () => iframeRef.current?.contentDocument ?? null;
  const onFrameLoad = () => {
    const doc = frameDocument();
    if (!doc?.body) return;
    framesRef.current = findFrames(doc);
    setContentWidth(Math.max(NATURAL_WIDTH, doc.documentElement.scrollWidth));
    const labels = framesRef.current.map((frame) => frame.label);
    setFrames(labels);
    const shown = frameLabel && labels.includes(frameLabel) ? frameLabel : null;
    if (shown !== frameLabel) setFrameLabel(shown);
    isolateFrame(doc, framesRef.current, shown);
    if (doc.scrollingElement) doc.scrollingElement.scrollTop = scrollRef.current;
    drawPins(doc, notes);
    setLoads((count) => count + 1);
  };

  useEffect(() => {
    const doc = frameDocument();
    if (!doc?.body) return;
    isolateFrame(doc, framesRef.current, frameLabel);
    drawPins(doc, notes);
  }, [frameLabel, notes, device]);

  useEffect(() => {
    const doc = frameDocument();
    if (!isPicking || !doc?.body) return;
    return startPicking(doc, framesRef.current, (picked) => {
      setNotes((items) => [...items, { ...picked, id: Date.now(), note: "" }]);
      setIsPicking(false);
    });
  }, [isPicking, loads]);

  const modelBody = { model: modelChoice.model ?? undefined, effort: modelChoice.effort ?? undefined, mode: runMode };
  const runWorkspaceId =current?.workspaceId && workspaces.some((workspace) => workspace.id === current.workspaceId) ? current.workspaceId : activeWorkspaceId;
  // The workspace's superpowers and palette go with every request; a change here lasts until another mockup or the send.
  const projectStyle = useWorkspaceStyle(runWorkspaceId ?? null);
  const [styleChoice, setStyleChoice] = useState<{ mockupId: string; style: WorkspaceStyle } | null>(null);
  const requestStyle = styleChoice && styleChoice.mockupId === current?.id ? styleChoice.style : projectStyle;
  const powers = useSuperpowers();
  const palettes = usePalettes();
  const send = async (action: "edit" | "implement" | "vary", images: ImagePayload[] = []) => {
    if (!current || !runWorkspaceId) return;
    setIsSending(true);
    try {
      const pinned = notes.filter((note) => note.note.trim()).map(({ selector, text, frame, note }) => ({ selector, text, frame, note }));
      const handOff = agentsLine(editAgents.map((agentId) => ({ id: agentId, name: agentList.find((agent) => agent.id === agentId)?.name ?? agentId })));
      // The artboard or tab selected decides the scope: only that variant changes, the rest stays as it is.
      const scope = frameLabel && action !== "implement" ? `Cambia solo «${frameLabel}» (su contenedor data-frame); deja igual las demás variantes y estados.` : "";
      // On the whole mockup, a new request becomes new artboards instead of rewriting the ones already there.
      const newCanvases = action === "edit" && !frameLabel ? NEW_REQUEST_RULE : "";
      const allSkills = [...new Set([...skills, ...superpowerSkills(requestStyle.superpowers, powers)])];
      const withSkills = [scope, change.trim(), newCanvases, skillsLine(allSkills), paletteLine(requestStyle.palette, palettes), handOff].filter(Boolean).join("\n");
      const started = await runMockupAction(runWorkspaceId, { action, mockupId: current.id, change: withSkills, notes: pinned, variant: frameLabel ?? undefined, images, ...modelBody });
      setRunId(started.runId);
      setPref(ACTION_RUN_KEY, { runId: started.runId, kind: action });
      if (action === "implement") setPref(IMPLEMENTED_KEY, { ...getPref<Record<string, ImplementedEntry>>(IMPLEMENTED_KEY, {}), [current.id]: { at: Date.now(), runId: started.runId } });
      setStyleChoice(null);
      if (action === "edit") {
        setNotes([]);
        setChange("");
        void info.reload();
      } else say("info", action === "implement" ? "Pasando el mockup a código en una sesión nueva de Workspaces." : "Armando una versión aparte en una sesión nueva.");
    } catch (error) {
      say("error", error instanceof Error ? error.message : "No se pudo enviar");
    } finally {
      setIsSending(false);
    }
  };

  const createMockup = async (request: string, images: ImagePayload[]) => {
    if (!activeWorkspaceId) return;
    setIsSending(true);
    try {
      const started = await runMockupAction(activeWorkspaceId, { action: "new", request, images, ...modelBody });
      const since = Date.now() - PENDING_SLACK_MS;
      const firstLine = request.split("\n")[0] ?? request;
      setRunId(started.runId);
      setPendingSince(since);
      setPendingRequest(firstLine);
      setPendingWorkspaceId(activeWorkspaceId);
      setPref(PENDING_KEY, { runId: started.runId, since, request: firstLine, workspaceId: activeWorkspaceId });
      setIsNew(false);
    } catch (error) {
      say("error", error instanceof Error ? error.message : "No se pudo pedir el mockup");
    } finally {
      setIsSending(false);
    }
  };

  const restore = async (target: number) => {
    if (!current) return;
    try {
      await restoreVersion(current.id, target);
      setVersion(null);
      void info.reload();
    } catch (error) {
      say("error", error instanceof Error ? error.message : "No se pudo restaurar");
    }
  };

  const runLabel = run ? (run.state === "working" ? `Mochi trabajando · ${run.activity ?? "pensando…"}` : run.state === "approval" ? "Mochi te pregunta algo · responder" : run.state === "finished" ? "Listo" : run.state === "error" ? "Algo falló" : "Detenido") : runId ? "Enviado…" : null;
  const openRun = run ? () => window.open(sessionUrl(run), "_blank") : null;
  // The action run to follow: the one saved when it started, else a live «A código» run on this workspace's mockups.
  const runsList = useRunsList().data;
  const actionPref = usePref<{ runId: string; kind: string } | null>(ACTION_RUN_KEY, null);
  const savedActionRun = runsList && actionPref ? [...runsList.live, ...runsList.recent].find((candidate) => candidate.runId === actionPref.runId) : undefined;
  const dismissedActionRunId = usePref<string | null>(ACTION_DISMISSED_KEY, null);
  const isActionCandidate = (candidate: Run) => candidate.workspaceId === runWorkspaceId && candidate.runId !== dismissedActionRunId && /^Implementa en el código real el mockup/.test(candidate.title ?? "");
  // A live one first; else one that finished in the last hour, so «Listo» stays until you close it.
  const foundActionRun = runsList?.live.find(isActionCandidate) ?? runsList?.recent.find((candidate) => isActionCandidate(candidate) && Date.now() - (candidate.endedAt ?? 0) < ACTION_SHOWN_AFTER_END_MS);
  const actionRun = savedActionRun ?? foundActionRun;
  const actionKind = savedActionRun ? actionPref?.kind ?? "implement" : "implement";
  // Changes since this mockup went to code (each saved version's reason), to send just those to its session.
  const implemented = usePref<Record<string, ImplementedEntry>>(IMPLEMENTED_KEY, {});
  const implementedEntry = current ? implemented[current.id] : undefined;
  const pendingChanges = implementedEntry ? (info.data?.versions ?? []).filter((item) => item.savedAt > implementedEntry.at).sort((a, b) => a.savedAt - b.savedAt) : [];
  const isEditing = Boolean(run && (run.state === "working" || run.state === "approval"));
  const [isApplying, setIsApplying] = useState(false);
  const applyChanges = async () => {
    if (!current || !implementedEntry || !runWorkspaceId || !info.data) return;
    setIsApplying(true);
    const implementRun = runsList ? [...runsList.live, ...runsList.recent].find((candidate) => candidate.runId === implementedEntry.runId) : undefined;
    const text = [
      `El mockup «${current.request}» cambió desde que lo pasaste a código. Aplica en el código real solo estos cambios, con los componentes, tokens y estilos del proyecto:`,
      ...pendingChanges.map((item) => `- ${item.reason || `versión ${item.version}`}`),
      `Mockup actual: ${info.data.folder}/mockup.html (ábrelo con Read). Al terminar dime qué archivos tocaste.`,
      "No se pierde nada: todo lo que la pantalla ya tenía (botones, acciones, filtros, campos, columnas, estados) sigue funcionando. Antes de terminar revísalo punto por punto y dime «Inventario: N de N».",
    ].join("\n");
    try {
      const started = await sendToSession(runWorkspaceId, { text, sessionId: implementRun?.sessionId ?? null, ...modelBody });
      setPref(IMPLEMENTED_KEY, { ...implemented, [current.id]: { at: Date.now(), runId: started.runId } });
      setPref(ACTION_RUN_KEY, { runId: started.runId, kind: "apply" });
      say("info", implementRun?.sessionId ? "Cambios enviados a la sesión que lo implementó." : "Cambios enviados a una sesión nueva de Workspaces.");
    } catch (error) {
      say("error", error instanceof Error ? error.message : "No se pudieron enviar los cambios");
    } finally {
      setIsApplying(false);
    }
  };
  const versions = [...(info.data?.versions ?? [])].reverse();
  const chosenWidth = DEVICES.find((item) => item.id === device)?.width ?? 0;
  const drawWidth = chosenWidth || (stageSize.width && stageSize.width < contentWidth ? contentWidth : 0);
  const scale = drawWidth && stageSize.width ? Math.min(1, (stageSize.width - 4) / drawWidth) : 1;
  const deviceStyle = drawWidth ? { width: drawWidth, height: scale < 1 ? stageSize.height / scale : undefined, transform: scale < 1 ? `scale(${scale})` : undefined } : undefined;

  const recents = mockups.filter((mockup) => mockup.workspaceId === activeWorkspaceId).slice(0, RECENTS);
  const workspaceName = workspaces.find((workspace) => workspace.id === activeWorkspaceId)?.name ?? "";
  const shortLabel = (label: string) => label.replace(/^variante\s*/i, "");
  const versionOptions = [
    { id: CURRENT_VERSION, label: "Actual", hint: "Lo último que guardó Mochi", meta: updatedAt ? relativeTime(updatedAt) : undefined },
    ...versions.map((item) => ({ id: String(item.version), label: `v${item.version}`, hint: item.reason, meta: relativeTime(item.savedAt) })),
  ];

  return (
    <div className="app" data-preview={isPreview || undefined}>
      {isPreview ? (
        <button type="button" className="float preview-exit" title="Volver a los paneles (Esc)" aria-label="Volver a los paneles" onClick={() => setIsPreview(false)}>
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
            <path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c5 0 9 4.5 10 7a12.6 12.6 0 0 1-3.2 4.2M6.2 6.2A12.5 12.5 0 0 0 2 12c1 2.5 5 7 10 7a10.4 10.4 0 0 0 5.8-1.8M9.9 9.9a3 3 0 0 0 4.2 4.2" />
          </svg>
        </button>
      ) : null}
      <div className="canvas" data-working={(waitingSince && runId) || undefined} data-board={(viewMode === "canvas" && current && !isNew && !waitingSince) || undefined} ref={stageRef} data-picking={isPicking || undefined} data-fresh={freshAt ? "" : undefined} data-scaled={scale < 1 || undefined}>
        {waitingSince && runId ? (
          <WorkingCanvas
            run={run}
            request={pendingRequest}
            onOpenRun={openRun}
            onDismiss={() => {
              setPendingSince(0);
              setRunId(null);
              setPref(PENDING_KEY, null);
            }}
          />
        ) : null}
        {!waitingSince && run && run.workspaceId === activeWorkspaceId && (run.state === "working" || run.state === "approval") ? <WorkingStrip run={run} onOpenRun={openRun} /> : null}
        {current && !isNew && !waitingSince && viewMode === "canvas" ? (
          <ArtboardCanvas
            key={current.id}
            mockupId={current.id}
            pageUrl={pageUrl(current.id, version, stamp)}
            pageWidth={chosenWidth || NATURAL_WIDTH}
            selectedLabel={frameLabel}
            onSelect={setFrameLabel}
            onFrames={setFrames}
            boardBar={<BoardBar versions={info.data?.versions ?? []} version={version} updatedAt={updatedAt} onPickVersion={setVersion} onRestore={(target) => void restore(target)} run={run} />}
          />
        ) : null}
        {current && !isNew && !waitingSince && viewMode === "live" ? (() => {
          const liveUrl = liveUrls[current.id] || (isWebUrl(current.page ?? "") ? current.page : "");
          const saveLive = () => {
            if (!isWebUrl(liveDraft)) return;
            setPref(LIVE_URLS_KEY, { ...liveUrls, [current.id]: liveDraft.trim() });
            setLiveDraft("");
          };
          return liveUrl ? (
            <div className="live-view">
              <div className="live-bar">
                <span className="live-dot" aria-hidden="true" />
                <span className="live-url">{liveUrl}</span>
                <a className="btn ghost" href={liveUrl} target="_blank" rel="noreferrer">Abrir aparte</a>
                <button type="button" className="btn ghost" onClick={() => setPref(LIVE_URLS_KEY, { ...liveUrls, [current.id]: "" })}>Cambiar</button>
              </div>
              <iframe key={liveUrl} className="live-frame" title={`En vivo: ${liveUrl}`} src={liveUrl} />
            </div>
          ) : (
            <form className="live-empty" onSubmit={(event) => { event.preventDefault(); saveLive(); }}>
              <h2>¿Qué página es en vivo?</h2>
              <p>Pega la URL de la pantalla real (por ejemplo http://localhost:8000/…) y se ve aquí al lado del mockup.</p>
              <div className="live-form">
                <input value={liveDraft} placeholder="http://localhost:8000/tenant/…" onChange={(event) => setLiveDraft(event.target.value)} />
                <button type="submit" className="btn primary" disabled={!isWebUrl(liveDraft)}>Ver en vivo</button>
              </div>
            </form>
          );
        })() : null}
        {current && !isNew && !waitingSince && viewMode === "page" ? (
          <div className="device" style={deviceStyle}>
            <iframe ref={iframeRef} key={`${current.id}-${version ?? "now"}`} title={current.request} src={pageUrl(current.id, version, stamp)} onLoad={onFrameLoad} />
          </div>
        ) : null}
        {!current && !isNew && !waitingSince ? (
          <div className="canvas-empty">
            <h2>Aún no hay mockups{workspaceName ? ` en ${workspaceName}` : ""}</h2>
            <p>Pídele uno a Mochi y aparece aquí, con sus variantes y estados para revisarlo y pedir cambios.</p>
            <button type="button" className="btn primary" aria-keyshortcuts="N" onClick={openNew}>
              <PlusIcon />
              Nuevo mockup
              <kbd className="kbd">N</kbd>
            </button>
          </div>
        ) : null}
      </div>

      <header className="float titlebar">
        <WorkspaceIcon workspaceId={activeWorkspaceId} />
        <div className="titlebar-text">
          <span className="meta">
            <WorkspacePicker label="Workspace" workspaces={workspaces} value={activeWorkspaceId} onChange={pickWorkspace} />
            {waitingSince ? <span className="creating">· Creando…</span> : null}
            {current && !waitingSince ? (
              <>
                <span className="mode" data-mode={current.mode}>
                  {MODE_LABELS[current.mode] ?? current.mode}
                </span>
                {current.category ? <span>· {current.category}</span> : null}
                <span>· {relativeTime(current.createdAt)}</span>
                {updatedAt && updatedAt - current.createdAt > 60_000 ? <span>· editado {relativeTime(updatedAt)}</span> : null}
              </>
            ) : null}
          </span>
          <h1 title={waitingSince ? pendingRequest : current?.request}>{isNew ? "Nuevo mockup" : waitingSince ? pendingRequest || "Creando un mockup" : (current?.request ?? "Mockups")}</h1>
        </div>
      </header>

      <nav className="float toolbar" aria-label="Acciones">
        {freshAt ? <span className="live">En vivo</span> : null}
        {current && !isNew && versions.length ? (
          <SelectMenu
            label="Versiones"
            value={version === null ? CURRENT_VERSION : String(version)}
            options={versionOptions}
            onChange={(id) => setVersion(id === CURRENT_VERSION ? null : Number(id))}
            triggerClassName="btn ghost"
            align="end"
            panelClassName="popover-versions"
            searchPlaceholder="Buscar por motivo"
          >
            Versiones
            <em>{versions.length}</em>
            <ChevronIcon />
          </SelectMenu>
        ) : null}
        {current && !isNew && !waitingSince ? (
          <a className="btn ghost" href={`/api/mockups/${current.id}`} target="_blank" rel="noreferrer">
            Abrir aparte
          </a>
        ) : null}
        {current && !isNew && !waitingSince ? menuFor(current, "btn ghost") : null}
        {current && !isNew && !waitingSince ? (
          <button type="button" className="btn ghost icon-only" title="Vista previa: oculta los paneles (Esc para volver)" aria-label="Vista previa" onClick={() => setIsPreview(true)}>
            <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
              <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        ) : null}
        <span className="sep" aria-hidden="true" />
        <ThemeToggle />
        <button type="button" className="btn ghost" onClick={() => setPref(HOME_KEY, true)}>
          Inicio
        </button>
        <a className="btn ghost" href="/?vista=referencias">
          Referencias
        </a>
        <a className="btn ghost" href="/?vista=componentes">
          Componentes
        </a>
        <a className="btn ghost" href={WORKSPACES_URL} target="_blank" rel="noreferrer">
          Workspaces
        </a>
        {current && !isNew && !waitingSince ? (
          <button type="button" className="btn primary" aria-keyshortcuts="N" title="Nuevo mockup (N)" onClick={openNew}>
            <PlusIcon />
            Nuevo mockup
            <kbd className="kbd">N</kbd>
          </button>
        ) : null}
      </nav>

      {isHistoryOpen ? (
        <div className="float history-panel">
          <History mockups={mockups} archived={archivedMockups} renderMenu={(item) => menuFor(item, "on-row")} currentWorkspaceId={activeWorkspaceId ?? ""} selectedId={current?.id ?? null} onSelect={select} isLoading={!list.data && !list.error} onNew={openNew} />
          <button type="button" className="btn ghost history-close" onClick={() => setIsHistoryOpen(false)}>
            Cerrar
          </button>
        </div>
      ) : (
        // Left column: Recientes, then the open mockup's categories and its timeline, each in its own card.
        <div className="left-stack">
        <aside className="float drawer" aria-label="Recientes">
          <div className="drawer-head">
            <b>Recientes</b>
            <span>{workspaceName ? `en ${workspaceName}` : ""}</span>
          </div>
          <button type="button" className="drawer-new" aria-keyshortcuts="N" aria-pressed={isNew} onClick={openNew}>
            <PlusIcon size={15} />
            Nuevo mockup
            <kbd className="kbd">N</kbd>
          </button>
          {waitingSince && runId ? (
            <div className="recent is-working" aria-current="true">
              <span className="thumb is-working" aria-hidden="true">
                <DitherField interactive={false} dotGap={5} />
              </span>
              <span className="recent-text">
                <span className="recent-title">{pendingRequest || "Nuevo mockup"}</span>
                <span className="recent-meta recent-live">
                  <DitherMark status={run?.state === "finished" ? "complete" : run?.state === "error" ? "error" : "generating"} />
                  <span>{run?.state === "approval" ? "Te pregunta algo" : (run?.activity ?? "En cola")}</span>
                </span>
              </span>
            </div>
          ) : null}
          {recents.map((item) => (
            <div key={item.id} className="recent-row">
            <button type="button" className="recent" aria-current={(!waitingSince && item.id === current?.id) || undefined} onClick={() => select(item.id)}>
              <MockupThumb mockupId={item.id} hasCapture={item.hasCapture} kind={item.kind} />
              <span className="recent-text">
                <span className="recent-title">{item.request}</span>
                <span className="recent-meta">
                  {MODE_LABELS[item.mode] ?? item.mode} · {relativeTime(item.createdAt)}
                </span>
              </span>
            </button>
            {menuFor(item, "on-row")}
            </div>
          ))}
          {!recents.length && list.data ? <p className="drawer-empty">Nada en este workspace todavía.</p> : null}
          <button type="button" className="drawer-all" onClick={() => setIsHistoryOpen(true)}>
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            Buscar en el historial
            <em>{mockups.length}</em>
          </button>
        </aside>
        {pendingChanges.length && !waitingSince ? <ApplyChangesCard changes={pendingChanges} isSending={isApplying} isBusy={isEditing} onApply={() => void applyChanges()} /> : null}
        {actionRun ? <RunCard run={actionRun} kind={actionKind} onClose={() => {
          setPref(ACTION_RUN_KEY, null);
          setPref(ACTION_DISMISSED_KEY, actionRun.runId);
        }} /> : null}
        {current && !isNew && !waitingSince ? <MockupOutline frames={frames} selected={frameLabel} onSelect={setFrameLabel} info={info.data} version={version} onPickVersion={setVersion} /> : null}
        </div>
      )}

      {current && !isNew && !waitingSince ? (
        <div className="float dock">
          <div className="dock-widths dock-mode" role="radiogroup" aria-label="Modo del lienzo">
            <SegIndicator />
            <button type="button" role="radio" aria-checked={viewMode === "page"} className="dock-mode-option" onClick={() => pickViewMode("page")}>
              Vista
            </button>
            <button type="button" role="radio" aria-checked={viewMode === "canvas"} className="dock-mode-option" onClick={() => pickViewMode("canvas")}>
              Lienzo
            </button>
            <button type="button" role="radio" aria-checked={viewMode === "live"} className="dock-mode-option" onClick={() => pickViewMode("live")}>
              En vivo
            </button>
          </div>
          <span className="sep" aria-hidden="true" />
          <div className="dock-frames" role="tablist" aria-label="Variantes y estados">
            <SegIndicator />
            <button type="button" role="tab" aria-selected={frameLabel === null} onClick={() => setFrameLabel(null)}>
              {frames.length ? `Todo · ${frames.length}` : "Diseño único"}
            </button>
            {frames.map((label) => (
              <button key={label} type="button" role="tab" aria-selected={frameLabel === label} title={label} onClick={() => setFrameLabel(label)}>
                {shortLabel(label)}
              </button>
            ))}
          </div>
          <span className="sep" aria-hidden="true" />
          <div className="dock-widths" role="radiogroup" aria-label="Ancho">
            <SegIndicator />
            {DEVICES.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={device === item.id} aria-label={item.width ? `${item.label} ${item.width}` : item.label} title={item.width ? `${item.label} · ${item.width} px` : item.label} onClick={() => setDevice(item.id)}>
                <DeviceIcon device={item.id} />
              </button>
            ))}
          </div>
          {viewMode === "page" ? <span className="zoom">{Math.round(scale * 100)} %</span> : null}
        </div>
      ) : null}

      {version ? (
        <div className="float version-bar">
          Viendo la versión {version}
          <button type="button" className="btn ghost" onClick={() => void restore(version)}>
            Volver a esta
          </button>
          <button type="button" className="btn ghost" onClick={() => setVersion(null)}>
            Ver la actual
          </button>
        </div>
      ) : null}

      {current && !isNew && !waitingSince ? (
        <Compose
          notes={notes}
          isPicking={isPicking}
          onTogglePicking={() => setIsPicking((value) => !value)}
          onNoteText={(noteId, text) => setNotes((items) => items.map((note) => (note.id === noteId ? { ...note, note: text } : note)))}
          onRemoveNote={(noteId) => setNotes((items) => items.filter((note) => note.id !== noteId))}
          change={change}
          onChange={setChange}
          style={requestStyle}
          projectStyle={projectStyle}
          onStyle={(style) => setStyleChoice({ mockupId: current.id, style })}
          skills={skills}
          onSkills={setSkills}
          agents={editAgents}
          onAgents={setEditAgents}
          choice={modelChoice}
          runLabel={runLabel}
          runState={run?.state ?? null}
          onOpenRun={openRun}
          isSending={isSending}
          onApply={(images) => void send("edit", images)}
          onImplement={() => void send("implement")}
          onVary={(images) => void send("vary", images)}
          frameLabel={frameLabel}
          onClearFrame={() => setFrameLabel(null)}
          sendSlot={
            <SendToWorkspaces
              workspaceId={runWorkspaceId}
              mockupId={current.id}
              mockupFile={`~/.cache/agentation/mockups/${current.id}/mockup.html`}
              request={current.request}
              frameLabel={frameLabel}
              model={modelChoice.model ?? undefined}
              effort={modelChoice.effort ?? undefined}
              mode={runMode}
              onSent={(text, url) => setToast({ kind: "info", text, url })}
              onError={(text) => say("error", text)}
            />
          }
        />
      ) : null}

      {isHome && !isNew && !waitingSince ? (
        <MockupsHome
          mockups={mockups}
          renderMenu={(item) => menuFor(item, "on-card")}
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspaceId}
          onPickWorkspace={pickWorkspace}
          isLoading={!list.data && !list.error}
          onOpen={(mockup) => {
            if (mockup.workspaceId && workspaces.some((workspace) => workspace.id === mockup.workspaceId)) pickWorkspace(mockup.workspaceId);
            select(mockup.id);
          }}
          onNew={(id) => {
            if (id) pickWorkspace(id);
            openNew();
          }}
          onAll={(id) => {
            if (id) pickWorkspace(id);
            setPref(HOME_KEY, false);
            setIsHistoryOpen(true);
          }}
        />
      ) : null}
      {isNew ? <button type="button" className="scrim" aria-label="Cerrar nuevo mockup" tabIndex={-1} onClick={() => setIsNew(false)} /> : null}
      {isNew ? (
        <div className="float new-panel">
          <NewMockup workspaceId={activeWorkspaceId ?? ""} workspaceName={workspaceName} isSending={isSending} choice={modelChoice} onCancel={() => setIsNew(false)} onSubmit={(request, images) => void createMockup(request, images)} launch={LAUNCH} />
        </div>
      ) : null}

      {!current && runLabel ? (
        <button type="button" className="float run-floating run-pill" data-state={run?.state} onClick={openRun ?? undefined}>
          <i aria-hidden="true" />
          <span>{runLabel}</span>
        </button>
      ) : null}

      {list.error && !mockups.length ? <div className="float offline">No se pudo hablar con Workspaces en :4360 ({list.error}). ¿Está corriendo el servidor?</div> : null}
      {toast ? (
        <div className="toast" data-kind={toast.kind} role="status">
          {toast.text}
          {toast.url ? (
            <a className="toast-link" href={toast.url} target="_blank" rel="noreferrer">
              Abrir la sesión
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

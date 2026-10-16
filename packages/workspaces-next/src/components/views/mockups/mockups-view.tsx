import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { notify } from "@/components/notify/notify";
import { useOpenRunSession } from "@/components/notify/use-open-run-session";
import { escapeHtml } from "@/components/views/agents/utils/escape-html";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useRunsStore } from "@/live/runs-store";
import { readStoredText } from "@/utils/read-stored-text";
import { relativeTime } from "@/utils/relative-time";
import "@/styles/mockups-view.css";
import { MockupChanges } from "./mockup-changes";
import { drawPins, findFrames, isolateFrame, startPicking } from "./mockup-frame-tools";
import { MockupHistory } from "./mockup-history";
import { MockupNew } from "./mockup-new";
import { DEVICES, MODE_LABELS } from "./mockups-constants";
import { mockupInfoQuery, mockupListQuery, mockupPageUrl, restoreMockupVersion, runMockupAction } from "./mockups-queries";
import type { MockupFrame, MockupNote } from "./mockups-types";

const SELECTED_KEY = "lens-ws-mockup-open";
const FRESH_MS = 4000;
// «Libre» draws the mockup at this width when there's less room, scaled down to fit (mockups are made for desktop).
const NATURAL_WIDTH = 1280;

// Vista Mockups: the history of /mockup's designs per workspace on the left, the open one live in the middle with a
// strip on top to look at its variants and states one by one (and at phone, tablet or desktop width), and on the
// right the changes: notes pinned on its elements and quick asks that an agent makes in the same file, live.
export const MockupsView = () => {
  const queryClient = useQueryClient();
  const workspaceId = useCurrentWorkspaceId() ?? readStoredText("lens-ws-current") ?? "";
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const list = useQuery({ ...mockupListQuery(workspaceId), enabled: Boolean(workspaceId) });
  const mockups = useMemo(() => list.data ?? [], [list.data]);
  const [selectedId, setSelectedId] = useState<string | null>(() => readStoredText(SELECTED_KEY));
  const current = mockups.find((mockup) => mockup.id === selectedId) ?? mockups.find((mockup) => mockup.workspaceId === workspaceId) ?? mockups[0] ?? null;
  const info = useQuery({ ...mockupInfoQuery(current?.id ?? ""), enabled: Boolean(current) }).data;

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const framesRef = useRef<MockupFrame[]>([]);
  const scrollRef = useRef(0);
  const [stamp, setStamp] = useState(0);
  const [frames, setFrames] = useState<string[]>([]);
  const [frameLabel, setFrameLabel] = useState<string | null>(null);
  const [device, setDevice] = useState<(typeof DEVICES)[number]["id"]>("auto");
  const [version, setVersion] = useState<number | null>(null);
  const [isVersionsOpen, setIsVersionsOpen] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const [notes, setNotes] = useState<MockupNote[]>([]);
  const [change, setChange] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [freshAt, setFreshAt] = useState(0);
  // Bumped on every load of the page: what hooks into its document waits for the new one.
  const [loads, setLoads] = useState(0);
  const [skills, setSkills] = useState<string[]>([]);
  const [isNew, setIsNew] = useState(false);
  const [waitingSince, setWaitingSince] = useState(0);
  // Narrow (a session open beside it): the history and the changes become drawers.
  const [drawer, setDrawer] = useState<"history" | "changes" | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(([entry]) => entry && setStageSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(stage);
    return () => observer.disconnect();
  }, [current?.id, isNew]);
  const run = useRunsStore((state) => (runId ? (state.runs[runId] ?? state.finishedRuns[runId]) : undefined));
  const openRunSession = useOpenRunSession();

  // A mockup asked for here shows up in the history when the agent registers it: open it then.
  useEffect(() => {
    if (!waitingSince) return;
    const made = mockups.find((mockup) => mockup.createdAt >= waitingSince);
    if (made) {
      setWaitingSince(0);
      select(made.id);
    }
  }, [mockups, waitingSince]);

  const createMockup = async (request: string) => {
    setIsSending(true);
    try {
      const started = await runMockupAction(workspaceId, { action: "new", request });
      setRunId(started.runId);
      setWaitingSince(Date.now() - 5000);
      setIsNew(false);
    } catch (error) {
      notify({ kind: "error", title: "No se pudo pedir el mockup", body: error instanceof Error ? escapeHtml(error.message) : "" });
    } finally {
      setIsSending(false);
    }
  };

  const select = (mockupId: string) => {
    setIsNew(false);
    setDrawer(null);
    localStorage.setItem(SELECTED_KEY, mockupId);
    setSelectedId(mockupId);
    setFrameLabel(null);
    setVersion(null);
    setNotes([]);
    setChange("");
    setIsPicking(false);
    setRunId(null);
    scrollRef.current = 0;
  };

  // Live: the file changed (an agent is editing it) → reload the page where it was, keeping the frame on show.
  useEffect(() => {
    if (!info?.updatedAt) return;
    if (!stamp) return setStamp(info.updatedAt);
    if (info.updatedAt === stamp) return;
    scrollRef.current = iframeRef.current?.contentDocument?.scrollingElement?.scrollTop ?? 0;
    setStamp(info.updatedAt);
    setFreshAt(Date.now());
  }, [info?.updatedAt, stamp]);
  useEffect(() => setStamp(0), [current?.id]);
  useEffect(() => {
    if (!freshAt) return;
    const timer = window.setTimeout(() => setFreshAt(0), FRESH_MS);
    return () => window.clearTimeout(timer);
  }, [freshAt]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setDrawer(null);
      setIsPicking(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const document_ = () => iframeRef.current?.contentDocument ?? null;
  const onFrameLoad = () => {
    const doc = document_();
    if (!doc?.body) return;
    framesRef.current = findFrames(doc);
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
    const doc = document_();
    if (!doc?.body) return;
    isolateFrame(doc, framesRef.current, frameLabel);
    drawPins(doc, notes);
  }, [frameLabel, notes, device]);

  useEffect(() => {
    const doc = document_();
    if (!isPicking || !doc?.body) return;
    return startPicking(doc, framesRef.current, (picked) => {
      setNotes((list) => [...list, { ...picked, id: Date.now(), note: "" }]);
      setIsPicking(false);
    });
  }, [isPicking, loads]);

  const runWorkspaceId = current?.workspaceId && workspaces.some((workspace) => workspace.id === current.workspaceId) ? current.workspaceId : workspaceId;
  const send = async (action: "edit" | "implement" | "vary") => {
    if (!current || !runWorkspaceId) return;
    setIsSending(true);
    try {
      const pinned = notes.filter((note) => note.note.trim()).map(({ selector, text, frame, note }) => ({ selector, text, frame, note }));
      const withSkills = [change.trim(), skills.length ? `Carga con la herramienta Skill: ${skills.join(", ")}.` : ""].filter(Boolean).join("\n");
      const started = await runMockupAction(runWorkspaceId, { action, mockupId: current.id, change: withSkills, notes: pinned, variant: frameLabel ?? undefined });
      setRunId(started.runId);
      if (action === "edit") {
        setNotes([]);
        setChange("");
        void queryClient.invalidateQueries({ queryKey: mockupInfoQuery(current.id).queryKey });
      } else notify({ kind: "info", title: action === "implement" ? "Pasando el mockup a código" : "Armando una versión aparte", body: "Lo ves en la sesión nueva del workspace." });
    } catch (error) {
      notify({ kind: "error", title: "No se pudo enviar", body: error instanceof Error ? escapeHtml(error.message) : "" });
    } finally {
      setIsSending(false);
    }
  };

  const restore = async (target: number) => {
    if (!current) return;
    try {
      await restoreMockupVersion(current.id, target);
      setVersion(null);
      setIsVersionsOpen(false);
      void queryClient.invalidateQueries({ queryKey: mockupInfoQuery(current.id).queryKey });
    } catch (error) {
      notify({ kind: "error", title: "No se pudo restaurar", body: error instanceof Error ? escapeHtml(error.message) : "" });
    }
  };

  const runLabel = run ? (run.state === "working" ? `Mochi trabajando · ${run.activity ?? "pensando…"}` : run.state === "approval" ? "Mochi te pregunta algo · responder" : run.state === "finished" ? "Listo" : run.state === "error" ? "Algo falló" : "Detenido") : null;
  const versions = [...(info?.versions ?? [])].reverse();
  const chosenWidth = DEVICES.find((item) => item.id === device)?.width ?? 0;
  const drawWidth = chosenWidth || (stageSize.width && stageSize.width < NATURAL_WIDTH ? NATURAL_WIDTH : 0);
  const scale = drawWidth && stageSize.width ? Math.min(1, (stageSize.width - 4) / drawWidth) : 1;
  const deviceStyle = drawWidth ? { width: drawWidth, height: scale < 1 ? stageSize.height / scale : undefined, transform: scale < 1 ? `scale(${scale})` : undefined } : undefined;

  if (!workspaceId) return <section className="mockups-view is-empty">Abre un workspace primero.</section>;

  return (
    <section className="mockups-view">
      <div className="mk-layout" data-drawer={drawer ?? undefined}>
      <button type="button" className="mk-scrim" aria-label="Cerrar" tabIndex={-1} onClick={() => setDrawer(null)} />
      <MockupHistory mockups={mockups} currentWorkspaceId={workspaceId} selectedId={current?.id ?? null} onSelect={select} isLoading={list.isLoading} onNew={() => {
          setIsNew(true);
          setDrawer(null);
        }} />
      {isNew ? (
        <MockupNew isSending={isSending} onCancel={() => setIsNew(false)} onSubmit={(request) => void createMockup(request)} />
      ) : current ? (
        <div className="mk-main">
          <header className="mk-head">
            <div className="mk-title">
              <span className="mk-item-mode" data-mode={current.mode}>
                {MODE_LABELS[current.mode] ?? current.mode}
              </span>
              <h1 title={current.request}>{current.request}</h1>
              <p>
                {current.workspaceName ?? "Sin workspace"} · {current.category ? `${current.category} · ` : ""}creado {relativeTime(current.createdAt)}
                {info?.updatedAt && info.updatedAt - current.createdAt > 60_000 ? ` · editado ${relativeTime(info.updatedAt)}` : ""}
              </p>
            </div>
            <div className="mk-head-actions">
              <button type="button" className="mk-secondary mk-drawer-toggle is-history" aria-expanded={drawer === "history"} onClick={() => setDrawer(drawer === "history" ? null : "history")}>
                Historial
              </button>
              <button type="button" className="mk-secondary mk-drawer-toggle is-changes" aria-expanded={drawer === "changes"} onClick={() => setDrawer(drawer === "changes" ? null : "changes")}>
                Cambios{notes.length ? ` · ${notes.length}` : ""}
              </button>
              {freshAt ? <span className="mk-live">Actualizado en vivo</span> : null}
              <div className="mk-versions">
                <button type="button" className="mk-secondary" aria-expanded={isVersionsOpen} disabled={!versions.length} onClick={() => setIsVersionsOpen((open) => !open)}>
                  Versiones{versions.length ? ` · ${versions.length}` : ""}
                </button>
                {isVersionsOpen ? (
                  <div className="mk-versions-menu" role="menu">
                    <button type="button" role="menuitem" aria-current={version === null || undefined} onClick={() => setVersion(null)}>
                      <b>Actual</b>
                      <span>{info?.updatedAt ? relativeTime(info.updatedAt) : ""}</span>
                    </button>
                    {versions.map((item) => (
                      <button key={item.version} type="button" role="menuitem" aria-current={version === item.version || undefined} onClick={() => setVersion(item.version)}>
                        <b>v{item.version}</b>
                        <span>
                          {relativeTime(item.savedAt)} · {item.reason}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <a className="mk-secondary" href={`/api/mockups/${current.id}`} target="_blank" rel="noreferrer">
                Abrir aparte
              </a>
            </div>
          </header>
          <div className="mk-strip">
            <div className="mk-frames" role="tablist" aria-label="Variantes y estados">
              <button type="button" role="tab" aria-selected={frameLabel === null} onClick={() => setFrameLabel(null)}>
                {frames.length ? `Todo · ${frames.length}` : "Diseño único"}
              </button>
              {frames.map((label) => (
                <button key={label} type="button" role="tab" aria-selected={frameLabel === label} onClick={() => setFrameLabel(label)}>
                  {label}
                </button>
              ))}
            </div>
            <div className="mk-devices" role="radiogroup" aria-label="Ancho">
              {DEVICES.map((item) => (
                <button key={item.id} type="button" role="radio" aria-checked={device === item.id} onClick={() => setDevice(item.id)}>
                  {item.label}
                  {item.width ? <small>{item.width}</small> : null}
                </button>
              ))}
            </div>
          </div>
          {version ? (
            <div className="mk-version-bar">
              Viendo la versión {version}.
              <button type="button" onClick={() => void restore(version)}>
                Volver a esta versión
              </button>
              <button type="button" onClick={() => setVersion(null)}>
                Ver la actual
              </button>
            </div>
          ) : null}
          <div className="mk-stage" ref={stageRef} data-picking={isPicking || undefined} data-fresh={freshAt ? "" : undefined} data-scaled={scale < 1 || undefined}>
            {scale < 1 ? <span className="mk-scale">{Math.round(scale * 100)}%</span> : null}
            <div className="mk-device" style={deviceStyle}>
              <iframe ref={iframeRef} key={`${current.id}-${version ?? "now"}`} title={current.request} src={mockupPageUrl(current.id, version, stamp)} onLoad={onFrameLoad} />
            </div>
          </div>
        </div>
      ) : (
        <div className="mk-main mk-main-empty">
          {runLabel ? (
            <button type="button" className="mk-run" data-state={run?.state} onClick={() => run && void openRunSession(run)}>
              <i aria-hidden="true" />
              <span>{runLabel}</span>
            </button>
          ) : null}
          <p>Cuando pidas un mockup con /mockup, aparece acá con sus variantes y estados para revisarlo y pedir cambios.</p>
        </div>
      )}
      {current && !isNew ? (
        <MockupChanges
          skills={skills}
          onSkills={setSkills}
          isPicking={isPicking}
          onTogglePicking={() => {
            setIsPicking((value) => !value);
            setDrawer(null);
          }}
          notes={notes}
          onNoteText={(noteId, text) => setNotes((list) => list.map((note) => (note.id === noteId ? { ...note, note: text } : note)))}
          onRemoveNote={(noteId) => setNotes((list) => list.filter((note) => note.id !== noteId))}
          change={change}
          onChange={setChange}
          runLabel={runLabel}
          runState={run?.state ?? null}
          isSending={isSending}
          onApply={() => void send("edit")}
          onImplement={() => void send("implement")}
          onVary={() => void send("vary")}
          onOpenRun={run ? () => void openRunSession(run) : null}
          frameLabel={frameLabel}
        />
      ) : null}
      </div>
    </section>
  );
};

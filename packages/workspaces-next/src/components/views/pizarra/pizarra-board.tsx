import "./excalidraw-assets";
import { CaptureUpdateAction, convertToExcalidrawElements, Excalidraw } from "@excalidraw/excalidraw";
import type { ExcalidrawElementSkeleton } from "@excalidraw/excalidraw/data/transform";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { AppState, BinaryFileData, BinaryFiles, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import "@excalidraw/excalidraw/index.css";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { notify } from "@/components/notify/notify";
import { useLiveEvent } from "@/live/use-live-event";
import { fetchPizarra, type PizarraPending, savePizarra } from "./pizarra-queries";

// One whiteboard: Excalidraw with its scene saved on the server as you draw. What Claude draws (the Pizarra MCP) waits
// in the board's `pending` until it is open here: it turns into real, editable elements and is saved like your own.

const SAVE_MS = 800;
const GAP_PX = 120;
const SAVED_STATE = ["viewBackgroundColor", "gridModeEnabled", "scrollX", "scrollY", "zoom"] as const;

type Scene = { elements: readonly ExcalidrawElement[]; appState: AppState; files: BinaryFiles };

// what changed enough to save: the elements' versions, and where you are looking
const signatureOf = ({ elements, appState }: Pick<Scene, "elements"> & { appState: Partial<AppState> }) =>
  `${elements.reduce((sum, element) => sum + element.version, 0)}:${elements.length}:${Math.round(appState.scrollX ?? 0)}:${Math.round(appState.scrollY ?? 0)}:${appState.zoom?.value ?? 1}`;

const pickState = (appState: AppState) => Object.fromEntries(SAVED_STATE.map((key) => [key, appState[key]]));

const liveOf = (elements: readonly ExcalidrawElement[]) => elements.filter((element) => !element.isDeleted);

// Moves fresh elements to (x, y), or to the right of what is already drawn.
const place = (fresh: ExcalidrawElement[], existing: readonly ExcalidrawElement[], x: number | null, y: number | null) => {
  if (!fresh.length) return fresh;
  const left = Math.min(...fresh.map((element) => element.x));
  const top = Math.min(...fresh.map((element) => element.y));
  const live = liveOf(existing);
  const targetX = x ?? (live.length ? Math.max(...live.map((element) => element.x + element.width)) + GAP_PX : 0);
  const targetY = y ?? (live.length ? Math.min(...live.map((element) => element.y)) : 0);
  return fresh.map((element) => ({ ...element, x: element.x - left + targetX, y: element.y - top + targetY }));
};

const bump = (element: ExcalidrawElement): ExcalidrawElement => ({ ...element, isDeleted: true, version: element.version + 1, versionNonce: Math.floor(Math.random() * 2 ** 31), updated: Date.now() });

export const PizarraBoard = ({ workspaceId, id }: { workspaceId: string; id: string }) => {
  const board = useQuery({ queryKey: ["pizarra", workspaceId, id], queryFn: () => fetchPizarra(workspaceId, id), staleTime: Infinity, gcTime: 0, refetchOnWindowFocus: false });
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const saved = useRef("");
  const latest = useRef<Scene | null>(null);
  const timer = useRef(0);
  const consumed = useRef(new Set<string>());
  const applying = useRef(Promise.resolve());

  const save = (extra: { consumed?: string[] } = {}) => {
    window.clearTimeout(timer.current);
    const scene = latest.current;
    if (!scene) return Promise.resolve();
    saved.current = signatureOf(scene);
    const files = Object.fromEntries(Object.entries(scene.files).filter(([fileId]) => scene.elements.some((element) => !element.isDeleted && "fileId" in element && element.fileId === fileId)));
    return savePizarra(workspaceId, id, { elements: scene.elements as unknown[], appState: pickState(scene.appState), files, ...extra }).then(
      () => undefined,
      (failure: Error) => notify({ kind: "error", title: "No pude guardar la pizarra", body: failure.message }),
    );
  };

  // Claude's drawings, in order: skeletons and Mermaid become elements, deletes mark them deleted; then one save.
  const applyPending = (pending: PizarraPending[]) => {
    applying.current = applying.current.then(async () => {
      if (!api) return;
      const todo = pending.filter((entry) => !consumed.current.has(entry.id));
      if (!todo.length) return;
      let added: ExcalidrawElement[] = [];
      for (const entry of todo) {
        consumed.current.add(entry.id);
        const elements = api.getSceneElementsIncludingDeleted();
        try {
          if (entry.kind === "delete") {
            const ids = new Set(entry.ids);
            api.updateScene({ elements: elements.map((element) => (ids.has(element.id) || ("containerId" in element && element.containerId && ids.has(element.containerId)) ? bump(element) : element)), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
            continue;
          }
          let fresh: ExcalidrawElement[];
          if (entry.kind === "mermaid") {
            const { parseMermaidToExcalidraw } = await import("@excalidraw/mermaid-to-excalidraw");
            const parsed = await parseMermaidToExcalidraw(entry.code);
            if (parsed.files) api.addFiles(Object.values(parsed.files) as BinaryFileData[]);
            fresh = place(convertToExcalidrawElements(parsed.elements as ExcalidrawElementSkeleton[], { regenerateIds: true }) as ExcalidrawElement[], elements, entry.x, entry.y);
          } else {
            // the agent's ids stay, so it can connect and delete them later
            fresh = convertToExcalidrawElements(entry.elements as unknown as ExcalidrawElementSkeleton[], { regenerateIds: false }) as ExcalidrawElement[];
          }
          added = [...added, ...fresh];
          api.updateScene({ elements: [...elements, ...fresh], captureUpdate: CaptureUpdateAction.IMMEDIATELY });
        } catch (failure) {
          notify({ kind: "error", title: entry.kind === "mermaid" ? "No pude dibujar el diagrama de Claude" : "No pude aplicar un dibujo de Claude", body: failure instanceof Error ? failure.message : String(failure) });
        }
      }
      if (added.length) api.scrollToContent(added, { fitToViewport: true, viewportZoomFactor: 0.8, animate: true });
      latest.current = { elements: api.getSceneElementsIncludingDeleted(), appState: api.getAppState(), files: api.getFiles() };
      await save({ consumed: todo.map((entry) => entry.id) });
    });
  };

  useEffect(() => {
    if (api && board.data?.pending.length) applyPending(board.data.pending);
    // only once the canvas and the board are both there
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, board.data]);

  useLiveEvent("pizarra", (event) => {
    if (event.workspaceId !== workspaceId || event.id !== id || event.by !== "claude") return;
    void fetchPizarra(workspaceId, id).then((fresh) => applyPending(fresh.pending));
  });

  // what is left to save goes out when you switch boards or leave the view
  useEffect(
    () => () => {
      if (latest.current && signatureOf(latest.current) !== saved.current) void save();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  if (board.isPending) return <div className="pizarra-state">Abriendo la pizarra…</div>;
  if (board.isError) return <div className="pizarra-state">No pude abrir la pizarra: {board.error.message}</div>;
  const initial = board.data;
  if (!saved.current) saved.current = signatureOf({ elements: initial.elements as unknown as ExcalidrawElement[], appState: initial.appState as Partial<AppState> });

  return (
    <Excalidraw
      excalidrawAPI={setApi}
      theme="dark"
      langCode="es-ES"
      initialData={{ elements: initial.elements as unknown as ExcalidrawElement[], appState: initial.appState as Partial<AppState>, files: initial.files as BinaryFiles, scrollToContent: !("scrollX" in initial.appState) }}
      onChange={(elements, appState, files) => {
        latest.current = { elements, appState, files };
        if (signatureOf(latest.current) === saved.current) return;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => void save(), SAVE_MS);
      }}
    />
  );
};

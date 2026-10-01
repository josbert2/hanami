import { signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import {
  COMPANION_CANVAS_PX,
  COMPANION_LOOK_RANGE_X_PX,
  COMPANION_LOOK_RANGE_Y_PX,
  COMPANION_MAX_FRAME_SECONDS,
  COMPANION_SOUND_MAX_VOLUME,
  COMPANION_ISLAND_DRAG_THRESHOLD_PX,
  COMPANION_ISLAND_POSITION_STORAGE_KEY,
  COMPANION_ISLAND_TEXT_MAX_WIDTH_PX,
  COMPANION_ISLAND_TOP_PX,
  IRIS_CANVAS_PX,
  IRIS_LOOK_RANGE_PX,
  REACT_SCAN_ROOT_ID,
  WORKING_OVERLAY_Z_INDEX,
} from "~web/constants";
import { signalIsWorkBoardOpen, signalThreadModalAnnotationId } from "~web/state";
import { type AgentationStatusSummary, signalAgentationStatus } from "~web/utils/agentation-status";
import { cn, readLocalStorage, saveLocalStorage } from "~web/utils/helpers";
import { IrisCharacter, type IrisMood } from "~web/utils/iris-character";
import { isEmbeddedInMobileLab } from "~web/utils/is-embedded-in-mobile-lab";
import {
  signalCompanionCharacter,
  signalCompanionPreview,
  signalCompanionSound,
  signalIslandMode,
} from "~web/utils/companion-settings";
import {
  type CompanionEngine,
  type LocalCompanion,
  loadLocalCompanion,
  setActiveCompanionEngine,
  signalLocalCompanion,
} from "~web/utils/local-companion";
import { cancelFrame, requestFrame } from "~web/utils/request-frame";

const STATUS_LABELS: Record<AgentationStatusSummary["kind"], string> = {
  working: "trabajando",
  waiting: "te preguntó algo",
  queued: "en cola",
  done: "terminó",
};

const STATUS_COLORS: Record<AgentationStatusSummary["kind"], string> = {
  working: "text-[#cdb8ff]",
  waiting: "text-[#fbbf24]",
  queued: "text-[#999]",
  done: "text-[#7ee2b8]",
};

const IrisCanvas = ({ mood }: { mood: IrisMood }) => {
  const refCanvas = useRef<HTMLCanvasElement>(null);
  const refCharacter = useRef<IrisCharacter | null>(null);
  const refWake = useRef<() => void>(() => {});

  // Frames only run while Iris moves; at rest it sleeps until the next blink or the next cursor move.
  useEffect(() => {
    const canvas = refCanvas.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const pixelRatio = Math.max(2, window.devicePixelRatio || 1);
    canvas.width = IRIS_CANVAS_PX * pixelRatio;
    canvas.height = IRIS_CANVAS_PX * pixelRatio;
    context.scale(pixelRatio, pixelRatio);
    const character = new IrisCharacter();
    refCharacter.current = character;

    let frameId = 0;
    let wakeTimeoutId = 0;
    let isRunning = false;
    let lastFrameAt = performance.now();
    const frame = (now: number) => {
      character.update(now, now - lastFrameAt);
      lastFrameAt = now;
      character.draw(context, IRIS_CANVAS_PX, now);
      if (character.isAnimating(now) && !document.hidden) {
        frameId = requestFrame(frame);
        return;
      }
      isRunning = false;
      wakeTimeoutId = window.setTimeout(wake, character.msUntilNextBlink(now) + 1);
    };
    const wake = () => {
      if (isRunning) return;
      isRunning = true;
      window.clearTimeout(wakeTimeoutId);
      lastFrameAt = performance.now();
      frameId = requestFrame(frame);
    };
    refWake.current = wake;

    const handlePointerMove = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      character.lookAt(
        (event.clientX - (bounds.left + bounds.width / 2)) / IRIS_LOOK_RANGE_PX,
        (event.clientY - (bounds.top + bounds.height / 2)) / IRIS_LOOK_RANGE_PX,
      );
      wake();
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("visibilitychange", wake);
    wake();
    return () => {
      cancelFrame(frameId);
      window.clearTimeout(wakeTimeoutId);
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);

  useEffect(() => {
    refCharacter.current?.setMood(mood, performance.now());
    refWake.current();
  }, [mood]);

  return (
    <canvas
      ref={refCanvas}
      aria-hidden="true"
      className="shrink-0"
      style={{ width: IRIS_CANVAS_PX, height: IRIS_CANVAS_PX }}
    />
  );
};

interface IslandPosition {
  // Horizontal offset from the page's center and distance from the top, in px.
  offsetX: number;
  top: number;
}

// Wherever it sits it covers something of the page, so it can be dragged away; the spot is remembered per site.
const signalIslandPosition = /* @__PURE__ */ signal<IslandPosition>(
  readLocalStorage<IslandPosition>(COMPANION_ISLAND_POSITION_STORAGE_KEY) ?? {
    offsetX: 0,
    top: COMPANION_ISLAND_TOP_PX,
  },
);

const clampPosition = (position: IslandPosition): IslandPosition => ({
  offsetX: Math.max(
    -window.innerWidth / 2 + 24,
    Math.min(window.innerWidth / 2 - 24, position.offsetX),
  ),
  top: Math.max(0, Math.min(window.innerHeight - 40, position.top)),
});

// The lens's states, in the vocabulary of Coucou-style engines.
const COMPANION_STATES: Record<IrisMood, string> = {
  idle: "idle",
  working: "working",
  waiting: "question",
  queued: "thinking",
  done: "finished",
};

const IRIS_MOODS: Array<IrisMood> = ["idle", "working", "waiting", "queued", "done"];

const CompanionCanvas = ({
  companion,
  engineState,
}: {
  companion: LocalCompanion;
  engineState: string;
}) => {
  const Engine = companion.Engine;
  const refCanvas = useRef<HTMLCanvasElement>(null);
  const refEngine = useRef<CompanionEngine | null>(null);

  // A local character breathes and blinks on its own, so it draws every frame while the page is visible.
  useEffect(() => {
    const canvas = refCanvas.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const pixelRatio = Math.max(2, window.devicePixelRatio || 1);
    canvas.width = COMPANION_CANVAS_PX * pixelRatio;
    canvas.height = COMPANION_CANVAS_PX * pixelRatio;
    const engine = new Engine();
    refEngine.current = engine;
    setActiveCompanionEngine(engine);
    let pointerX = 0;
    let pointerY = 0;
    let frameId = 0;
    let lastFrameAt = performance.now();
    const frame = (now: number) => {
      const bounds = canvas.getBoundingClientRect();
      engine.lookX = Math.tanh(
        (pointerX - (bounds.left + bounds.width / 2)) / COMPANION_LOOK_RANGE_X_PX,
      );
      engine.lookY = -Math.tanh(
        (pointerY - (bounds.top + bounds.height / 2)) / COMPANION_LOOK_RANGE_Y_PX,
      );
      engine.update(Math.min(COMPANION_MAX_FRAME_SECONDS, (now - lastFrameAt) / 1000));
      lastFrameAt = now;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.clearRect(0, 0, COMPANION_CANVAS_PX, COMPANION_CANVAS_PX);
      engine.draw(context, COMPANION_CANVAS_PX, COMPANION_CANVAS_PX);
      frameId = requestFrame(frame);
    };
    const handlePointerMove = (event: PointerEvent) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    frameId = requestFrame(frame);
    return () => {
      cancelFrame(frameId);
      window.removeEventListener("pointermove", handlePointerMove);
      setActiveCompanionEngine(null);
    };
  }, [Engine]);

  useEffect(() => {
    refEngine.current?.setState(engineState);
  }, [engineState, Engine]);

  const sound = signalCompanionSound.value;
  useEffect(() => {
    companion.sound?.setEnabled(sound.isEnabled);
    companion.sound?.setVolume(sound.volume * COMPANION_SOUND_MAX_VOLUME);
  }, [companion, sound.isEnabled, sound.volume]);

  return (
    <canvas
      ref={refCanvas}
      aria-hidden="true"
      className="shrink-0 -my-[7px] -ml-1"
      style={{ width: COMPANION_CANVAS_PX, height: COMPANION_CANVAS_PX }}
    />
  );
};

const describeStatus = (status: AgentationStatusSummary) => {
  if (status.kind === "queued") return `${status.queuedCount} en cola`;
  const agent = status.agentName ? ` · ${status.agentName}` : "";
  return `${STATUS_LABELS[status.kind]}${agent}`;
};

// A notch-like island at the top of the page with Iris, saying what Claude is doing with your requests.
// Inside the Lens app the app's own Claude line shows this, so the island stays out of the page there.
export const CompanionIsland = () => {
  useEffect(loadLocalCompanion, []);
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  const status = signalAgentationStatus.value;
  const localCompanion =
    signalCompanionCharacter.value === "local" ? signalLocalCompanion.value : null;
  const islandMode = signalIslandMode.value;
  const preview = signalCompanionPreview.value;
  if (!shadowRoot || isEmbeddedInMobileLab()) return null;
  if (!preview && (islandMode === "never" || (islandMode === "requests" && !status))) return null;
  const mood: IrisMood = status?.kind ?? "idle";
  const previewIrisMood = IRIS_MOODS.find((irisMood) => irisMood === preview?.state);
  const position = signalIslandPosition.value;

  // A press that moves becomes a drag; one that doesn't stays a click.
  const handlePointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const start = { x: event.clientX, y: event.clientY, position: signalIslandPosition.peek() };
    let isDragging = false;
    const handleMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - start.x;
      const deltaY = moveEvent.clientY - start.y;
      if (!isDragging && Math.hypot(deltaX, deltaY) < COMPANION_ISLAND_DRAG_THRESHOLD_PX) return;
      isDragging = true;
      signalIslandPosition.value = clampPosition({
        offsetX: start.position.offsetX + deltaX,
        top: start.position.top + deltaY,
      });
    };
    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      if (!isDragging) return;
      saveLocalStorage(COMPANION_ISLAND_POSITION_STORAGE_KEY, signalIslandPosition.peek());
      const swallowClick = (clickEvent: Event) => clickEvent.stopPropagation();
      window.addEventListener("click", swallowClick, { capture: true, once: true });
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  };

  const openStatus = () => {
    if (status?.kind === "waiting" && status.annotationId) {
      signalThreadModalAnnotationId.value = status.annotationId;
      return;
    }
    signalIsWorkBoardOpen.value = true;
  };

  return createPortal(
    <button
      type="button"
      onClick={openStatus}
      onPointerDown={handlePointerDown}
      title={`${status?.kind === "waiting" ? "Responder la pregunta" : "Abrir el panel de trabajo"} · arrástrala para moverla`}
      className={cn(
        "fixed flex items-center gap-2 h-9 rounded-full bg-[#0a0a0a] font-mono text-[11px] text-left pointer-events-auto select-none touch-none cursor-grab active:cursor-grabbing",
        "hover:bg-[#101010] hover:opacity-100 transition-[padding,background-color,opacity] duration-200",
        status ? "pl-1.5 pr-3.5" : "px-1.5",
      )}
      style={{
        left: `calc(50% + ${position.offsetX}px)`,
        transform: "translateX(-50%)",
        top: position.top,
        zIndex: WORKING_OVERLAY_Z_INDEX + 1,
        border: "1px solid #222",
        boxShadow: "0 10px 26px rgba(0, 0, 0, 0.35)",
      }}
    >
      {localCompanion ? (
        <CompanionCanvas
          companion={localCompanion}
          engineState={preview?.state ?? COMPANION_STATES[mood]}
        />
      ) : (
        <IrisCanvas mood={previewIrisMood ?? mood} />
      )}
      {status && (
        <span
          className="flex items-center gap-1.5 min-w-0"
          style={{ maxWidth: COMPANION_ISLAND_TEXT_MAX_WIDTH_PX }}
        >
          <span className={cn("shrink-0", STATUS_COLORS[status.kind])}>
            {describeStatus(status)}
          </span>
          {status.comment && (
            <span className="min-w-0 truncate text-[#b3b3b3]">— {status.comment}</span>
          )}
          {status.queuedCount > 0 && status.kind !== "queued" && (
            <span className="shrink-0 px-1.5 rounded bg-[#1e1e1e] text-[10px] text-[#999]">
              +{status.queuedCount}
            </span>
          )}
        </span>
      )}
    </button>,
    shadowRoot,
  );
};

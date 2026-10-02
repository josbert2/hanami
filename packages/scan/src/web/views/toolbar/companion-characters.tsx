import { useEffect, useRef } from "preact/hooks";
import {
  COMPANION_LOOK_RANGE_X_PX,
  COMPANION_LOOK_RANGE_Y_PX,
  COMPANION_MAX_FRAME_SECONDS,
  COMPANION_SOUND_MAX_VOLUME,
  IRIS_LOOK_RANGE_PX,
} from "~web/constants";
import { signalCompanionSound } from "~web/utils/companion-settings";
import { IrisCharacter, type IrisMood } from "~web/utils/iris-character";
import {
  type CompanionEngine,
  type LocalCompanion,
  setActiveCompanionEngine,
} from "~web/utils/local-companion";
import { cancelFrame, requestFrame } from "~web/utils/request-frame";
import { toUnitRgb } from "~web/utils/agent-avatars";

// The lens's states, in the vocabulary of Coucou-style engines.
export const COMPANION_STATES: Record<IrisMood, string> = {
  idle: "idle",
  working: "working",
  waiting: "question",
  queued: "thinking",
  done: "finished",
};

export const IRIS_MOODS: Array<IrisMood> = ["idle", "working", "waiting", "queued", "done"];

const setupCanvas = (canvas: HTMLCanvasElement, size: number) => {
  const pixelRatio = Math.max(2, window.devicePixelRatio || 1);
  canvas.width = size * pixelRatio;
  canvas.height = size * pixelRatio;
  return pixelRatio;
};

// `size` is the drawing resolution; the canvas fills its box, so a wrapper can grow or move it with CSS.
export const IrisCanvas = ({ mood, size }: { mood: IrisMood; size: number }) => {
  const refCanvas = useRef<HTMLCanvasElement>(null);
  const refCharacter = useRef<IrisCharacter | null>(null);
  const refWake = useRef<() => void>(() => {});

  // Frames only run while Iris moves; at rest it sleeps until the next blink or the next cursor move.
  useEffect(() => {
    const canvas = refCanvas.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const pixelRatio = setupCanvas(canvas, size);
    const character = new IrisCharacter();
    refCharacter.current = character;

    let frameId = 0;
    let wakeTimeoutId = 0;
    let isRunning = false;
    let lastFrameAt = performance.now();
    const frame = (now: number) => {
      character.update(now, now - lastFrameAt);
      lastFrameAt = now;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      character.draw(context, size, now);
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
  }, [size]);

  useEffect(() => {
    refCharacter.current?.setMood(mood, performance.now());
    refWake.current();
  }, [mood]);

  return <canvas ref={refCanvas} aria-hidden="true" className="block w-full h-full" />;
};

interface CompanionCanvasProps {
  companion: LocalCompanion;
  engineState: string;
  size: number;
  className?: string;
  // The working agent's avatar color (#rrggbb), or null for the character's own colors.
  bodyColor?: string | null;
  onDizzy?: () => void;
}

export const CompanionCanvas = ({
  companion,
  engineState,
  size,
  className,
  bodyColor = null,
  onDizzy,
}: CompanionCanvasProps) => {
  const Engine = companion.Engine;
  const refCanvas = useRef<HTMLCanvasElement>(null);
  const refEngine = useRef<CompanionEngine | null>(null);
  const refOnDizzy = useRef(onDizzy);
  refOnDizzy.current = onDizzy;

  // A local character breathes and blinks on its own, so it draws every frame while the page is visible.
  useEffect(() => {
    const canvas = refCanvas.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const pixelRatio = setupCanvas(canvas, size);
    const engine = new Engine();
    engine.onDizzy = () => refOnDizzy.current?.();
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
      context.clearRect(0, 0, size, size);
      engine.draw(context, size, size);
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
  }, [Engine, size]);

  useEffect(() => {
    refEngine.current?.setState(engineState);
  }, [engineState, Engine, size]);

  useEffect(() => {
    if (refEngine.current) refEngine.current.bodyColor = bodyColor ? toUnitRgb(bodyColor) : null;
  }, [bodyColor, Engine, size]);

  const sound = signalCompanionSound.value;
  useEffect(() => {
    companion.sound?.setEnabled(sound.isEnabled);
    companion.sound?.setVolume(sound.volume * COMPANION_SOUND_MAX_VOLUME);
  }, [companion, sound.isEnabled, sound.volume]);

  return (
    <canvas ref={refCanvas} aria-hidden="true" className={className ?? "block w-full h-full"} />
  );
};

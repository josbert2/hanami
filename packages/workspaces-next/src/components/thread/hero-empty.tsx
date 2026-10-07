import { useEffect, useRef, useState } from "react";
import type { Workspace } from "@/api/types";
import type { MochiEntry } from "@/components/mochi/mochi-loop";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { mochiOutfitFor } from "@/utils/mochi-outfit-for";
import { PlainMochi } from "./plain-mochi";
import {
  HERO_MOCHI_RESOLUTION_PX,
  HERO_MOVES,
  MOCHI_BUBBLE_DIZZY_MS,
  MOCHI_BUBBLE_HOVER_MS,
  MOCHI_BUBBLE_SLAP_MS,
  MOCHI_DIZZY_MS,
  MOCHI_LOOK_RANGE_X_PX,
  MOCHI_LOOK_RANGE_Y_PX,
  MOCHI_MOVE_EMOTE_SECONDS,
  MOCHI_MOVE_EVERY_MS,
  MOCHI_MOVE_LINE_CHANCE,
  MOCHI_REGREET_MS,
  MOCHI_SPEAK_CHANCE,
} from "./thread-constants";
import { useMochiBubble } from "./use-mochi-bubble";
import { pickMochiLine } from "./utils/pick-mochi-line";

const clampUnit = (value: number) => Math.max(-1, Math.min(1, value));

// A fresh session gets the welcome: big Mochi, a question, the composer in the middle. Mochi follows the pointer,
// does something cute every few seconds, greets you on hover and gets annoyed when tapped (three quick taps: dizzy).
export const HeroEmpty = ({ workspace }: { workspace: Workspace }) => {
  const entryRef = useRef<MochiEntry | null>(null);
  const isGreetedRef = useRef(false);
  const isDizzyRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const [isDizzy, setIsDizzy] = useState(false);
  const { bubble, say } = useMochiBubble();
  const workspaceName = workspace.name;

  const visibleEngine = () => {
    const entry = entryRef.current;
    return entry?.canvas.offsetParent ? entry.engine : null;
  };

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const engine = visibleEngine();
      if (!engine || document.hidden) return;
      const move = HERO_MOVES[Math.floor(Math.random() * HERO_MOVES.length)] ?? "happy";
      if (move === "greet") engine.greet?.();
      else engine.triggerEmote?.(move, MOCHI_MOVE_EMOTE_SECONDS);
      if (Math.random() < MOCHI_SPEAK_CHANCE) say(pickMochiLine(Math.random() < MOCHI_MOVE_LINE_CHANCE ? move : "idle", workspaceName));
    }, MOCHI_MOVE_EVERY_MS);
    return () => window.clearInterval(interval);
  }, [say, workspaceName]);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const entry = entryRef.current;
      const engine = visibleEngine();
      if (!entry || !engine) return;
      const rect = entry.canvas.getBoundingClientRect();
      engine.lookX = clampUnit((event.clientX - rect.left - rect.width / 2) / MOCHI_LOOK_RANGE_X_PX);
      engine.lookY = clampUnit((event.clientY - rect.top - rect.height / 2) / MOCHI_LOOK_RANGE_Y_PX);
    };
    document.addEventListener("pointermove", onPointerMove);
    return () => document.removeEventListener("pointermove", onPointerMove);
  }, []);

  const greet = () => {
    if (isGreetedRef.current) return;
    isGreetedRef.current = true;
    timersRef.current.push(window.setTimeout(() => (isGreetedRef.current = false), MOCHI_REGREET_MS));
    say(pickMochiLine("hover", workspaceName), MOCHI_BUBBLE_HOVER_MS);
  };

  const slap = () => {
    const engine = entryRef.current?.engine;
    if (!engine || isDizzyRef.current) return;
    engine.onDizzy = () => {
      say(pickMochiLine("dizzy", workspaceName), MOCHI_BUBBLE_DIZZY_MS);
      isDizzyRef.current = true;
      setIsDizzy(true);
      timersRef.current.push(
        window.setTimeout(() => {
          isDizzyRef.current = false;
          setIsDizzy(false);
        }, MOCHI_DIZZY_MS),
      );
    };
    engine.slap?.();
    if (!isDizzyRef.current) say(pickMochiLine("slap", workspaceName), MOCHI_BUBBLE_SLAP_MS);
  };

  return (
    <div className="hero-empty" style={{ "--ws": workspace.color }}>
      <div className={`hero-stage${isDizzy ? " is-dizzy" : ""}`}>
        <span className="hero-glow" aria-hidden="true" />
        <PlainMochi
          className="hero-mochi"
          state={isDizzy ? "dizzy" : "idle"}
          color={mochiColorFor(workspace)}
          emote={workspace.mochiEmote ?? ""}
          outfit={mochiOutfitFor(workspace)}
          stage="hero"
          hasColorAttributes
          resolutionPx={HERO_MOCHI_RESOLUTION_PX}
          entryRef={entryRef}
          onMouseOver={greet}
          onClick={slap}
        />
        <div key={bubble.playId} className={`hero-bubble${bubble.isLeaving ? " is-leaving" : ""}`} id="hero-bubble" role="status" aria-live="polite" hidden={bubble.isHidden}>
          {bubble.text}
        </div>
      </div>
      <h2>
        ¿Qué hacemos en <em>{workspace.name}</em>?
      </h2>
      <p>Pídele algo, adjunta una captura o escribe / para tus comandos.</p>
    </div>
  );
};

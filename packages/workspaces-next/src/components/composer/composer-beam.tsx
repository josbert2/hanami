import { BorderBeam, type BorderBeamColorVariant, type BorderBeamProps } from "border-beam";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import type { Run } from "@/api/types";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { useRunsStore } from "@/live/runs-store";

// How long the finish flash (green when it went well, red-orange on an error) stays before the beam fades out.
const FLASH_MS = 2600;
const FLASH_COLORS: Record<"done" | "error", BorderBeamColorVariant> = { done: "forest", error: "sunset" };

// Ajustes → Apariencia → Movimiento → Borde animado del composer: border-beam's glow around the box (a beam going
// round, one along the foot, or a soft breathing edge). With «Reacciona a la corrida» it follows the run: your colors
// while it works, gold while it waits for your permission, a green or red-orange flash when it ends, faded out when
// idle. Off, or in Modo lite, the box renders bare, exactly as before.
export const ComposerBeam = ({ run, isWelcome = false, children }: { run: Run | undefined; isWelcome?: boolean; children: ReactNode }) => {
  const { style, colors, isReacting, isLite, scheme } = useAppearanceStore(
    useShallow((state) => ({
      style: appearanceText(state.values, "composerBeam"),
      colors: appearanceText(state.values, "composerBeamColors"),
      isReacting: appearanceText(state.values, "composerBeamReact") === "on",
      isLite: state.values.lite === "on",
      scheme: state.values.scheme,
    })),
  );
  const [flash, setFlash] = useState<"done" | "error" | null>(null);
  const lastRunId = useRef<string | null>(null);

  // When the run this composer follows ends, how it ended (kept in finishedRuns) picks the flash.
  useEffect(() => {
    if (run) {
      lastRunId.current = run.runId;
      setFlash(null);
      return;
    }
    const endedId = lastRunId.current;
    lastRunId.current = null;
    const ended = endedId ? useRunsStore.getState().finishedRuns[endedId] : undefined;
    const next = ended?.state === "finished" ? "done" : ended?.state === "error" ? "error" : null;
    if (!next) return;
    setFlash(next);
    const timer = window.setTimeout(() => setFlash(null), FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [run?.runId]);

  // Only on a new session's welcome (asked: not during runs); everywhere else the box renders bare.
  if (style === "off" || isLite || !isWelcome) return <>{children}</>;
  return (
    // On a new session's welcome there's no run to follow yet: the beam goes round in your colors to invite you in.
    <BorderBeam className={isWelcome ? "composer-beam is-welcome" : "composer-beam"} {...beamLook({ style, colors, isReacting, scheme, state: flash ?? (run?.state === "approval" ? "approval" : run || isWelcome ? "working" : "idle") })}>
      {children}
    </BorderBeam>
  );
};

export type BeamState = "working" | "approval" | "done" | "error" | "idle";

// The beam's look for a state, shared with the preview in Ajustes so both always match.
export const beamLook = ({ style, colors, isReacting, scheme, state }: { style: string; colors: string; isReacting: boolean; scheme: unknown; state: BeamState }) => ({
  size: style as BorderBeamProps["size"],
  theme: (scheme === "light" ? "light" : scheme === "system" ? "auto" : "dark") as BorderBeamProps["theme"],
  colorVariant: (isReacting && (state === "done" || state === "error") ? FLASH_COLORS[state] : isReacting && state === "approval" ? "gold" : colors) as BorderBeamColorVariant,
  active: !isReacting || state !== "idle",
  // A bit stronger than the library's defaults (brightness 1.3, saturation 1.2), so it reads on the dark bar.
  brightness: 1.6,
  saturation: 1.4,
});

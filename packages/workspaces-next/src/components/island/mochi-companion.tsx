import { useRef } from "react";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import CrystalizedBall, { type BallPreset } from "@/vendor/crystalized-ball/CrystalizedBall";
import "@/styles/mochi-companion.css";

interface MochiCompanionProps {
  state: string;
  activity: string;
}

// How the ball behaves in each island state: calm at rest, fast and crackling while Mochi thinks.
const MOODS: Record<string, { speed: number; dustSpeed: number; crackle: number; sparks: number; glow: number }> = {
  rest: { speed: 0.35, dustSpeed: 0.4, crackle: 0.2, sparks: 0.05, glow: 0.55 },
  music: { speed: 0.7, dustSpeed: 0.8, crackle: 0.45, sparks: 0.25, glow: 0.75 },
  working: { speed: 1.5, dustSpeed: 1.4, crackle: 0.95, sparks: 0.85, glow: 1.1 },
  approval: { speed: 0.9, dustSpeed: 0.7, crackle: 0.7, sparks: 0.5, glow: 1 },
  finished: { speed: 0.8, dustSpeed: 0.9, crackle: 0.5, sparks: 0.4, glow: 1 },
  error: { speed: 1.1, dustSpeed: 0.6, crackle: 1, sparks: 0.7, glow: 0.9 },
  stopped: { speed: 0.3, dustSpeed: 0.3, crackle: 0.2, sparks: 0.05, glow: 0.5 },
};
const REST_MOOD = { speed: 0.35, dustSpeed: 0.4, crackle: 0.2, sparks: 0.05, glow: 0.55 };
const STATE_COLORS: Record<string, string> = { approval: "#FFB547", finished: "#4ADE80", error: "#FF5A5A" };
const STATE_PULSE: Record<string, number> = { working: 1, finished: 1.3, error: 1.2, approval: 1 };
const PARTICLES = 2600;

export const COMPANION_SIZES: Record<string, number> = { s: 68, m: 88, l: 112 };

interface CompanionBallProps extends MochiCompanionProps {
  /** Bumped by the preview's «Paso» button: a kick without a new activity text. */
  extraPulse?: number;
}

// The ball itself, driven by an island state and its activity: shared by the corner and Ajustes → Cerebro de Mochi.
export const CompanionBall = ({ state, activity, extraPulse = 0 }: CompanionBallProps) => {
  const preset = useAppearanceStore((store) => appearanceText(store.values, "mochiCompanionPreset")) as BallPreset;
  const isStateColor = useAppearanceStore((store) => appearanceText(store.values, "mochiCompanionStateColor") !== "off");
  const intensity = useAppearanceStore((store) => Number(store.values.mochiCompanionIntensity ?? 100) / 100);
  const pulseRef = useRef({ count: 0, strength: 0.6, state, activity, extraPulse });

  const seen = pulseRef.current;
  if (seen.state !== state) {
    seen.count++;
    seen.strength = STATE_PULSE[state] ?? 0.5;
  } else if ((seen.activity !== activity && activity) || seen.extraPulse !== extraPulse) {
    seen.count++;
    seen.strength = 0.65;
  }
  seen.state = state;
  seen.activity = activity;
  seen.extraPulse = extraPulse;

  const mood = MOODS[state] ?? REST_MOOD;
  return (
    <CrystalizedBall
      preset={preset || "plasma"}
      color={isStateColor ? STATE_COLORS[state] : undefined}
      size={0.9}
      particleCount={PARTICLES}
      hoverStrength={0.8}
      pulse={seen.count}
      pulseStrength={seen.strength * intensity}
      {...mood}
      speed={mood.speed * (0.5 + intensity * 0.5)}
      crackle={Math.min(1, mood.crackle * intensity)}
      sparks={Math.min(1, mood.sparks * intensity)}
    />
  );
};

// Ajustes → Cerebro de Mochi → Compañero: a live visual beside the corner bubble that reacts to the run: every new activity
// kicks it, the state sets its pace, and the end of a run (done, permission, error) flashes its color.
export const MochiCompanion = ({ state, activity }: MochiCompanionProps) => {
  const kind = useAppearanceStore((store) => appearanceText(store.values, "mochiCompanion"));
  const when = useAppearanceStore((store) => appearanceText(store.values, "mochiCompanionWhen"));
  const sizePx = COMPANION_SIZES[useAppearanceStore((store) => appearanceText(store.values, "mochiCompanionSize")) || "m"] ?? COMPANION_SIZES.m;
  if (kind !== "crystal") return null;
  const isActive = state !== "rest" && state !== "stopped";
  if (when === "active" && !isActive) return null;
  return (
    <div className="mochi-companion" data-state={state} aria-hidden="true" style={{ "--companion-px": `${sizePx}px` }}>
      <CompanionBall state={state} activity={activity} />
    </div>
  );
};

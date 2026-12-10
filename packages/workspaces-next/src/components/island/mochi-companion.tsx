import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { BALL_PRESETS } from "@/vendor/crystalized-ball/ball-presets";
import type { BallPreset, CrystalizedBallProps } from "@/vendor/crystalized-ball/CrystalizedBall";

// The effects are WebGL (ogl) and only show when a companion is picked: they load then, not with the app.
const CrystalizedBall = lazy(() => import("@/vendor/crystalized-ball/CrystalizedBall"));
const WebThreads = lazy(() => import("@/vendor/web-threads/WebThreads"));
const SoftAurora = lazy(() => import("@/vendor/soft-aurora/SoftAurora"));
const Orb = lazy(() => import("@/vendor/orb/Orb"));
import { COMPANION_EFFECTS, companionEffect, configColors, effectKeys, configFlag, configNumber, configText, readEffectConfig, type CompanionEffect } from "./companion-effects";
import "@/styles/mochi-companion.css";

interface MochiCompanionProps {
  state: string;
  activity: string;
}

// How the ball behaves in each island state: calm at rest, fast and crackling while Mochi thinks. Tuned on «plasma»; the
// ball's own settings scale them (twice its crackle, twice as much crackle in every state).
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
const MOOD_BASE = BALL_PRESETS.plasma;
// The threads per state, as factors over their settings (pulses are added): slow at rest, fast and bright while thinking.
const THREAD_MOODS: Record<string, { speed: number; brightness: number; glow: number; pulses: number }> = {
  rest: { speed: 0.6, brightness: 0.85, glow: 1, pulses: 0 },
  music: { speed: 1.4, brightness: 1.05, glow: 1.2, pulses: 0.3 },
  working: { speed: 2.6, brightness: 1.3, glow: 1.6, pulses: 0.8 },
  approval: { speed: 1.2, brightness: 1.15, glow: 1.3, pulses: 0.4 },
  finished: { speed: 1, brightness: 1.2, glow: 1.3, pulses: 0.3 },
  error: { speed: 1.8, brightness: 1.1, glow: 1.2, pulses: 0.5 },
  stopped: { speed: 0.4, brightness: 0.7, glow: 0.9, pulses: 0 },
};
const REST_THREAD_MOOD = { speed: 0.6, brightness: 0.85, glow: 1, pulses: 0 };
const STATE_COLORS: Record<string, string> = { approval: "#FFB547", finished: "#4ADE80", error: "#FF5A5A" };
const STATE_THREAD_COLORS: Record<string, string[]> = {
  approval: ["#FF8A00", "#FFD27A"],
  finished: ["#16A34A", "#86EFAC"],
  error: ["#DC2626", "#FCA5A5"],
};
const STATE_PULSE: Record<string, number> = { working: 1, finished: 1.3, error: 1.2, approval: 1 };
// A kick on the threads: how long it fades and how much it adds while fresh.
const THREAD_KICK_MS = 900;
const THREAD_KICK = { glow: 0.05, brightness: 0.6, pulses: 1.6 };

// How much the corner bubble opens while something happens, with the ball inside.
export const COMPANION_SIZES: Record<string, number> = { s: 1.2, m: 1.38, l: 1.6 };

interface CompanionEffectProps extends MochiCompanionProps {
  /** Bumped by the preview's «Paso» button: a kick without a new activity text. */
  extraPulse?: number;
}

// Counts the kicks a run gives: a new state (as strong as that state), a new activity or a «Paso» from the preview.
const useCompanionPulse = (state: string, activity: string, extraPulse: number) => {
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
  return seen;
};

// Picks only the effect's stored keys (plain strings, so the store's snapshot stays stable) and builds its config from them.
export const useEffectConfig = (effect: CompanionEffect) => {
  const stored = useAppearanceStore(useShallow((store) => effectKeys(effect).map((key) => store.values[key] ?? "")));
  return useMemo(() => readEffectConfig(Object.fromEntries(effectKeys(effect).map((key, index) => [key, stored[index] ?? ""])), effect), [effect, stored]);
};

const useCompanionLook = () =>
  useAppearanceStore(
    useShallow((store) => ({
      isStateColor: appearanceText(store.values, "mochiCompanionStateColor") !== "off",
      intensity: Number(store.values.mochiCompanionIntensity ?? 100) / 100,
    })),
  );

// The ball itself, driven by an island state and its activity: shared by the corner and Ajustes → Cerebro de Mochi.
export const CompanionBall = ({ state, activity, extraPulse = 0 }: CompanionEffectProps) => {
  const config = useEffectConfig(COMPANION_EFFECTS.crystal);
  const { isStateColor, intensity } = useCompanionLook();
  const pulse = useCompanionPulse(state, activity, extraPulse);
  const mood = MOODS[state] ?? REST_MOOD;
  const scaled = (key: "dustSpeed" | "crackle" | "sparks" | "glow") => mood[key] * (configNumber(config, key) / MOOD_BASE[key]);

  return (
    <CrystalizedBall
      preset={(configText(config, "preset") || "plasma") as BallPreset}
      color={(isStateColor ? STATE_COLORS[state] : undefined) ?? configText(config, "color")}
      size={1}
      strands={configNumber(config, "strands")}
      flares={configNumber(config, "flares")}
      haze={configNumber(config, "haze")}
      fill={configNumber(config, "fill")}
      particleCount={configNumber(config, "particleCount")}
      motion={configText(config, "motion") as CrystalizedBallProps["motion"]}
      particleShape={configText(config, "particleShape") as CrystalizedBallProps["particleShape"]}
      depth={configNumber(config, "depth")}
      sway={configNumber(config, "sway")}
      twinkle={configNumber(config, "twinkle")}
      interactive={configFlag(config, "interactive")}
      hoverStrength={configNumber(config, "hoverStrength")}
      pulse={pulse.count}
      pulseStrength={pulse.strength * intensity}
      speed={mood.speed * configNumber(config, "speed") * (0.5 + intensity * 0.5)}
      dustSpeed={scaled("dustSpeed")}
      crackle={Math.min(1, scaled("crackle") * intensity)}
      sparks={Math.min(1, scaled("sparks") * intensity)}
      glow={scaled("glow") * 0.7}
    />
  );
};

// The threads, driven the same way: the state sets their pace and brightness, every kick flares them for a moment
// (more glow, brightness and travelling pulses, fading out), and with «Color según el estado» they take its colors.
export const CompanionThreads = ({ state, activity, extraPulse = 0 }: CompanionEffectProps) => {
  const config = useEffectConfig(COMPANION_EFFECTS.threads);
  const { isStateColor, intensity } = useCompanionLook();
  const pulse = useCompanionPulse(state, activity, extraPulse);
  const [kick, setKick] = useState(0);

  useEffect(() => {
    if (!pulse.count) return;
    const strength = pulse.strength;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = (now - start) / THREAD_KICK_MS;
      if (progress >= 1) return setKick(0);
      setKick(strength * (1 - progress) ** 2);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [pulse.count, pulse.strength]);

  const mood = THREAD_MOODS[state] ?? REST_THREAD_MOOD;
  // Intensity pulls every factor toward 1 (calm) or past it (wilder).
  const factor = (value: number) => 1 + (value - 1) * intensity;
  const boost = kick * intensity;
  const stateColors = isStateColor ? STATE_THREAD_COLORS[state] : undefined;

  return (
    <WebThreads
      colors={stateColors ?? configColors(config, "colors")}
      coreColor={configText(config, "coreColor")}
      threadCount={configNumber(config, "threadCount")}
      speed={configNumber(config, "speed") * factor(mood.speed)}
      frequency={configNumber(config, "frequency")}
      spread={configNumber(config, "spread")}
      taper={configNumber(config, "taper")}
      position={configNumber(config, "position")}
      pinch={configNumber(config, "pinch")}
      nodes={configNumber(config, "nodes")}
      angle={configNumber(config, "angle")}
      glow={configNumber(config, "glow") * factor(mood.glow) + boost * THREAD_KICK.glow}
      falloff={configNumber(config, "falloff")}
      thickness={configNumber(config, "thickness")}
      brightness={configNumber(config, "brightness") * factor(mood.brightness) * (1 + boost * THREAD_KICK.brightness)}
      opacity={configNumber(config, "opacity")}
      depth={configNumber(config, "depth")}
      pulses={configNumber(config, "pulses") + mood.pulses * intensity + boost * THREAD_KICK.pulses}
      mirror={configFlag(config, "mirror")}
      shimmer={configFlag(config, "shimmer")}
      fade={configNumber(config, "fade")}
      grain={configNumber(config, "grain")}
      intro={configFlag(config, "intro")}
      mouseInteraction={configFlag(config, "mouseInteraction")}
      mouseStrength={configNumber(config, "mouseStrength")}
      pulseOnClick={configFlag(config, "pulseOnClick")}
      lightMode={configFlag(config, "lightMode")}
      paused={configFlag(config, "paused")}
    />
  );
};

// The aurora per state, as factors over its settings: a slow low glow at rest, fast and bright while thinking.
const AURORA_MOODS: Record<string, { speed: number; brightness: number }> = {
  rest: { speed: 0.5, brightness: 0.7 },
  music: { speed: 1.2, brightness: 1 },
  working: { speed: 2.4, brightness: 1.35 },
  approval: { speed: 1, brightness: 1.15 },
  finished: { speed: 1, brightness: 1.2 },
  error: { speed: 1.6, brightness: 1.1 },
  stopped: { speed: 0.4, brightness: 0.6 },
};
const REST_AURORA_MOOD = { speed: 0.5, brightness: 0.7 };

// The soft aurora: the state sets its pace and brightness, every kick sends a wave along the band, and with «Color según
// el estado» it takes that state's two colors.
export const CompanionAurora = ({ state, activity, extraPulse = 0 }: CompanionEffectProps) => {
  const config = useEffectConfig(COMPANION_EFFECTS.aurora);
  const { isStateColor, intensity } = useCompanionLook();
  const pulse = useCompanionPulse(state, activity, extraPulse);
  const mood = AURORA_MOODS[state] ?? REST_AURORA_MOOD;
  const factor = (value: number) => 1 + (value - 1) * intensity;
  const stateColors = isStateColor ? STATE_THREAD_COLORS[state] : undefined;

  return (
    <SoftAurora
      color1={stateColors?.[1] ?? configText(config, "color1")}
      color2={stateColors?.[0] ?? configText(config, "color2")}
      speed={configNumber(config, "speed") * factor(mood.speed)}
      scale={configNumber(config, "scale")}
      brightness={configNumber(config, "brightness") * factor(mood.brightness)}
      bandHeight={configNumber(config, "bandHeight")}
      bandSpread={configNumber(config, "bandSpread")}
      spectrum={stateColors ? 0 : configNumber(config, "spectrum")}
      colorSpeed={configNumber(config, "colorSpeed")}
      noiseFrequency={configNumber(config, "noiseFrequency")}
      noiseAmplitude={configNumber(config, "noiseAmplitude")}
      octaveDecay={configNumber(config, "octaveDecay")}
      layerOffset={configNumber(config, "layerOffset")}
      tilt={configNumber(config, "tilt")}
      mouseInfluence={configNumber(config, "mouseInfluence")}
      enableMouseInteraction={configFlag(config, "enableMouseInteraction")}
      clickPulse={configFlag(config, "clickPulse")}
      intro={configFlag(config, "intro")}
      lightMode={configFlag(config, "lightMode")}
      pulse={pulse.count}
    />
  );
};

// The orb per state: its pace as a factor over its speed. Each kick swells it with an echo ring.
const ORB_SPEED: Record<string, number> = { rest: 0.45, music: 1, working: 2.2, approval: 1, finished: 1, error: 1.5, stopped: 0.35 };
const STATE_ORB_COLORS: Record<string, string[]> = {
  approval: ["#FF8A00", "#FFD27A", "#3A1A00"],
  finished: ["#16A34A", "#86EFAC", "#052E16"],
  error: ["#DC2626", "#FCA5A5", "#3A0505"],
};

export const CompanionOrb = ({ state, activity, extraPulse = 0 }: CompanionEffectProps) => {
  const config = useEffectConfig(COMPANION_EFFECTS.orb);
  const { isStateColor, intensity } = useCompanionLook();
  const pulse = useCompanionPulse(state, activity, extraPulse);
  const factor = (value: number) => 1 + (value - 1) * intensity;

  return (
    <Orb
      colors={(isStateColor ? STATE_ORB_COLORS[state] : undefined) ?? configColors(config, "colors")}
      hue={configNumber(config, "hue")}
      speed={configNumber(config, "speed") * factor(ORB_SPEED[state] ?? 0.45)}
      size={configNumber(config, "size")}
      glow={configNumber(config, "glow")}
      bleed={configNumber(config, "bleed")}
      wobble={configNumber(config, "wobble")}
      highlight={configNumber(config, "highlight")}
      trail={configNumber(config, "trail")}
      tiltX={configNumber(config, "tiltX")}
      tiltY={configNumber(config, "tiltY")}
      hoverIntensity={configNumber(config, "hoverIntensity")}
      rotateOnHover={configFlag(config, "rotateOnHover")}
      followCursor={configFlag(config, "followCursor")}
      clickPulse={configFlag(config, "clickPulse")}
      intro={configFlag(config, "intro")}
      forceHoverState={state === "working"}
      pulse={pulse.count}
      pulseStrength={pulse.strength * intensity}
    />
  );
};

// Whichever effect is picked in Ajustes → Cerebro de Mochi → Compañero.
export const CompanionEffectView = ({ kind, ...props }: CompanionEffectProps & { kind: string }) => (
  <Suspense fallback={null}>
    {kind === "threads" ? <CompanionThreads {...props} /> : kind === "aurora" ? <CompanionAurora {...props} /> : kind === "orb" ? <CompanionOrb {...props} /> : <CompanionBall {...props} />}
  </Suspense>
);

// Ajustes → Cerebro de Mochi → Compañero: a live visual inside the corner bubble that reacts to the run: every new activity
// kicks it, the state sets its pace, and the end of a run (done, permission, error) flashes its color.
export const MochiCompanion = ({ state, activity }: MochiCompanionProps) => {
  const kind = useAppearanceStore((store) => appearanceText(store.values, "mochiCompanion"));
  const when = useAppearanceStore((store) => appearanceText(store.values, "mochiCompanionWhen"));
  if (!companionEffect(kind)) return null;
  return (
    <div className="mochi-companion" data-state={state} data-when={when} aria-hidden="true">
      <CompanionEffectView kind={kind} state={state} activity={activity} />
    </div>
  );
};

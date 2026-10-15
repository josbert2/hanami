import type { CSSProperties, JSX, ReactNode } from "react";

export interface FogSphereProps {
  width?: string | number;
  height?: string | number;
  className?: string;
  style?: CSSProperties;
  /** Content rendered above the effect. */
  children?: ReactNode;
  /** Global animation speed multiplier (0.1–3). */
  speed?: number;
  /** Camera-orbit speed in radians/second at speed=1 (0–1). */
  rotationSpeed?: number;
  /** Ray-march steps per pixel; lower is faster (8–32). */
  rayMarchSteps?: number;
  /** Turbulence iterations folded into the warp field (2–10). */
  turbulenceIters?: number;
  /** Amplitude of each turbulence octave (0–3). */
  turbulenceAmplitude?: number;
  /** Initial turbulence frequency (1–10). */
  turbulenceFrequency?: number;
  /** Per-octave frequency multiplier (1.1–3). */
  turbulenceExponent?: number;
  /** Sphere shell radius in world units (0.5–6). */
  sphereRadius?: number;
  /** Empty-space density bias (0.01–0.5). */
  passthrough?: number;
  /** Final brightness multiplier (0.0001–0.005). */
  brightness?: number;
  coreColor?: string;
  glowColor?: string;
  /** Mix factor between core and glow colors (0–1). */
  colorMix?: number;
  backgroundColor?: string;
  /** Invert the rendered luminance: set true on light backgrounds. */
  invertForLight?: boolean;
  /** Master alpha (0–1). */
  opacity?: number;
  /** Maximum device pixel ratio (1–3). */
  dpr?: number;
  /** Post-process Gaussian blur in pixels; 0 disables the off-screen pass (0–12). */
  blur?: number;
  /** Off-screen render scale used by the blur pass (0.25–1). */
  blurResolution?: number;
}

declare const FogSphere: (props: FogSphereProps) => JSX.Element;
export default FogSphere;

import type { CSSProperties, JSX } from "react";

export interface OrbProps {
  colors?: string[];
  hue?: number;
  backgroundColor?: string;
  size?: number;
  glow?: number;
  bleed?: number;
  wobble?: number;
  highlight?: number;
  trail?: number;
  tiltX?: number;
  tiltY?: number;
  speed?: number;
  hoverIntensity?: number;
  rotateOnHover?: boolean;
  forceHoverState?: boolean;
  followCursor?: boolean;
  clickPulse?: boolean;
  intro?: boolean;
  opacity?: number;
  paused?: boolean;
  dpr?: number;
  /** Each change pulses the orb (a swell, a spin and an echo ring), as a click would; pulseStrength scales it. */
  pulse?: number;
  pulseStrength?: number;
  className?: string;
  style?: CSSProperties;
}

declare const Orb: (props: OrbProps) => JSX.Element;
export default Orb;

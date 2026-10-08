import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { FLAGSHIP_SWEEP_MS, FLUID_SWEEP_BLUR_PX, FLUID_SWEEP_GLOW_PX, FLUID_SWEEP_RING_PX } from "./composer-constants";
import { isLiteMode } from "@/utils/lite-mode";

// The exported "Iridescent cloud" gradient (canvas): heavy, so it only loads the first time the sweep plays.
const FeralGradient = lazy(() => import("./feral-gradient"));

interface FluidSweepProps {
  playKey: number;
}

// The flagship pick as a fluid: the iridescent cloud runs around the composer's edge with a soft glow, then fades.
export const FluidSweep = ({ playKey }: FluidSweepProps) => {
  const layerRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!playKey || isLiteMode() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setIsPlaying(true);
    const timer = window.setTimeout(() => setIsPlaying(false), FLAGSHIP_SWEEP_MS);
    return () => window.clearTimeout(timer);
  }, [playKey]);

  useEffect(() => {
    if (!isPlaying) return;
    const animation = layerRef.current?.animate(
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.18 },
        { opacity: 1, offset: 0.7 },
        { opacity: 0 },
      ],
      { duration: FLAGSHIP_SWEEP_MS, easing: "ease-out", fill: "forwards" },
    );
    return () => animation?.cancel();
  }, [isPlaying, playKey]);

  if (!isPlaying) return null;
  return (
    <div ref={layerRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[-1] opacity-0" style={{ borderRadius: "inherit" }}>
      <Suspense fallback={null}>
        <div className="absolute" style={{ inset: `-${FLUID_SWEEP_GLOW_PX}px`, filter: `blur(${FLUID_SWEEP_BLUR_PX}px)`, opacity: 0.7 }}>
          <GradientRing width={FLUID_SWEEP_GLOW_PX} radius={`calc(18px + ${FLUID_SWEEP_GLOW_PX}px)`} />
        </div>
        <div className="absolute" style={{ inset: `-${FLUID_SWEEP_RING_PX}px` }}>
          <GradientRing width={FLUID_SWEEP_RING_PX} radius={`calc(18px + ${FLUID_SWEEP_RING_PX}px)`} />
        </div>
      </Suspense>
    </div>
  );
};

interface GradientRingProps {
  width: number;
  radius: string;
}

// Only a band of the gradient shows, around the box: the composer's inside stays clean and readable.
const GradientRing = ({ width, radius }: GradientRingProps) => (
  <div
    className="absolute inset-0 overflow-hidden"
    style={{
      padding: `${width}px`,
      borderRadius: radius,
      WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
      WebkitMaskComposite: "xor",
      mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
    }}
  >
    <FeralGradient speed={70} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", aspectRatio: "auto" }} />
  </div>
);

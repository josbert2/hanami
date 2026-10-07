import type { CSSProperties, ReactElement } from "react";

interface FeralGradientProps {
  className?: string;
  style?: CSSProperties;
  speed?: number;
  paused?: boolean;
}

declare const FeralGradient: (props: FeralGradientProps) => ReactElement;
export default FeralGradient;

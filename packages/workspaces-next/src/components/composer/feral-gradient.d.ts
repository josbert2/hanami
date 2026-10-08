import type { CSSProperties, ReactElement } from "react";

interface FeralGradientProps {
  className?: string;
  style?: CSSProperties;
  speed?: number;
  paused?: boolean;
}

export interface FeralRecipe {
  [key: string]: unknown;
  type: string;
  stops: string[];
}

export interface FeralPreset {
  [key: string]: unknown;
  id: string;
  e: string;
  type: string;
  stops: string[];
}

declare const FeralGradient: (props: FeralGradientProps) => ReactElement;
export default FeralGradient;
export declare const paintRecipe: (canvas: HTMLCanvasElement, recipe: FeralRecipe, time?: number) => void;
export declare const presetsByType: Record<string, FeralPreset[]>;
export declare const defaultsByType: Record<string, FeralPreset>;
export declare const typeLabels: Record<string, string>;
// Where FLOW puts colour `index` at time `time`, in field units (0–1) before its scale.
export declare const flowSpotAt: (index: number, time: number) => [number, number];

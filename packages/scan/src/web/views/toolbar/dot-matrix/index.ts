// Vendored from Dot Matrix (dotmatrix.zzzzshawn.cloud, @dotmatrix registry), ported from React to Preact.
import type { ComponentType } from "preact";
import type { DotMatrixCommonProps } from "./dotmatrix-core";
import { DotmSquare1 } from "./dotm-square-1";
import { DotmSquare2 } from "./dotm-square-2";
import { DotmSquare3 } from "./dotm-square-3";
import { DotmSquare4 } from "./dotm-square-4";
import { DotmSquare5 } from "./dotm-square-5";
import { DotmSquare6 } from "./dotm-square-6";
import { DotmSquare7 } from "./dotm-square-7";
import { DotmSquare8 } from "./dotm-square-8";
import { DotmSquare9 } from "./dotm-square-9";
import { DotmSquare10 } from "./dotm-square-10";
import { DotmSquare11 } from "./dotm-square-11";
import { DotmSquare12 } from "./dotm-square-12";
import { DotmSquare13 } from "./dotm-square-13";
import { DotmSquare14 } from "./dotm-square-14";
import { DotmSquare15 } from "./dotm-square-15";
import { DotmSquare16 } from "./dotm-square-16";
import { DotmSquare17 } from "./dotm-square-17";
import { DotmSquare18 } from "./dotm-square-18";
import { DotmSquare19 } from "./dotm-square-19";
import { DotmSquare20 } from "./dotm-square-20";
import { DotmCircular1 } from "./dotm-circular-1";
import { DotmCircular2 } from "./dotm-circular-2";
import { DotmCircular3 } from "./dotm-circular-3";
import { DotmCircular4 } from "./dotm-circular-4";
import { DotmCircular5 } from "./dotm-circular-5";
import { DotmCircular6 } from "./dotm-circular-6";
import { DotmCircular7 } from "./dotm-circular-7";
import { DotmCircular8 } from "./dotm-circular-8";
import { DotmCircular9 } from "./dotm-circular-9";
import { DotmCircular10 } from "./dotm-circular-10";
import { DotmCircular11 } from "./dotm-circular-11";
import { DotmCircular12 } from "./dotm-circular-12";
import { DotmCircular13 } from "./dotm-circular-13";
import { DotmCircular14 } from "./dotm-circular-14";
import { DotmCircular15 } from "./dotm-circular-15";
import { DotmCircular16 } from "./dotm-circular-16";
import { DotmCircular17 } from "./dotm-circular-17";
import { DotmCircular18 } from "./dotm-circular-18";
import { DotmCircular19 } from "./dotm-circular-19";
import { DotmCircular20 } from "./dotm-circular-20";
import { DotmTriangle1 } from "./dotm-triangle-1";
import { DotmTriangle2 } from "./dotm-triangle-2";
import { DotmTriangle3 } from "./dotm-triangle-3";
import { DotmTriangle4 } from "./dotm-triangle-4";
import { DotmTriangle5 } from "./dotm-triangle-5";
import { DotmTriangle6 } from "./dotm-triangle-6";
import { DotmTriangle7 } from "./dotm-triangle-7";
import { DotmTriangle8 } from "./dotm-triangle-8";
import { DotmTriangle9 } from "./dotm-triangle-9";
import { DotmTriangle10 } from "./dotm-triangle-10";
import { DotmTriangle11 } from "./dotm-triangle-11";
import { DotmTriangle12 } from "./dotm-triangle-12";
import { DotmTriangle13 } from "./dotm-triangle-13";
import { DotmTriangle14 } from "./dotm-triangle-14";
import { DotmTriangle15 } from "./dotm-triangle-15";
import { DotmTriangle16 } from "./dotm-triangle-16";
import { DotmTriangle17 } from "./dotm-triangle-17";
import { DotmTriangle18 } from "./dotm-triangle-18";
import { DotmTriangle19 } from "./dotm-triangle-19";
import { DotmTriangle20 } from "./dotm-triangle-20";
import { DotmHex1 } from "./dotm-hex-1";
import { DotmHex2 } from "./dotm-hex-2";
import { DotmHex3 } from "./dotm-hex-3";
import { DotmHex4 } from "./dotm-hex-4";
import { DotmHex5 } from "./dotm-hex-5";
import { DotmHex6 } from "./dotm-hex-6";
import { DotmHex7 } from "./dotm-hex-7";
import { DotmHex8 } from "./dotm-hex-8";
import { DotmHex9 } from "./dotm-hex-9";
import { DotmHex10 } from "./dotm-hex-10";
import { Dotm3x3_1 } from "./dotm-3x3-1";
import { Dotm3x3_2 } from "./dotm-3x3-2";
import { Dotm3x3_3 } from "./dotm-3x3-3";
import { Dotm3x3_4 } from "./dotm-3x3-4";
import { Dotm3x3_5 } from "./dotm-3x3-5";
import { Dotm3x3_6 } from "./dotm-3x3-6";
import { Dotm3x3_7 } from "./dotm-3x3-7";
import { Dotm3x3_8 } from "./dotm-3x3-8";
import { Dotm3x3_9 } from "./dotm-3x3-9";
import { Dotm3x3_10 } from "./dotm-3x3-10";
import { Dotm3x3_11 } from "./dotm-3x3-11";
import { Dotm3x3_12 } from "./dotm-3x3-12";
import { Dotm3x3_13 } from "./dotm-3x3-13";
import { Dotm3x3_14 } from "./dotm-3x3-14";
import { Dotm3x3_15 } from "./dotm-3x3-15";
import { Dotm3x3_16 } from "./dotm-3x3-16";
import { Dotm3x3_18 } from "./dotm-3x3-18";
import { Dotm3x3_19 } from "./dotm-3x3-19";
import { Dotm3x3_20 } from "./dotm-3x3-20";
import { Dotm3x3_21 } from "./dotm-3x3-21";

export interface DotMatrixLoaderOption {
  id: string;
  title: string;
  Component: ComponentType<DotMatrixCommonProps>;
}

export const DOT_MATRIX_LOADERS: Array<DotMatrixLoaderOption> = [
  { id: "dotm-square-1", title: "Neon Drift", Component: DotmSquare1 },
  { id: "dotm-square-2", title: "Pulse Ladder", Component: DotmSquare2 },
  { id: "dotm-square-3", title: "Core Spiral", Component: DotmSquare3 },
  { id: "dotm-square-4", title: "Twin Orbit", Component: DotmSquare4 },
  { id: "dotm-square-5", title: "Prism Sweep", Component: DotmSquare5 },
  { id: "dotm-square-6", title: "Flux Columns", Component: DotmSquare6 },
  { id: "dotm-square-7", title: "Block Drop", Component: DotmSquare7 },
  { id: "dotm-square-8", title: "Strobe Stack", Component: DotmSquare8 },
  { id: "dotm-square-9", title: "Glyph Pulse", Component: DotmSquare9 },
  { id: "dotm-square-10", title: "CRT Glide", Component: DotmSquare10 },
  { id: "dotm-square-11", title: "Echo Ring", Component: DotmSquare11 },
  { id: "dotm-square-12", title: "Origin Wave", Component: DotmSquare12 },
  { id: "dotm-square-13", title: "Core Rotor", Component: DotmSquare13 },
  { id: "dotm-square-14", title: "Prism Bloom", Component: DotmSquare14 },
  { id: "dotm-square-15", title: "Helix Glow", Component: DotmSquare15 },
  { id: "dotm-square-16", title: "Helix Core", Component: DotmSquare16 },
  { id: "dotm-square-17", title: "Half Helix", Component: DotmSquare17 },
  { id: "dotm-square-18", title: "Sound Bars", Component: DotmSquare18 },
  { id: "dotm-square-19", title: "Infinity Run", Component: DotmSquare19 },
  { id: "dotm-square-20", title: "Mobius Run", Component: DotmSquare20 },
  { id: "dotm-circular-1", title: "Halo Drift", Component: DotmCircular1 },
  { id: "dotm-circular-2", title: "Tri Orbit", Component: DotmCircular2 },
  { id: "dotm-circular-3", title: "Plasma Veil", Component: DotmCircular3 },
  { id: "dotm-circular-4", title: "Radar Arc", Component: DotmCircular4 },
  { id: "dotm-circular-5", title: "Nova Wheel", Component: DotmCircular5 },
  { id: "dotm-circular-6", title: "Phase Orb", Component: DotmCircular6 },
  { id: "dotm-circular-7", title: "Gate Shift", Component: DotmCircular7 },
  { id: "dotm-circular-8", title: "Heart Pulse", Component: DotmCircular8 },
  { id: "dotm-circular-9", title: "Star Compass", Component: DotmCircular9 },
  { id: "dotm-circular-10", title: "Binary Bloom", Component: DotmCircular10 },
  { id: "dotm-circular-11", title: "Lunar Breathe", Component: DotmCircular11 },
  { id: "dotm-circular-12", title: "Arc Beacon", Component: DotmCircular12 },
  { id: "dotm-circular-13", title: "Twin Helix", Component: DotmCircular13 },
  { id: "dotm-circular-14", title: "Rung Shift", Component: DotmCircular14 },
  { id: "dotm-circular-15", title: "Glyph Cluster", Component: DotmCircular15 },
  { id: "dotm-circular-16", title: "Rail Scan", Component: DotmCircular16 },
  { id: "dotm-circular-17", title: "Checker Shift", Component: DotmCircular17 },
  { id: "dotm-circular-18", title: "Pulse Pair", Component: DotmCircular18 },
  { id: "dotm-circular-19", title: "Orbit Cell", Component: DotmCircular19 },
  { id: "dotm-circular-20", title: "Glyph Cycle", Component: DotmCircular20 },
  { id: "dotm-triangle-1", title: "Core Spokes", Component: DotmTriangle1 },
  { id: "dotm-triangle-2", title: "Altitude Wave", Component: DotmTriangle2 },
  { id: "dotm-triangle-3", title: "Corner Bounce", Component: DotmTriangle3 },
  { id: "dotm-triangle-4", title: "Vertex Chase", Component: DotmTriangle4 },
  { id: "dotm-triangle-5", title: "Row Sweep", Component: DotmTriangle5 },
  { id: "dotm-triangle-6", title: "Braille Beat", Component: DotmTriangle6 },
  { id: "dotm-triangle-7", title: "Oblique Weave", Component: DotmTriangle7 },
  { id: "dotm-triangle-8", title: "Wing Metronome", Component: DotmTriangle8 },
  { id: "dotm-triangle-9", title: "Corona Tier", Component: DotmTriangle9 },
  { id: "dotm-triangle-10", title: "Column Rake", Component: DotmTriangle10 },
  { id: "dotm-triangle-11", title: "Shelf Descent", Component: DotmTriangle11 },
  { id: "dotm-triangle-12", title: "Skew Drift", Component: DotmTriangle12 },
  { id: "dotm-triangle-13", title: "Serpent Zip", Component: DotmTriangle13 },
  { id: "dotm-triangle-14", title: "Pillar Sweep", Component: DotmTriangle14 },
  { id: "dotm-triangle-15", title: "Tripod Handoff", Component: DotmTriangle15 },
  { id: "dotm-triangle-16", title: "Updraft", Component: DotmTriangle16 },
  { id: "dotm-triangle-17", title: "Infinity Trace", Component: DotmTriangle17 },
  { id: "dotm-triangle-18", title: "Hollow Shell", Component: DotmTriangle18 },
  { id: "dotm-triangle-19", title: "Pivot Ray", Component: DotmTriangle19 },
  { id: "dotm-triangle-20", title: "Twin Perimeter", Component: DotmTriangle20 },
  { id: "dotm-hex-1", title: "Hex Orbit", Component: DotmHex1 },
  { id: "dotm-hex-2", title: "Prism Bloom", Component: DotmHex2 },
  { id: "dotm-hex-3", title: "Honey Gate", Component: DotmHex3 },
  { id: "dotm-hex-4", title: "Vertex Relay", Component: DotmHex4 },
  { id: "dotm-hex-5", title: "Spiral Lattice", Component: DotmHex5 },
  { id: "dotm-hex-6", title: "Chevron March", Component: DotmHex6 },
  { id: "dotm-hex-7", title: "Hourglass Flip", Component: DotmHex7 },
  { id: "dotm-hex-8", title: "Glyph Flip", Component: DotmHex8 },
  { id: "dotm-hex-9", title: "Petal Shimmer", Component: DotmHex9 },
  { id: "dotm-hex-10", title: "Liquid Vortex", Component: DotmHex10 },
  { id: "dotm-3x3-1", title: "Square Spiral", Component: Dotm3x3_1 },
  { id: "dotm-3x3-2", title: "Drift TR", Component: Dotm3x3_2 },
  { id: "dotm-3x3-3", title: "Drift TL", Component: Dotm3x3_3 },
  { id: "dotm-3x3-4", title: "Drift BR", Component: Dotm3x3_4 },
  { id: "dotm-3x3-5", title: "Drift BL", Component: Dotm3x3_5 },
  { id: "dotm-3x3-6", title: "Core Echo", Component: Dotm3x3_6 },
  { id: "dotm-3x3-7", title: "Column Flux", Component: Dotm3x3_7 },
  { id: "dotm-3x3-8", title: "Row Sweep", Component: Dotm3x3_8 },
  { id: "dotm-3x3-9", title: "Serpent", Component: Dotm3x3_9 },
  { id: "dotm-3x3-10", title: "Frame Chase", Component: Dotm3x3_10 },
  { id: "dotm-3x3-11", title: "Glyph Pulse", Component: Dotm3x3_11 },
  { id: "dotm-3x3-12", title: "Drop Ripple", Component: Dotm3x3_12 },
  { id: "dotm-3x3-13", title: "Right Surge", Component: Dotm3x3_13 },
  { id: "dotm-3x3-14", title: "Comet Trail", Component: Dotm3x3_14 },
  { id: "dotm-3x3-15", title: "Echo Rings", Component: Dotm3x3_15 },
  { id: "dotm-3x3-16", title: "Smiley Spin", Component: Dotm3x3_16 },
  { id: "dotm-3x3-18", title: "Check Spin", Component: Dotm3x3_18 },
  { id: "dotm-3x3-19", title: "Arrow Spin", Component: Dotm3x3_19 },
  { id: "dotm-3x3-20", title: "Corner Spin", Component: Dotm3x3_20 },
  { id: "dotm-3x3-21", title: "Play Spin", Component: Dotm3x3_21 },
];

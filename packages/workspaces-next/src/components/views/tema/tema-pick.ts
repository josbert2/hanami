import { useEffect, useRef, useState } from "react";
import { OVERRIDABLE_TOKENS } from "@/components/settings/appearance/utils/custom-themes";
import { ACCENT_TOKEN } from "./tema-tokens";

// «Tocar la app»: which theme color paints what is under the pointer. The app's own CSS decides it, so this reads the
// element's computed colors and matches them against the tokens painted right now.

const TEXT_TOKENS = ["--ink", "--ink-2", "--dim", "--dim-3", ACCENT_TOKEN];
// When two tokens have the same color (Tarjeta follows Paneles), the first one wins: it is the one that moves both.
const SURFACE_TOKENS = ["--ground", "--raised", "--raised-2", "--tab-on", "--card-flat", "--card", "--glass", "--glass-strong", "--hairline-strong", "--hairline", ACCENT_TOKEN];
const ANCESTORS_CHECKED = 10;
// Colors this close (sum of RGB differences) count as the token; overlays and color-mix land a bit off it.
const EXACT_DISTANCE = 9;
const NEAR_DISTANCE = 28;
const OPAQUE_ALPHA = 0.6;

type Rgba = [number, number, number, number];
let canvasContext: CanvasRenderingContext2D | null | undefined;

const rgbaOf = (color: string): Rgba | null => {
  if (!color || color === "transparent") return null;
  canvasContext ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!canvasContext) return null;
  canvasContext.clearRect(0, 0, 1, 1);
  canvasContext.fillStyle = "#00000000";
  canvasContext.fillStyle = color;
  canvasContext.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = 0] = canvasContext.getImageData(0, 0, 1, 1).data;
  return [red, green, blue, alpha / 255];
};

const distance = (first: Rgba, second: Rgba) => Math.abs(first[0] - second[0]) + Math.abs(first[1] - second[1]) + Math.abs(first[2] - second[2]);

const paintedTokens = () => {
  const style = getComputedStyle(document.documentElement);
  const colors = new Map<string, Rgba>();
  for (const token of [...OVERRIDABLE_TOKENS, ACCENT_TOKEN]) {
    const rgba = rgbaOf(style.getPropertyValue(token).trim());
    if (rgba) colors.set(token, rgba);
  }
  return colors;
};

const closest = (color: Rgba, tokens: string[], painted: Map<string, Rgba>, limit: number) => {
  let best: { token: string; gap: number } | null = null;
  for (const token of tokens) {
    const tokenColor = painted.get(token);
    if (!tokenColor) continue;
    const gap = distance(color, tokenColor);
    if (gap <= limit && (!best || gap < best.gap)) best = { token, gap };
  }
  return best?.token ?? null;
};

const hasOwnText = (element: Element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());

export interface PickedZone {
  token: string;
  element: Element;
}

// Text you point at is its text color; anything else is the first solid background behind it.
export const zoneAt = (target: Element): PickedZone | null => {
  const painted = paintedTokens();
  const isGlyph = target instanceof SVGElement;
  if (isGlyph || hasOwnText(target)) {
    const textColor = rgbaOf(getComputedStyle(target).color);
    const token = textColor && closest(textColor, TEXT_TOKENS, painted, EXACT_DISTANCE);
    if (token) return { token, element: isGlyph ? (target.closest("svg") ?? target) : target };
  }
  let element: Element | null = target;
  for (let depth = 0; element && element !== document.documentElement && depth < ANCESTORS_CHECKED; depth += 1, element = element.parentElement) {
    const background = rgbaOf(getComputedStyle(element).backgroundColor);
    if (!background || background[3] < OPAQUE_ALPHA) continue;
    const token = closest(background, SURFACE_TOKENS, painted, EXACT_DISTANCE) ?? closest(background, SURFACE_TOKENS, painted, NEAR_DISTANCE);
    if (token) return { token, element };
  }
  return { token: "--ground", element: document.body };
};

interface TouchPickOptions {
  isOn: boolean;
  // Where the editor itself lives: touching it works as usual.
  ignore: () => (Element | null)[];
  onPick: (token: string, x: number, y: number) => void;
}

// While on, hovering the app outlines what you would pick and a click picks it instead of doing what it does.
export const useTouchPick = ({ isOn, ignore, onPick }: TouchPickOptions) => {
  const [hovered, setHovered] = useState<{ token: string; rect: DOMRect } | null>(null);
  const callbacksRef = useRef({ ignore, onPick });
  callbacksRef.current = { ignore, onPick };
  useEffect(() => {
    if (!isOn) return setHovered(null);
    const isIgnored = (event: Event) => event.composedPath().some((node) => node instanceof Element && (callbacksRef.current.ignore().includes(node) || node.closest?.(".tema-picker")));
    const targetOf = (event: MouseEvent) => (event.target instanceof Element ? event.target : null);
    const onMove = (event: MouseEvent) => {
      const target = targetOf(event);
      if (!target || isIgnored(event)) return setHovered(null);
      const zone = zoneAt(target);
      setHovered(zone ? { token: zone.token, rect: zone.element.getBoundingClientRect() } : null);
    };
    const swallow = (event: MouseEvent) => {
      if (isIgnored(event)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const onClick = (event: MouseEvent) => {
      const target = targetOf(event);
      if (!target || isIgnored(event)) return;
      swallow(event);
      const zone = zoneAt(target);
      if (zone) callbacksRef.current.onPick(zone.token, event.clientX, event.clientY);
    };
    const onLeave = () => setHovered(null);
    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("pointerdown", swallow, true);
    document.addEventListener("mousedown", swallow, true);
    document.addEventListener("mouseup", swallow, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("dblclick", swallow, true);
    document.addEventListener("contextmenu", swallow, true);
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      document.removeEventListener("mousemove", onMove, true);
      document.removeEventListener("pointerdown", swallow, true);
      document.removeEventListener("mousedown", swallow, true);
      document.removeEventListener("mouseup", swallow, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("dblclick", swallow, true);
      document.removeEventListener("contextmenu", swallow, true);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [isOn]);
  return hovered;
};

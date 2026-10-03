// Generates ui/theme-claro.css: the light color scheme, derived from styles.css and theme-grafito.css.
// Every declaration that carries a color is copied under :root[data-scheme="light"] with the color flipped:
// greys and white/black overlays invert their lightness, saturated colors keep their hue (and get darker when
// they're text, so they stay readable on white), shadows get lighter. Run it again after touching the dark CSS:
//   node scripts/light-theme.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ui = join(dirname(fileURLToPath(import.meta.url)), "..", "ui");
const SOURCES = ["styles.css", "theme-grafito.css"];
const SCHEME = '[data-scheme="light"]';
// Rules that must look the same in both schemes (the scheme pickers' own miniatures).
const KEEP = /scheme-preview|\.is-(dark|light|system) /;

// ── Color math ──────────────────────────────────────────────────────────────
const toHsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};
const fromHsl = (h, s, l) => {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
};

// role: "text" (color/fill/stroke), "shadow" (box-shadow/text-shadow/filter), "paint" (everything else).
const flip = (r, g, b, a, role) => {
  const [h, s, l] = toHsl(r, g, b);
  // Neutral by chroma, not HSL saturation: a pale blue-grey like #c4cad6 has high "s" but is still a grey.
  const neutral = (Math.max(r, g, b) - Math.min(r, g, b)) / 255 < 0.14 || l < 0.08 || l > 0.97;
  if (role === "shadow" && l < 0.2) return [r, g, b, a * 0.35]; // dark drop shadows: just softer
  if (neutral) {
    // Translucent white overlays become black overlays of similar weight, and the other way around.
    if (a < 1 && l > 0.9) return [0, 0, 0, Math.min(1, a * 0.9)];
    if (a < 1 && l < 0.1) return [255, 255, 255, Math.min(1, a * 0.9)];
    // Dark UI greys (#0e..#30) land on a soft white ramp; light text greys land on a dark ramp.
    const flipped = l < 0.5 ? 1 - l * 0.55 : 0.08 + (1 - l) * 0.9;
    return [...fromHsl(h, s, Math.min(0.995, flipped)), a];
  }
  // Saturated: keep it, darken bright ones used as text so they read on a light ground.
  if (role === "text" && l > 0.5) return [...fromHsl(h, Math.min(1, s * 1.05), Math.max(0.32, l - 0.28)), a];
  if (role === "paint" && a < 0.35) return [r, g, b, Math.min(1, a * 1.35)]; // tints get a touch stronger
  return [r, g, b, a];
};

const format = ([r, g, b, a]) =>
  a >= 1 ? `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}` : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`;

const COLOR = /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)|\b(white|black)\b/gi;
const hasColor = (value) => {
  COLOR.lastIndex = 0;
  const found = COLOR.test(value);
  COLOR.lastIndex = 0;
  return found;
};
const flipColors = (value, role) =>
  value.replace(COLOR, (match, hex, r, g, b, alpha, named) => {
    let rgba;
    if (named) rgba = named.toLowerCase() === "white" ? [255, 255, 255, 1] : [0, 0, 0, 1];
    else if (hex) {
      const full = hex.length <= 4 ? [...hex].map((c) => c + c).join("") : hex;
      rgba = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
      rgba.push(full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : full.length === 4 * 2 ? parseInt(full.slice(6, 8), 16) / 255 : 1);
    } else {
      rgba = [+r, +g, +b, alpha == null ? 1 : alpha.endsWith("%") ? parseFloat(alpha) / 100 : +alpha];
    }
    return format(flip(...rgba, role));
  });

const COLOR_PROPS = /^(color|background(-color|-image)?|border(-(top|right|bottom|left))?(-color)?|box-shadow|fill|stroke|outline(-color)?|text-shadow)$/;
const roleFor = (property) =>
  /^(color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color|outline-color)$/.test(property) || /^--(ink|dim|red-text|text)/.test(property)
    ? "text"
    : /shadow|^filter$/.test(property)
      ? "shadow"
      : "paint";

// ── A tiny CSS walker: rules and @media/@supports blocks; @keyframes and @font-face are skipped ─────────────
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

const scopeSelector = (selector) =>
  selector
    .split(/,(?![^(]*\))/)
    .map((part) => {
      const sel = part.trim();
      if (sel.startsWith(":root")) return sel.replace(":root", `:root${SCHEME}`);
      if (/^html\b/.test(sel)) return sel.replace(/^html/, `html${SCHEME}`);
      if (sel.startsWith("[data-theme")) return `:root${SCHEME}${sel}`;
      return `:root${SCHEME} ${sel}`;
    })
    .join(", ");

const convertBlock = (body) =>
  body
    .split(/;(?![^(]*\))/)
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .flatMap((declaration) => {
      const colon = declaration.indexOf(":");
      if (colon < 0) return [];
      const property = declaration.slice(0, colon).trim();
      const value = declaration.slice(colon + 1).trim();
      if (property === "color-scheme") return ["color-scheme: light"];
      if (property.startsWith("--accent")) return [`${property}: ${value}`]; // accent pairs stay as they are
      // Color properties are always copied (even var()-only or "none") so later overrides keep winning.
      if (!hasColor(value) && !COLOR_PROPS.test(property)) return [];
      return [`${property}: ${flipColors(value, roleFor(property))}`];
    });

const walk = (css) => {
  const out = [];
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open < 0) break;
    const prelude = css.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (j < css.length && depth) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") depth--;
      j++;
    }
    const body = css.slice(open + 1, j - 1);
    i = j;
    if (prelude.startsWith("@media") || prelude.startsWith("@supports")) {
      const inner = walk(body);
      if (inner.length) out.push(`${prelude} {\n${inner.map((line) => `  ${line}`).join("\n")}\n}`);
    } else if (!prelude.startsWith("@") && !KEEP.test(prelude)) {
      const declarations = convertBlock(body);
      if (declarations.length) out.push(`${scopeSelector(prelude)} { ${declarations.join("; ")}; }`);
    }
  }
  return out;
};

const parts = SOURCES.map((file) => `/* ── from ${file} ── */\n${walk(stripComments(readFileSync(join(ui, file), "utf8"))).join("\n")}`);
const manual = readFileSync(join(ui, "theme-claro.extra.css"), "utf8");
writeFileSync(
  join(ui, "theme-claro.css"),
  `/* GENERATED by scripts/light-theme.mjs — do not edit; hand-tuned fixes go in theme-claro.extra.css. */\n\n${parts.join("\n\n")}\n\n/* ── theme-claro.extra.css ── */\n${manual}`,
);
console.log("theme-claro.css written");

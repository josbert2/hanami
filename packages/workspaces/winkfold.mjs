// Winkfold avatars as bot mascots (workspaces-next/src/vendor/winkfold, MIT). The mascot is a string like
// wf:blocks/zen-bliss;s=squircle;c=original;m=auto;i=1 (format in workspaces-next/src/components/bots/winkfold/
// winkfold-mascot.ts); /api/winkfold turns it into the animated SVG every <img> of a bot points to.
import { renderAvatarSvg } from "../workspaces-next/src/vendor/winkfold/core.js";

const PACKS = new Set(["all", "doodles", "blocks", "profiles", "bloom", "stamps", "pixels"]);
const SHAPES = new Set(["auto", "circle", "squircle", "square"]);
const MOTIONS = new Set(["auto", "hover", "always", "off"]);
const PALETTES = new Set(["sunny", "vivid", "pastel", "editorial", "ocean", "candy", "earth", "mono", "boring"]);
const MASCOT_PATTERN = /^wf:[a-z]+(?:\/[a-z0-9-]+)?(?:;[a-z]=[a-z0-9-]+)*$/;

export const isWinkfoldMascot = (mascot) => typeof mascot === "string" && mascot.length <= 120 && MASCOT_PATTERN.test(mascot) && PACKS.has(mascot.slice(3).split(/[/;]/)[0]);

const parse = (mascot) => {
  const [head, ...options] = mascot.slice(3).split(";");
  const [pack, slug] = head.split("/");
  const values = Object.fromEntries(options.map((option) => option.split("=")));
  return { pack, slug: slug ?? null, shape: SHAPES.has(values.s) ? values.s : "squircle", colors: values.c ?? "original", motion: MOTIONS.has(values.m) ? values.m : "auto" };
};

// SVG text for a mascot; the color is the bot's, for the "bot" palette. Unknown faces fall back to the name's.
export const renderWinkfold = ({ mascot, name, size, color }) => {
  if (!isWinkfoldMascot(mascot)) return null;
  const choice = parse(mascot);
  const colors = choice.colors === "bot" ? (/^#[0-9a-f]{6}$/i.test(color ?? "") ? [color] : undefined) : PALETTES.has(choice.colors) ? choice.colors : undefined;
  const options = { name: name || "bot", variant: choice.pack, shape: choice.shape, motion: choice.motion, size: Math.min(512, Math.max(16, Number(size) || 160)), ...(colors ? { colors } : {}) };
  try {
    return renderAvatarSvg({ ...options, ...(choice.slug && choice.pack !== "all" ? { avatar: `${choice.pack}/${choice.slug}` } : {}) });
  } catch {
    return renderAvatarSvg(options);
  }
};

// Winkfold avatars as a bot's mascot (vendor/winkfold, MIT). The choice travels in the same `mascot` field as the
// pixel and «trazo» ones, so it syncs like them: wf:<pack>[/<slug>][;s=<shape>][;c=<colors>][;m=<motion>][;i=1].
// Without a slug the avatar comes from the bot's name, always the same one for that name. This file holds no art: the
// faces load with the picker or the interactive face (winkfold-face.tsx); everywhere else they are /api/winkfold.
export const WINKFOLD_PACKS = [
  { id: "all", label: "Todos" },
  { id: "doodles", label: "Doodles" },
  { id: "blocks", label: "Blocks" },
  { id: "profiles", label: "Profiles" },
  { id: "bloom", label: "Bloom" },
  { id: "stamps", label: "Stamps" },
  { id: "pixels", label: "Pixels" },
] as const;
export const WINKFOLD_SHAPES = [
  { id: "auto", label: "Silueta" },
  { id: "circle", label: "Círculo" },
  { id: "squircle", label: "Squircle" },
  { id: "square", label: "Cuadrado" },
] as const;
export const WINKFOLD_MOTIONS = [
  { id: "auto", label: "Auto" },
  { id: "hover", label: "Al pasar" },
  { id: "always", label: "Siempre" },
  { id: "off", label: "Quieto" },
] as const;
// "original": each face's own colors; "bot": the bot's color; the rest, the library's palettes.
export const WINKFOLD_COLORS = ["original", "bot", "sunny", "vivid", "pastel", "editorial", "ocean", "candy", "earth", "mono", "boring"] as const;
export const WINKFOLD_COLOR_LABELS: Record<WinkfoldColors, string> = { original: "Original", bot: "Color del bot", sunny: "Sunny", vivid: "Vivid", pastel: "Pastel", editorial: "Editorial", ocean: "Ocean", candy: "Candy", earth: "Earth", mono: "Mono", boring: "Boring" };

export type WinkfoldPack = (typeof WINKFOLD_PACKS)[number]["id"];
export type WinkfoldShape = (typeof WINKFOLD_SHAPES)[number]["id"];
export type WinkfoldMotion = (typeof WINKFOLD_MOTIONS)[number]["id"];
export type WinkfoldColors = (typeof WINKFOLD_COLORS)[number];

export interface WinkfoldMascot {
  pack: WinkfoldPack;
  /** The face within the pack; null picks it from the bot's name. */
  slug: string | null;
  shape: WinkfoldShape;
  colors: WinkfoldColors;
  motion: WinkfoldMotion;
  interactive: boolean;
}

export const WINKFOLD_DEFAULTS: WinkfoldMascot = { pack: "blocks", slug: null, shape: "squircle", colors: "original", motion: "auto", interactive: true };

const pick = <T extends string>(value: string | undefined, options: readonly T[], fallback: T) => (options.includes(value as T) ? (value as T) : fallback);

export const isWinkfoldMascot = (mascot: string | undefined | null) => Boolean(mascot?.startsWith("wf:"));

export const parseWinkfoldMascot = (mascot: string): WinkfoldMascot => {
  const [head = "", ...options] = mascot.slice(3).split(";");
  const [pack, slug] = head.split("/");
  const values = Object.fromEntries(options.map((option) => option.split("=") as [string, string]));
  return {
    pack: pick(pack, WINKFOLD_PACKS.map((entry) => entry.id), WINKFOLD_DEFAULTS.pack),
    slug: slug && /^[a-z0-9-]+$/.test(slug) ? slug : null,
    shape: pick(values.s, WINKFOLD_SHAPES.map((entry) => entry.id), WINKFOLD_DEFAULTS.shape),
    colors: pick(values.c, WINKFOLD_COLORS, WINKFOLD_DEFAULTS.colors),
    motion: pick(values.m, WINKFOLD_MOTIONS.map((entry) => entry.id), WINKFOLD_DEFAULTS.motion),
    interactive: values.i === "1",
  };
};

export const formatWinkfoldMascot = (choice: WinkfoldMascot) =>
  [`wf:${choice.slug && choice.pack !== "all" ? `${choice.pack}/${choice.slug}` : choice.pack}`, `s=${choice.shape}`, `c=${choice.colors}`, `m=${choice.motion}`, ...(choice.interactive ? ["i=1"] : [])].join(";");

// The props the library takes, for the React face and for the URL the server renders.
export const winkfoldProps = (choice: WinkfoldMascot, botName: string, botColor: string | undefined) => ({
  name: botName || "bot",
  variant: choice.pack,
  ...(choice.slug && choice.pack !== "all" ? { avatar: `${choice.pack}/${choice.slug}` } : {}),
  shape: choice.shape,
  motion: choice.motion,
  ...(choice.colors === "original" ? {} : { colors: choice.colors === "bot" ? [botColor ?? "#d4f36b"] : choice.colors }),
});

// «Winkfold · Blocks · Zen bliss», or «… · del nombre», for the bot's settings.
export const winkfoldLabel = (choice: WinkfoldMascot) => {
  const pack = WINKFOLD_PACKS.find((entry) => entry.id === choice.pack)?.label ?? choice.pack;
  const face = choice.slug ? choice.slug.replace(/-/g, " ").replace(/^./, (letter) => letter.toUpperCase()) : "del nombre";
  return `Winkfold · ${pack} · ${face}`;
};

export const winkfoldUrl = (mascot: string, botName: string, botColor: string | undefined, size = 160) => {
  const params = new URLSearchParams({ m: mascot, name: botName || "bot", size: String(size) });
  if (botColor) params.set("color", botColor);
  return `/api/winkfold?${params}`;
};

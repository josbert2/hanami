import { OVERRIDABLE_TOKENS } from "@/components/settings/appearance/utils/custom-themes";

export const ACCENT_TOKEN = "--accent";

export const TOKEN_LABELS: Record<string, string> = {
  "--ground": "Fondo",
  "--raised": "Paneles",
  "--raised-2": "Resaltado",
  "--card": "Tarjeta",
  "--card-flat": "Tarjeta plana",
  "--tab-on": "Pestaña activa",
  "--hairline": "Líneas",
  "--hairline-strong": "Líneas fuertes",
  "--glass": "Vidrio",
  "--glass-strong": "Vidrio fuerte",
  "--ink": "Texto",
  "--ink-2": "Texto secundario",
  "--dim": "Texto tenue",
  "--dim-3": "Texto apagado",
  [ACCENT_TOKEN]: "Acento",
};

// Every color the view lets you pick: the theme's tokens, then the accent.
export const EDITABLE_TOKENS = [...OVERRIDABLE_TOKENS, ACCENT_TOKEN];

export const tokenLabel = (token: string) => TOKEN_LABELS[token] ?? token;

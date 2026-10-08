import { APPEARANCE_DEFAULTS, LITE_OVERRIDES } from "../appearance-constants";
import type { AppearanceChanges } from "../appearance-store";

const LITE_KEYS = Object.keys(LITE_OVERRIDES).filter((key): key is keyof typeof LITE_OVERRIDES => key in LITE_OVERRIDES);

const readBackup = (text: string | number | undefined): AppearanceChanges => {
  let saved: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(String(text ?? ""));
    if (typeof parsed === "object" && parsed !== null) saved = Object.fromEntries(Object.entries(parsed));
  } catch {}
  const changes: AppearanceChanges = {};
  for (const key of LITE_KEYS) {
    const value = saved[key];
    if (typeof value === "string" || typeof value === "number") changes[key] = value;
  }
  return changes;
};

// Turning lite on applies its overrides and keeps what they replaced; turning it off puts those values back.
export const liteModeChanges = (values: Record<string, string | number>): AppearanceChanges => {
  if (values.lite === "on") return { ...readBackup(values.liteBackup), lite: "off", liteBackup: "" };
  const replaced = Object.fromEntries(LITE_KEYS.map((key) => [key, values[key] ?? APPEARANCE_DEFAULTS[key]]));
  return { ...LITE_OVERRIDES, lite: "on", liteBackup: JSON.stringify(replaced) };
};

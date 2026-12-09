import { EFFORT_LABELS } from "@/components/composer/composer-constants";

const MODE_LABELS: Record<string, string> = { fast: "Rápido", normal: "Normal", full: "Full", director: "Director" };

// "claude-haiku-4-5-20251001" → "Haiku 4.5".
export const modelLabel = (model: string) => {
  const match = /^claude-([a-z]+)-(\d+)(?:-(\d+))?/.exec(model);
  if (!match) return model;
  const [, family = "", major, minor] = match;
  return `${family.charAt(0).toUpperCase()}${family.slice(1)} ${minor && minor.length <= 2 ? `${major}.${minor}` : major}`;
};

// What «Automático» picked for a run, for the live status and the "Listo en…" note; empty when nothing was automatic.
export const autoChoiceLabel = (run: { model?: unknown; mode?: unknown; autoModel?: unknown; autoEffort?: unknown; autoMode?: unknown }) => {
  const parts = [
    run.autoModel && typeof run.model === "string" ? modelLabel(run.model) : "",
    run.autoModel && typeof run.autoEffort === "string" ? (EFFORT_LABELS[run.autoEffort] ?? run.autoEffort) : "",
    run.autoMode && typeof run.mode === "string" ? (MODE_LABELS[run.mode] ?? run.mode) : "",
  ].filter(Boolean);
  return parts.length ? `Auto: ${parts.join(" · ")}` : "";
};

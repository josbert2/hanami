import { TRIGGER_KEYWORDS_SHOWN } from "../agents-constants";
import type { Agent } from "../agents-types";

export const triggerSummary = (agent: Agent) => {
  const triggers = agent.triggers ?? {};
  const keywords = triggers.keywords ?? [];
  const parts = [
    triggers.always && "siempre",
    triggers.images && "imágenes",
    triggers.pdfs && "PDFs",
    triggers.filesChanged && "al cambiar archivos",
    triggers.filePatterns?.length && triggers.filePatterns.join(" "),
    keywords.length &&
      `«${keywords.slice(0, TRIGGER_KEYWORDS_SHOWN).join("», «")}»${keywords.length > TRIGGER_KEYWORDS_SHOWN ? "…" : ""}`,
  ].filter(Boolean);
  return parts.join(" · ");
};

import type { ComposerAttachment } from "../composer-types";

// Chosen design references travel as their file paths and library ids, so Claude opens them before designing.
export const referencesNote = (attachments: ComposerAttachment[]) => {
  const references = attachments.flatMap((attachment) => (attachment.kind === "reference" ? [attachment.reference] : []));
  return references.length
    ? `Referencias de diseño elegidas (pantallas reales; ábrelas con Read antes de diseñar, o con mcp__mobbin-pro__get_screen por id). Son inspiración, no para copiar:\n${references.map((reference) => `- #${reference.id} ${reference.app} · ${reference.title}: ${reference.path}`).join("\n")}`
    : "";
};

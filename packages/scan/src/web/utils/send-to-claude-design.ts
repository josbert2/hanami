import {
  type AgentationAnnotation,
  createAnnotation,
  updateAnnotationAttributes,
} from "./agentation-server";
import { playEventSound } from "./agentation-sounds";
import { captureElement } from "./capture-element";
import { BEFORE_CAPTURE_ATTRIBUTE } from "./enrich-annotation";
import { buildStandaloneHtml } from "./export-element-html";
import { findAnnotatedElement } from "./find-annotated-element";
import {
  MOCKUP_HTML_ATTRIBUTE,
  MOCKUP_TOKENS_ATTRIBUTE,
  MOCKUP_TYPE_ATTRIBUTE,
} from "./mockup-modes";
import { readDesignTokens } from "./read-design-tokens";

// Requests for Claude Design go to a Claude Code session like any other; the hook tells that session to build the
// design in claude.ai/design and to close the request with its link, which the island then offers to open.
export const CLAUDE_DESIGN_TYPE = "claude-design";
const CLAUDE_DESIGN_LINK_PATTERN = /https:\/\/claude\.ai\/[^\s)"'>]+/;

// What a design needs to start from: how the element looks today, its HTML with the page's CSS and its tokens.
const readElementMaterial = async (element: Element | null) => {
  if (!element) return {};
  const capture = await captureElement(element);
  return {
    [MOCKUP_HTML_ATTRIBUTE]: buildStandaloneHtml(element),
    [MOCKUP_TOKENS_ATTRIBUTE]: readDesignTokens(element),
    ...(capture && { [BEFORE_CAPTURE_ATTRIBUTE]: capture }),
  };
};

export const sendAnnotationToClaudeDesign = async (
  annotation: AgentationAnnotation,
  destination: string,
) => {
  await updateAnnotationAttributes(annotation, {
    ...(await readElementMaterial(findAnnotatedElement(annotation))),
    [MOCKUP_TYPE_ATTRIBUTE]: CLAUDE_DESIGN_TYPE,
    destino: destination,
    enviadoEn: new Date().toISOString(),
    modoEnvio: "ahora",
    tomadoPor: undefined,
  });
  playEventSound("sent");
};

// A design asked from the island has no element: the page itself is the starting point.
export const requestClaudeDesign = (text: string, destination: string) =>
  createAnnotation({
    comment: text,
    element: "Pedido desde la isla",
    elementPath: "isla",
    attributes: {
      [MOCKUP_TYPE_ATTRIBUTE]: CLAUDE_DESIGN_TYPE,
      destino: destination,
      enviadoEn: new Date().toISOString(),
      modoEnvio: "ahora",
    },
  });

export const readClaudeDesignLink = (text: string) =>
  CLAUDE_DESIGN_LINK_PATTERN.exec(text)?.[0] ?? null;

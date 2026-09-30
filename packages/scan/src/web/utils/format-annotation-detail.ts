import type { AgentationDetailLevel } from "./agentation-bridge";
import type { AgentationAnnotation } from "./agentation-server";
import { MEGA_CONTEXT_ATTRIBUTE, PAGE_EDITS_ATTRIBUTE } from "./enrich-annotation";
import { DEFAULT_PRIORITY, readLabels, readPriority } from "./annotation-priority";
import { DESIGN_REFERENCES_ATTRIBUTE } from "./design-references";
import { formatIconLibraryLine, ICON_LIBRARY_ATTRIBUTE, signalIconLibrary } from "./icon-library";

const CONTEXT_MAX_CHARS = 100;
const COMPACT_SELECTED_TEXT_MAX_CHARS = 30;

const readPagePath = (annotation: AgentationAnnotation) => {
  if (!annotation.url) return window.location.pathname;
  try {
    return new URL(annotation.url).pathname;
  } catch {
    return annotation.url;
  }
};

const formatField = (label: string, value: string | null | undefined) =>
  value ? `**${label}:** ${value}` : null;

const joinLines = (lines: Array<string | null | undefined | false>) =>
  lines.filter((line): line is string => typeof line === "string").join("\n");

const formatTags = (annotation: AgentationAnnotation) => {
  const priority = readPriority(annotation);
  const labels = readLabels(annotation);
  return joinLines([
    priority !== DEFAULT_PRIORITY && `**Prioridad:** ${priority}`,
    labels.length > 0 && `**Etiquetas:** ${labels.join(", ")}`,
  ]) || null;
};

// Saved on the annotation when it was created; before that, the library picked right now.
const formatIcons = (annotation: AgentationAnnotation) => {
  const iconLine =
    annotation.attributes?.[ICON_LIBRARY_ATTRIBUTE] ??
    (signalIconLibrary.value.status === "ready" ? formatIconLibraryLine(signalIconLibrary.value.choice) : null);
  return iconLine ? `**Iconos:** ${iconLine}` : null;
};

const formatCompact = (annotation: AgentationAnnotation, feedback: string) => {
  const selectedText = annotation.selectedText;
  const selectedSuffix = selectedText
    ? ` (re: "${selectedText.slice(0, COMPACT_SELECTED_TEXT_MAX_CHARS)}${selectedText.length > COMPACT_SELECTED_TEXT_MAX_CHARS ? "..." : ""}")`
    : "";
  return `1. **${annotation.element ?? ""}**${annotation.sourceFile ? ` (${annotation.sourceFile})` : ""}: ${feedback}${selectedSuffix}`;
};

const formatStandardOrDetailed = (
  annotation: AgentationAnnotation,
  feedback: string,
  isDetailed: boolean,
) => {
  const { boundingBox } = annotation;
  return joinLines([
    `### 1. ${annotation.element ?? ""}`,
    formatField("Location", annotation.elementPath),
    formatField("Source", annotation.sourceFile),
    formatField("React", annotation.reactComponents),
    isDetailed && formatField("Classes", annotation.cssClasses),
    isDetailed &&
      boundingBox &&
      `**Position:** ${Math.round(boundingBox.x)}px, ${Math.round(boundingBox.y)}px (${Math.round(boundingBox.width)}×${Math.round(boundingBox.height)}px)`,
    annotation.selectedText && `**Selected text:** "${annotation.selectedText}"`,
    isDetailed &&
      !annotation.selectedText &&
      formatField("Context", annotation.nearbyText?.slice(0, CONTEXT_MAX_CHARS)),
    `**Feedback:** ${feedback}`,
    formatTags(annotation),
    formatIcons(annotation),
    annotation.attributes?.[DESIGN_REFERENCES_ATTRIBUTE],
  ]);
};

const formatForensic = (annotation: AgentationAnnotation, feedback: string) => {
  const { boundingBox } = annotation;
  return joinLines([
    `### 1. ${annotation.element ?? ""}`,
    formatField("Full DOM Path", annotation.fullPath),
    formatField("CSS Classes", annotation.cssClasses),
    boundingBox &&
      `**Position:** x:${Math.round(boundingBox.x)}, y:${Math.round(boundingBox.y)} (${Math.round(boundingBox.width)}×${Math.round(boundingBox.height)}px)`,
    annotation.x !== undefined &&
      annotation.y !== undefined &&
      `**Annotation at:** ${annotation.x.toFixed(1)}% from left, ${Math.round(annotation.y)}px from top`,
    annotation.selectedText && `**Selected text:** "${annotation.selectedText}"`,
    !annotation.selectedText &&
      formatField("Context", annotation.nearbyText?.slice(0, CONTEXT_MAX_CHARS)),
    formatField("Computed Styles", annotation.computedStyles),
    formatField("Accessibility", annotation.accessibility),
    formatField("Nearby Elements", annotation.nearbyElements),
    formatField("Source", annotation.sourceFile),
    formatField("React", annotation.reactComponents),
    `**Feedback:** ${feedback}`,
    formatTags(annotation),
    formatIcons(annotation),
    annotation.attributes?.[DESIGN_REFERENCES_ATTRIBUTE],
  ]);
};

const formatEnvironment = () =>
  joinLines([
    "**Environment:**",
    `- Viewport: ${window.innerWidth}×${window.innerHeight}`,
    `- URL: ${window.location.href}`,
    `- User Agent: ${navigator.userAgent}`,
    `- Device Pixel Ratio: ${window.devicePixelRatio}`,
    "",
    "---",
  ]);

export const formatAnnotationOutput = (
  annotation: AgentationAnnotation,
  detailLevel: AgentationDetailLevel,
  feedback = annotation.comment ?? "",
) => {
  const header = `## Page Feedback: ${readPagePath(annotation)}`;
  if (detailLevel === "Compact") return `${header}\n\n${formatCompact(annotation, feedback)}`;
  if (detailLevel === "Standard" || detailLevel === "Detailed") {
    return joinLines([
      header,
      `**Viewport:** ${window.innerWidth}×${window.innerHeight}`,
      "",
      formatStandardOrDetailed(annotation, feedback, detailLevel === "Detailed"),
    ]);
  }
  const forensicOutput = joinLines([
    header,
    "",
    formatEnvironment(),
    "",
    formatForensic(annotation, feedback),
  ]);
  if (detailLevel === "Forensic") return forensicOutput;
  const pageEdits = annotation.attributes?.[PAGE_EDITS_ATTRIBUTE];
  const megaContext = annotation.attributes?.[MEGA_CONTEXT_ATTRIBUTE];
  return joinLines([
    forensicOutput,
    pageEdits && `\n**Cambios diseñados en la página:**\n${pageEdits}`,
    megaContext && `\n${megaContext}`,
  ]);
};

export const formatAnnotationDetail = (annotation: AgentationAnnotation, feedback?: string) =>
  formatAnnotationOutput(annotation, "Mega", feedback);

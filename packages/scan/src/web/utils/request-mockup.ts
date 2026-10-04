import { MOCKUP_GENERATOR_ENDPOINT } from "~web/constants";
import { buildLensApiUrl } from "./build-lens-api-url";
import { type AgentationAnnotation, createAnnotation } from "./agentation-server";
import { playEventSound } from "./agentation-sounds";
import { buildMegaContext } from "./build-mega-context";
import { recordRequestState } from "./lens-kits";
import { captureElement } from "./capture-element";
import { describeElement } from "./describe-element";
import { BEFORE_CAPTURE_ATTRIBUTE, MEGA_CONTEXT_ATTRIBUTE } from "./enrich-annotation";
import { buildStandaloneHtml } from "./export-element-html";
import { getElementContext } from "./format-style-edits";
import { readDesignTokens } from "./read-design-tokens";
import {
  getMockupMode,
  LOCAL_MOCKUP_DESTINATION,
  MOCKUP_FILE_ATTRIBUTE,
  MOCKUP_HTML_ATTRIBUTE,
  MOCKUP_IMPLEMENTATION_TYPE,
  MOCKUP_LINK_ATTRIBUTE,
  MOCKUP_MODE_ATTRIBUTE,
  MOCKUP_REFERENCE_ATTRIBUTE,
  MOCKUP_TYPE,
  MOCKUP_TOKENS_ATTRIBUTE,
  MOCKUP_TYPE_ATTRIBUTE,
  type MockupMode,
} from "./mockup-modes";

export interface MockupRequest {
  element: Element;
  mode: MockupMode;
  reference: string;
  instructions: string;
  destination: string;
}

const startLocalGeneration = async (annotationId: string) => {
  const response = await fetch(buildLensApiUrl(MOCKUP_GENERATOR_ENDPOINT), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ annotationId }),
  });
  if (!response.ok) throw new Error(`Generador de mockups ${response.status}`);
};

export const requestMockup = async (mockupRequest: MockupRequest) => {
  const { element, mode, reference, instructions, destination } = mockupRequest;
  const componentCapture = await captureElement(element);
  const modeOption = getMockupMode(mode);
  const mockupAnnotation = await createAnnotation({
    comment: `Mockup (${modeOption.label}): ${instructions.trim() || modeOption.description}`,
    element: describeElement(element),
    elementPath: getElementContext(element).selector,
    attributes: {
      destino: destination,
      enviadoEn: new Date().toISOString(),
      [MOCKUP_TYPE_ATTRIBUTE]: MOCKUP_TYPE,
      [MOCKUP_MODE_ATTRIBUTE]: mode,
      [MEGA_CONTEXT_ATTRIBUTE]: buildMegaContext(element),
      [MOCKUP_HTML_ATTRIBUTE]: buildStandaloneHtml(element),
      [MOCKUP_TOKENS_ATTRIBUTE]: readDesignTokens(element),
      ...(reference.trim() && { [MOCKUP_REFERENCE_ATTRIBUTE]: reference.trim() }),
      ...(componentCapture && { [BEFORE_CAPTURE_ATTRIBUTE]: componentCapture }),
    },
  });
  if (destination === LOCAL_MOCKUP_DESTINATION) await startLocalGeneration(mockupAnnotation.id);
  playEventSound("sent");
};

// Mockups just passed to code: hiding them afterwards isn't recorded as "oculto".
const passedToCode = new Set<string>();
const markPassedToCode = (annotationId: string) => passedToCode.add(annotationId);
export const wasPassedToCode = (annotationId: string) => passedToCode.has(annotationId);

export const requestMockupImplementation = async (
  mockupAnnotation: AgentationAnnotation,
  choice: string,
  destination: string,
) => {
  const mockupLink = mockupAnnotation.attributes?.[MOCKUP_LINK_ATTRIBUTE] ?? "";
  const mockupFile = mockupAnnotation.attributes?.[MOCKUP_FILE_ATTRIBUTE];
  const implementationAnnotation = await createAnnotation({
    comment: `Implementa en el código el mockup aprobado${choice.trim() ? ` (${choice.trim()})` : ""}: ${mockupLink}`,
    element: mockupAnnotation.element ?? "",
    elementPath: mockupAnnotation.elementPath ?? "",
    attributes: {
      destino: destination,
      enviadoEn: new Date().toISOString(),
      [MOCKUP_TYPE_ATTRIBUTE]: MOCKUP_IMPLEMENTATION_TYPE,
      [MOCKUP_LINK_ATTRIBUTE]: mockupLink,
      mockupOrigen: mockupAnnotation.id,
      ...(mockupFile && { [MOCKUP_FILE_ATTRIBUTE]: mockupFile }),
      ...(mockupAnnotation.attributes?.[MEGA_CONTEXT_ATTRIBUTE] && {
        [MEGA_CONTEXT_ATTRIBUTE]: mockupAnnotation.attributes[MEGA_CONTEXT_ATTRIBUTE],
      }),
    },
  });
  playEventSound("sent");
  markPassedToCode(mockupAnnotation.id);
  void recordRequestState(mockupAnnotation.id, "pasado-al-codigo", { pagina: mockupAnnotation.url ?? "" });
  return implementationAnnotation;
};

const INHERITED_MOCKUP_ATTRIBUTES = [
  MEGA_CONTEXT_ATTRIBUTE,
  MOCKUP_HTML_ATTRIBUTE,
  MOCKUP_TOKENS_ATTRIBUTE,
  MOCKUP_REFERENCE_ATTRIBUTE,
  BEFORE_CAPTURE_ATTRIBUTE,
];

export const requestMockupIteration = async (
  previousAnnotation: AgentationAnnotation,
  feedback: string,
  mode: MockupMode,
  destination: string,
) => {
  const previousAttributes = previousAnnotation.attributes ?? {};
  const modeOption = getMockupMode(mode);
  const mockupAnnotation = await createAnnotation({
    comment: `Mockup (${modeOption.label}), nueva versión: ${feedback.trim() || modeOption.description}`,
    element: previousAnnotation.element ?? "",
    elementPath: previousAnnotation.elementPath ?? "",
    attributes: {
      ...Object.fromEntries(
        INHERITED_MOCKUP_ATTRIBUTES.filter(
          (attributeName) => previousAttributes[attributeName],
        ).map((attributeName) => [attributeName, previousAttributes[attributeName]]),
      ),
      destino: destination,
      enviadoEn: new Date().toISOString(),
      [MOCKUP_TYPE_ATTRIBUTE]: MOCKUP_TYPE,
      [MOCKUP_MODE_ATTRIBUTE]: mode,
      mockupAnterior:
        previousAttributes[MOCKUP_FILE_ATTRIBUTE] ??
        previousAttributes[MOCKUP_LINK_ATTRIBUTE] ??
        "",
      mockupOrigen: previousAnnotation.id,
    },
  });
  if (destination === LOCAL_MOCKUP_DESTINATION) await startLocalGeneration(mockupAnnotation.id);
  playEventSound("sent");
  return mockupAnnotation;
};

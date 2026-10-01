import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import {
  COMPANION_MOCKUP_THUMB_WIDTH_PX,
  MOCKUP_PREVIEW_SOURCE_HEIGHT_PX,
  MOCKUP_PREVIEW_SOURCE_WIDTH_PX,
} from "~web/constants";
import type { AgentationAnnotation } from "~web/utils/agentation-server";
import {
  LOCAL_MOCKUP_DESTINATION,
  MOCKUP_VARIANT_CHOICES,
  MOCKUP_VARIATION_PRESETS,
  type MockupMode,
} from "~web/utils/mockup-modes";
import { dismissMockup } from "~web/utils/recent-mockups";
import { requestMockupImplementation, requestMockupIteration } from "~web/utils/request-mockup";
import { readSavedDestination } from "./agentation-send-bar";
import { Big, IslandButton, PromptBox, Row, Who } from "./companion-island-views";

type MockupPanelStep = "actions" | "variation" | "variant";

const THUMB_SCALE = COMPANION_MOCKUP_THUMB_WIDTH_PX / MOCKUP_PREVIEW_SOURCE_WIDTH_PX;

const readMockupDestination = (annotation: AgentationAnnotation) =>
  annotation.attributes?.destino === LOCAL_MOCKUP_DESTINATION
    ? LOCAL_MOCKUP_DESTINATION
    : (annotation.attributes?.tomadoPor ??
      annotation.attributes?.destino ??
      readSavedDestination());

// The ready-mockup card, inside the island: the live preview on the left, what to do with it on the right.
export const IslandMockupPanel = (props: {
  annotation: AgentationAnnotation;
  agentName: string;
  isSample?: boolean;
  onDone: () => void;
  // A request about the mockup went out: the island follows it (sent, working, ready) from here.
  onSent: (sentAnnotation: AgentationAnnotation, destination: string) => void;
}) => {
  const step = useSignal<MockupPanelStep>("actions");
  const isSending = useSignal(false);
  const isPreviewAvailable = useSignal(false);
  const mockupUrl = props.annotation.attributes?.enlaceMockup ?? "";
  const hasVariants = props.annotation.attributes?.modoMockup === "variantes";

  useEffect(() => {
    step.value = "actions";
    isSending.value = false;
    isPreviewAvailable.value = false;
    if (!mockupUrl) return;
    fetch(mockupUrl).then(
      (response) => {
        isPreviewAvailable.value = response.ok;
      },
      () => {},
    );
  }, [mockupUrl]);

  const finish = () => {
    if (!props.isSample) dismissMockup(props.annotation.id);
    props.onDone();
  };

  const run = (request: (destination: string) => Promise<AgentationAnnotation>) => {
    if (isSending.value) return;
    if (props.isSample) return props.onDone();
    isSending.value = true;
    const destination = readMockupDestination(props.annotation);
    request(destination).then(
      (sentAnnotation) => {
        dismissMockup(props.annotation.id);
        props.onSent(sentAnnotation, destination);
      },
      () => {
        isSending.value = false;
      },
    );
  };

  const sendToCode = (variantChoice: string) =>
    run((destination) => requestMockupImplementation(props.annotation, variantChoice, destination));

  const sendVariation = (mode: MockupMode, feedback: string) =>
    run((destination) => requestMockupIteration(props.annotation, feedback, mode, destination));

  return (
    <div className="flex items-center gap-3.5 min-w-0">
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          window.open(mockupUrl, "_blank", "noopener");
        }}
        title="Abrir el mockup"
        className="relative shrink-0 overflow-hidden rounded-xl bg-white transition-transform duration-150 active:scale-[0.98]"
        style={{
          width: COMPANION_MOCKUP_THUMB_WIDTH_PX,
          height: Math.round(MOCKUP_PREVIEW_SOURCE_HEIGHT_PX * THUMB_SCALE),
          boxShadow: "0 0 0 1px rgba(255, 255, 255, 0.08)",
        }}
      >
        {isPreviewAvailable.value ? (
          <iframe
            src={mockupUrl}
            title="Vista previa del mockup"
            tabIndex={-1}
            className="absolute top-0 left-0 border-0 pointer-events-none origin-top-left"
            style={{
              width: MOCKUP_PREVIEW_SOURCE_WIDTH_PX,
              height: MOCKUP_PREVIEW_SOURCE_HEIGHT_PX,
              transform: `scale(${THUMB_SCALE})`,
            }}
          />
        ) : (
          <span className="absolute inset-0 bg-[#1c1d21]" />
        )}
      </button>
      <div className="flex flex-col gap-2 flex-1 min-w-0">
        {step.value === "actions" && (
          <>
            <Who name={props.agentName} action="armó el mockup" dotColor="#34d399" />
            <Big>{props.annotation.comment || "Mockup listo."}</Big>
            <Row>
              <IslandButton
                isPrimary
                isDisabled={isSending.value}
                onClick={() => (hasVariants ? (step.value = "variant") : sendToCode(""))}
              >
                {isSending.value ? "Enviando…" : "Pasar al código"}
              </IslandButton>
              <IslandButton onClick={() => window.open(mockupUrl, "_blank", "noopener")}>
                Abrir
              </IslandButton>
              <IslandButton onClick={() => (step.value = "variation")}>Variar</IslandButton>
              <IslandButton onClick={finish}>Ocultar</IslandButton>
            </Row>
            <PromptBox
              placeholder={
                hasVariants ? "Respóndele: la 2, pero más grande…" : "Respóndele sobre el mockup…"
              }
              onSend={(feedback) => sendVariation("rediseno", feedback)}
            />
          </>
        )}
        {step.value === "variant" && (
          <>
            <Who name="¿Cuál variante" action="paso al código?" dotColor="#a78bfa" />
            <Row>
              {MOCKUP_VARIANT_CHOICES.map((variantChoice) => (
                <IslandButton
                  key={variantChoice}
                  isDisabled={isSending.value}
                  onClick={() => sendToCode(variantChoice)}
                >
                  {variantChoice}
                </IslandButton>
              ))}
              <IslandButton onClick={() => (step.value = "actions")}>Volver</IslandButton>
            </Row>
          </>
        )}
        {step.value === "variation" && (
          <>
            <Row>
              {MOCKUP_VARIATION_PRESETS.map((variationPreset) => (
                <IslandButton
                  key={variationPreset.label}
                  isDisabled={isSending.value}
                  onClick={() => sendVariation(variationPreset.mode, variationPreset.feedback)}
                >
                  {variationPreset.label}
                </IslandButton>
              ))}
              <IslandButton onClick={() => (step.value = "actions")}>Volver</IslandButton>
            </Row>
            <PromptBox
              placeholder="Qué cambio: más compacto, el botón a la derecha…"
              onSend={(feedback) => sendVariation("rediseno", feedback)}
            />
          </>
        )}
      </div>
    </div>
  );
};

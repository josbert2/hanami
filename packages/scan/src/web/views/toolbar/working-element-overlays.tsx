import { signal, useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import {
  DISMISSED_MOCKUPS_MAX,
  DISMISSED_MOCKUPS_STORAGE_KEY,
  MOCKUP_PREVIEW_SOURCE_HEIGHT_PX,
  MOCKUP_PREVIEW_SOURCE_WIDTH_PX,
  MOCKUP_READY_CARD_HEIGHT_PX,
  MOCKUP_READY_CARD_WIDTH_PX,
  MOCKUP_DOCK_MAX_CARDS,
  MOCKUP_READY_VISIBLE_MS,
  REACT_SCAN_ROOT_ID,
  WORKING_OVERLAY_ACTIVITY_ROTATE_MS,
  WORKING_OVERLAY_CHIP_MIN_HEIGHT_PX,
  WORKING_OVERLAY_CHIP_MIN_WIDTH_PX,
  WORKING_OVERLAY_GAP_PX,
  WORKING_OVERLAY_LARGE_AREA_RATIO,
  WORKING_OVERLAY_META_HEIGHT_PX,
  WORKING_OVERLAY_META_WIDTH_PX,
  WORKING_OVERLAY_SMALL_HEIGHT_PX,
  WORKING_OVERLAY_Z_INDEX,
} from "~web/constants";
import { signalScreenRecording } from "~web/utils/screen-recording";
import {
  type AgentationAnnotation,
  isCompletedAnnotation,
  readQuestionOptions,
  replyInThread,
} from "~web/utils/agentation-server";
import { signalAgentationStatusAnnotations } from "~web/utils/agentation-status";
import { getWorkState, isRecentlyCompleted, readUpdatedTime } from "~web/utils/agentation-work-state";
import { signalThreadModalAnnotationId } from "~web/state";
import { findAnnotatedElement } from "~web/utils/find-annotated-element";
import { readPendingQuestion } from "~web/utils/read-pending-question";
import { signalRecentMockups, startRecentMockupsPolling } from "~web/utils/recent-mockups";
import { cn, readLocalStorage, saveLocalStorage } from "~web/utils/helpers";
import { LOCAL_MOCKUP_DESTINATION, type MockupMode } from "~web/utils/mockup-modes";
import { requestMockupImplementation, requestMockupIteration } from "~web/utils/request-mockup";
import { readSavedDestination } from "./agentation-send-bar";
import { cancelFrame, requestFrame } from "~web/utils/request-frame";

type OverlayKind = "working" | "queued" | "done" | "mockup";

interface OverlayBox {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  kind: OverlayKind;
  queuePosition: number;
  agentName: string;
  comment: string;
  activities: Array<string>;
  startedAt: number;
  mockupUrl: string;
  pendingQuestion: string;
  annotation: AgentationAnnotation;
}

interface CardPlacement {
  left: number;
  top: number;
  width: number;
}

interface ActivityEntry {
  texto?: string;
  en?: string;
}

const MAX_ACTIVITIES = 4;
const SECONDS_PER_MINUTE = 60;
const LENS_MOCKUP_PATH = "/__react-scan/mockups/";

const MOCKUP_VARIANT_CHOICES = ["Variante 1", "Variante 2", "Variante 3"];

const MOCKUP_VARIATION_PRESETS: Array<{ label: string; mode: MockupMode; feedback: string }> = [
  { label: "3 variantes", mode: "variantes", feedback: "Tres variantes nuevas a partir de este mockup" },
  { label: "Más compacto", mode: "rediseno", feedback: "Más compacto: menos aire y menos texto, misma información" },
  { label: "Más aire", mode: "rediseno", feedback: "Con más aire y jerarquía más clara" },
  { label: "Estados", mode: "estados", feedback: "Este diseño en sus estados" },
];

const signalDismissedMockups = /* @__PURE__ */ signal<Array<string>>(
  readLocalStorage<Array<string>>(DISMISSED_MOCKUPS_STORAGE_KEY) ?? [],
);

const dismissMockup = (annotationId: string) => {
  const dismissedIds = [...signalDismissedMockups.peek(), annotationId].slice(-DISMISSED_MOCKUPS_MAX);
  signalDismissedMockups.value = dismissedIds;
  saveLocalStorage(DISMISSED_MOCKUPS_STORAGE_KEY, dismissedIds);
};

const readActivityLog = (annotation: AgentationAnnotation): Array<ActivityEntry> => {
  try {
    const activityLog: unknown = JSON.parse(annotation.attributes?.actividadLog ?? "[]");
    return Array.isArray(activityLog) ? activityLog : [];
  } catch {
    return [];
  }
};

const readActivities = (annotation: AgentationAnnotation, activityLog: Array<ActivityEntry>) => {
  const activities = activityLog
    .map((entry) => entry.texto ?? "")
    .filter(Boolean)
    .slice(-MAX_ACTIVITIES);
  const currentActivity = annotation.attributes?.actividad;
  if (currentActivity && activities[activities.length - 1] !== currentActivity) {
    activities.push(currentActivity);
  }
  return activities.slice(-MAX_ACTIVITIES);
};

const readOverlayKind = (
  annotation: AgentationAnnotation,
  annotations: Array<AgentationAnnotation>,
): { kind: OverlayKind; queuePosition: number } | null => {
  const hasReadyMockup =
    isCompletedAnnotation(annotation) &&
    Boolean(annotation.attributes?.enlaceMockup) &&
    Date.now() - readUpdatedTime(annotation) < MOCKUP_READY_VISIBLE_MS &&
    !signalDismissedMockups.peek().includes(annotation.id);
  if (hasReadyMockup) return { kind: "mockup", queuePosition: 0 };
  if (isRecentlyCompleted(annotation)) return { kind: "done", queuePosition: 0 };
  return getWorkState(annotation, annotations);
};

const readOverlayBoxes = (annotations: Array<AgentationAnnotation>) => {
  const overlayBoxes: Array<OverlayBox> = [];
  for (const annotation of annotations) {
    const overlayKind = readOverlayKind(annotation, annotations);
    if (!overlayKind) continue;
    const annotatedElement = findAnnotatedElement(annotation);
    const rect = annotatedElement?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) continue;
    const activityLog = readActivityLog(annotation);
    overlayBoxes.push({
      id: annotation.id,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      kind: overlayKind.kind,
      queuePosition: overlayKind.queuePosition,
      agentName: annotation.attributes?.tomadoPor ?? annotation.attributes?.destino ?? "Claude",
      comment: annotation.comment ?? "",
      activities: readActivities(annotation, activityLog),
      startedAt: Date.parse(activityLog[0]?.en ?? annotation.updatedAt ?? "") || Date.now(),
      mockupUrl: annotation.attributes?.enlaceMockup ?? "",
      pendingQuestion: readPendingQuestion(annotation),
      annotation,
    });
  }
  return overlayBoxes;
};

const isSameBoxes = (first: Array<OverlayBox>, second: Array<OverlayBox>) =>
  first.length === second.length &&
  first.every(
    (box, boxIndex) =>
      box.id === second[boxIndex].id &&
      Math.round(box.left) === Math.round(second[boxIndex].left) &&
      Math.round(box.top) === Math.round(second[boxIndex].top) &&
      Math.round(box.width) === Math.round(second[boxIndex].width) &&
      Math.round(box.height) === Math.round(second[boxIndex].height) &&
      box.kind === second[boxIndex].kind &&
      box.queuePosition === second[boxIndex].queuePosition &&
      box.activities.join("\n") === second[boxIndex].activities.join("\n") &&
      box.pendingQuestion === second[boxIndex].pendingQuestion,
  );

const formatElapsed = (startedAt: number) => {
  const elapsedSeconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
  const minutes = Math.floor(elapsedSeconds / SECONDS_PER_MINUTE);
  return `${minutes}:${String(elapsedSeconds % SECONDS_PER_MINUTE).padStart(2, "0")}`;
};

// Small elements (a sidebar icon) get the meta card beside them; big ones get it below, flipped above near the bottom.
const placeCard = (box: OverlayBox, cardWidth: number, cardHeight: number): CardPlacement => {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const isSmall = box.height < WORKING_OVERLAY_SMALL_HEIGHT_PX;
  const fitsRight =
    box.left + box.width + WORKING_OVERLAY_GAP_PX + cardWidth < viewportWidth;
  if (isSmall && fitsRight) {
    return {
      left: box.left + box.width + WORKING_OVERLAY_GAP_PX,
      top: Math.max(WORKING_OVERLAY_GAP_PX, box.top + box.height / 2 - cardHeight / 2),
      width: cardWidth,
    };
  }
  const width = Math.max(cardWidth, Math.min(box.width, cardWidth + 80));
  const left = Math.min(Math.max(WORKING_OVERLAY_GAP_PX, box.left), viewportWidth - width - WORKING_OVERLAY_GAP_PX);
  const below = box.top + box.height + WORKING_OVERLAY_GAP_PX;
  const top =
    below + cardHeight < viewportHeight
      ? below
      : Math.max(WORKING_OVERLAY_GAP_PX, box.top - cardHeight - WORKING_OVERLAY_GAP_PX);
  return { left, top, width };
};

const ActivityTicker = ({ activities }: { activities: Array<string> }) => {
  const activityIndex = useSignal(0);

  useEffect(() => {
    activityIndex.value = Math.max(0, activities.length - 1);
    if (activities.length < 2) return;
    const intervalId = setInterval(() => {
      activityIndex.value = (activityIndex.peek() + 1) % activities.length;
    }, WORKING_OVERLAY_ACTIVITY_ROTATE_MS);
    return () => clearInterval(intervalId);
  }, [activities.join("\n")]);

  const activity = activities[activityIndex.value] ?? "pensando";
  return (
    <div className="h-4 overflow-hidden font-mono text-[10.5px] leading-4 text-[#888]">
      <div key={activity} className="lens-working-ticker truncate">
        → {activity}
      </div>
    </div>
  );
};

const QuestionMeta = ({ box, placement }: { box: OverlayBox; placement: CardPlacement }) => (
  <div
    className="fixed flex flex-col gap-1.5 box-border px-2.5 py-2 rounded-lg bg-[#0a0a0a] text-white font-mono text-[11px] pointer-events-auto"
    style={{
      left: `${placement.left}px`,
      top: `${placement.top}px`,
      width: `${placement.width}px`,
      zIndex: WORKING_OVERLAY_Z_INDEX + 1,
      border: "1px solid rgba(251, 191, 36, 0.45)",
      boxShadow: "0 12px 28px rgba(0, 0, 0, 0.4)",
    }}
  >
    <div className="flex items-center gap-2 text-[11.5px] text-[#fbbf24]">
      <span className="lens-working-ping w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
      Te preguntó algo
      <span className="ml-auto text-[10.5px] text-[#666]">{box.agentName}</span>
    </div>
    <div className="line-clamp-4 text-[11px] leading-4 text-[#ddd]">{box.pendingQuestion}</div>
    {readQuestionOptions(box.annotation).map((option, optionIndex) => (
      <button
        key={option}
        type="button"
        onClick={() => void replyInThread(box.annotation, option)}
        className="flex items-center gap-2 min-h-7 px-2 py-1 rounded bg-[#141414] text-left leading-4 text-[#ddd] hover:text-white hover:bg-[#1a1426]"
        style={{ border: "1px solid #222" }}
      >
        <span className="shrink-0 text-[#cdb8ff]">{optionIndex + 1}</span>
        <span className="min-w-0">{option}</span>
      </button>
    ))}
    <button
      type="button"
      onClick={() => {
        signalThreadModalAnnotationId.value = box.id;
      }}
      className="h-7 rounded bg-[#8e61e3] text-white hover:opacity-90"
    >
      {readQuestionOptions(box.annotation).length ? "Otra respuesta" : "Responder"}
    </button>
  </div>
);

const WorkingMeta = ({ box }: { box: OverlayBox }) => {
  const placement = placeCard(box, WORKING_OVERLAY_META_WIDTH_PX, WORKING_OVERLAY_META_HEIGHT_PX);
  if (box.pendingQuestion) return <QuestionMeta box={box} placement={placement} />;
  return (
    <div
      className="fixed flex flex-col gap-1 box-border px-2.5 py-2 rounded-lg bg-[#0a0a0a] text-white font-mono text-[11px] pointer-events-none"
      style={{
        left: `${placement.left}px`,
        top: `${placement.top}px`,
        width: `${placement.width}px`,
        zIndex: WORKING_OVERLAY_Z_INDEX + 1,
        border: "1px solid #222",
        boxShadow: "0 12px 28px rgba(0, 0, 0, 0.4)",
      }}
    >
      <div className="flex items-center gap-2 text-[11.5px] text-[#cdb8ff]">
        <span className="lens-working-ping w-1.5 h-1.5 rounded-full bg-[#8e61e3]" />
        Trabajando
        <span className="lens-working-ellipsis inline-block overflow-hidden align-bottom">…</span>
        <span className="ml-auto text-[10.5px] text-[#666]">
          {box.agentName} · {formatElapsed(box.startedAt)}
        </span>
      </div>
      {box.comment && (
        <div className="line-clamp-2 text-[11px] leading-4 text-[#bbb]">“{box.comment}”</div>
      )}
      <ActivityTicker activities={box.activities} />
    </div>
  );
};

const CenterChip = ({ box }: { box: OverlayBox }) => {
  if (box.height < WORKING_OVERLAY_CHIP_MIN_HEIGHT_PX || box.width < WORKING_OVERLAY_CHIP_MIN_WIDTH_PX) {
    return null;
  }
  return (
    <div
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 h-6 px-2 rounded bg-[#0a0a0a] font-mono text-[11px] text-[#cdb8ff] whitespace-nowrap"
      style={{ border: "1px solid #222", boxShadow: "0 6px 18px rgba(0, 0, 0, 0.3)" }}
    >
      {box.kind === "working" && box.pendingQuestion ? (
        <>
          <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
          esperando tu respuesta
        </>
      ) : box.kind === "working" ? (
        <>
          <span className="lens-working-spin w-3 h-3 rounded-full box-border" />
          {box.agentName} · {formatElapsed(box.startedAt)}
        </>
      ) : (
        <>
          <span className="w-1.5 h-1.5 rounded-full bg-[#666]" />
          En cola #{box.queuePosition}
        </>
      )}
    </div>
  );
};

const CornerPill = ({ box }: { box: OverlayBox }) => (
  <div
    className={cn(
      "absolute -top-2.5 -right-2 flex items-center gap-1 h-5 px-1.5 rounded bg-[#0a0a0a] font-mono text-[10.5px] whitespace-nowrap",
      box.kind === "queued" ? "text-[#999]" : "text-[#7ee2b8]",
    )}
    style={{
      border: `1px solid ${box.kind === "queued" ? "#333" : "rgba(126, 226, 184, 0.45)"}`,
    }}
  >
    {box.kind === "queued" ? `En cola #${box.queuePosition}` : box.kind === "mockup" ? "✓ Mockup listo" : "✓ Listo"}
  </div>
);

const MockupReadyCard = ({ box, dockedPlacement }: { box: OverlayBox; dockedPlacement?: CardPlacement }) => {
  const placement =
    dockedPlacement ?? placeCard(box, MOCKUP_READY_CARD_WIDTH_PX, MOCKUP_READY_CARD_HEIGHT_PX);
  const isPreviewAvailable = useSignal(false);
  const isSendingToCode = useSignal(false);
  const isVariationOpen = useSignal(false);
  const variationFeedback = useSignal("");
  const isSendingVariation = useSignal(false);

  const readMockupDestination = () =>
    box.annotation.attributes?.destino === LOCAL_MOCKUP_DESTINATION
      ? LOCAL_MOCKUP_DESTINATION
      : (box.annotation.attributes?.tomadoPor ?? box.annotation.attributes?.destino ?? readSavedDestination());

  const sendVariation = (mode: MockupMode, feedback: string) => {
    if (isSendingVariation.value) return;
    isSendingVariation.value = true;
    requestMockupIteration(box.annotation, feedback, mode, readMockupDestination()).then(
      () => dismissMockup(box.id),
      () => {
        isSendingVariation.value = false;
      },
    );
  };

  const isChoosingVariant = useSignal(false);
  const hasVariants = box.annotation.attributes?.modoMockup === "variantes";

  const sendToCode = (variantChoice = "") => {
    if (hasVariants && !variantChoice) {
      isChoosingVariant.value = !isChoosingVariant.value;
      return;
    }
    if (isSendingToCode.value) return;
    isSendingToCode.value = true;
    const destination =
      box.annotation.attributes?.tomadoPor ?? box.annotation.attributes?.destino ?? readSavedDestination();
    requestMockupImplementation(box.annotation, variantChoice, destination).then(
      () => dismissMockup(box.id),
      () => {
        isSendingToCode.value = false;
      },
    );
  };

  useEffect(() => {
    if (!box.mockupUrl.includes(LENS_MOCKUP_PATH)) return;
    fetch(box.mockupUrl).then(
      (response) => {
        isPreviewAvailable.value = response.ok;
      },
      () => {
        isPreviewAvailable.value = false;
      },
    );
  }, [box.mockupUrl]);

  const previewWidth = placement.width - 16;
  const previewScale = previewWidth / MOCKUP_PREVIEW_SOURCE_WIDTH_PX;
  return (
    <div
      className="fixed flex flex-col gap-2 box-border p-2 rounded-lg bg-[#0a0a0a] text-white font-mono text-[11px] pointer-events-auto"
      style={{
        left: `${placement.left}px`,
        top: `${placement.top}px`,
        width: `${placement.width}px`,
        zIndex: WORKING_OVERLAY_Z_INDEX + 1,
        border: "1px solid #222",
        boxShadow: "0 12px 28px rgba(0, 0, 0, 0.4)",
      }}
    >
      <div className="flex items-center gap-2 px-0.5 text-[11.5px] text-[#7ee2b8]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#3ecf8e]" />
        Mockup listo
        <span className="ml-auto text-[10.5px] text-[#666]">{box.agentName}</span>
      </div>
      {isPreviewAvailable.value && (
        <a
          href={box.mockupUrl}
          target="_blank"
          rel="noopener"
          className="relative block overflow-hidden rounded bg-white"
          style={{ height: `${Math.round(MOCKUP_PREVIEW_SOURCE_HEIGHT_PX * previewScale)}px` }}
        >
          <iframe
            src={box.mockupUrl}
            title="Vista previa del mockup"
            tabIndex={-1}
            className="absolute top-0 left-0 border-0 pointer-events-none origin-top-left"
            style={{
              width: `${MOCKUP_PREVIEW_SOURCE_WIDTH_PX}px`,
              height: `${MOCKUP_PREVIEW_SOURCE_HEIGHT_PX}px`,
              transform: `scale(${previewScale})`,
            }}
          />
        </a>
      )}
      <div className="flex items-center gap-1.5">
        <a
          href={box.mockupUrl}
          target="_blank"
          rel="noopener"
          className="flex items-center justify-center h-7 px-2.5 rounded bg-[#141414] text-[#ccc] no-underline hover:text-white hover:bg-[#1e1e1e]"
          style={{ border: "1px solid #222" }}
        >
          Abrir
        </a>
        <button
          type="button"
          aria-expanded={isVariationOpen.value}
          onClick={() => {
            isVariationOpen.value = !isVariationOpen.value;
          }}
          className={cn(
            "flex items-center justify-center h-7 px-2.5 rounded",
            isVariationOpen.value ? "bg-[#1a1426] text-[#cdb8ff]" : "bg-[#141414] text-[#ccc] hover:text-white hover:bg-[#1e1e1e]",
          )}
          style={{ border: `1px solid ${isVariationOpen.value ? "#3a2a5c" : "#222"}` }}
        >
          Variar
        </button>
        <button
          type="button"
          disabled={isSendingToCode.value}
          onClick={() => sendToCode()}
          className="flex flex-1 items-center justify-center h-7 rounded bg-[#8e61e3] text-white hover:opacity-90 disabled:opacity-50"
        >
          {isSendingToCode.value ? "Enviando…" : "Pasar al código"}
        </button>
        <button
          type="button"
          onClick={() => dismissMockup(box.id)}
          className="h-7 px-2 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
        >
          Ocultar
        </button>
      </div>
      {isChoosingVariant.value && (
        <div className="flex flex-col gap-1.5 pt-2" style={{ borderTop: "1px solid #1a1a1a" }}>
          <span className="text-[10.5px] text-[#888]">¿Cuál variante paso al código?</span>
          <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
            {MOCKUP_VARIANT_CHOICES.map((variantChoice) => (
              <button
                key={variantChoice}
                type="button"
                disabled={isSendingToCode.value}
                onClick={() => sendToCode(variantChoice)}
                className="h-7 rounded bg-[#1a1426] text-[#cdb8ff] hover:bg-[#221a33] disabled:opacity-50"
                style={{ border: "1px solid #3a2a5c" }}
              >
                {variantChoice}
              </button>
            ))}
          </div>
        </div>
      )}
      {isVariationOpen.value && (
        <div className="flex flex-col gap-1.5 pt-2" style={{ borderTop: "1px solid #1a1a1a" }}>
          <div className="flex flex-wrap gap-1">
            {MOCKUP_VARIATION_PRESETS.map((variationPreset) => (
              <button
                key={variationPreset.label}
                type="button"
                disabled={isSendingVariation.value}
                onClick={() => sendVariation(variationPreset.mode, variationPreset.feedback)}
                className="h-6 px-2 rounded bg-[#141414] text-[10.5px] text-[#ccc] hover:text-white hover:bg-[#1e1e1e] disabled:opacity-50"
                style={{ border: "1px solid #222" }}
              >
                {variationPreset.label}
              </button>
            ))}
          </div>
          <textarea
            value={variationFeedback.value}
            onInput={(event) => {
              variationFeedback.value = event.currentTarget.value;
            }}
            rows={2}
            placeholder="Qué cambio: más compacto, el botón a la derecha, sin la barra…"
            className="box-border w-full p-2 rounded bg-[#141414] text-[11px] leading-4 text-white resize-none outline-none focus:border-[#8e61e3]"
            style={{ border: "1px solid #222" }}
          />
          <button
            type="button"
            disabled={isSendingVariation.value || !variationFeedback.value.trim()}
            onClick={() => sendVariation("rediseno", variationFeedback.value)}
            className="h-7 rounded bg-[#8e61e3] text-white hover:opacity-90 disabled:opacity-50"
          >
            {isSendingVariation.value ? "Enviando…" : "Pedir nueva versión"}
          </button>
        </div>
      )}
    </div>
  );
};

const OverlayFrame = ({ box }: { box: OverlayBox }) => {
  const isLarge =
    box.width * box.height > window.innerWidth * window.innerHeight * WORKING_OVERLAY_LARGE_AREA_RATIO;
  const hasChip =
    box.height >= WORKING_OVERLAY_CHIP_MIN_HEIGHT_PX && box.width >= WORKING_OVERLAY_CHIP_MIN_WIDTH_PX;
  return (
    <div
      aria-hidden="true"
      className={cn(
        "lens-working-overlay fixed pointer-events-none rounded-lg",
        box.pendingQuestion ? "is-waiting" : `is-${box.kind}`,
        isLarge && "is-large",
      )}
      style={{
        left: `${box.left}px`,
        top: `${box.top}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
        zIndex: WORKING_OVERLAY_Z_INDEX,
      }}
    >
      {(box.kind === "working" || box.kind === "queued") && !isLarge && !box.pendingQuestion && (
        <div className="absolute inset-0 overflow-hidden rounded-lg">
          <div className="lens-working-dots absolute inset-0" />
          {box.kind === "working" && (
            <>
              <div className="lens-working-dots-lit absolute inset-0" />
              <div className="lens-working-glow absolute" />
              <div className="lens-working-scan absolute inset-y-0 left-0" />
            </>
          )}
        </div>
      )}
      {(box.kind === "working" || box.kind === "queued") && <CenterChip box={box} />}
      {(box.kind === "done" || box.kind === "mockup" || (box.kind === "queued" && !hasChip)) && (
        <CornerPill box={box} />
      )}
    </div>
  );
};

const toDockedBox = (annotation: AgentationAnnotation): OverlayBox => ({
  id: annotation.id,
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  kind: "mockup",
  queuePosition: 0,
  agentName: annotation.attributes?.tomadoPor ?? annotation.attributes?.destino ?? "Claude",
  comment: annotation.comment ?? "",
  activities: [],
  startedAt: Date.now(),
  mockupUrl: annotation.attributes?.enlaceMockup ?? "",
  pendingQuestion: "",
  annotation,
});

const readDockedPlacement = (dockIndex: number): CardPlacement => ({
  left: window.innerWidth - MOCKUP_READY_CARD_WIDTH_PX - WORKING_OVERLAY_GAP_PX * 2,
  top: WORKING_OVERLAY_GAP_PX * 2 + dockIndex * (MOCKUP_READY_CARD_HEIGHT_PX + WORKING_OVERLAY_GAP_PX),
  width: MOCKUP_READY_CARD_WIDTH_PX,
});

export const WorkingElementOverlays = () => {
  const overlayBoxes = useSignal<Array<OverlayBox>>([]);
  const clockTick = useSignal(0);

  useEffect(() => {
    let frameId = 0;
    const track = () => {
      const nextBoxes = readOverlayBoxes(signalAgentationStatusAnnotations.peek());
      if (!isSameBoxes(overlayBoxes.peek(), nextBoxes)) overlayBoxes.value = nextBoxes;
      frameId = requestFrame(track);
    };
    frameId = requestFrame(track);
    const stopRecentMockups = startRecentMockupsPolling();
    const intervalId = setInterval(() => {
      clockTick.value = clockTick.peek() + 1;
    }, 1000);
    return () => {
      cancelFrame(frameId);
      clearInterval(intervalId);
      stopRecentMockups();
    };
  }, []);

  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  // Reading the tick keeps the elapsed timers moving.
  void clockTick.value;
  const shownIds = new Set(overlayBoxes.value.map((box) => box.id));
  const dockedMockups = signalRecentMockups.value
    .filter(
      (annotation) =>
        !shownIds.has(annotation.id) && !signalDismissedMockups.value.includes(annotation.id),
    )
    .slice(0, MOCKUP_DOCK_MAX_CARDS);
  if (
    !shadowRoot ||
    (!overlayBoxes.value.length && !dockedMockups.length) ||
    signalScreenRecording.value.status === "recording"
  ) {
    return null;
  }
  return createPortal(
    <>
      {overlayBoxes.value.map((box) => (
        <div key={box.id}>
          <OverlayFrame box={box} />
          {box.kind === "working" && <WorkingMeta box={box} />}
          {box.kind === "mockup" && <MockupReadyCard box={box} />}
        </div>
      ))}
      {dockedMockups.map((annotation, dockIndex) => (
        <MockupReadyCard
          key={annotation.id}
          box={toDockedBox(annotation)}
          dockedPlacement={readDockedPlacement(dockIndex)}
        />
      ))}
    </>,
    shadowRoot,
  );
};

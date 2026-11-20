import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import {
  MOCKUP_PREVIEW_SOURCE_HEIGHT_PX,
  MOCKUP_PREVIEW_SOURCE_WIDTH_PX,
  MOCKUP_READY_CARD_HEIGHT_PX,
  MOCKUP_READY_CARD_WIDTH_PX,
  MOCKUP_DOCK_MAX_CARDS,
  MOCKUP_READY_VISIBLE_MS,
  REACT_SCAN_ROOT_ID,
  WORKING_OVERLAY_GAP_PX,
  WORKING_OVERLAY_SMALL_HEIGHT_PX,
  WORKING_OVERLAY_Z_INDEX,
  WORKSPACES_UI_URL,
} from "~web/constants";
import { signalScreenRecording } from "~web/utils/screen-recording";
import {
  type AgentationAnnotation,
  isCompletedAnnotation,
  readQuestionOptions,
  replyInThread,
} from "~web/utils/agentation-server";
import { signalAgentationStatusAnnotations } from "~web/utils/agentation-status";
import {
  getWorkState,
  isRecentlyCompleted,
  readUpdatedTime,
} from "~web/utils/agentation-work-state";
import { signalThreadModalAnnotationId } from "~web/state";
import { findAnnotatedElement } from "~web/utils/find-annotated-element";
import { readPendingQuestion } from "~web/utils/read-pending-question";
import {
  dismissMockup,
  signalDismissedMockups,
  signalRecentMockups,
  startRecentMockupsPolling,
} from "~web/utils/recent-mockups";
import { signalIsCompanionIslandActive } from "~web/utils/companion-settings";
import { cn } from "~web/utils/helpers";
import {
  LOCAL_MOCKUP_DESTINATION,
  MOCKUP_VARIANT_CHOICES,
  MOCKUP_VARIATION_PRESETS,
  type MockupMode,
} from "~web/utils/mockup-modes";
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
  activities: Array<ActivityStep>;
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
  // Lines added and removed, for edits (the presence hook counts them).
  mas?: number;
  menos?: number;
}

interface ActivityStep {
  texto: string;
  mas?: number;
  menos?: number;
}

const MAX_ACTIVITIES = 4;
const SECONDS_PER_MINUTE = 60;
const LENS_MOCKUP_PATH = "/__react-scan/mockups/";

const readActivityLog = (annotation: AgentationAnnotation): Array<ActivityEntry> => {
  try {
    const activityLog: unknown = JSON.parse(annotation.attributes?.actividadLog ?? "[]");
    return Array.isArray(activityLog) ? activityLog : [];
  } catch {
    return [];
  }
};

const readActivities = (annotation: AgentationAnnotation, activityLog: Array<ActivityEntry>) => {
  const activities: Array<ActivityStep> = activityLog
    .filter((entry) => Boolean(entry.texto))
    .map((entry) => ({ texto: entry.texto ?? "", mas: entry.mas, menos: entry.menos }))
    .slice(-MAX_ACTIVITIES);
  const currentActivity = annotation.attributes?.actividad;
  if (currentActivity && activities[activities.length - 1]?.texto !== currentActivity) {
    activities.push({ texto: currentActivity });
  }
  return activities.slice(-MAX_ACTIVITIES);
};

const stepKey = (step: ActivityStep) => `${step.texto}|${step.mas ?? ""}|${step.menos ?? ""}`;

// "Editando ui/chip-group.tsx" → verb, folder and file, so the file is what reads; done steps go to the past tense.
const PAST_TENSE: Record<string, string> = {
  Editando: "Editó",
  Leyendo: "Leyó",
  Ejecutando: "Ejecutó",
  Buscando: "Buscó",
  Usando: "Usó",
  Delegando: "Delegó",
  Publicando: "Publicó",
};

const splitStep = (text: string) => {
  const match = text.match(/^(\S+?):?\s+(.*)$/);
  if (!match) return { verb: text, folder: "", file: "", rest: "" };
  const [, verb, target] = match;
  const isPath = /^[\w.@~-]+(\/[\w.@~-]+)*\.\w+$/.test(target);
  if (!isPath) return { verb, folder: "", file: "", rest: target };
  const slash = target.lastIndexOf("/");
  return { verb, folder: slash === -1 ? "" : target.slice(0, slash + 1), file: target.slice(slash + 1), rest: "" };
};

const ActivityRow = ({ step, isNow }: { step: ActivityStep; isNow: boolean }) => {
  const { verb, folder, file, rest } = splitStep(step.texto);
  const hasLines = Boolean(step.mas || step.menos);
  return (
    <li className={isNow ? "is-now" : undefined}>
      {isNow ? <span className="lens-wk-spin is-small" /> : <CheckIcon />}
      <span className="lens-wk-verb">{isNow ? verb : (PAST_TENSE[verb] ?? verb)}</span>
      {file ? (
        <span className="lens-wk-file">
          <span className="lens-wk-path">{folder}</span>
          {file}
        </span>
      ) : (
        <span className="lens-wk-rest">{rest}</span>
      )}
      {hasLines && (
        <span className="lens-wk-lines">
          {step.mas ? <span className="is-add">+{step.mas}</span> : null}
          {step.menos ? <span className="is-del">−{step.menos}</span> : null}
        </span>
      )}
      {isNow && !hasLines && <span className="lens-wk-now-dot" />}
    </li>
  );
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
      box.activities.map(stepKey).join("\n") === second[boxIndex].activities.map(stepKey).join("\n") &&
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
  const fitsRight = box.left + box.width + WORKING_OVERLAY_GAP_PX + cardWidth < viewportWidth;
  if (isSmall && fitsRight) {
    return {
      left: box.left + box.width + WORKING_OVERLAY_GAP_PX,
      top: Math.max(WORKING_OVERLAY_GAP_PX, box.top + box.height / 2 - cardHeight / 2),
      width: cardWidth,
    };
  }
  const width = Math.max(cardWidth, Math.min(box.width, cardWidth + 80));
  const left = Math.min(
    Math.max(WORKING_OVERLAY_GAP_PX, box.left),
    viewportWidth - width - WORKING_OVERLAY_GAP_PX,
  );
  const below = box.top + box.height + WORKING_OVERLAY_GAP_PX;
  const top =
    below + cardHeight < viewportHeight
      ? below
      : Math.max(WORKING_OVERLAY_GAP_PX, box.top - cardHeight - WORKING_OVERLAY_GAP_PX);
  return { left, top, width };
};

// «Variante 2 · Contorno con chip pegado»: the element keeps only an outline, a chip glued to its top border says
// who has it and what it is doing, and a tray under the element holds the comment and the latest activities.
const CHIP_OFFSET_PX = 12;
const CHIP_INSET_PX = 8;
const CHIP_MAX_WIDTH_PX = 320;
const TRAY_MIN_WIDTH_PX = 260;
const TRAY_MAX_WIDTH_PX = 380;
const TRAY_WORKING_HEIGHT_PX = 152;
const TRAY_QUESTION_HEIGHT_PX = 150;
const FACE_PX = 16;
const CLASSIC_AVATAR_COUNT = 4;

// Above the element the tray hangs from its bottom edge, so a shorter tray still sits right over the chip.
type TrayPlacement = CardPlacement & { edge: "below" | "above" | "free"; bottom?: number };

const readFaceUrl = (agentName: string) => {
  const agentNumber = Number(agentName.match(/agente\s*(\d+)/i)?.[1] ?? 1);
  return `${WORKSPACES_UI_URL}/team/office/av-a${((agentNumber - 1) % CLASSIC_AVATAR_COUNT) + 1}.png`;
};

const AgentFace = ({ agentName }: { agentName: string }) => (
  <span
    className="lens-wk-face"
    style={{
      backgroundImage: `url('${readFaceUrl(agentName)}')`,
      backgroundSize: `${FACE_PX * 2}px ${FACE_PX * 2}px`,
      backgroundPosition: `-${FACE_PX / 2}px -${Math.round(FACE_PX / 9)}px`,
    }}
  />
);

const CheckIcon = () => (
  <svg className="lens-wk-ico" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

const readElapsedStart = (box: OverlayBox) =>
  box.kind === "done" ? Date.now() - (readUpdatedTime(box.annotation) - box.startedAt) : box.startedAt;

const placeChip = (box: OverlayBox) => ({
  left: Math.min(
    Math.max(WORKING_OVERLAY_GAP_PX / 2, box.left + CHIP_INSET_PX),
    Math.max(WORKING_OVERLAY_GAP_PX / 2, window.innerWidth - CHIP_MAX_WIDTH_PX),
  ),
  top: Math.max(4, box.top - CHIP_OFFSET_PX),
});

const placeTray = (box: OverlayBox, trayHeight: number): TrayPlacement => {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const width = Math.min(TRAY_MAX_WIDTH_PX, Math.max(TRAY_MIN_WIDTH_PX, box.width));
  const left = Math.min(
    Math.max(WORKING_OVERLAY_GAP_PX, box.left),
    viewportWidth - width - WORKING_OVERLAY_GAP_PX,
  );
  const below = box.top + box.height;
  if (below + trayHeight < viewportHeight) return { left, top: below, width, edge: "below" };
  const above = box.top - CHIP_OFFSET_PX - trayHeight;
  if (above > WORKING_OVERLAY_GAP_PX) {
    return { left, top: above, width, edge: "above", bottom: viewportHeight - box.top + CHIP_OFFSET_PX + 4 };
  }
  return {
    left,
    top: Math.max(WORKING_OVERLAY_GAP_PX, viewportHeight - trayHeight - WORKING_OVERLAY_GAP_PX),
    width,
    edge: "free",
  };
};

const readTrayHeight = (box: OverlayBox) =>
  box.pendingQuestion ? TRAY_QUESTION_HEIGHT_PX : TRAY_WORKING_HEIGHT_PX;

const hasTray = (box: OverlayBox) => box.kind === "working";

// The pointer is over the element, its chip or its open tray.
const isPointerOverBox = (box: OverlayBox, pointerX: number, pointerY: number) => {
  const tray = placeTray(box, readTrayHeight(box));
  const isOverElement =
    pointerX >= box.left &&
    pointerX <= box.left + box.width &&
    pointerY >= box.top - CHIP_OFFSET_PX &&
    pointerY <= box.top + box.height;
  const isOverTray =
    pointerX >= tray.left &&
    pointerX <= tray.left + tray.width &&
    pointerY >= tray.top &&
    pointerY <= tray.top + readTrayHeight(box);
  return isOverElement || isOverTray;
};

const StatusChip = ({
  box,
  isOpen,
  onToggle,
}: {
  box: OverlayBox;
  isOpen: boolean;
  onToggle: () => void;
}) => {
  const placement = placeChip(box);
  const state = box.pendingQuestion ? "is-waiting" : `is-${box.kind}`;
  const style = {
    left: `${placement.left}px`,
    top: `${placement.top}px`,
    maxWidth: `${CHIP_MAX_WIDTH_PX}px`,
    zIndex: WORKING_OVERLAY_Z_INDEX + 2,
  };
  if (box.kind === "queued") {
    return (
      <div className={cn("lens-wk-chip", state)} style={style}>
        {box.annotation.element && <span className="lens-wk-el">{box.annotation.element}</span>}
        {box.annotation.element && <span className="lens-wk-mut">·</span>}
        <span className="lens-wk-dim">
          En cola #{box.queuePosition} de {box.agentName}
        </span>
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-expanded={hasTray(box) ? isOpen : undefined}
      onClick={hasTray(box) ? onToggle : undefined}
      className={cn("lens-wk-chip", state, hasTray(box) && "is-interactive")}
      style={style}
    >
      <AgentFace agentName={box.agentName} />
      <span className="lens-wk-who">{box.agentName}</span>
      {box.kind === "working" && box.pendingQuestion ? (
        <>
          <span className="lens-wk-ping" />
          <span className="lens-wk-tone">Te preguntó algo</span>
        </>
      ) : box.kind === "working" ? (
        <>
          <span className="lens-wk-spin" />
          <span className={box.activities.length ? "lens-wk-tone" : "lens-wk-dim"}>
            {box.activities.length ? "Trabajando" : "pensando"}
          </span>
          <span className="lens-wk-mut lens-wk-time">{formatElapsed(box.startedAt)}</span>
        </>
      ) : (
        <>
          <span className="lens-wk-tone lens-wk-done">
            <CheckIcon />
            {box.kind === "mockup" ? "Mockup listo" : "Listo"}
          </span>
          {box.kind === "done" && (
            <span className="lens-wk-mut lens-wk-time">{formatElapsed(readElapsedStart(box))}</span>
          )}
        </>
      )}
    </button>
  );
};

const trayStyle = (placement: TrayPlacement) => ({
  left: `${placement.left}px`,
  ...(placement.bottom === undefined
    ? { top: `${placement.top}px` }
    : { bottom: `${placement.bottom}px` }),
  width: `${placement.width}px`,
  zIndex: WORKING_OVERLAY_Z_INDEX + 1,
});

const QuestionTray = ({ box }: { box: OverlayBox }) => {
  const placement = placeTray(box, TRAY_QUESTION_HEIGHT_PX);
  const questionOptions = readQuestionOptions(box.annotation);
  return (
    <div className={cn("lens-wk-tray is-waiting", `is-${placement.edge}`)} style={trayStyle(placement)}>
      <div className="lens-wk-q is-question">{box.pendingQuestion}</div>
      {questionOptions.length > 0 && (
        <div className="lens-wk-opts">
          {questionOptions.map((option, optionIndex) => (
            <button
              key={option}
              type="button"
              onClick={() => void replyInThread(box.annotation, option)}
              className="lens-wk-opt"
            >
              <b>{optionIndex + 1}</b>
              <span>{option}</span>
            </button>
          ))}
        </div>
      )}
      <div className="lens-wk-row">
        <button
          type="button"
          onClick={() => {
            signalThreadModalAnnotationId.value = box.id;
          }}
          className={cn("lens-wk-btn", questionOptions.length ? "is-ghost" : "is-pri")}
        >
          {questionOptions.length ? "Otra respuesta" : "Responder"}
        </button>
      </div>
    </div>
  );
};

const WorkTray = ({ box }: { box: OverlayBox }) => {
  const placement = placeTray(box, TRAY_WORKING_HEIGHT_PX);
  return (
    <div
      className={cn("lens-wk-tray is-working", `is-${placement.edge}`)}
      style={{ ...trayStyle(placement), pointerEvents: "none" }}
    >
      {box.comment ? (
        <div className="lens-wk-q">“{box.comment}”</div>
      ) : (
        <div className="lens-wk-q is-empty">Sin comentario</div>
      )}
      <ul className="lens-wk-log">
        {box.activities.length ? (
          box.activities.map((step, stepIndex) => (
            <ActivityRow key={`${stepIndex}-${step.texto}`} step={step} isNow={stepIndex === box.activities.length - 1} />
          ))
        ) : (
          <li className="is-now">
            <span className="lens-wk-spin is-small" />
            <span>pensando</span>
          </li>
        )}
      </ul>
    </div>
  );
};

const MockupReadyCard = ({
  box,
  dockedPlacement,
}: {
  box: OverlayBox;
  dockedPlacement?: CardPlacement;
}) => {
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
      : (box.annotation.attributes?.tomadoPor ??
        box.annotation.attributes?.destino ??
        readSavedDestination());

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
      box.annotation.attributes?.tomadoPor ??
      box.annotation.attributes?.destino ??
      readSavedDestination();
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
            isVariationOpen.value
              ? "bg-[#1a1426] text-[#cdb8ff]"
              : "bg-[#141414] text-[#ccc] hover:text-white hover:bg-[#1e1e1e]",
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

const OverlayFrame = ({ box }: { box: OverlayBox }) => (
  <div
    aria-hidden="true"
    className={cn(
      "lens-working-overlay fixed pointer-events-none",
      box.pendingQuestion ? "is-waiting" : `is-${box.kind}`,
    )}
    style={{
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      zIndex: WORKING_OVERLAY_Z_INDEX,
    }}
  />
);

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
  top:
    WORKING_OVERLAY_GAP_PX * 2 + dockIndex * (MOCKUP_READY_CARD_HEIGHT_PX + WORKING_OVERLAY_GAP_PX),
  width: MOCKUP_READY_CARD_WIDTH_PX,
});

export const WorkingElementOverlays = () => {
  const overlayBoxes = useSignal<Array<OverlayBox>>([]);
  const clockTick = useSignal(0);
  const hoveredId = useSignal<string | null>(null);
  const pinnedIds = useSignal<Array<string>>([]);

  useEffect(() => {
    const trackPointer = (event: PointerEvent) => {
      const hoveredBox = overlayBoxes
        .peek()
        .find((box) => hasTray(box) && isPointerOverBox(box, event.clientX, event.clientY));
      const nextHoveredId = hoveredBox?.id ?? null;
      if (hoveredId.peek() !== nextHoveredId) hoveredId.value = nextHoveredId;
    };
    window.addEventListener("pointermove", trackPointer, { capture: true, passive: true });
    return () => window.removeEventListener("pointermove", trackPointer, { capture: true });
  }, []);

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
  // The companion island shows ready mockups itself; the floating cards are for when it is off.
  const isIslandShowingMockups = signalIsCompanionIslandActive.value;
  const dockedMockups = (isIslandShowingMockups ? [] : signalRecentMockups.value)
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
          <StatusChip
            box={box}
            isOpen={hoveredId.value === box.id || pinnedIds.value.includes(box.id)}
            onToggle={() => {
              pinnedIds.value = pinnedIds.value.includes(box.id)
                ? pinnedIds.value.filter((pinnedId) => pinnedId !== box.id)
                : [...pinnedIds.value, box.id];
            }}
          />
          {box.kind === "working" && box.pendingQuestion && <QuestionTray box={box} />}
          {box.kind === "working" &&
            !box.pendingQuestion &&
            (hoveredId.value === box.id || pinnedIds.value.includes(box.id)) && (
              <WorkTray box={box} />
            )}
          {box.kind === "mockup" && !isIslandShowingMockups && <MockupReadyCard box={box} />}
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

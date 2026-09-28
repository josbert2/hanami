import { useComputed, useSignal } from "@preact/signals";
import { Icon } from "~web/components/icon";
import {
  COPY_FEEDBACK_DURATION_MS,
  REQUIREMENT_CLARITY_FAIR_RATIO,
  REQUIREMENT_CLARITY_GOOD_RATIO,
  REQUIREMENT_CLARITY_MAX_SCORE,
  REQUIREMENT_DETAIL_MAX_HEIGHT_PX,
  REQUIREMENT_MODE_STORAGE_KEY,
} from "~web/constants";
import {
  type AgentationAnnotation,
  updateAnnotationAttributes,
  updateAnnotationComment,
} from "~web/utils/agentation-server";
import { ORIGINAL_COMMENT_ATTRIBUTE } from "~web/utils/enrich-annotation";
import { formatAnnotationDetail } from "~web/utils/format-annotation-detail";
import { cn, readLocalStorage, saveLocalStorage } from "~web/utils/helpers";
import {
  DEFAULT_REQUIREMENT_MODE,
  getRequirementMode,
  REQUIREMENT_MODES,
  type RequirementMode,
} from "~web/utils/requirement-modes";
import {
  type ImprovedRequirement,
  requestImprovedRequirement,
} from "~web/utils/request-improved-requirement";

interface RequirementAssistantPanelProps {
  annotation: AgentationAnnotation;
  onAccepted: (comment: string) => void;
}

const getClarityColor = (clarityScore: number) => {
  const clarityRatio = clarityScore / REQUIREMENT_CLARITY_MAX_SCORE;
  if (clarityRatio >= REQUIREMENT_CLARITY_GOOD_RATIO) return "#7ee2b8";
  if (clarityRatio >= REQUIREMENT_CLARITY_FAIR_RATIO) return "#f5b544";
  return "#f87171";
};

const buildAcceptedComment = (
  originalComment: string,
  draftComment: string,
  appendsToComment: boolean,
) => (appendsToComment ? `${originalComment}\n\n${draftComment}` : draftComment);

export const RequirementAssistantPanel = (props: RequirementAssistantPanelProps) => {
  const mode = useSignal<RequirementMode>(
    readLocalStorage<RequirementMode>(REQUIREMENT_MODE_STORAGE_KEY) ?? DEFAULT_REQUIREMENT_MODE,
  );
  const isLoading = useSignal(false);
  const result = useSignal<ImprovedRequirement | null>(null);
  const resultMode = useSignal<RequirementMode>(mode.value);
  const draftComment = useSignal("");
  const isDetailOpen = useSignal(false);
  const message = useSignal<string | null>(null);
  const errorMessage = useSignal<string | null>(null);

  const modeOption = useComputed(() => getRequirementMode(mode.value));
  const resultModeOption = useComputed(() => getRequirementMode(resultMode.value));
  const fullDetail = useComputed(() =>
    formatAnnotationDetail(
      props.annotation,
      buildAcceptedComment(
        props.annotation.comment ?? "",
        draftComment.value.trim(),
        resultModeOption.value.appendsToComment,
      ),
    ),
  );

  const showMessage = (text: string) => {
    message.value = text;
    window.setTimeout(() => {
      message.value = null;
    }, COPY_FEEDBACK_DURATION_MS * 2);
  };

  const chooseMode = (nextMode: RequirementMode) => {
    mode.value = nextMode;
    saveLocalStorage(REQUIREMENT_MODE_STORAGE_KEY, nextMode);
  };

  const requestImprovement = () => {
    if (isLoading.value) return;
    const requestedMode = mode.value;
    isLoading.value = true;
    errorMessage.value = null;
    requestImprovedRequirement(props.annotation, requestedMode)
      .then(
        (improvedRequirement) => {
          result.value = improvedRequirement;
          resultMode.value = requestedMode;
          draftComment.value = improvedRequirement.improvedComment ?? "";
        },
        () => {
          errorMessage.value = "El asistente no está disponible en este servidor de desarrollo";
        },
      )
      .finally(() => {
        isLoading.value = false;
      });
  };

  const discard = () => {
    result.value = null;
    draftComment.value = "";
    isDetailOpen.value = false;
  };

  const accept = () => {
    const trimmedDraft = draftComment.value.trim();
    if (!trimmedDraft) return;
    const originalComment = props.annotation.comment ?? "";
    const acceptedComment = buildAcceptedComment(
      originalComment,
      trimmedDraft,
      resultModeOption.value.appendsToComment,
    );
    updateAnnotationComment(props.annotation, acceptedComment)
      .then(() =>
        props.annotation.attributes?.[ORIGINAL_COMMENT_ATTRIBUTE]
          ? undefined
          : updateAnnotationAttributes(props.annotation, {
              [ORIGINAL_COMMENT_ATTRIBUTE]: originalComment,
            }),
      )
      .then(
        () => {
          props.onAccepted(acceptedComment);
          discard();
        },
        () => {
          errorMessage.value = "No se pudo guardar en Agentation";
        },
      );
  };

  const copyDetail = () =>
    navigator.clipboard.writeText(fullDetail.value).then(
      () => showMessage("Detalle copiado"),
      () => showMessage("No se pudo copiar"),
    );

  return (
    <div
      className="flex flex-col gap-2 p-2 rounded bg-[#141414]"
      style={{ border: "1px solid #3a2a5c" }}
    >
      <div className="flex items-center gap-1.5 text-[11px] text-[#cdb8ff]">
        <Icon name="icon-wand" size={12} />
        Mejorar requerimiento
      </div>

      <div role="group" aria-label="Modo" className="grid grid-cols-5 gap-1">
        {REQUIREMENT_MODES.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === mode.value}
            disabled={isLoading.value}
            onClick={() => chooseMode(option.value)}
            className={cn(
              "h-7 px-0.5 rounded text-[11px] transition-colors disabled:cursor-default",
              option.value === mode.value
                ? "bg-[#8e61e3] text-white"
                : "bg-[#0d0d0d] text-[#bbb] hover:text-white hover:bg-[#1a1a1a]",
            )}
            style={{ border: `1px solid ${option.value === mode.value ? "#8e61e3" : "#2a2a2a"}` }}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="text-[10.5px] leading-4 text-[#888]">{modeOption.value.description}</div>

      <button
        type="button"
        disabled={isLoading.value || !props.annotation.comment}
        onClick={requestImprovement}
        className="flex items-center justify-center gap-1.5 h-7 px-2 rounded bg-[#1a1426] text-[#cdb8ff] transition-colors hover:bg-[#221a33] disabled:opacity-50 disabled:cursor-default"
        style={{ border: "1px solid #3a2a5c" }}
      >
        {isLoading.value
          ? "Revisando el requerimiento…"
          : `${result.value ? "Volver a generar" : "Generar"} · ${modeOption.value.label}`}
      </button>

      {result.value && (
        <>
          {result.value.review && (
            <div className="flex flex-col gap-1.5 pt-2" style={{ borderTop: "1px solid #222" }}>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="px-1.5 py-0.5 rounded bg-[#1e1e1e] text-[#ccc]">
                  {result.value.review.changeKind}
                </span>
                <span style={{ color: getClarityColor(result.value.review.clarityScore) }}>
                  Claridad {result.value.review.clarityScore.toFixed(1)}/
                  {REQUIREMENT_CLARITY_MAX_SCORE}
                </span>
                <span className="ml-auto text-[10px] text-[#555]">Jev</span>
              </div>
              {result.value.review.gaps.map((gap) => (
                <div
                  key={gap}
                  className="flex items-start gap-1.5 text-[11px] leading-4 text-[#f5b544]"
                >
                  <Icon name="icon-triangle-alert" size={11} className="mt-0.5 shrink-0" />
                  {gap}
                </div>
              ))}
            </div>
          )}

          {result.value.improvedComment !== null && (
            <label className="flex flex-col gap-1">
              <span className="text-[10.5px] text-[#888]">
                {resultModeOption.value.resultLabel}
              </span>
              <textarea
                value={draftComment.value}
                onInput={(event) => {
                  draftComment.value = event.currentTarget.value;
                }}
                rows={7}
                className="box-border w-full p-2 rounded bg-[#0d0d0d] text-[12px] leading-5 text-white resize-y outline-none focus:border-[#8e61e3]"
                style={{ border: "1px solid #222" }}
              />
            </label>
          )}

          {result.value.errors.map((error) => (
            <div key={error} className="text-[11px] leading-4 text-[#f87171]">
              {error}
            </div>
          ))}

          {result.value.improvedComment !== null && (
            <div className="flex flex-col gap-1">
              <button
                type="button"
                aria-expanded={isDetailOpen.value}
                onClick={() => {
                  isDetailOpen.value = !isDetailOpen.value;
                }}
                className="flex items-center gap-1 self-start text-[11px] text-[#b8a2f0] hover:text-[#cdb8ff]"
              >
                <Icon
                  name="icon-chevron-right"
                  size={11}
                  className={cn("transition-transform", isDetailOpen.value && "rotate-90")}
                />
                Detalle completo que recibe el agente
              </button>
              {isDetailOpen.value && (
                <pre
                  className="m-0 p-2 overflow-auto rounded bg-[#0d0d0d] text-[10.5px] leading-4 text-[#ccc] whitespace-pre-wrap break-words"
                  style={{ maxHeight: REQUIREMENT_DETAIL_MAX_HEIGHT_PX, border: "1px solid #222" }}
                >
                  {fullDetail.value}
                </pre>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {result.value.improvedComment !== null && (
              <>
                <button
                  type="button"
                  disabled={!draftComment.value.trim()}
                  onClick={accept}
                  className="flex items-center gap-1.5 h-7 px-2.5 rounded bg-[#8e61e3] text-white transition-opacity hover:opacity-90 disabled:opacity-35"
                >
                  <Icon name="icon-check" size={12} />
                  {resultModeOption.value.acceptLabel}
                </button>
                <button
                  type="button"
                  onClick={copyDetail}
                  className="flex items-center gap-1.5 h-7 px-2 rounded bg-[#0d0d0d] text-[#ccc] hover:text-white hover:bg-[#1e1e1e]"
                  style={{ border: "1px solid #222" }}
                >
                  <Icon name="icon-copy" size={12} />
                  Copiar detalle
                </button>
              </>
            )}
            <button
              type="button"
              onClick={discard}
              className="flex items-center h-7 px-2 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
            >
              Descartar
            </button>
          </div>
        </>
      )}

      {message.value && <div className="text-[11px] text-[#b8a2f0]">{message.value}</div>}
      {errorMessage.value && <div className="text-[11px] text-[#f87171]">{errorMessage.value}</div>}
    </div>
  );
};

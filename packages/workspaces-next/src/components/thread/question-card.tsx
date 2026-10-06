import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Odometer } from "./odometer";
import { QUESTION_AUTO_ADVANCE_MS, QUESTION_SLIDE } from "./thread-constants";
import { CloseIcon } from "./thread-icons";
import type { QuestionSpec, ThreadPermission } from "./thread-types";

interface QuestionCardProps {
  permission: ThreadPermission;
  onSubmit: (permissionId: string, answers: Record<string, string>) => void;
  onDismiss: (permissionId: string) => void;
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const answerFor = (question: QuestionSpec, picked: number[], typed: string) => {
  const labels = [...picked].sort((left, right) => left - right).map((optionIndex) => question.options[optionIndex]?.label ?? "");
  const trimmed = typed.trim();
  if (!question.multiSelect) return trimmed || labels[0] || "";
  return [...labels, ...(trimmed ? [trimmed] : [])].join(", ");
};

// One question at a time: the stack slides vertically while the card's height follows, the step counter rolls,
// single-choice answers auto-advance and multi-select waits for "Continuar".
export const QuestionCard = ({ permission, onSubmit, onDismiss }: QuestionCardProps) => {
  const questions = permission.input?.questions ?? [];
  const [current, setCurrent] = useState(0);
  const [direction, setDirection] = useState<"up" | "down">("up");
  const [picked, setPicked] = useState<number[][]>(() => questions.map(() => []));
  const [custom, setCustom] = useState<string[]>(() => questions.map(() => ""));
  const [isSent, setIsSent] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const questionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const isMeasuredRef = useRef(false);
  const advanceTimerRef = useRef(0);
  const isLast = current === questions.length - 1;
  const hasAnswer = (index: number) => (picked[index]?.length ?? 0) > 0 || Boolean(custom[index]?.trim());

  const measure = (animate: boolean) => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const active = questionRefs.current[current];
    if (!viewport || !track || !active) return;
    const motion = animate && !prefersReducedMotion();
    viewport.style.transition = motion ? `height ${QUESTION_SLIDE}` : "none";
    track.style.transition = motion ? `transform ${QUESTION_SLIDE}` : "none";
    viewport.style.height = `${active.offsetHeight}px`;
    track.style.transform = `translate3d(0, ${-active.offsetTop}px, 0)`;
    isMeasuredRef.current = true;
  };

  useLayoutEffect(() => {
    measure(isMeasuredRef.current);
  });

  // A card that arrives while its view is hidden measures 0: it measures again once it is visible or resizes.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(() => {
      const active = questionRefs.current[current];
      const viewport = viewportRef.current;
      if (active && viewport && active.offsetHeight && Math.abs(active.offsetHeight - parseFloat(viewport.style.height || "0")) > 1) measure(false);
    });
    observer.observe(track);
    return () => observer.disconnect();
  });

  useEffect(() => () => window.clearTimeout(advanceTimerRef.current), []);

  const submit = () => {
    window.clearTimeout(advanceTimerRef.current);
    const answers = Object.fromEntries(questions.map((question, index) => [question.question, hasAnswer(index) ? answerFor(question, picked[index] ?? [], custom[index] ?? "") : "(sin respuesta)"]));
    setIsSent(true);
    onSubmit(permission.id, answers);
  };
  const goTo = (index: number) => {
    window.clearTimeout(advanceTimerRef.current);
    const next = Math.min(Math.max(index, 0), questions.length - 1);
    if (next === current) return;
    setDirection(next < current ? "down" : "up");
    setCurrent(next);
  };
  const advance = () => (isLast ? submit() : goTo(current + 1));
  const advanceRef = useRef(advance);
  useLayoutEffect(() => {
    advanceRef.current = advance;
  });
  const dismiss = () => {
    window.clearTimeout(advanceTimerRef.current);
    onDismiss(permission.id);
  };

  const pickOption = (questionIndex: number, optionIndex: number) => {
    if (questionIndex !== current) return;
    if (questions[questionIndex]?.multiSelect) {
      setPicked((all) => all.map((choices, index) => (index !== questionIndex ? choices : choices.includes(optionIndex) ? choices.filter((choice) => choice !== optionIndex) : [...choices, optionIndex])));
      return;
    }
    setPicked((all) => all.map((choices, index) => (index === questionIndex ? [optionIndex] : choices)));
    setCustom((all) => all.map((text, index) => (index === questionIndex ? "" : text)));
    window.clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = window.setTimeout(() => advanceRef.current(), QUESTION_AUTO_ADVANCE_MS);
  };
  const typeCustom = (questionIndex: number, value: string) => {
    setCustom((all) => all.map((text, index) => (index === questionIndex ? value : text)));
    if (!questions[questionIndex]?.multiSelect && value) setPicked((all) => all.map((choices, index) => (index === questionIndex ? [] : choices)));
  };

  return (
    <div
      className={`qcard${isSent ? " is-sent" : ""}`}
      data-question-card={permission.id}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.shiftKey && hasAnswer(current)) {
          event.preventDefault();
          advance();
        } else if (event.key === "Escape") {
          dismiss();
        }
      }}
    >
      <button type="button" className="qcard-close" aria-label="Descartar" onClick={dismiss}>
        <CloseIcon size={14} />
      </button>
      <div className="qcard-pad">
        <div className="qcard-viewport" aria-live="polite" ref={viewportRef}>
          <div className="qcard-track" ref={trackRef}>
            {questions.map((question, questionIndex) => {
              const isActive = questionIndex === current;
              return (
                <div
                  key={questionIndex}
                  className={`qcard-question${isActive ? " is-active" : ""}`}
                  data-question={questionIndex}
                  aria-hidden={!isActive}
                  ref={(element) => {
                    questionRefs.current[questionIndex] = element;
                  }}
                >
                  {question.header ? <span className="qcard-chip">{question.header}</span> : null}
                  <div className="qcard-title">{question.question}</div>
                  <div className="qcard-options" role={question.multiSelect ? "group" : "radiogroup"}>
                    {question.options.map((option, optionIndex) => (
                      <button key={optionIndex} type="button" className="qcard-option" data-option={optionIndex} aria-pressed={picked[questionIndex]?.includes(optionIndex) ?? false} tabIndex={isActive ? 0 : -1} onClick={() => pickOption(questionIndex, optionIndex)}>
                        <span className={`qcard-mark ${question.multiSelect ? "check" : "radio"}`}>
                          {question.multiSelect ? (
                            <svg viewBox="0 0 24 24" width="12" height="12">
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                          ) : (
                            <i />
                          )}
                        </span>
                        <span className="qcard-option-text">
                          <span className="qcard-option-label">{option.label}</span>
                          {option.description ? <span className="qcard-option-description">{option.description}</span> : null}
                        </span>
                      </button>
                    ))}
                    <label className="qcard-custom">
                      <input type="text" placeholder="Otra cosa…" aria-label="Otra respuesta" autoComplete="off" tabIndex={isActive ? 0 : -1} value={custom[questionIndex] ?? ""} onChange={(event) => typeCustom(questionIndex, event.target.value)} />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="qcard-footer">
        <div className="qcard-nav">
          <button type="button" className="qcard-step" data-step="-1" aria-label="Pregunta anterior" disabled={current === 0} onClick={() => goTo(current - 1)}>
            <svg viewBox="0 0 24 24" width="14" height="14">
              <path d="M18 15l-6-6-6 6" />
            </svg>
          </button>
          <span className="qcard-count">
            <Odometer value={`${current + 1} / ${questions.length}`} direction={direction} />
          </span>
          <button type="button" className="qcard-step" data-step="1" aria-label="Pregunta siguiente" disabled={isLast} onClick={() => goTo(current + 1)}>
            <svg viewBox="0 0 24 24" width="14" height="14">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
        <div className="qcard-actions">
          <button type="button" className="qcard-skip" onClick={advance}>
            Saltar
          </button>
          <button type="button" className="qcard-continue" disabled={!hasAnswer(current)} onClick={advance}>
            <span className="qcard-continue-label">{isLast ? "Enviar" : "Continuar"}</span>
            <svg viewBox="0 0 24 24" width="12" height="12">
              <path d="M9 10l-5 5 5 5" />
              <path d="M20 4v7a4 4 0 0 1-4 4H4" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

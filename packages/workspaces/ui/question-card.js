// Question card for Claude's AskUserQuestion, after beUI's Approval Card: one question at a time, the stack
// slides vertically while the card's height follows, the step counter rolls like an odometer, single-choice
// answers auto-advance and multi-select waits for "Continuar". The card owns its state and DOM, so the
// thread can re-render around it without losing what you typed.

const SLIDE = "360ms cubic-bezier(0.22, 1, 0.36, 1)";
const AUTO_ADVANCE_MS = 480;
const ROLL_MS = 350;
const CLOSE_ICON = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M18 6 6 18M6 6l12 12"></path></svg>';
const UP_ICON = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M18 15l-6-6-6 6"></path></svg>';
const DOWN_ICON = '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M6 9l6 6 6-6"></path></svg>';
const CHECK_ICON = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="M20 6L9 17l-5-5"></path></svg>';
const RETURN_ICON = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="M9 10l-5 5 5 5"></path><path d="M20 4v7a4 4 0 0 1-4 4H4"></path></svg>';

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Odometer: every character that changes rolls up (forward) or down (back).
const rollTo = (element, value, direction) => {
  const previous = element.dataset.value ?? "";
  element.dataset.value = value;
  if (!previous || previous === value || prefersReducedMotion()) {
    element.textContent = value;
    return;
  }
  element.innerHTML = [...value]
    .map((character, index) => {
      const old = previous[index] ?? "";
      if (old === character) return `<span>${escapeHtml(character)}</span>`;
      const [top, bottom] = direction === "down" ? [character, old] : [old, character];
      return `<span class="roll"><span class="roll-track" data-direction="${direction}"><span>${escapeHtml(top)}</span><span>${escapeHtml(bottom)}</span></span></span>`;
    })
    .join("");
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      for (const track of element.querySelectorAll(".roll-track")) track.classList.add("rolled");
    }),
  );
  setTimeout(() => {
    if (element.dataset.value === value) element.textContent = value;
  }, ROLL_MS + 40);
};

/**
 * @param {{ id: string, input: { questions: { question: string, header?: string, multiSelect?: boolean,
 *   options: { label: string, description?: string }[] }[] } }} permission
 * @param {{ onSubmit: (answers: Record<string, string>) => void, onDismiss: () => void }} handlers
 */
export const createQuestionCard = (permission, { onSubmit, onDismiss }) => {
  const questions = permission.input?.questions ?? [];
  const picked = questions.map(() => new Set());
  const custom = questions.map(() => "");
  let current = 0;
  let advanceTimer = null;
  let isMeasured = false;

  const card = document.createElement("div");
  card.className = "qcard";
  card.dataset.questionCard = permission.id;
  card.innerHTML = `
    <button type="button" class="qcard-close" aria-label="Descartar">${CLOSE_ICON}</button>
    <div class="qcard-pad">
      <div class="qcard-viewport" aria-live="polite">
        <div class="qcard-track">
          ${questions
            .map(
              (question, questionIndex) => `<div class="qcard-question" data-question="${questionIndex}">
                ${question.header ? `<span class="qcard-chip">${escapeHtml(question.header)}</span>` : ""}
                <div class="qcard-title">${escapeHtml(question.question)}</div>
                <div class="qcard-options" role="${question.multiSelect ? "group" : "radiogroup"}">
                  ${question.options
                    .map(
                      (option, optionIndex) => `<button type="button" class="qcard-option" data-option="${optionIndex}" aria-pressed="false">
                        <span class="qcard-mark ${question.multiSelect ? "check" : "radio"}">${question.multiSelect ? CHECK_ICON : "<i></i>"}</span>
                        <span class="qcard-option-text">
                          <span class="qcard-option-label">${escapeHtml(option.label)}</span>
                          ${option.description ? `<span class="qcard-option-description">${escapeHtml(option.description)}</span>` : ""}
                        </span>
                      </button>`,
                    )
                    .join("")}
                  <label class="qcard-custom"><input type="text" placeholder="Otra cosa…" aria-label="Otra respuesta" autocomplete="off"></label>
                </div>
              </div>`,
            )
            .join("")}
        </div>
      </div>
    </div>
    <div class="qcard-footer">
      <div class="qcard-nav">
        <button type="button" class="qcard-step" data-step="-1" aria-label="Pregunta anterior">${UP_ICON}</button>
        <span class="qcard-count"><span class="qcard-count-value"></span></span>
        <button type="button" class="qcard-step" data-step="1" aria-label="Pregunta siguiente">${DOWN_ICON}</button>
      </div>
      <div class="qcard-actions">
        <button type="button" class="qcard-skip">Saltar</button>
        <button type="button" class="qcard-continue"><span class="qcard-continue-label">Continuar</span>${RETURN_ICON}</button>
      </div>
    </div>`;

  const viewport = card.querySelector(".qcard-viewport");
  const track = card.querySelector(".qcard-track");
  const questionElements = [...card.querySelectorAll(".qcard-question")];
  const counter = card.querySelector(".qcard-count-value");
  const continueButton = card.querySelector(".qcard-continue");
  const isLast = () => current === questions.length - 1;
  const hasAnswer = (index) => picked[index].size > 0 || Boolean(custom[index].trim());

  const answerFor = (index) => {
    const question = questions[index];
    const labels = [...picked[index]].sort().map((optionIndex) => question.options[optionIndex].label);
    const typed = custom[index].trim();
    if (!question.multiSelect) return typed || labels[0] || "";
    return [...labels, ...(typed ? [typed] : [])].join(", ");
  };

  const submit = () => {
    clearTimeout(advanceTimer);
    const answers = {};
    questions.forEach((question, index) => {
      answers[question.question] = hasAnswer(index) ? answerFor(index) : "(sin respuesta)";
    });
    card.classList.add("is-sent");
    onSubmit(answers);
  };

  const sync = ({ animate = isMeasured, direction = "up" } = {}) => {
    const active = questionElements[current];
    const motion = animate && !prefersReducedMotion();
    viewport.style.transition = motion ? `height ${SLIDE}` : "none";
    track.style.transition = motion ? `transform ${SLIDE}` : "none";
    viewport.style.height = `${active.offsetHeight}px`;
    track.style.transform = `translate3d(0, ${-active.offsetTop}px, 0)`;
    questionElements.forEach((element, index) => {
      const isActive = index === current;
      element.classList.toggle("is-active", isActive);
      element.setAttribute("aria-hidden", String(!isActive));
      for (const control of element.querySelectorAll("button, input")) control.tabIndex = isActive ? 0 : -1;
      for (const option of element.querySelectorAll(".qcard-option")) {
        option.setAttribute("aria-pressed", String(picked[index].has(Number(option.dataset.option))));
      }
    });
    rollTo(counter, `${current + 1} / ${questions.length}`, direction);
    card.querySelector('[data-step="-1"]').disabled = current === 0;
    card.querySelector('[data-step="1"]').disabled = isLast();
    continueButton.disabled = !hasAnswer(current);
    card.querySelector(".qcard-continue-label").textContent = isLast() ? "Enviar" : "Continuar";
    isMeasured = true;
  };

  const goTo = (index) => {
    clearTimeout(advanceTimer);
    const next = Math.min(Math.max(index, 0), questions.length - 1);
    if (next === current) return;
    const direction = next < current ? "down" : "up";
    current = next;
    sync({ direction });
  };

  const advance = () => (isLast() ? submit() : goTo(current + 1));

  card.addEventListener("click", (event) => {
    const option = event.target.closest(".qcard-option");
    if (option) {
      const questionIndex = Number(option.closest(".qcard-question").dataset.question);
      if (questionIndex !== current) return;
      const optionIndex = Number(option.dataset.option);
      const choices = picked[questionIndex];
      if (questions[questionIndex].multiSelect) {
        if (choices.has(optionIndex)) choices.delete(optionIndex);
        else choices.add(optionIndex);
        sync();
        return;
      }
      choices.clear();
      choices.add(optionIndex);
      custom[questionIndex] = "";
      option.closest(".qcard-question").querySelector(".qcard-custom input").value = "";
      sync();
      clearTimeout(advanceTimer);
      advanceTimer = setTimeout(advance, AUTO_ADVANCE_MS);
      return;
    }
    const step = event.target.closest("[data-step]");
    if (step) return goTo(current + Number(step.dataset.step));
    if (event.target.closest(".qcard-skip, .qcard-continue")) return advance();
    if (event.target.closest(".qcard-close")) {
      clearTimeout(advanceTimer);
      onDismiss();
    }
  });

  card.addEventListener("input", (event) => {
    const input = event.target.closest(".qcard-custom input");
    if (!input) return;
    const questionIndex = Number(input.closest(".qcard-question").dataset.question);
    custom[questionIndex] = input.value;
    if (!questions[questionIndex].multiSelect && input.value) picked[questionIndex].clear();
    sync();
  });

  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && hasAnswer(current)) {
      event.preventDefault();
      advance();
    } else if (event.key === "Escape") {
      onDismiss();
    }
  });

  // Height can only be measured once the card is in the document.
  // A card that arrives while its view is hidden (another section open) measures 0 and would stay empty:
  // it measures again as soon as it is visible or its content changes size.
  card.mount = () => {
    requestAnimationFrame(() => sync({ animate: false }));
    new ResizeObserver(() => {
      const active = questionElements[current];
      if (active && active.offsetHeight && Math.abs(active.offsetHeight - parseFloat(viewport.style.height || "0")) > 1) sync({ animate: false });
    }).observe(card.querySelector(".qcard-track"));
  };
  return card;
};

// Capture cards in the bottom-left corner, like Captura's quick access: each new screenshot shows up as a small card;
// hovering shows Copiar / Guardar / Editar / Cerrar, clicking it opens the editor, and it leaves by itself after a while
// (the bar at its foot drains meanwhile) unless the mouse is over the cards. A sideways scroll swipes it away. More than
// STACK_AFTER cards fold into a deck, the newest in front; hovering the deck spreads it out.
"use strict";

const MAX_CARDS = 8;
const STACK_AFTER = 3;
const DISMISS_MS = 12_000;
const DONE_MS = 900;
const LEAVE_MS = 200;
const SWIPE_DISMISS_PX = 60;
// The deck: how far up and how much smaller each card behind the front one sits, and how many of them peek out.
const DECK_STEP_PX = 17;
const DECK_SCALE_STEP = 0.05;
const DECK_PEEK = 2;
const GLIDE_MS = 420;
const SPRING = "cubic-bezier(0.2, 0.9, 0.25, 1.15)";
// Moves within this long of a layout change are the window moving under the pointer, not the pointer moving.
const LAYOUT_SETTLE_MS = 450;

const stack = document.getElementById("stack");
const template = document.getElementById("card-template");
const bridge = window.quickCaptures;
const timers = new Set();
let isHovered = false;

const cardsStaying = () => [...stack.children].filter((card) => !card.classList.contains("is-leaving"));

// Folded or spread: folded, the cards sit on top of each other and the stack gets its height by hand.
// Where each card sits, measured from the stack's foot: the window grows and shrinks upward from the bottom-left
// corner, so these stay comparable across a resize.
const topsFromFoot = (cards) => {
  const foot = stack.getBoundingClientRect().bottom;
  return new Map(cards.map((card) => [card, card.getBoundingClientRect().top - foot]));
};
const isMotionReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let lastLayoutAt = 0;

const arrange = () => {
  lastLayoutAt = performance.now();
  const cards = cardsStaying();
  const before = topsFromFoot(cards);
  const isDeck = cards.length > STACK_AFTER && !isHovered;
  stack.classList.toggle("is-deck", isDeck);
  const newestFirst = [...cards].reverse();
  newestFirst.forEach((card, depth) => {
    card.style.setProperty("--depth", String(depth));
    card.style.transform = isDeck ? `translateY(${-depth * DECK_STEP_PX}px) scale(${1 - depth * DECK_SCALE_STEP})` : "";
    card.style.zIndex = isDeck ? String(cards.length - depth) : "";
    card.classList.toggle("is-hidden-in-deck", isDeck && depth > DECK_PEEK);
    card.classList.toggle("is-front", depth === 0);
    const more = card.querySelector(".more");
    more.hidden = !(isDeck && depth === 0);
    more.textContent = `+${cards.length - 1}`;
  });
  const style = getComputedStyle(document.documentElement);
  const cardHeight = parseFloat(style.getPropertyValue("--card-height"));
  stack.style.height = isDeck ? `${cardHeight + DECK_PEEK * DECK_STEP_PX + 24}px` : "";
  // Folding and spreading glide: each card starts where it was and springs to its new place (on top of its own transform).
  if (!isMotionReduced()) {
    const after = topsFromFoot(cards);
    for (const card of cards) {
      const from = before.get(card);
      const to = after.get(card);
      if (from === undefined || to === undefined || Math.abs(from - to) < 1) continue;
      card.animate([{ transform: `translateY(${from - to}px)` }, { transform: "translateY(0)" }], { duration: GLIDE_MS, easing: SPRING, composite: "add" });
    }
  }
  reportLayout();
};

// The window is sized to the cards: it reports the stack's height whenever it changes (0 hides it).
const reportLayout = () => bridge.layout(stack.children.length ? stack.offsetHeight : 0);
new ResizeObserver(reportLayout).observe(stack);

// Over the cards, every countdown stops (and its bar with it); leaving, each goes on from where it was. Only a real
// movement counts: on X11 under Wayland the pointer's last known spot can sit inside a card that just appeared, and
// Chromium's synthetic moves (movement 0) would leave the cards dark and spread for good.
let hoveredCard = null;
const setHovered = (next) => {
  if (next === isHovered) return;
  isHovered = next;
  stack.classList.toggle("is-hovered", next);
  for (const timer of timers) (next ? timer.pause : timer.resume)();
  arrange();
};
const setHoveredCard = (card) => {
  if (card === hoveredCard) return;
  hoveredCard?.classList.remove("is-hover");
  hoveredCard = card;
  card?.classList.add("is-hover");
};
document.addEventListener("mousemove", (event) => {
  // A resize moves the window under a still pointer: Chromium reports that as a move too.
  if ((!event.movementX && !event.movementY) || performance.now() - lastLayoutAt < LAYOUT_SETTLE_MS) return;
  setHovered(true);
  setHoveredCard(event.target instanceof Element ? event.target.closest(".card") : null);
});
document.documentElement.addEventListener("mouseleave", () => {
  setHovered(false);
  setHoveredCard(null);
});

const addCard = ({ id, thumbnail }) => {
  const card = template.content.firstElementChild.cloneNode(true);
  card.querySelector("img").src = thumbnail;
  card.style.setProperty("--dismiss-ms", `${DISMISS_MS}ms`);
  let swipe = 0;

  let remaining = DISMISS_MS;
  let startedAt = 0;
  let timeout = 0;
  const timer = {
    resume: () => {
      window.clearTimeout(timeout);
      startedAt = Date.now();
      timeout = window.setTimeout(remove, remaining);
    },
    pause: () => {
      window.clearTimeout(timeout);
      remaining = Math.max(0, remaining - (Date.now() - startedAt));
    },
  };

  const remove = () => {
    if (card.classList.contains("is-leaving")) return;
    window.clearTimeout(timeout);
    timers.delete(timer);
    card.classList.add("is-leaving");
    if (!isMotionReduced()) card.animate([{ transform: "translateX(0)", opacity: 1 }, { transform: "translateX(-32px)", opacity: 0 }], { duration: LEAVE_MS, easing: "ease-in", composite: "add", fill: "forwards" });
    bridge.dismiss(id);
    window.setTimeout(() => {
      card.remove();
      arrange();
    }, LEAVE_MS);
    arrange();
  };
  const finish = (label) => {
    const done = card.querySelector(".done");
    done.textContent = label;
    done.hidden = false;
    window.setTimeout(remove, DONE_MS);
  };

  const actions = {
    copy: async () => (await bridge.copy(id))?.ok && finish("Copiada"),
    save: async () => (await bridge.save(id))?.ok && finish("Guardada"),
    edit: () => {
      bridge.edit(id);
      remove();
    },
    dismiss: remove,
  };
  card.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action ?? "edit";
    void actions[action]();
  });
  card.addEventListener("wheel", (event) => {
    swipe = Math.min(swipe - event.deltaX, 0);
    if (swipe < -SWIPE_DISMISS_PX) return remove();
    card.style.transform = `translateX(${swipe}px)`;
  });

  stack.append(card);
  timers.add(timer);
  timer.resume();
  if (isHovered) timer.pause();
  const staying = cardsStaying();
  if (staying.length > MAX_CARDS) staying[0].querySelector('[data-action="dismiss"]').click();
  arrange();
};

bridge.onAdd(addCard);

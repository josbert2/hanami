// Capture cards in the bottom-left corner, like Captura's quick access: each new screenshot shows up as a small card;
// hovering shows Copiar / Guardar / Editar / Cerrar, clicking it opens the editor, and it leaves by itself after a while
// unless the mouse is over it. A sideways scroll swipes it away.
"use strict";

const MAX_CARDS = 5;
const DISMISS_MS = 12_000;
const DONE_MS = 900;
const LEAVE_MS = 160;
const SWIPE_DISMISS_PX = 60;

const stack = document.getElementById("stack");
const template = document.getElementById("card-template");
const bridge = window.quickCaptures;

// The window is sized to the cards: it reports the stack's height whenever it changes (0 hides it).
const reportLayout = () => bridge.layout(stack.children.length ? stack.offsetHeight : 0);
new ResizeObserver(reportLayout).observe(stack);

const addCard = ({ id, thumbnail }) => {
  const card = template.content.firstElementChild.cloneNode(true);
  card.querySelector("img").src = thumbnail;
  let dismissTimer = 0;
  let swipe = 0;

  const remove = () => {
    if (card.classList.contains("is-leaving")) return;
    window.clearTimeout(dismissTimer);
    card.style.transform = "";
    card.classList.add("is-leaving");
    bridge.dismiss(id);
    window.setTimeout(() => {
      card.remove();
      reportLayout();
    }, LEAVE_MS);
  };
  const armTimer = () => {
    window.clearTimeout(dismissTimer);
    dismissTimer = window.setTimeout(remove, DISMISS_MS);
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
  card.addEventListener("mouseenter", () => window.clearTimeout(dismissTimer));
  card.addEventListener("mouseleave", armTimer);
  card.addEventListener("wheel", (event) => {
    swipe = Math.min(swipe - event.deltaX, 0);
    if (swipe < -SWIPE_DISMISS_PX) return remove();
    card.style.transform = `translateX(${swipe}px)`;
  });

  stack.append(card);
  const staying = [...stack.children].filter((existing) => !existing.classList.contains("is-leaving"));
  if (staying.length > MAX_CARDS) staying[0].querySelector('[data-action="dismiss"]').click();
  armTimer();
  reportLayout();
};

bridge.onAdd(addCard);

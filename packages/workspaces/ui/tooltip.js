// Tooltips: one shared bubble for the whole app instead of the browser's native title box. Anything with a
// `title` (moved to data-tip on first hover so the native one never shows) or an icon-only control with an
// aria-label gets it. It appears after a short delay, above the target when there's room, below otherwise.

const SHOW_DELAY_MS = 380;
const GAP = 8;
const ICON_SELECTOR = ".session-pin, .session-archive, .session-delete, .workspace-pin, .workspace-gear, .workspace-collapse, .header-icon, .ktoolbar button, .dev-icon, .qcard-close, .wss-close";

let tip = null;
let showTimer = 0;
let currentTarget = null;

const bubble = () => {
  if (!tip) {
    tip = document.createElement("div");
    tip.className = "ui-tooltip";
    tip.setAttribute("role", "tooltip");
    tip.hidden = true;
    document.body.append(tip);
  }
  return tip;
};

const textFor = (element) => {
  if (element.hasAttribute("title")) {
    element.dataset.tip = element.getAttribute("title");
    element.removeAttribute("title");
  }
  return element.dataset.tip || (element.matches(ICON_SELECTOR) ? element.getAttribute("aria-label") : "") || "";
};

const findTarget = (node) => {
  const element = node instanceof Element ? node.closest(`[title], [data-tip], ${ICON_SELECTOR}`) : null;
  return element && textFor(element) ? element : null;
};

const place = (target) => {
  const element = bubble();
  // Inside a modal <dialog> (top layer) the bubble has to live in the dialog to show above it.
  const host = target.closest("dialog[open]") ?? document.body;
  if (element.parentElement !== host) host.append(element);
  const rect = target.getBoundingClientRect();
  const width = element.offsetWidth;
  const height = element.offsetHeight;
  // data-tip-side="right": beside the target (the rail's icons), vertically centred.
  if (target.dataset.tipSide === "right") {
    element.style.left = `${rect.right + GAP}px`;
    element.style.top = `${rect.top + rect.height / 2 - height / 2}px`;
    element.dataset.side = "right";
    return;
  }
  const above = rect.top - GAP - height >= 6;
  const left = Math.max(6, Math.min(window.innerWidth - width - 6, rect.left + rect.width / 2 - width / 2));
  element.style.left = `${left}px`;
  element.style.top = `${above ? rect.top - GAP - height : rect.bottom + GAP}px`;
  element.dataset.side = above ? "top" : "bottom";
  element.style.setProperty("--arrow-x", `${rect.left + rect.width / 2 - left}px`);
};

const hide = () => {
  clearTimeout(showTimer);
  currentTarget = null;
  if (tip) tip.hidden = true;
};

document.addEventListener("mouseover", (event) => {
  const target = findTarget(event.target);
  if (target === currentTarget) return;
  hide();
  if (!target) return;
  currentTarget = target;
  showTimer = setTimeout(() => {
    if (currentTarget !== target || !target.isConnected) return;
    const element = bubble();
    element.textContent = textFor(target);
    element.hidden = false;
    element.classList.remove("is-in");
    place(target);
    void element.offsetWidth;
    element.classList.add("is-in");
  }, SHOW_DELAY_MS);
});
document.addEventListener("mouseout", (event) => {
  if (currentTarget && !currentTarget.contains(event.relatedTarget)) hide();
});
for (const type of ["pointerdown", "scroll", "keydown"]) document.addEventListener(type, hide, true);

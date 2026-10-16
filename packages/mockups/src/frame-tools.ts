import type { MockupFrame, MockupNote } from "./types";

// Words a mockup labels its frames with (the /mockup skill writes «Variante 1 · …», states and sizes).
const LABEL_PATTERN = /^(variante|variant|opci[oó]n|propuesta|estado|vac[ií]o|cargando|error|lleno|con datos|texto largo|m[oó]vil|mobile|tablet|escritorio|desktop|claro|oscuro|light|dark|antes|despu[eé]s|actual|\d{3,4}\s?px)\b/i;
const LABEL_MAX = 80;
const TAGGED = "[data-frame],[data-variante],[data-estado],[data-variant]";
const STYLE_ID = "mk-view-style";
const HIDDEN = "data-mk-hidden";
const HOVER = "data-mk-hover";
const PINS_ID = "mk-view-pins";

// The mockup lives in an iframe: its nodes come from another window, so `instanceof Element` (this window's) is false.
const asElement = (target: EventTarget | null): Element | null => (target && (target as Node).nodeType === Node.ELEMENT_NODE ? (target as Element) : null);

const ownText = (element: Element) =>
  [...element.childNodes]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent ?? "")
    .join(" ")
    .trim();

const isLabel = (element: HTMLElement) => {
  if (element.closest("button, a, [role=tab], [role=radio], [role=option], select, label input")) return false;
  const text = (element.textContent ?? "").replace(/\s+/g, " ").trim();
  if (!text || text.length > LABEL_MAX || !LABEL_PATTERN.test(text)) return false;
  return Boolean(ownText(element)) && !element.querySelector("div, p, section, article, h1, h2, h3, h4, h5, h6, ul, table");
};

// The frames of a mockup: the containers tagged data-frame (what the view asks agents to write), or else the
// labelled blocks. Each label climbs to the largest ancestor that holds no other label; when labels and frames are
// siblings in one grid, a frame is the label plus what follows it up to the next one. Fewer than two: one design.
export const findFrames = (doc: Document): MockupFrame[] => {
  const tagged = [...doc.querySelectorAll<HTMLElement>(TAGGED)].filter((element) => !element.parentElement?.closest(TAGGED));
  if (tagged.length >= 2) {
    return tagged.map((element, index) => ({
      label: element.dataset.frame || element.dataset.variante || element.dataset.estado || element.dataset.variant || `Frame ${index + 1}`,
      elements: [element],
    }));
  }
  const labels = [...doc.body.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6, p, div, span, figcaption, header, strong, b, small, em")].filter(isLabel);
  const unique = labels.filter((label) => !labels.some((other) => other !== label && label.contains(other)));
  if (unique.length < 2) return [];
  const labelsIn = (element: Element) => unique.filter((label) => element.contains(label)).length;
  return unique.map((label) => {
    let frame: HTMLElement = label;
    while (frame.parentElement && frame.parentElement !== doc.body && labelsIn(frame.parentElement) === 1) frame = frame.parentElement;
    const elements = [frame];
    if (frame === label) {
      let next = label.nextElementSibling;
      while (next && !unique.some((other) => next?.contains(other))) {
        elements.push(next as HTMLElement);
        next = next.nextElementSibling;
      }
    }
    return { label: (label.textContent ?? "").replace(/\s+/g, " ").trim(), elements };
  });
};

const ensureStyle = (doc: Document) => {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `[${HIDDEN}]{display:none!important}[${HOVER}]{outline:2px solid #8b5cf6!important;outline-offset:2px;cursor:crosshair!important}
#${PINS_ID}{position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none}
#${PINS_ID} b{position:absolute;display:grid;place-items:center;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50% 50% 50% 4px;background:#8b5cf6;color:#fff;font:600 11px/1 system-ui,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,.35),0 0 0 2px #fff}`;
  doc.head.append(style);
};

// Shows one frame alone (the others hidden) or every frame (null).
export const isolateFrame = (doc: Document, frames: MockupFrame[], label: string | null) => {
  ensureStyle(doc);
  for (const frame of frames) {
    for (const element of frame.elements) {
      if (label && frame.label !== label) element.setAttribute(HIDDEN, "");
      else element.removeAttribute(HIDDEN);
    }
  }
};

// A short, stable enough path to an element: its id, or tag.class:nth-of-type up to five levels.
const selectorOf = (element: Element) => {
  const parts: string[] = [];
  let current: Element | null = element;
  while (current && current.tagName !== "BODY" && parts.length < 5) {
    if (current.id) {
      parts.unshift(`#${CSS.escape(current.id)}`);
      break;
    }
    const tag = current.tagName.toLowerCase();
    const className = [...current.classList].filter((name) => !name.startsWith("mk-")).slice(0, 2).map((name) => `.${CSS.escape(name)}`).join("");
    const siblings = current.parentElement ? [...current.parentElement.children].filter((sibling) => sibling.tagName === current?.tagName) : [];
    const nth = siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(current) + 1})` : "";
    parts.unshift(`${tag}${className}${nth}`);
    current = current.parentElement;
  }
  return parts.join(" > ");
};

export type PickedElement = Omit<MockupNote, "id" | "note">;

// «Comentar»: outlines what's under the mouse and hands back the clicked element (its selector, its text and the
// frame it's in) instead of letting the click through. Returns the function that turns it off.
export const startPicking = (doc: Document, frames: MockupFrame[], onPick: (picked: PickedElement) => void) => {
  ensureStyle(doc);
  let hovered: Element | null = null;
  const clear = () => hovered?.removeAttribute(HOVER);
  const onOver = (event: Event) => {
    clear();
    const target = asElement(event.target);
    hovered = target && target !== doc.body ? target : null;
    hovered?.setAttribute(HOVER, "");
  };
  const onClick = (event: MouseEvent) => {
    const target = asElement(event.target);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    const frame = frames.find((candidate) => candidate.elements.some((element) => element.contains(target)));
    onPick({ selector: selectorOf(target), text: (target.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80), frame: frame?.label ?? "" });
  };
  doc.addEventListener("mouseover", onOver, true);
  doc.addEventListener("click", onClick, true);
  return () => {
    clear();
    doc.removeEventListener("mouseover", onOver, true);
    doc.removeEventListener("click", onClick, true);
  };
};

// The numbered pins over the elements the notes are about, placed again after every reload or layout change.
export const drawPins = (doc: Document, notes: MockupNote[]) => {
  ensureStyle(doc);
  doc.getElementById(PINS_ID)?.remove();
  if (!notes.length) return;
  const layer = doc.createElement("div");
  layer.id = PINS_ID;
  const view = doc.defaultView;
  notes.forEach((note, index) => {
    let target: Element | null = null;
    try {
      target = doc.querySelector(note.selector);
    } catch {
      target = null;
    }
    if (!target || target.closest(`[${HIDDEN}]`)) return;
    const rect = target.getBoundingClientRect();
    const pin = doc.createElement("b");
    pin.textContent = String(index + 1);
    pin.style.left = `${rect.left + (view?.scrollX ?? 0) - 6}px`;
    pin.style.top = `${rect.top + (view?.scrollY ?? 0) - 6}px`;
    layer.append(pin);
  });
  doc.body.append(layer);
};

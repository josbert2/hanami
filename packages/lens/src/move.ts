// Modo "Mover" al estilo CSS Pro: arrastrar un elemento para probar layouts.
// Nunca toca el DOM de React (reordenar nodos rompería la reconciliación):
// en contenedores flex/grid cambia `order`, en el resto usa la propiedad `translate`.

import { compositeFromElement, fiberName } from "./fiber-utils";

interface Original {
  translate: string;
  order: string;
}

interface Snapshot {
  element: HTMLElement;
  translate: string;
  order: string;
}

const originals = new Map<HTMLElement, Original>();
const undoStack: Snapshot[][] = [];

const remember = (element: HTMLElement) => {
  if (!originals.has(element)) {
    originals.set(element, { translate: element.style.translate, order: element.style.order });
  }
};

const snapshot = (elements: HTMLElement[]): Snapshot[] =>
  elements.map((element) => ({ element, translate: element.style.translate, order: element.style.order }));

export const isReorderable = (parent: Element | null) => {
  if (!parent) return false;
  const display = getComputedStyle(parent).display;
  return display.includes("flex") || display.includes("grid");
};

const parseTranslate = (value: string): [number, number] => {
  const [x = "0", y = "0"] = value.split(/\s+/);
  return [Number.parseFloat(x) || 0, Number.parseFloat(y) || 0];
};

export interface MoveDrag {
  element: HTMLElement;
  startX: number;
  startY: number;
  baseX: number;
  baseY: number;
  opacity: string;
  before: Snapshot[];
}

export const beginMove = (element: HTMLElement, x: number, y: number): MoveDrag => {
  remember(element);
  const [baseX, baseY] = parseTranslate(element.style.translate);
  const siblings = element.parentElement ? ([...element.parentElement.children] as HTMLElement[]) : [element];
  const drag = { element, startX: x, startY: y, baseX, baseY, opacity: element.style.opacity, before: snapshot(siblings) };
  // Semitransparente mientras se arrastra, para ver el destino que queda debajo.
  element.style.opacity = "0.55";
  return drag;
};

export const updateMove = (drag: MoveDrag, x: number, y: number) => {
  drag.element.style.translate = `${drag.baseX + x - drag.startX}px ${drag.baseY + y - drag.startY}px`;
};

// Hermano sobre el que se soltaría el elemento, si el padre admite reordenar con `order`.
export const dropTarget = (drag: MoveDrag, x: number, y: number, ignore: Element): HTMLElement | null => {
  const parent = drag.element.parentElement;
  if (!isReorderable(parent)) return null;
  for (const candidate of document.elementsFromPoint(x, y)) {
    if (candidate === drag.element || drag.element.contains(candidate) || ignore.contains(candidate)) continue;
    let node: Element | null = candidate;
    while (node && node.parentElement !== parent) node = node.parentElement;
    if (node && node !== drag.element) return node as HTMLElement;
  }
  return null;
};

const visualOrder = (parent: HTMLElement): HTMLElement[] =>
  ([...parent.children] as HTMLElement[])
    .map((child, index) => ({ child, index, order: Number.parseInt(getComputedStyle(child).order) || 0 }))
    .sort((a, b) => a.order - b.order || a.index - b.index)
    .map((entry) => entry.child);

// Soltar sobre un hermano lo reordena; si no hay hermano, el `translate` queda aplicado.
export const finishMove = (drag: MoveDrag, target: HTMLElement | null, x: number, y: number) => {
  drag.element.style.opacity = drag.opacity;
  const parent = drag.element.parentElement;
  if (target && parent) {
    const sequence = visualOrder(parent).filter((child) => child !== drag.element);
    const rect = target.getBoundingClientRect();
    const horizontal = getComputedStyle(parent).flexDirection.startsWith("row");
    const after = horizontal ? x > rect.left + rect.width / 2 : y > rect.top + rect.height / 2;
    sequence.splice(sequence.indexOf(target) + (after ? 1 : 0), 0, drag.element);
    sequence.forEach((child, index) => {
      remember(child);
      child.style.order = String(index);
    });
    drag.element.style.translate = drag.baseX || drag.baseY ? `${drag.baseX}px ${drag.baseY}px` : "";
  }
  undoStack.push(drag.before);
};

const restore = (entries: Snapshot[]) => {
  for (const entry of entries) {
    entry.element.style.translate = entry.translate;
    entry.element.style.order = entry.order;
  }
};

export const cancelMove = (drag: MoveDrag) => {
  drag.element.style.opacity = drag.opacity;
  restore(drag.before);
};

export const undo = (): boolean => {
  const last = undoStack.pop();
  if (!last) return false;
  restore(last);
  return true;
};

export const resetAll = () => {
  for (const [element, original] of originals) {
    element.style.translate = original.translate;
    element.style.order = original.order;
  }
  originals.clear();
  undoStack.length = 0;
};

const edited = () =>
  [...originals].filter(
    ([element, original]) => element.style.translate !== original.translate || element.style.order !== original.order,
  );

export const editCount = () => edited().length;

const selectorFor = (element: Element): string => {
  const parts: string[] = [];
  let node: Element | null = element;
  while (node && node !== document.body && parts.length < 4) {
    if (node.id) {
      parts.unshift(`#${CSS.escape(node.id)}`);
      break;
    }
    const current: Element = node;
    let part = current.tagName.toLowerCase();
    const classes = [...current.classList].slice(0, 2);
    if (classes.length) part += classes.map((name) => `.${CSS.escape(name)}`).join("");
    const parent = current.parentElement;
    if (parent && [...parent.children].filter((child) => child.tagName === current.tagName).length > 1) {
      part += `:nth-child(${[...parent.children].indexOf(current) + 1})`;
    }
    parts.unshift(part);
    node = parent;
  }
  return parts.join(" > ");
};

export const exportCss = (): string =>
  edited()
    .map(([element, original]) => {
      const fiber = compositeFromElement(element);
      const rules: string[] = [];
      if (element.style.translate !== original.translate && element.style.translate) {
        rules.push(`  translate: ${element.style.translate};`);
      }
      if (element.style.order !== original.order && element.style.order) rules.push(`  order: ${element.style.order};`);
      return `/* <${fiber ? fiberName(fiber) : "?"}> */\n${selectorFor(element)} {\n${rules.join("\n")}\n}`;
    })
    .join("\n\n");

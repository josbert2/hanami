import {
  type Fiber,
  getDisplayName,
  getFiberFromHostInstance,
  getNearestHostFibers,
  isCompositeFiber,
} from "bippy";

// Una fibra y su `alternate` son el mismo componente lógico: comparten id.
const ids = new WeakMap<Fiber, number>();
let nextId = 1;

export const fiberKey = (fiber: Fiber): number => {
  const known = ids.get(fiber) ?? (fiber.alternate ? ids.get(fiber.alternate) : undefined);
  if (known) return known;
  const id = nextId++;
  ids.set(fiber, id);
  if (fiber.alternate) ids.set(fiber.alternate, id);
  return id;
};

export const fiberName = (fiber: Fiber): string => getDisplayName(fiber.type) ?? "Anonymous";

export const nearestComposite = (fiber: Fiber | null): Fiber | null => {
  let current = fiber;
  while (current) {
    if (isCompositeFiber(current)) return current;
    current = current.return;
  }
  return null;
};

export const compositeFromElement = (element: Element): Fiber | null =>
  nearestComposite(getFiberFromHostInstance(element));

// Cadena de componentes padre, del más cercano al más lejano.
export const componentChain = (fiber: Fiber | null, limit = 4): string[] => {
  const names: string[] = [];
  let current = fiber;
  while (current && names.length < limit) {
    if (isCompositeFiber(current)) names.push(fiberName(current));
    current = current.return;
  }
  return names;
};

export const hostElements = (fiber: Fiber): Element[] =>
  getNearestHostFibers(fiber)
    .map((host) => host.stateNode)
    .filter((node): node is Element => node instanceof Element);

export const changedProps = (fiber: Fiber): string[] => {
  const prev = fiber.alternate?.memoizedProps;
  const next = fiber.memoizedProps;
  if (!prev || !next) return [];
  const changed: string[] = [];
  for (const key of Object.keys(next)) {
    if (key !== "children" && !Object.is(next[key], prev[key])) changed.push(key);
  }
  return changed;
};

// Recorre la lista enlazada de hooks y compara `memoizedState` por referencia.
export const stateChanged = (fiber: Fiber): boolean => {
  let next: any = fiber.memoizedState;
  let prev: any = fiber.alternate?.memoizedState;
  if (!prev) return false;
  if (!next || typeof next !== "object" || !("next" in next)) return !Object.is(next, prev);
  while (next && prev) {
    if (!Object.is(next.memoizedState, prev.memoizedState)) return true;
    next = next.next;
    prev = prev.next;
  }
  return false;
};

export const shortValue = (value: unknown): string => {
  if (value === null) return "null";
  if (typeof value === "function") return `ƒ ${value.name || "anon"}()`;
  if (typeof value === "string") return JSON.stringify(value.length > 28 ? `${value.slice(0, 28)}…` : value);
  if (typeof value !== "object") return String(value);
  if (Array.isArray(value)) return `Array(${value.length})`;
  if ("$$typeof" in value) return "<Element>";
  const keys = Object.keys(value);
  return `{${keys.slice(0, 3).join(", ")}${keys.length > 3 ? ", …" : ""}}`;
};

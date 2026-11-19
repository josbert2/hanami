import { type Fiber, getDisplayName, isCompositeFiber } from "bippy";
import { getFiberFromElement } from "~web/views/inspector/utils";
import { getCleanOuterHtml } from "./format-style-edits";

// "Extraer feature": everything a part of someone else's page is made of, as one pack Claude can rebuild it from —
// its HTML, the CSS rules that touch it (hover, media, keyframes, variables), its React components with props and
// state, and their code read out of the compiled bundle, traced back to the original file when the site ships a
// source map.

const MAX_HTML_CHARS = 40_000;
const MAX_ELEMENTS_FOR_CSS = 400;
const MAX_RULES = 600;
const MAX_COMPONENTS = 14;
const MAX_HANDLERS = 24;
const MAX_CODE_CHARS = 9_000;
const MAX_HANDLER_CHARS = 3_000;
const MAX_ORIGINAL_CHARS = 18_000;
const MAX_PROP_CHARS = 160;
const MAX_HOOKS = 16;
const SOURCE_PROBE_CHARS = 80;
const FETCH_TIMEOUT_MS = 6_000;
const MAX_SCRIPT_BYTES = 12_000_000;

export interface FeatureComponent {
  name: string;
  props: Array<string>;
  hooks: Array<string>;
  code: string;
  location: string;
  original: { file: string; code: string } | null;
}

export interface FeatureHandler {
  element: string;
  event: string;
  code: string;
}

export interface FeaturePack {
  name: string;
  url: string;
  selector: string;
  size: string;
  frameworks: Array<string>;
  html: string;
  css: string;
  variables: Array<string>;
  components: Array<FeatureComponent>;
  handlers: Array<FeatureHandler>;
  sourceMaps: number;
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}\n/* … recortado (${text.length - max} caracteres más) */` : text);

const shortSelector = (element: Element) => {
  const parts: Array<string> = [];
  for (let node: Element | null = element; node && parts.length < 6; node = node.parentElement) {
    if (node.id && !/\d{3,}/.test(node.id)) {
      parts.unshift(`#${CSS.escape(node.id)}`);
      break;
    }
    let part = node.tagName.toLowerCase();
    const classes = Array.from(node.classList).filter((name) => !/^(css|sc|jsx|svelte)-|\d{3,}/.test(name)).slice(0, 2);
    if (classes.length) part += `.${classes.map((name) => CSS.escape(name)).join(".")}`;
    parts.unshift(part);
  }
  return parts.join(" > ");
};

const describeNode = (element: Element) => {
  const classes = Array.from(element.classList).slice(0, 2);
  return `<${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}${classes.length ? `.${classes.join(".")}` : ""}>`;
};

const detectFrameworks = () => {
  const found: Array<string> = [];
  const pageWindow = window as unknown as Record<string, unknown>;
  if ("__REACT_DEVTOOLS_GLOBAL_HOOK__" in window || document.querySelector("[data-reactroot]")) found.push("React");
  if (pageWindow.next || document.querySelector('script[src*="/_next/"]')) found.push("Next.js");
  if (pageWindow.__NUXT__) found.push("Nuxt");
  if (pageWindow.Vue || document.querySelector("[data-v-app]")) found.push("Vue");
  if (document.querySelector('[class*="tw-"], [class*=" flex "], [class^="flex "]')) found.push("Tailwind (probable)");
  if (pageWindow.__THREE__) found.push(`three.js ${String(pageWindow.__THREE__)}`);
  return found;
};

// ── CSS: every rule that matches the element or something inside it, with its @media/@supports wrappers, the
// interaction states (:hover, :focus…) matched by their base selector, the @keyframes it animates with and the
// custom properties it reads, resolved on the element.

const PSEUDO_STATE = /:(hover|focus|focus-visible|focus-within|active|visited|checked|disabled|placeholder-shown|empty)\b|::?(before|after|placeholder|selection|marker)\b/g;

const matchesAny = (selectorText: string, elements: Array<Element>) => {
  const base = selectorText
    .split(",")
    .map((part) => part.replace(PSEUDO_STATE, "").trim() || "*")
    .join(",");
  try {
    return elements.some((element) => element.matches(base));
  } catch {
    return false;
  }
};

const collectCss = (root: Element) => {
  const elements = [root, ...Array.from(root.querySelectorAll("*")).slice(0, MAX_ELEMENTS_FOR_CSS)];
  const rules: Array<string> = [];
  const animations = new Set<string>();
  const keyframes = new Map<string, string>();
  let skippedSheets = 0;

  const walk = (list: CSSRuleList, wrappers: Array<string>) => {
    for (const rule of Array.from(list)) {
      if (rules.length >= MAX_RULES) return;
      if (rule instanceof CSSStyleRule) {
        if (!matchesAny(rule.selectorText, elements)) continue;
        const text = wrappers.reduceRight((inner, wrapper) => `${wrapper} {\n  ${inner.replace(/\n/g, "\n  ")}\n}`, rule.cssText);
        rules.push(text);
        const animation = rule.style.animationName || rule.style.animation;
        for (const name of animation.split(/[\s,]+/)) if (/^[a-z_-][\w-]*$/i.test(name) && name !== "none") animations.add(name);
      } else if (rule instanceof CSSKeyframesRule) {
        keyframes.set(rule.name, rule.cssText);
      } else if (rule instanceof CSSMediaRule) {
        walk(rule.cssRules, [...wrappers, `@media ${rule.conditionText}`]);
      } else if (rule instanceof CSSSupportsRule) {
        walk(rule.cssRules, [...wrappers, `@supports ${rule.conditionText}`]);
      } else if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules) {
        walk((rule as CSSGroupingRule).cssRules, wrappers);
      }
    }
  };

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      walk(sheet.cssRules, []);
    } catch {
      skippedSheets += 1;
    }
  }
  for (const element of elements) {
    const name = getComputedStyle(element).animationName;
    for (const part of name.split(",")) if (part.trim() && part.trim() !== "none") animations.add(part.trim());
  }
  const usedKeyframes = Array.from(animations)
    .map((name) => keyframes.get(name))
    .filter((text): text is string => Boolean(text));

  const css = [...rules, ...usedKeyframes].join("\n\n");
  const variableNames = new Set(Array.from(css.matchAll(/var\((--[\w-]+)/g), (match) => match[1] ?? ""));
  const rootStyle = getComputedStyle(root);
  const variables = Array.from(variableNames)
    .filter(Boolean)
    .map((name) => `${name}: ${rootStyle.getPropertyValue(name).trim() || "(sin valor aquí)"};`);
  const note = skippedSheets ? `/* ${skippedSheets} hoja(s) de otro dominio no se pudieron leer: sus reglas faltan. */\n\n` : "";
  return { css: note + css, variables };
};

// ── React: the components that render this part (those inside it and the ones wrapping it), each with its props,
// its hooks' current values and its own code.

const formatValue = (value: unknown): string => {
  if (typeof value === "function") return `ƒ ${value.name || "anónima"}()`;
  if (value === null || value === undefined) return String(value);
  if (typeof value === "object") {
    if ("$$typeof" in (value as object)) return "<ReactElement>";
    if (Array.isArray(value)) return `Array(${value.length})`;
    try {
      const text = JSON.stringify(value);
      return text.length > MAX_PROP_CHARS ? `${text.slice(0, MAX_PROP_CHARS)}…` : text;
    } catch {
      return `{${Object.keys(value as object).slice(0, 5).join(", ")}}`;
    }
  }
  const text = JSON.stringify(value) ?? String(value);
  return text.length > MAX_PROP_CHARS ? `${text.slice(0, MAX_PROP_CHARS)}…` : text;
};

// memo() and forwardRef() wrap the real function: unwrap to read the code you'd write.
const innerType = (type: unknown): unknown => {
  if (!type || typeof type !== "object") return type;
  const wrapped = type as { type?: unknown; render?: unknown };
  return innerType(wrapped.type ?? wrapped.render ?? null) ?? type;
};

const hooksOf = (fiber: Fiber) => {
  const values: Array<string> = [];
  let hook = fiber.memoizedState as { memoizedState?: unknown; queue?: unknown; next?: unknown } | null;
  while (hook && typeof hook === "object" && values.length < MAX_HOOKS) {
    // useState/useReducer have a queue; effects and refs show up too, labelled by shape.
    const state = hook.memoizedState;
    if (hook.queue) values.push(`estado: ${formatValue(state)}`);
    else if (state && typeof state === "object" && "current" in (state as object)) values.push(`ref: ${formatValue((state as { current: unknown }).current)}`);
    else if (state && typeof state === "object" && "create" in (state as object)) values.push("efecto");
    else if (Array.isArray(state) && state.length === 2) values.push(`memo: ${formatValue(state[0])}`);
    hook = (hook.next as typeof hook) ?? null;
  }
  return values;
};

const debugLocation = (fiber: Fiber) => {
  const source = (fiber as unknown as { _debugSource?: { fileName?: string; lineNumber?: number } })._debugSource;
  return source?.fileName ? `${source.fileName}:${source.lineNumber ?? 0}` : "";
};

const collectFibers = (root: Element) => {
  const rootFiber = getFiberFromElement(root);
  const found: Array<Fiber> = [];
  const seen = new Set<unknown>();
  const take = (fiber: Fiber) => {
    const type = innerType(fiber.type);
    if (!isCompositeFiber(fiber) || typeof type !== "function" || seen.has(type)) return;
    seen.add(type);
    found.push(fiber);
  };
  // Inside: the subtree below the element's own fiber.
  if (rootFiber) {
    const stack: Array<Fiber> = rootFiber.child ? [rootFiber.child] : [];
    while (stack.length && found.length < MAX_COMPONENTS) {
      const fiber = stack.pop() as Fiber;
      take(fiber);
      if (fiber.sibling) stack.push(fiber.sibling);
      if (fiber.child) stack.push(fiber.child);
    }
  }
  // Around: the components that wrap it, nearest first.
  let parent = rootFiber?.return ?? null;
  let wrappers = 0;
  while (parent && wrappers < 4 && found.length < MAX_COMPONENTS) {
    if (isCompositeFiber(parent)) {
      take(parent);
      wrappers += 1;
    }
    parent = parent.return;
  }
  return { rootFiber, fibers: found };
};

const collectHandlers = (root: Element) => {
  const handlers: Array<FeatureHandler> = [];
  const seen = new Set<unknown>();
  for (const element of [root, ...Array.from(root.querySelectorAll("*"))]) {
    if (handlers.length >= MAX_HANDLERS) break;
    const propsKey = Object.keys(element).find((key) => key.startsWith("__reactProps$"));
    const props = propsKey ? ((element as unknown as Record<string, Record<string, unknown>>)[propsKey] ?? {}) : {};
    for (const [key, value] of Object.entries(props)) {
      if (!/^on[A-Z]/.test(key) || typeof value !== "function" || seen.has(value)) continue;
      seen.add(value);
      handlers.push({ element: describeNode(element), event: key, code: clip(String(value), MAX_HANDLER_CHARS) });
    }
  }
  return handlers;
};

// ── Compiled code → original file: find which loaded script holds a function's text, then read that script's
// source map (when the site publishes it) to get the original file it was compiled from.

const withTimeout = (url: string) => {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  return fetch(url, { signal: controller.signal, credentials: "same-origin" }).finally(() => window.clearTimeout(timer));
};

const scriptCache = new Map<string, Promise<string>>();
const readScript = (url: string) => {
  const cached = scriptCache.get(url);
  if (cached) return cached;
  const loading = withTimeout(url)
    .then((response) => (response.ok ? response.text() : ""))
    .then((text) => (text.length > MAX_SCRIPT_BYTES ? "" : text))
    .catch(() => "");
  scriptCache.set(url, loading);
  return loading;
};

const scriptUrls = () => {
  const urls = new Set<string>();
  for (const script of Array.from(document.scripts)) if (script.src) urls.add(script.src);
  for (const entry of performance.getEntriesByType("resource") as Array<PerformanceResourceTiming>) {
    if (entry.initiatorType === "script" || /\.m?js(\?|$)/.test(entry.name)) urls.add(entry.name);
  }
  return Array.from(urls).filter((url) => !url.includes("react-scan") && !url.includes("auto.global"));
};

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const decodeVlq = (segment: string) => {
  const values: Array<number> = [];
  let value = 0;
  let shift = 0;
  for (const char of segment) {
    const digit = BASE64.indexOf(char);
    value += (digit & 31) << shift;
    if (digit & 32) shift += 5;
    else {
      values.push(value & 1 ? -(value >> 1) : value >> 1);
      value = 0;
      shift = 0;
    }
  }
  return values;
};

interface SourceMap {
  sources: Array<string>;
  sourcesContent?: Array<string | null>;
  mappings: string;
  sections?: unknown;
}

// The original source index for a generated line/column, walking the VLQ mappings up to that point.
const originalSourceAt = (map: SourceMap, line: number, column: number) => {
  let sourceIndex = 0;
  let best = -1;
  const lines = map.mappings.split(";");
  for (let lineIndex = 0; lineIndex <= line && lineIndex < lines.length; lineIndex += 1) {
    let generatedColumn = 0;
    for (const segment of (lines[lineIndex] ?? "").split(",")) {
      if (!segment) continue;
      const [columnDelta = 0, sourceDelta] = decodeVlq(segment);
      generatedColumn += columnDelta;
      if (sourceDelta === undefined) continue;
      sourceIndex += sourceDelta;
      if (lineIndex < line || generatedColumn <= column) best = sourceIndex;
    }
  }
  return best;
};

const mapCache = new Map<string, Promise<SourceMap | null>>();
const readSourceMap = (scriptUrl: string, scriptText: string) => {
  const cached = mapCache.get(scriptUrl);
  if (cached) return cached;
  const reference = /\/\/[#@]\s*sourceMappingURL=(\S+)\s*$/m.exec(scriptText.slice(-2000))?.[1];
  const loading = (async () => {
    if (!reference) return null;
    try {
      if (reference.startsWith("data:")) return JSON.parse(atob(reference.split(",")[1] ?? "")) as SourceMap;
      const response = await withTimeout(new URL(reference, scriptUrl).href);
      if (!response.ok) return null;
      const map = (await response.json()) as SourceMap;
      return map.mappings ? map : null;
    } catch {
      return null;
    }
  })();
  mapCache.set(scriptUrl, loading);
  return loading;
};

const locateCode = async (code: string) => {
  const probe = code.slice(0, SOURCE_PROBE_CHARS);
  if (probe.length < 20) return { location: "", original: null, hasMap: false };
  for (const url of scriptUrls()) {
    const text = await readScript(url);
    const index = text ? text.indexOf(probe) : -1;
    if (index < 0) continue;
    const before = text.slice(0, index);
    const line = (before.match(/\n/g) ?? []).length;
    const column = index - (before.lastIndexOf("\n") + 1);
    const place = `${url.replace(window.location.origin, "")}:${line + 1}:${column + 1}`;
    const map = await readSourceMap(url, text);
    if (!map) return { location: place, original: null, hasMap: false };
    const sourceIndex = originalSourceAt(map, line, column);
    const file = map.sources[sourceIndex];
    const content = map.sourcesContent?.[sourceIndex];
    return { location: place, original: file && content ? { file, code: clip(content, MAX_ORIGINAL_CHARS) } : null, hasMap: true };
  }
  return { location: "", original: null, hasMap: false };
};

export const buildFeaturePack = async (root: Element, onProgress?: (step: string) => void): Promise<FeaturePack> => {
  onProgress?.("Leyendo el HTML y el CSS");
  const html = root instanceof HTMLElement ? getCleanOuterHtml(root) : root.outerHTML;
  const { css, variables } = collectCss(root);
  const rect = root.getBoundingClientRect();

  onProgress?.("Buscando los componentes de React");
  const { rootFiber, fibers } = collectFibers(root);
  const handlers = collectHandlers(root);

  const components: Array<FeatureComponent> = [];
  let sourceMaps = 0;
  for (const [index, fiber] of fibers.entries()) {
    onProgress?.(`Leyendo el código compilado (${index + 1} de ${fibers.length})`);
    const type = innerType(fiber.type) as (...args: Array<unknown>) => unknown;
    const code = String(type);
    const found = await locateCode(code);
    if (found.hasMap) sourceMaps += 1;
    components.push({
      name: getDisplayName(fiber.type) ?? type.name ?? "Anónimo",
      props: Object.entries((fiber.memoizedProps ?? {}) as Record<string, unknown>)
        .filter(([key]) => key !== "children")
        .slice(0, 20)
        .map(([key, value]) => `${key}: ${formatValue(value)}`),
      hooks: hooksOf(fiber),
      code: clip(code, MAX_CODE_CHARS),
      location: debugLocation(fiber) || found.location,
      original: found.original,
    });
  }

  const nearest = rootFiber ? fibers[0] : undefined;
  return {
    name: nearest ? (getDisplayName(nearest.type) ?? describeNode(root)) : describeNode(root),
    url: window.location.href,
    selector: shortSelector(root),
    size: `${Math.round(rect.width)}×${Math.round(rect.height)} px`,
    frameworks: detectFrameworks(),
    html: clip(html, MAX_HTML_CHARS),
    css,
    variables,
    components,
    handlers,
    sourceMaps,
  };
};

const fence = (language: string, text: string) => `\`\`\`${language}\n${text.replace(/```/g, "ʼʼʼ")}\n\`\`\``;

export type FeatureSection = "html" | "css" | "variables" | "components" | "handlers";

// `omit` leaves whole sections out of the pack (the dialog's "Incluye" checks).
export const featurePackMarkdown = (pack: FeaturePack, omit: ReadonlySet<FeatureSection> = new Set()) =>
  [
    `# Feature extraída: ${pack.name}`,
    "",
    `- Página: ${pack.url}`,
    `- Elemento: \`${pack.selector}\` (${pack.size})`,
    `- Tecnologías: ${pack.frameworks.join(", ") || "no detectadas"}`,
    `- Componentes: ${pack.components.length} · manejadores: ${pack.handlers.length} · con código original (source map): ${pack.components.filter((component) => component.original).length}`,
    ...(omit.size ? [`- Secciones que no van en este paquete: ${[...omit].join(", ")}`] : []),
    "",
    "Es material de referencia para recrear cómo funciona esta parte en limpio: reconstruye la función y el comportamiento con tu propio código y diseño; no copies textos, marca ni recursos del original.",
    ...(omit.has("html") ? [] : ["", "## HTML", fence("html", pack.html)]),
    ...(omit.has("css") ? [] : ["", "## CSS que lo afecta", fence("css", pack.css || "/* sin reglas legibles */")]),
    ...(omit.has("variables") || !pack.variables.length ? [] : ["", "### Variables CSS (valor en el elemento)", fence("css", pack.variables.join("\n"))]),
    ...(omit.has("components")
      ? []
      : [
          "",
          "## Componentes de React",
          ...(pack.components.length
            ? pack.components.flatMap((component) => [
                "",
                `### ${component.name}${component.location ? ` · \`${component.location}\`` : ""}`,
                ...(component.props.length ? ["Props:", ...component.props.map((prop) => `- ${prop}`)] : []),
                ...(component.hooks.length ? ["Hooks (valor actual):", ...component.hooks.map((hook) => `- ${hook}`)] : []),
                ...(component.original ? [`Código original (${component.original.file}):`, fence("tsx", component.original.code)] : []),
                "Código compilado:",
                fence("js", component.code),
              ])
            : ["", "No encontré componentes de React (la página no usa React o lo esconde)."]),
        ]),
    ...(omit.has("handlers") || !pack.handlers.length
      ? []
      : ["", "## Manejadores de eventos", ...pack.handlers.flatMap((handler) => ["", `### ${handler.element} · ${handler.event}`, fence("js", handler.code)])]),
  ].join("\n");

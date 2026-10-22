// Runs inside the emulated page through addInitScript, so it must stay self-contained.
export const installPageTools = () => {
  const LAYER_ID = "__mobile-lab-layer";
  const HOVER_LAYER_ID = "__mobile-lab-hover";
  const MARKER_LAYER_ID = "__mobile-lab-markers";
  const OWN_LAYER_IDS = new Set([LAYER_ID, HOVER_LAYER_ID, MARKER_LAYER_ID]);
  const PICK_COLOR = "#8e61e3";
  const OVERFLOW_COLOR = "#ef4444";
  const MARKER_COLORS: Record<string, string> = { draft: "#333", sending: "#333", pending: "#8e61e3", acknowledged: "#ffc371", resolved: "#3ecf8e", error: "#ef4444" };
  const MAX_OFFENDERS = 30;
  const MAX_COMPONENTS = 3;

  const readFiber = (element: Element) => {
    const fiberKey = Object.keys(element).find((key) => key.startsWith("__reactFiber$"));
    return fiberKey ? (element as any)[fiberKey] : null;
  };

  const readFiberName = (fiber: any): string | null => {
    const fiberType = fiber?.type;
    if (typeof fiberType === "function") return fiberType.displayName || fiberType.name || null;
    const innerType = fiberType && typeof fiberType === "object" ? fiberType.render || fiberType.type : null;
    if (typeof innerType === "function") return innerType.displayName || innerType.name || null;
    return null;
  };

  // Nearest component first, then its owners: <Hero> › <Landing> reads as a path to the element.
  const readComponentChain = (element: Element) => {
    const names: Array<string> = [];
    let fiber = readFiber(element);
    while (fiber && names.length < MAX_COMPONENTS) {
      const name = readFiberName(fiber);
      if (name && !names.includes(name)) names.push(name);
      fiber = fiber.return;
    }
    return names;
  };

  const readComponentName = (element: Element) => readComponentChain(element)[0] ?? null;

  const buildSelector = (element: Element) => {
    const parts: Array<string> = [];
    let current: Element | null = element;
    while (current && current !== document.body && parts.length < 5) {
      const tagName = current.tagName.toLowerCase();
      if (current.id) {
        parts.unshift(`${tagName}#${current.id}`);
        break;
      }
      const classNames = Array.from(current.classList).slice(0, 2);
      parts.unshift(classNames.length ? `${tagName}.${classNames.join(".")}` : tagName);
      current = current.parentElement;
    }
    return parts.join(" > ");
  };

  const MAX_TREE_NODES = 4000;
  const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "LINK", "META"]);
  const STYLE_PROPERTIES = [
    "display", "position", "flex-direction", "align-items", "justify-content", "gap", "overflow-x", "z-index",
    "width", "height", "padding", "margin",
    "font-family", "font-size", "font-weight", "line-height", "color", "text-align", "box-sizing",
    "background-color", "opacity", "border", "border-radius", "box-shadow",
  ];
  const elementIds = new WeakMap<Element, number>();
  const elementsById = new Map<number, WeakRef<Element>>();
  let nextElementId = 1;

  const getElementId = (element: Element) => {
    let elementId = elementIds.get(element);
    if (!elementId) {
      elementId = nextElementId++;
      elementIds.set(element, elementId);
      elementsById.set(elementId, new WeakRef(element));
    }
    return elementId;
  };

  const findElementById = (elementId: number) => elementsById.get(elementId)?.deref() ?? null;

  const buildLabel = (element: Element) => {
    const tagName = element.tagName.toLowerCase();
    const idPart = element.id ? `#${element.id}` : "";
    const classPart = Array.from(element.classList).slice(0, 2).map((className) => `.${className}`).join("");
    return `${tagName}${idPart}${classPart}`;
  };

  const readOwnText = (element: Element) =>
    Array.from(element.childNodes)
      .filter((childNode) => childNode.nodeType === Node.TEXT_NODE)
      .map((childNode) => childNode.textContent ?? "")
      .join(" ")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 40);

  const buildTree = () => {
    let nodeCount = 0;
    const visit = (element: Element, parentComponent: string | null): any => {
      nodeCount++;
      const component = readComponentName(element);
      const children = [];
      for (const child of Array.from(element.children)) {
        if (nodeCount >= MAX_TREE_NODES) break;
        if (SKIPPED_TAGS.has(child.tagName) || OWN_LAYER_IDS.has(child.id)) continue;
        children.push(visit(child, component));
      }
      return {
        id: getElementId(element),
        label: buildLabel(element),
        component: component && component !== parentComponent ? component : null,
        text: readOwnText(element),
        children,
      };
    };
    const root = visit(document.body, null);
    return { root, isTruncated: nodeCount >= MAX_TREE_NODES };
  };

  const readStyles = (element: Element) => {
    const computedStyle = getComputedStyle(element);
    return Object.fromEntries(STYLE_PROPERTIES.map((property) => [property, computedStyle.getPropertyValue(property)]));
  };

  const readSides = (computedStyle: CSSStyleDeclaration, prefix: string, suffix = "") =>
    ["top", "right", "bottom", "left"].map((side) => Math.round(parseFloat(computedStyle.getPropertyValue(`${prefix}-${side}${suffix}`)) || 0));

  const readBox = (element: Element) => {
    const computedStyle = getComputedStyle(element);
    const padding = readSides(computedStyle, "padding");
    const border = readSides(computedStyle, "border", "-width");
    const rect = element.getBoundingClientRect();
    return {
      margin: readSides(computedStyle, "margin"),
      border,
      padding,
      width: Math.max(0, Math.round(rect.width - padding[1] - padding[3] - border[1] - border[3])),
      height: Math.max(0, Math.round(rect.height - padding[0] - padding[2] - border[0] - border[2])),
    };
  };

  const describeElement = (element: Element) => {
    const rect = element.getBoundingClientRect();
    const components = readComponentChain(element);
    return {
      nodeId: getElementId(element),
      styles: readStyles(element),
      box: readBox(element),
      selector: buildSelector(element),
      label: buildLabel(element),
      component: components[0] ?? null,
      components,
      tag: element.tagName.toLowerCase(),
      text: (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 80),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      rect: { left: Math.round(rect.left), top: Math.round(rect.top), width: Math.round(rect.width), height: Math.round(rect.height) },
    };
  };

  const getLayer = (layerId: string) => {
    let layer = document.getElementById(layerId);
    if (!layer) {
      layer = document.createElement("div");
      layer.id = layerId;
      layer.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none;";
      document.documentElement.appendChild(layer);
    }
    return layer;
  };

  const drawBox = (element: Element, layerId: string, outline: string, fill: string, label: string, labelColor: string) => {
    const rect = element.getBoundingClientRect();
    const box = document.createElement("div");
    box.style.cssText = `position:absolute;left:${rect.left + window.scrollX}px;top:${rect.top + window.scrollY}px;width:${rect.width}px;height:${rect.height}px;outline:${outline};background:${fill};border-radius:3px;`;
    if (label) {
      const tag = document.createElement("span");
      tag.textContent = label;
      tag.style.cssText = `position:absolute;left:-2px;bottom:calc(100% + 4px);font:10px/18px Menlo,Consolas,monospace;padding:0 6px;background:${labelColor};color:#fff;white-space:nowrap;border-radius:5px;`;
      box.appendChild(tag);
    }
    getLayer(layerId).appendChild(box);
  };

  const markElement = (element: Element, color: string, label: string) =>
    drawBox(element, LAYER_ID, `1.5px solid ${color}`, `${color}1a`, label, color);

  const pickLabel = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return `${buildLabel(element)} ${Math.round(rect.width)}×${Math.round(rect.height)}`;
  };

  const clearMarks = () => {
    document.getElementById(LAYER_ID)?.remove();
    document.getElementById(HOVER_LAYER_ID)?.remove();
  };

  const isOwnElement = (element: Element) => Boolean(element.closest(`#${LAYER_ID}, #${HOVER_LAYER_ID}, #${MARKER_LAYER_ID}`));

  const hoverAt = (x: number, y: number) => {
    document.getElementById(HOVER_LAYER_ID)?.remove();
    const target = document.elementFromPoint(x, y);
    if (!target || isOwnElement(target)) return;
    drawBox(target, HOVER_LAYER_ID, "1px dashed #777", "transparent", "", "");
  };

  // Reads everything before drawing the mark: drawing first would force a second layout for every measurement.
  const pickAt = (x: number, y: number, shouldMark = true) => {
    clearMarks();
    const target = document.elementFromPoint(x, y);
    if (!target) return null;
    const description = describeElement(target);
    if (shouldMark) markElement(target, PICK_COLOR, pickLabel(target));
    return description;
  };

  const isClippedByAncestor = (element: Element) => {
    let ancestor = element.parentElement;
    while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
      const overflowX = getComputedStyle(ancestor).overflowX;
      if (overflowX !== "visible") return true;
      ancestor = ancestor.parentElement;
    }
    return false;
  };

  // Tooltip layers and decorative glows sit off screen on purpose and never cause a real horizontal scroll.
  const isDecorative = (element: Element) =>
    getComputedStyle(element).pointerEvents === "none" || Boolean(element.closest("[aria-hidden='true']"));

  const findOverflow = () => {
    clearMarks();
    const viewportWidth = document.documentElement.clientWidth;
    const isOutside = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && (rect.right > viewportWidth + 1 || rect.left < -1);
    };
    const offenders = [];
    for (const element of Array.from(document.body.querySelectorAll("*"))) {
      if (offenders.length >= MAX_OFFENDERS) break;
      if (isOwnElement(element) || !isOutside(element) || isDecorative(element)) continue;
      const parent = element.parentElement;
      if (parent && parent !== document.body && isOutside(parent)) continue;
      if (isClippedByAncestor(element)) continue;
      const rect = element.getBoundingClientRect();
      const overflowPx = Math.round(Math.max(rect.right - viewportWidth, -rect.left));
      const description = describeElement(element);
      markElement(element, OVERFLOW_COLOR, `+${overflowPx}px ${description.component ?? description.tag}`);
      offenders.push({ ...description, overflowPx });
    }
    return {
      viewportWidth,
      scrollWidth: document.documentElement.scrollWidth,
      offenders,
    };
  };

  const highlightNode = (elementId: number) => {
    clearMarks();
    const element = findElementById(elementId);
    if (!element) return;
    markElement(element, PICK_COLOR, pickLabel(element));
  };

  const selectNode = (elementId: number, shouldMark = true) => {
    const element = findElementById(elementId);
    if (!element) return null;
    element.scrollIntoView({ block: "nearest", inline: "nearest" });
    const description = describeElement(element);
    if (shouldMark) highlightNode(elementId);
    return description;
  };

  const setMarkers = (markers: Array<{ nodeId: number | null; number: number; state: string; isSelected: boolean }>) => {
    document.getElementById(MARKER_LAYER_ID)?.remove();
    for (const marker of markers) {
      const element = marker.nodeId === null ? null : findElementById(marker.nodeId);
      if (!element) continue;
      const rect = element.getBoundingClientRect();
      const maxLeft = document.documentElement.clientWidth - 26;
      const color = marker.isSelected ? PICK_COLOR : MARKER_COLORS[marker.state] ?? "#333";
      const badge = document.createElement("div");
      badge.textContent = String(marker.number);
      badge.style.cssText = `position:absolute;left:${Math.min(maxLeft, Math.max(4, rect.right - 11)) + window.scrollX}px;top:${Math.max(4, rect.top - 11) + window.scrollY}px;width:22px;height:22px;display:grid;place-items:center;border-radius:50% 50% 50% 4px;background:${marker.isSelected ? PICK_COLOR : "#141414"};border:1.5px solid ${color};color:${marker.isSelected || marker.state === "draft" ? "#fff" : color};font:600 11px/1 Menlo,Consolas,monospace;box-shadow:0 2px 8px rgba(0,0,0,.35);`;
      getLayer(MARKER_LAYER_ID).appendChild(badge);
    }
  };

  (window as any).__mobileLab = { pickAt, hoverAt, findOverflow, clearMarks, buildTree, highlightNode, selectNode, setMarkers, findElementById, getElementId };
};

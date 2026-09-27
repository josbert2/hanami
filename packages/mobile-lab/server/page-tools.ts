// Runs inside the emulated page through addInitScript, so it must stay self-contained.
export const installPageTools = () => {
  const LAYER_ID = "__mobile-lab-layer";
  const PICK_COLOR = "#8e61e3";
  const OVERFLOW_COLOR = "#ef4444";
  const MAX_OFFENDERS = 30;

  const readComponentName = (element: Element) => {
    const fiberKey = Object.keys(element).find((key) => key.startsWith("__reactFiber$"));
    let fiber = fiberKey ? (element as any)[fiberKey] : null;
    while (fiber) {
      const fiberType = fiber.type;
      if (typeof fiberType === "function") return fiberType.displayName || fiberType.name || null;
      const innerType = fiberType && typeof fiberType === "object" ? fiberType.render || fiberType.type : null;
      if (typeof innerType === "function") return innerType.displayName || innerType.name || null;
      fiber = fiber.return;
    }
    return null;
  };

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
    "display", "position", "width", "height", "margin", "padding", "box-sizing", "flex-direction", "gap",
    "font-size", "line-height", "font-weight", "color", "background-color", "overflow-x", "z-index",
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
        if (SKIPPED_TAGS.has(child.tagName) || child.id === LAYER_ID) continue;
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

  const describeElement = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return {
      nodeId: getElementId(element),
      styles: readStyles(element),
      selector: buildSelector(element),
      component: readComponentName(element),
      tag: element.tagName.toLowerCase(),
      text: (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 80),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };
  };

  const getLayer = () => {
    let layer = document.getElementById(LAYER_ID);
    if (!layer) {
      layer = document.createElement("div");
      layer.id = LAYER_ID;
      layer.style.cssText =
        "position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;pointer-events:none;";
      document.documentElement.appendChild(layer);
    }
    return layer;
  };

  const markElement = (element: Element, color: string, label: string) => {
    const rect = element.getBoundingClientRect();
    const box = document.createElement("div");
    box.style.cssText = `position:absolute;left:${rect.left + window.scrollX}px;top:${rect.top + window.scrollY}px;width:${rect.width}px;height:${rect.height}px;outline:2px solid ${color};background:${color}22;border-radius:2px;`;
    const tag = document.createElement("span");
    tag.textContent = label;
    tag.style.cssText = `position:absolute;left:-2px;bottom:100%;font:10px/15px Menlo,Consolas,monospace;padding:0 4px;background:${color};color:#fff;white-space:nowrap;border-radius:2px 2px 0 0;`;
    box.appendChild(tag);
    getLayer().appendChild(box);
  };

  const clearMarks = () => document.getElementById(LAYER_ID)?.remove();

  const pickAt = (x: number, y: number) => {
    clearMarks();
    const target = document.elementFromPoint(x, y);
    if (!target) return null;
    const description = describeElement(target);
    markElement(target, PICK_COLOR, description.component ? `<${description.component}> ${description.tag}` : description.tag);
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
      if (element.closest(`#${LAYER_ID}`) || !isOutside(element)) continue;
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
    const component = readComponentName(element);
    markElement(element, PICK_COLOR, component ? `<${component}> ${buildLabel(element)}` : buildLabel(element));
  };

  const selectNode = (elementId: number) => {
    const element = findElementById(elementId);
    if (!element) return null;
    element.scrollIntoView({ block: "nearest", inline: "nearest" });
    highlightNode(elementId);
    return describeElement(element);
  };

  (window as any).__mobileLab = { pickAt, findOverflow, clearMarks, buildTree, highlightNode, selectNode };
};

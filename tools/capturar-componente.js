// Component capturer (sibling of detectar-streaming.js). Paste it in the DevTools console, then click the part of
// the page you want (hovering highlights it; Esc cancels). For ~3 s it records the component and downloads a JSON:
//   • its structure (tags, roles, aria-labels, classes, boxes), a few levels deep,
//   • key computed styles of each node (transform, transition, animation, colors, radius, shadows, filters),
//   • every running animation (Web Animations API: keyframes, duration, delay, easing),
//   • canvases as PNG frames over time (to see avatars and anything drawn by hand),
//   • what changes while you interact (attributes and inline styles), if you click around during the 3 s.
// window.__componentReport keeps it; __downloadComponentReport() downloads it again.
(() => {
  const RECORD_MS = 3000;
  const MAX_DEPTH = 7;
  const MAX_NODES = 400;
  const MAX_CANVASES = 16;
  const CANVAS_FRAMES = [0, 600, 1200, 2400];
  const STYLE_KEYS = ["display", "position", "transform", "transformOrigin", "transition", "animation", "opacity", "color", "backgroundColor", "backgroundImage", "borderRadius", "boxShadow", "filter", "backdropFilter", "maskImage", "clipPath", "fontFamily", "fontSize", "fontWeight", "gap", "padding", "width", "height"];
  const SKIP_VALUES = new Set(["none", "normal", "auto", "0px", "rgba(0, 0, 0, 0)", "static", "all 0s ease 0s", "none 0s ease 0s 1 normal none running"]);

  const overlay = Object.assign(document.createElement("div"), { style: "position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #c6f432;background:rgba(198,244,50,.08);border-radius:6px;transition:all 60ms" });
  const hint = Object.assign(document.createElement("div"), { textContent: "Haz clic en el componente que quieres capturar · Esc cancela", style: "position:fixed;z-index:2147483647;left:50%;top:12px;transform:translateX(-50%);padding:6px 12px;border-radius:99px;background:#111;color:#c6f432;font:500 12px system-ui" });
  document.body.append(overlay, hint);
  const move = (event) => {
    const rect = event.target.getBoundingClientRect();
    Object.assign(overlay.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  };
  const stop = () => {
    document.removeEventListener("mousemove", move, true);
    document.removeEventListener("click", pick, true);
    document.removeEventListener("keydown", cancel, true);
    overlay.remove();
  };
  const cancel = (event) => {
    if (event.key !== "Escape") return;
    stop();
    hint.remove();
  };
  const pick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    stop();
    hint.textContent = "Grabando 3 s… (puedes interactuar con el componente)";
    void record(event.target);
  };
  document.addEventListener("mousemove", move, true);
  document.addEventListener("click", pick, true);
  document.addEventListener("keydown", cancel, true);

  const describe = (element, depth, budget) => {
    if (budget.count++ > MAX_NODES) return null;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const styles = {};
    for (const key of STYLE_KEYS) if (style[key] && !SKIP_VALUES.has(style[key])) styles[key] = style[key];
    const node = {
      tag: element.tagName.toLowerCase(),
      ...(element.id && { id: element.id }),
      ...(element.getAttribute("role") && { role: element.getAttribute("role") }),
      ...(element.getAttribute("aria-label") && { label: element.getAttribute("aria-label") }),
      ...(element.className && typeof element.className === "string" && { classes: element.className.slice(0, 300) }),
      ...(element.getAttribute("style") && { inline: element.getAttribute("style").slice(0, 300) }),
      box: [Math.round(rect.x), Math.round(rect.y), Math.round(rect.width), Math.round(rect.height)],
      styles,
    };
    const text = [...element.childNodes].filter((child) => child.nodeType === 3).map((child) => child.textContent.trim()).join(" ").trim();
    if (text) node.text = text.slice(0, 120);
    if (depth < MAX_DEPTH) {
      const children = [...element.children].map((child) => describe(child, depth + 1, budget)).filter(Boolean);
      if (children.length) node.children = children;
    }
    return node;
  };

  const record = async (root) => {
    const startedAt = performance.now();
    const changes = [];
    const observer = new MutationObserver((records) => {
      for (const change of records.slice(0, 50)) {
        if (change.type !== "attributes") continue;
        changes.push({ t: Math.round(performance.now() - startedAt), attribute: change.attributeName, target: change.target.getAttribute?.("aria-label") || change.target.tagName?.toLowerCase(), value: String(change.target.getAttribute?.(change.attributeName) ?? "").slice(0, 200) });
      }
    });
    observer.observe(root, { attributes: true, subtree: true, attributeFilter: ["style", "class", "aria-pressed", "aria-selected", "aria-checked", "data-state", "data-selected"] });
    const canvases = [...root.querySelectorAll("canvas"), ...(root.tagName === "CANVAS" ? [root] : [])].slice(0, MAX_CANVASES);
    const frames = canvases.map((canvas) => ({ label: canvas.getAttribute("aria-label") || canvas.closest("[aria-label]")?.getAttribute("aria-label") || "", size: [canvas.width, canvas.height], frames: [] }));
    const grab = (time) => {
      canvases.forEach((canvas, index) => {
        try {
          frames[index].frames.push({ t: time, png: canvas.toDataURL("image/png") });
        } catch {
          frames[index].frames.push({ t: time, png: null, note: "canvas protegido (otro origen)" });
        }
      });
    };
    for (const time of CANVAS_FRAMES) setTimeout(() => grab(time), time);
    await new Promise((resolve) => setTimeout(resolve, RECORD_MS));
    observer.disconnect();
    const animations = root.getAnimations({ subtree: true }).slice(0, 60).map((animation) => {
      const timing = animation.effect?.getTiming?.() ?? {};
      return { name: animation.animationName ?? animation.transitionProperty ?? "", target: animation.effect?.target?.getAttribute?.("aria-label") || animation.effect?.target?.tagName?.toLowerCase(), duration: timing.duration, delay: timing.delay, easing: timing.easing, iterations: timing.iterations, keyframes: animation.effect?.getKeyframes?.().map(({ computedOffset, composite, ...frame }) => frame) };
    });
    const report = { page: location.href, capturedAt: new Date().toISOString(), structure: describe(root, 0, { count: 0 }), animations, changes, canvases: frames };
    window.__componentReport = report;
    window.__downloadComponentReport = () => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
      link.download = `componente-${location.hostname}-${Date.now()}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    };
    window.__downloadComponentReport();
    hint.textContent = `Listo: ${report.canvases.length} canvas, ${animations.length} animaciones, ${changes.length} cambios. JSON descargado.`;
    setTimeout(() => hint.remove(), 3500);
    console.log("Captura en window.__componentReport", report);
  };
})();

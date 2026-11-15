import { useEffect } from "react";

// Draws every .mermaid-card in the page. Mermaid (~1 MB) loads only the first time a diagram shows up. A message still
// streaming is skipped (its code is half-written); re-renders of the same code come from the cache, so it doesn't blink.
const svgByCode = new Map<string, string>();
let mermaidPromise: Promise<typeof import("mermaid").default> | null = null;
let renderCount = 0;

const loadMermaid = () => {
  mermaidPromise ??= import("mermaid").then(({ default: mermaid }) => {
    const isLight = document.documentElement.dataset.scheme === "light";
    mermaid.initialize({
      startOnLoad: false,
      look: "classic",
      flowchart: { curve: "basis", padding: 14 },
      securityLevel: "strict",
      theme: "base",
      fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif",
      themeVariables: isLight
        ? { primaryColor: "#f4f4f5", primaryBorderColor: "#d4d4d8", primaryTextColor: "#17171a", lineColor: "#8b8b90", fontSize: "13px" }
        : { darkMode: true, background: "transparent", primaryColor: "#141518", primaryBorderColor: "#2a2b30", primaryTextColor: "#ededee", secondaryColor: "#1a1b1f", tertiaryColor: "#101114", lineColor: "#6f7076", textColor: "#a1a1a6", edgeLabelBackground: "#0b0c0e", clusterBkg: "#101114", clusterBorder: "#2a2b30", fontSize: "13px" },
    });
    return mermaid;
  });
  return mermaidPromise;
};

const drawCard = async (card: HTMLElement) => {
  const target = card.querySelector<HTMLElement>(".mermaid-diagram");
  const code = card.querySelector("code")?.textContent?.trim() ?? "";
  if (!target || !code || card.dataset.drawn === code) return;
  card.dataset.drawn = code;
  const cached = svgByCode.get(code);
  if (cached) {
    target.innerHTML = cached;
    return;
  }
  card.classList.add("is-loading");
  try {
    const mermaid = await loadMermaid();
    const { svg } = await mermaid.render(`mermaid-${++renderCount}`, code);
    svgByCode.set(code, svg);
    if (card.isConnected) target.innerHTML = svg;
  } catch {
    // A diagram Mermaid can't read falls back to its code.
    card.dataset.view = "code";
    card.classList.add("is-broken");
  } finally {
    card.classList.remove("is-loading");
  }
};

const drawAll = () => {
  for (const card of document.querySelectorAll<HTMLElement>(".mermaid-card")) if (!card.closest(".streaming")) void drawCard(card);
};

export const MermaidDiagrams = () => {
  useEffect(() => {
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(drawAll);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    drawAll();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") for (const card of document.querySelectorAll(".mermaid-card.is-zoomed")) card.classList.remove("is-zoomed");
    };
    document.addEventListener("keydown", onKey);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  return null;
};

import type { ComponentType } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

// Every frame of a mockup (data-frame) gets a stable id from its label («Variante 2 · Pulida · Vacío» → v2-pulida-vacio)
// and a tag with that id and its path, so a variant can be linked (/api/mockups/<mockup>#v2-pulida-vacio), shared or
// named to an agent. A frame that already has an id keeps it.
const TAG_CLASS = "lens-frame-tag";
const TAG_CSS = `
.${TAG_CLASS} { position: absolute; top: 8px; right: 8px; z-index: 50; display: grid; gap: 1px; max-width: min(360px, 70%); padding: 5px 9px; border: 1px solid #0b0b0b1c; border-radius: 10px; background: #fffffff0; color: #2a2a2b; font: 500 11.5px/1.35 ui-monospace, "IBM Plex Mono", monospace; text-align: left; cursor: copy; box-shadow: 0 1px 2px #0b0b0b14; }
.${TAG_CLASS} small { overflow: hidden; color: #6f6f74; font: inherit; font-weight: 400; text-overflow: ellipsis; white-space: nowrap; }
.${TAG_CLASS}:hover { border-color: #0b0b0b40; }
.${TAG_CLASS}[data-copied] small { color: #00a862; }
`;

const slugOf = (label: string) =>
  label
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .replace(/^variante-(\d+)/, "v$1")
    .slice(0, 60)
    .replace(/-$/, "") || "cuadro";

// The page's own path (/api/mockups/<id>). The artboards show it from a blob whose first <base> points at it; a
// direct page may carry another <base> (the project's folder, for its images), so there the location is the truth.
const pagePath = () => new URL(location.protocol === "blob:" ? document.baseURI : location.href).pathname;

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const field = Object.assign(document.createElement("textarea"), { value: text });
    document.body.append(field);
    field.select();
    document.execCommand("copy");
    field.remove();
  }
};

const tagFrames = (root: HTMLElement) => {
  const used = new Set<string>();
  for (const frame of root.querySelectorAll<HTMLElement>("[data-frame]")) {
    if (!frame.id) {
      const base = slugOf(frame.dataset.frame ?? "");
      let id = base;
      for (let n = 2; used.has(id) || (document.getElementById(id) && document.getElementById(id) !== frame); n += 1) id = `${base}-${n}`;
      frame.id = id;
    }
    used.add(frame.id);
    const path = `${pagePath()}#${frame.id}`;
    let tag = frame.querySelector<HTMLButtonElement>(`:scope > .${TAG_CLASS}`);
    if (tag?.dataset.path === path) continue;
    if (!tag) {
      tag = document.createElement("button");
      tag.type = "button";
      tag.className = TAG_CLASS;
      tag.addEventListener("click", (event) => {
        event.stopPropagation();
        const button = event.currentTarget as HTMLButtonElement;
        void copy(new URL(button.dataset.path ?? "", location.protocol === "blob:" ? document.baseURI : location.href).href).then(() => {
          button.dataset.copied = "";
          button.querySelector("small")!.textContent = "Link copiado";
          window.setTimeout(() => {
            delete button.dataset.copied;
            button.querySelector("small")!.textContent = button.dataset.path ?? "";
          }, 1400);
        });
      });
      if (getComputedStyle(frame).position === "static") frame.style.position = "relative";
      frame.append(tag);
    }
    tag.dataset.path = path;
    tag.title = `Copiar el link de «${frame.dataset.frame}»`;
    tag.replaceChildren(Object.assign(document.createElement("b"), { textContent: `#${frame.id}` }), Object.assign(document.createElement("small"), { textContent: path }));
  }
};

// Renders a React mockup (or a catalog component's Ejemplo) in the page Workspaces serves for it. The render is
// synchronous so the frames (data-frame) are in the DOM by the page's load event, which is when the view reads them.
export const mount = (module: Record<string, unknown>, exportName = "default") => {
  const container = document.getElementById("root") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "root" }));
  const Component = (module[exportName] ?? module.default) as ComponentType | undefined;
  if (typeof Component !== "function") {
    container.textContent = `Este archivo no exporta ${exportName === "default" ? "un componente por defecto (export default)" : `«${exportName}»`}.`;
    return;
  }
  // A catalog piece (its Ejemplo) sits centered in its tile; a mockup is a whole page.
  if (exportName !== "default") Object.assign(document.body.style, { margin: "0", minHeight: "100dvh", display: "grid", placeItems: "center", padding: "24px", boxSizing: "border-box" });
  const root = createRoot(container);
  flushSync(() => root.render(<Component />));
  if (exportName !== "default") return;
  document.head.append(Object.assign(document.createElement("style"), { textContent: TAG_CSS }));
  tagFrames(container);
  // Frames added or renamed by a hot update get theirs too (tagging again changes nothing, so it settles).
  new MutationObserver(() => tagFrames(container)).observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-frame"] });
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
};

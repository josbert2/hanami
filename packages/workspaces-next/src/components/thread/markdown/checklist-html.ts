import type { ParsedChecklistBlock } from "../checklist/checklist-parse";
import { escapeHtml } from "../utils/escape-html";
import { inlineMarkdown } from "./inline-markdown";

const html = (text: string) => inlineMarkdown(escapeHtml(text));

// A checklist block in the answer: the plan's compact card (the whole list lives in the plan panel). This static copy
// shows while Claude writes it, and outside the thread (Conocimiento, the plan of ExitPlanMode); in a finished answer
// the interactive card mounts in this frame.
export const checklistHtml = (block: ParsedChecklistBlock, index: number) => {
  const items = block.groups.flatMap((group) => group.items);
  const done = items.filter((item) => item.status === "done").length;
  const isPhased = block.groups.length > 1;
  const title = isPhased ? `Plan en ${block.groups.length} fases` : (block.groups[0]?.title ?? "Lista de tareas");
  const next = items.find((item) => item.status === "running") ?? items.find((item) => item.status !== "done");
  const percent = items.length ? Math.round((done / items.length) * 100) : 0;
  const nextLine = next ? `<span class="cl-next"><b>${next.status === "running" ? "En curso" : "Siguiente"}</b><span>${html(next.text)}</span></span>` : `<span class="cl-next is-done">Todo listo ✓</span>`;
  return `<div class="md-checklist" data-checklist="${index}"><div class="cl-card is-static"><div class="cl-card-top"><span class="cl-card-title">${html(title)}</span><span class="cl-count">${isPhased ? `${block.groups.length} fases · ` : ""}${done}/${items.length}</span><span class="cl-bar"><i style="width:${percent}%"></i></span></div><div class="cl-card-bottom">${nextLine}</div></div></div>`;
};

// The whole list, read-only, where there's no plan panel (Conocimiento, the plan of ExitPlanMode).
export const checklistListHtml = (block: ParsedChecklistBlock) => {
  const items = block.groups.flatMap((group) => group.items);
  const done = items.filter((item) => item.status === "done").length;
  const isPhased = block.groups.length > 1;
  const title = isPhased ? `Plan en ${block.groups.length} fases` : (block.groups[0]?.title ?? "Lista de tareas");
  const list = (group: ParsedChecklistBlock["groups"][number]) =>
    `<ul class="cl-items">${group.items
      .map((item) => `<li class="cl-item" data-status="${item.status}"${item.depth ? ' data-depth="1"' : ""}><input type="checkbox" class="cl-box" disabled${item.status === "done" ? " checked" : ""} aria-hidden="true" tabindex="-1"><span class="cl-text">${html(item.text)}</span></li>`)
      .join("")}</ul>`;
  const body = isPhased
    ? block.groups
        .map((group, groupIndex) => {
          const groupDone = group.items.filter((item) => item.status === "done").length;
          return `<section class="cl-phase" data-open="true"><div class="cl-phase-head"><span class="cl-phase-title">${html(group.title ?? `Fase ${groupIndex + 1}`)}</span><span class="cl-count">${groupDone}/${group.items.length}</span></div><div class="cl-phase-body">${group.description ? `<p class="cl-phase-desc">${html(group.description)}</p>` : ""}${list(group)}</div></section>`;
        })
        .join("")
    : block.groups.map(list).join("");
  return `<div class="cl is-message is-static"><div class="cl-head"><span class="cl-title">${html(title)}</span><span class="cl-count">${done}/${items.length}</span></div><div class="cl-scroll">${body}</div></div>`;
};

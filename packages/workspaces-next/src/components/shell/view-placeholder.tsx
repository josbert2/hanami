import type { View } from "@/views";

// Each view's section with the legacy class and id; its content is ported view by view (phases 1–4).
const VIEW_SECTIONS: Record<Exclude<View, "workspaces">, { className: string; id: string }> = {
  knowledge: { className: "knowledge", id: "knowledge" },
  agents: { className: "agents-view", id: "agents-view" },
  board: { className: "board", id: "board" },
  panel: { className: "work-panel", id: "work-panel" },
  office: { className: "office-view", id: "office-view" },
  tabs: { className: "tabs-view", id: "tabs-view" },
  copy: { className: "copy-view", id: "copy-view" },
  notes: { className: "notes-view", id: "notes-view" },
  transfer: { className: "transfer-view", id: "transfer-view" },
  attachments: { className: "attachments-view", id: "attachments-view" },
  settings: { className: "settings", id: "settings" },
};

export const ViewPlaceholder = ({ view }: { view: Exclude<View, "workspaces"> }) => (
  <section className={VIEW_SECTIONS[view].className} id={VIEW_SECTIONS[view].id}>
    <p className="gh-none p-8">Esta vista todavía se está pasando a la versión nueva.</p>
  </section>
);

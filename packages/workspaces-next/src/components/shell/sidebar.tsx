import { WorkspaceList } from "@/components/sidebar/workspace-list";

export const Sidebar = () => (
  <aside className="sidebar">
    <div className="ws-split" id="ws-split">
      <button type="button" className="ws-split-main new-workspace" id="new-workspace">
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path d="M12 5v14M5 12h14" />
        </svg>
        <span>Nuevo workspace</span>
      </button>
      <button type="button" className="ws-split-more" id="ws-split-more" aria-haspopup="menu" aria-expanded="false" aria-label="Más formas de empezar">
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
    </div>
    <WorkspaceList />
    <div className="sidebar-footer">
      <div className="agentation-status" id="agentation-status" data-connected="false">
        <i />
        <span>Agentation sin conexión</span>
      </div>
    </div>
  </aside>
);

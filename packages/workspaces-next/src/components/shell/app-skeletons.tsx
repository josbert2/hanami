import { Skeleton } from "skullet/react";

// Skullet while the app's first data comes in: the sidebar's workspace list and the session tabs, each drawn from a
// sample with the real classes so the skeleton has their exact shape. Colours from the theme (styles: .app-skeleton).

const SAMPLE_GROUPS = [
  { name: "Fijados", rows: [["Vitrina", "1 sesión · Hace 4 d"]] },
  { name: "En curso", rows: [["Wasin", "3 sesiones · Hace 31 min"], ["Workspaces", "12 sesiones · Hace 2 min"]] },
  { name: "Consultas", rows: [["Consultas", "5 sesiones · Hace 1 min"], ["Mobbin Pro", "2 sesiones · Hace 3 h"]] },
];

export const WorkspaceListSkeleton = () => (
  <Skeleton loading label="Cargando workspaces" className="app-skeleton">
    <nav className="workspace-list" aria-hidden="true">
      {SAMPLE_GROUPS.map((group) => (
        <div key={group.name}>
          <div className="group-header">
            <span>{group.name}</span>
            <em>{group.rows.length}</em>
          </div>
          {group.rows.map(([name, sub]) => (
            <div key={name} className="workspace-row">
              <span className="workspace-avatar" skullet-block="" />
              <span className="workspace-text">
                <span className="workspace-name">{name}</span>
                <span className="workspace-sub">
                  <span className="workspace-sub-text">{sub}</span>
                </span>
              </span>
            </div>
          ))}
        </div>
      ))}
    </nav>
  </Skeleton>
);

const SAMPLE_TABS = ["Wasin", "Workspaces", "bunker", "Clipping", "Mobbin"];

export const TabbarSkeleton = () => (
  <header className="thread-header has-tabbar">
    <Skeleton loading label="Cargando pestañas" className="app-skeleton is-tabbar">
      <div className="tabbar" aria-hidden="true">
        <div className="tabbar-tabs">
          {SAMPLE_TABS.map((title) => (
            <div key={title} className="tabbar-tab">
              <span className="tabbar-icw">
                <span className="tabbar-icon" skullet-block="" />
              </span>
              <span className="tabbar-title">{title}</span>
            </div>
          ))}
        </div>
      </div>
    </Skeleton>
  </header>
);

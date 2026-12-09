import "@/styles/settings-plugins.css";
import { ClaudePluginsList } from "./claude-plugins-list";

// Ajustes → Plugins: los plugins de Claude Code. Los extras de Workspaces (temas) viajan dentro de ellos, en la sección
// `workspaces` de su plugin.json (packages/workspaces/plugins-marketplace).
export const PluginsSection = () => (
  <div className="plg">
    <header className="plg-head">
      <h2 className="plg-title">Plugins</h2>
      <p className="plg-subtitle">Los plugins de Claude Code que cargan tus sesiones. Los que traen temas los suman a Apariencia → Temas.</p>
    </header>
    <ClaudePluginsList />
  </div>
);

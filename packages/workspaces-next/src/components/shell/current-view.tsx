import { lazy, Suspense, type ComponentType } from "react";
import { VIEW_PREFETCH_TIMEOUT_MS } from "@/constants";
import type { View } from "@/views";

type ViewLoader = () => Promise<ComponentType>;

// Each view is its own chunk (three.js, the office map, the Mochi showcase…), so the first screen only downloads the
// thread. They are fetched once the app is idle, so opening one later doesn't wait for the network either.
const viewLoaders: ViewLoader[] = [];
const lazyView = (load: ViewLoader) => {
  viewLoaders.push(load);
  return lazy(() => load().then((component) => ({ default: component })));
};

const VIEW_COMPONENTS: Record<Exclude<View, "workspaces">, ComponentType> = {
  summary: lazyView(() => import("@/components/views/summary/summary-view").then((module) => module.SummaryView)),
  mochi: lazyView(() => import("@/components/views/mochi/mochi-view").then((module) => module.MochiView)),
  nala: lazyView(() => import("@/components/views/nala/nala-view").then((module) => module.NalaView)),
  knowledge: lazyView(() => import("@/components/views/knowledge/knowledge-view").then((module) => module.KnowledgeView)),
  agents: lazyView(() => import("@/components/views/agents/agents-view").then((module) => module.AgentsView)),
  board: lazyView(() => import("@/components/views/board/board-view").then((module) => module.BoardView)),
  panel: lazyView(() => import("@/components/views/panel/work-panel-view").then((module) => module.WorkPanelView)),
  office: lazyView(() => import("@/components/views/office/office-view").then((module) => module.OfficeView)),
  director: lazyView(() => import("@/components/views/director/director-view").then((module) => module.DirectorView)),
  tabs: lazyView(() => import("@/components/views/tabs/tabs-view").then((module) => module.TabsView)),
  copy: lazyView(() => import("@/components/views/copy/copy-view").then((module) => module.CopyView)),
  backgrounds: lazyView(() => import("@/components/views/backgrounds/backgrounds-view").then((module) => module.BackgroundsView)),
  fluent: lazyView(() => import("@/components/views/fluent/fluent-view").then((module) => module.FluentView)),
  studio: lazyView(() => import("@/components/views/studio/studio-view").then((module) => module.StudioView)),
  espacio: lazyView(() => import("@/components/views/espacio/espacio-view").then((module) => module.EspacioView)),
  proyectos: lazyView(() => import("@/components/views/proyectos/proyectos-view").then((module) => module.ProyectosView)),
  equipos: lazyView(() => import("@/components/views/equipos/equipos-view").then((module) => module.EquiposView)),
  kb: lazyView(() => import("@/components/views/kb/kb-view").then((module) => module.KbView)),
  grafo: lazyView(() => import("@/components/views/grafo/grafo-view").then((module) => module.GrafoView)),
  workflows: lazyView(() => import("@/components/views/workflows/workflows-view").then((module) => module.WorkflowsView)),
  artefactos: lazyView(() => import("@/components/views/artefactos/artefactos-view").then((module) => module.ArtefactosView)),
  refero: lazyView(() => import("@/components/views/refero/refero-view").then((module) => module.ReferoView)),
  mockups: lazyView(() => import("@/components/views/mockups/mockups-view").then((module) => module.MockupsView)),
  notes: lazyView(() => import("@/components/views/notes/notes-view").then((module) => module.NotesView)),
  skills: lazyView(() => import("@/components/views/skills/skills-view").then((module) => module.SkillsView)),
  pizarra: lazyView(() => import("@/components/views/pizarra/pizarra-view").then((module) => module.PizarraView)),
  links: lazyView(() => import("@/components/views/links/links-view").then((module) => module.LinksView)),
  doop: lazyView(() => import("@/components/views/doop/doop-view").then((module) => module.DoopView)),
  riser: lazyView(() => import("@/components/views/riser/riser-view").then((module) => module.RiserView)),
  bunker: lazyView(() => import("@/components/views/bunker/bunker-view").then((module) => module.BunkerView)),
  transfer: lazyView(() => import("@/components/views/transfer/transfer-view").then((module) => module.TransferView)),
  ecosistema: lazyView(() => import("@/components/views/ecosistema/ecosistema-view").then((module) => module.EcosistemaView)),
  attachments: lazyView(() => import("@/components/views/attachments/attachments-view").then((module) => module.AttachmentsView)),
  settings: lazyView(() => import("@/components/settings/settings-view").then((module) => module.SettingsView)),
};

const prefetchViews = () => {
  for (const load of viewLoaders) void load().catch(() => {});
};
// WebKitGTK (the Linux desktop app) may lack requestIdleCallback.
if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(prefetchViews, { timeout: VIEW_PREFETCH_TIMEOUT_MS });
else setTimeout(prefetchViews, VIEW_PREFETCH_TIMEOUT_MS);

export const CurrentView = ({ view }: { view: View }) => {
  if (view === "workspaces") return null;
  const ViewComponent = VIEW_COMPONENTS[view];
  return (
    <Suspense fallback={null}>
      <ViewComponent />
    </Suspense>
  );
};

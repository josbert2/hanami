import { SettingsView } from "@/components/settings/settings-view";
import { AgentsView } from "@/components/views/agents/agents-view";
import { AttachmentsView } from "@/components/views/attachments/attachments-view";
import { BoardView } from "@/components/views/board/board-view";
import { BackgroundsView } from "@/components/views/backgrounds/backgrounds-view";
import { CopyView } from "@/components/views/copy/copy-view";
import { FluentView } from "@/components/views/fluent/fluent-view";
import { KnowledgeView } from "@/components/views/knowledge/knowledge-view";
import { NotesView } from "@/components/views/notes/notes-view";
import { OfficeView } from "@/components/views/office/office-view";
import { WorkPanelView } from "@/components/views/panel/work-panel-view";
import { MochiView } from "@/components/views/mochi/mochi-view";
import { SummaryView } from "@/components/views/summary/summary-view";
import { TabsView } from "@/components/views/tabs/tabs-view";
import { TransferView } from "@/components/views/transfer/transfer-view";
import type { View } from "@/views";

const VIEW_COMPONENTS: Record<Exclude<View, "workspaces">, () => React.ReactNode> = {
  summary: SummaryView,
  mochi: MochiView,
  knowledge: KnowledgeView,
  agents: AgentsView,
  board: BoardView,
  panel: WorkPanelView,
  office: OfficeView,
  tabs: TabsView,
  copy: CopyView,
  backgrounds: BackgroundsView,
  fluent: FluentView,
  notes: NotesView,
  transfer: TransferView,
  attachments: AttachmentsView,
  settings: SettingsView,
};

export const CurrentView = ({ view }: { view: View }) => {
  if (view === "workspaces") return null;
  const ViewComponent = VIEW_COMPONENTS[view];
  return <ViewComponent />;
};

import { useQuery } from "@tanstack/react-query";
import { memo } from "react";
import type { Run } from "@/api/types";
import { Mochi } from "@/components/mochi/mochi";
import { SubagentCards } from "@/components/thread/subagent-cards";
import { agentsQuery } from "@/components/thread/thread-queries";
import { useThreadStore } from "@/components/thread/thread-store";
import type { LibraryAgent, ThreadItem, ToolItem } from "@/components/thread/thread-types";
import { subagentCard } from "@/components/thread/utils/subagent-card";
import { SUBAGENT_TOOLS } from "@/components/thread/utils/tool-status";
import { useRunsStore } from "@/live/runs-store";
import { RUN_STATE_TO_MOCHI } from "./side-panel-constants";
import { keyForRun } from "./utils/key-for-run";

const NO_ITEMS: ThreadItem[] = [];
const NO_AGENTS: LibraryAgent[] = [];
const AGENT_MOCHI_PX = 32;
const isSubagentTool = (item: ThreadItem): item is ToolItem =>
  item.kind === "tool" && SUBAGENT_TOOLS.has(item.name);

const AgentCard = memo(({ run, agents }: { run: Run; agents: LibraryAgent[] }) => {
  const items = useThreadStore((state) => state.itemsByKey[keyForRun(run)] ?? NO_ITEMS);
  const subagents = items.filter(isSubagentTool);
  return (
    <div className="agent-card">
      <div className="agent-card-head">
        <Mochi sizePx={AGENT_MOCHI_PX} state={RUN_STATE_TO_MOCHI[run.state] ?? "working"} />
        <div>
          <strong>{run.title ?? "Pedido"}</strong>
          <span>{run.activity ?? ""}</span>
        </div>
      </div>
      {subagents.length ? (
        <SubagentCards cards={subagents.map((tool) => subagentCard(tool, agents))} />
      ) : null}
    </div>
  );
});

// Agentes: what is running in this workspace right now, with its subagents.
export const AgentsSurface = ({
  workspaceId,
  isActive,
}: {
  workspaceId: string | null;
  isActive: boolean;
}) => {
  const runs = useRunsStore((state) => state.runs);
  const agents = useQuery({ ...agentsQuery, enabled: isActive });
  const live = Object.values(runs).filter((run) => run.workspaceId === workspaceId);
  return (
    <div className="surface-agents" id="surface-agents">
      {!isActive ? null : !live.length ? (
        <div className="surface-empty">Nada corriendo en este workspace.</div>
      ) : (
        live.map((run) => <AgentCard key={run.runId} run={run} agents={agents.data ?? NO_AGENTS} />)
      )}
    </div>
  );
};

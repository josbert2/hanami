import { MENTOR_ID } from "../agents-constants";
import { useAgentsStore } from "../agents-store";
import type { Agent } from "../agents-types";
import { MentorPage } from "../mentor/mentor-page";
import { AgentPage } from "./agent-page";
import { DocSide } from "./doc-side";
import { DocTree } from "./doc-tree";
import { useDocData } from "./use-doc-data";

// Agentes como documento: the tree by category with the Mentor pinned on top, the selected agent's page and a side
// panel with the Mentor's suggestions, comments and settings.
export const AgentDoc = ({ shown, isHidden }: { shown: Agent[]; isHidden: boolean }) => {
  const { isLoaded, agents, agentById } = useDocData();
  const storedId = useAgentsStore((state) => state.selectedId);
  const firstShownId = shown[0]?.id;
  const selectedId =
    storedId === MENTOR_ID || agentById(storedId ?? undefined)
      ? (storedId ?? MENTOR_ID)
      : (firstShownId ?? agents[0]?.id ?? MENTOR_ID);
  const agent = selectedId === MENTOR_ID ? undefined : agentById(selectedId);
  return (
    <div
      className="adoc"
      id="agents-doc"
      hidden={isHidden}
      data-selected={isHidden ? undefined : selectedId}
    >
      {isHidden || !isLoaded ? null : (
        <>
          <DocTree shown={shown} selectedId={selectedId} />
          <main className="adoc-page" key={`page-${selectedId}`}>
            {agent ? (
              <AgentPage key={agent.id} agent={agent} firstShownId={firstShownId} />
            ) : (
              <MentorPage firstShownId={firstShownId} />
            )}
          </main>
          <DocSide key={`side-${selectedId}`} agent={agent} />
        </>
      )}
    </div>
  );
};

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLiveEvent } from "@/live/use-live-event";
import { WfIcon } from "@/components/views/workflows/workflow-icons";
import { workflowsQuery } from "@/components/views/workflows/workflows-api";
import "./workflow-activo.css";

// Cuando el borrador empieza con «/workflow:<id>», la caja lo dice arriba: ese mensaje corre una cadena de pasos.
export const WorkflowActivo = ({ text }: { text: string }) => {
  const queryClient = useQueryClient();
  const { data: workflows = [] } = useQuery(workflowsQuery);
  // Un workflow nuevo o editado entra al menú «/» sin recargar (los comandos se piden una sola vez).
  useLiveEvent("workflows", () => {
    void queryClient.invalidateQueries({ queryKey: ["workflows"] });
    void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === "workspaces" && query.queryKey[2] === "commands" });
  });
  const id = /^\s*\/workflow:([a-z0-9-]+)(?:\s|$)/i.exec(text)?.[1]?.toLowerCase();
  const workflow = id ? workflows.find((candidate) => candidate.id === id) : undefined;
  if (!workflow) return null;
  return (
    <div className="workflow-activo" role="status">
      <span className="workflow-activo-badge">
        <WfIcon name="flow" size={12} />
        Workflow
      </span>
      <b>{workflow.name}</b>
      <span className="workflow-activo-steps">{workflow.steps.map((step) => step.label).join(" → ")}</span>
    </div>
  );
};

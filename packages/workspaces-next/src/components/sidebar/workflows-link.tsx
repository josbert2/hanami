import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useWorkflowsViewStore, workflowsQuery } from "@/components/views/workflows/workflows-api";
import { useCurrentView } from "@/hooks/use-current-view";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useLiveEvent } from "@/live/use-live-event";
import "@/styles/sidebar-proyectos.css";

// «Workflows» en la barra lateral, debajo de Artefactos: las cadenas de pasos que se lanzan con /workflow.
export const WorkflowsLink = () => {
  const goToView = useGoToView();
  const queryClient = useQueryClient();
  const isCurrent = useCurrentView() === "workflows";
  const count = useQuery(workflowsQuery).data?.length ?? 0;
  useLiveEvent("workflows", () => void queryClient.invalidateQueries({ queryKey: ["workflows"] }));
  return (
    <button
      type="button"
      className="sidebar-proyectos is-workflows"
      aria-current={isCurrent ? "page" : undefined}
      onClick={() => {
        useWorkflowsViewStore.getState().edit(null);
        void goToView("workflows");
      }}
    >
      {/* Iconsax "routing-2", linear */}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5.47 9a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
        <path d="M16.97 15h3c1.1 0 2 .9 2 2v3c0 1.1-.9 2-2 2h-3c-1.1 0-2-.9-2-2v-3c0-1.1.9-2 2-2Z" />
        <path d="M12 5h2.68c1.85 0 2.71 2.29 1.32 3.51L8.01 15.5C6.62 16.71 7.48 19 9.32 19H12" />
      </svg>
      <span>Workflows</span>
      {count ? <em>{count}</em> : null}
    </button>
  );
};

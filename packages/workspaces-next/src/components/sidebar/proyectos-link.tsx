import { useQuery } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/queries";
import { useProyectosStore } from "@/components/views/proyectos/proyectos-store";
import { useCurrentView } from "@/hooks/use-current-view";
import { useGoToView } from "@/hooks/use-go-to-view";
import "@/styles/sidebar-proyectos.css";

// «Proyectos» en la barra lateral, arriba de Workspaces (como en Claude): abre la lista de proyectos.
export const ProyectosLink = () => {
  const goToView = useGoToView();
  const isCurrent = useCurrentView() === "proyectos";
  const count = useQuery(workspacesQuery).data?.filter((workspace) => workspace.project && !workspace.archived).length ?? 0;
  return (
    <button
      type="button"
      className="sidebar-proyectos"
      aria-current={isCurrent ? "page" : undefined}
      onClick={() => {
        useProyectosStore.getState().setOpenId(null);
        void goToView("proyectos");
      }}
    >
      {/* Iconsax "box", linear */}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3.17 7.44 12 12.55l8.77-5.08M12 21.61v-9.07" />
        <path d="M9.93 2.48 4.59 5.45C3.38 6.12 2.39 7.8 2.39 9.18v5.65c0 1.38.99 3.06 2.2 3.73l5.34 2.97c1.14.63 3.01.63 4.15 0l5.34-2.97c1.21-.67 2.2-2.35 2.2-3.73V9.18c0-1.38-.99-3.06-2.2-3.73l-5.34-2.97c-1.15-.64-3.01-.64-4.15 0Z" />
      </svg>
      <span>Proyectos</span>
      {count ? <em>{count}</em> : null}
    </button>
  );
};

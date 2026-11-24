import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { useProyectosStore } from "@/components/views/proyectos/proyectos-store";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useCurrentView } from "@/hooks/use-current-view";
import { useGoToView } from "@/hooks/use-go-to-view";
import { ProjectIcon } from "@/components/views/proyectos/project-icon";
import "@/styles/sidebar-proyectos.css";

const FOLDED_KEY = "workspaces.sidebar.proyectosFolded";

// «Proyectos» en la barra lateral, arriba de Workspaces (como en Claude): abre la lista de proyectos.
export const ProyectosLink = () => {
  const goToView = useGoToView();
  const view = useCurrentView();
  const currentWorkspaceId = useCurrentWorkspaceId();
  const workspaces = useQuery(workspacesQuery).data;
  // También queda marcado mientras estás en un chat de un proyecto (sus pestañas son la barra de proyectos).
  const currentProject = view === "workspaces" ? workspaces?.find((workspace) => workspace.id === currentWorkspaceId && workspace.project) : undefined;
  const openIdNow = useProyectosStore((state) => state.openId);
  // Si lo abierto es un fijado, se marca ese y no «Proyectos».
  const isCurrent = (view === "proyectos" && !workspaces?.some((workspace) => workspace.pinned && workspace.id === openIdNow)) || Boolean(currentProject && !currentProject.pinned);
  const openId = useProyectosStore((state) => state.openId);
  const count = workspaces?.filter((workspace) => workspace.project && !workspace.archived).length ?? 0;
  // Los proyectos fijados van debajo, por nombre; marcado el que tienes abierto (su detalle o uno de sus chats).
  const pinned = (workspaces ?? []).filter((workspace) => workspace.project && workspace.pinned && !workspace.archived).sort((left, right) => left.name.localeCompare(right.name, "es"));
  // Los fijados se pliegan con la flecha de «Proyectos»; se recuerda entre recargas.
  const [folded, setFolded] = useState(() => localStorage.getItem(FOLDED_KEY) === "1");
  const toggleFolded = () => {
    localStorage.setItem(FOLDED_KEY, folded ? "0" : "1");
    setFolded(!folded);
  };
  const openProject = (id: string | null) => {
    useProyectosStore.getState().setOpenId(id);
    void goToView("proyectos");
  };
  return (
    <>
    <div className={`sidebar-proyectos-wrap${pinned.length ? " has-toggle" : ""}`}>
    <button
      type="button"
      className="sidebar-proyectos"
      aria-current={isCurrent ? "page" : undefined}
      onClick={() => openProject(null)}
    >
      {/* Iconsax "box", linear */}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3.17 7.44 12 12.55l8.77-5.08M12 21.61v-9.07" />
        <path d="M9.93 2.48 4.59 5.45C3.38 6.12 2.39 7.8 2.39 9.18v5.65c0 1.38.99 3.06 2.2 3.73l5.34 2.97c1.14.63 3.01.63 4.15 0l5.34-2.97c1.21-.67 2.2-2.35 2.2-3.73V9.18c0-1.38-.99-3.06-2.2-3.73l-5.34-2.97c-1.15-.64-3.01-.64-4.15 0Z" />
      </svg>
      <span>Proyectos</span>
      {count ? <em>{count}</em> : null}
    </button>
    {pinned.length ? (
      <button type="button" className="sidebar-proyectos-toggle" aria-expanded={!folded} aria-label={folded ? "Mostrar proyectos fijados" : "Ocultar proyectos fijados"} onClick={toggleFolded}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
    ) : null}
    </div>
    {pinned.length && !folded ? (
      <ul className="sidebar-proyectos-pinned" aria-label="Proyectos fijados">
        {pinned.map((project) => {
          const isOpen = (view === "proyectos" && openId === project.id) || (view === "workspaces" && currentWorkspaceId === project.id);
          return (
            <li key={project.id}>
              <button type="button" aria-current={isOpen ? "page" : undefined} title={project.name} onClick={() => openProject(project.id)}>
                <ProjectIcon project={project} className="sidebar-proyectos-icon" />
                <span>{project.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    ) : null}
    </>
  );
};

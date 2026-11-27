import { useQuery, useQueryClient } from "@tanstack/react-query";
import { artefactosQuery, useArtefactosStore } from "@/components/views/artefactos/artefactos-queries";
import { useCurrentView } from "@/hooks/use-current-view";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useLiveEvent } from "@/live/use-live-event";
import "@/styles/sidebar-proyectos.css";

// «Artefactos» en la barra lateral, debajo de Conocimiento: abre la galería de lo que armaron los agentes.
export const ArtefactosLink = () => {
  const goToView = useGoToView();
  const queryClient = useQueryClient();
  const isCurrent = useCurrentView() === "artefactos";
  const count = useQuery(artefactosQuery).data?.length ?? 0;
  useLiveEvent("artefactos", () => void queryClient.invalidateQueries({ queryKey: ["artefactos"] }));
  return (
    <button
      type="button"
      className="sidebar-proyectos is-artefactos"
      aria-current={isCurrent ? "page" : undefined}
      onClick={() => {
        useArtefactosStore.getState().open(null);
        void goToView("artefactos");
      }}
    >
      {/* Iconsax "shapes", linear */}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M22 15.5c0 3.59-2.91 6.5-6.5 6.5S9 19.09 9 15.5 11.91 9 15.5 9s6.5 2.91 6.5 6.5Z" />
        <path d="M8.5 15A6.5 6.5 0 0 1 2 8.5C2 4.91 4.91 2 8.5 2a6.5 6.5 0 0 1 6.48 6.03" />
      </svg>
      <span>Artefactos</span>
      {count ? <em>{count}</em> : null}
    </button>
  );
};

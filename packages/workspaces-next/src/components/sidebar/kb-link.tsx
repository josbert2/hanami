import { useQuery } from "@tanstack/react-query";
import { kbListQuery, useKbStore } from "@/components/views/kb/kb-queries";
import { useCurrentView } from "@/hooks/use-current-view";
import { useGoToView } from "@/hooks/use-go-to-view";
import "@/styles/sidebar-proyectos.css";

// «Conocimiento» en la barra lateral, entre Espacio y Proyectos: abre la base de conocimiento (views/kb) con cuántos
// artículos tiene.
export const KbLink = () => {
  const goToView = useGoToView();
  const isCurrent = useCurrentView() === "kb";
  const count = useQuery(kbListQuery).data?.length ?? 0;
  return (
    <button
      type="button"
      className="sidebar-proyectos is-kb"
      aria-current={isCurrent ? "page" : undefined}
      onClick={() => {
        useKbStore.getState().setOpenSlug(null);
        void goToView("kb");
      }}
    >
      {/* Iconsax "book", linear */}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M22 16.74V4.67c0-1.2-.98-2.09-2.17-1.99h-.06c-2.1.18-5.29 1.25-7.07 2.37l-.17.11c-.29.18-.77.18-1.06 0l-.25-.15C9.44 3.9 6.26 2.84 4.16 2.67 2.97 2.57 2 3.47 2 4.66v12.08c0 .96.78 1.86 1.74 1.98l.29.04c2.17.29 5.52 1.39 7.44 2.44l.04.02c.27.15.7.15.96 0 1.92-1.06 5.28-2.17 7.46-2.46l.33-.04c.96-.12 1.74-1.02 1.74-1.98ZM12 5.49v15" />
        <path d="M7.75 8.49H5.5M8.5 11.49h-3" />
      </svg>
      <span>Conocimiento</span>
      {count ? <em>{count}</em> : null}
    </button>
  );
};

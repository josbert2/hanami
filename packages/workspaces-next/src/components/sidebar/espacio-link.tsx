import { useCurrentView } from "@/hooks/use-current-view";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useSpacesWelcome } from "@/components/spaces/spaces-welcome";
import "@/styles/sidebar-proyectos.css";

// «Espacio» en la barra lateral, arriba de Proyectos: todos tus archivos en un solo lugar (views/espacio). La primera
// vez que lo abres en cada carga sale la bienvenida Spaces, y su «Continuar al espacio» te deja en la vista.
let hasWelcomed = false;
export const EspacioLink = () => {
  const goToView = useGoToView();
  const isCurrent = useCurrentView() === "espacio";
  const openWelcome = useSpacesWelcome((state) => state.open);
  const enter = () => {
    if (hasWelcomed) return void goToView("espacio");
    hasWelcomed = true;
    openWelcome();
  };
  return (
    <button type="button" className="sidebar-proyectos is-espacio" aria-current={isCurrent ? "page" : undefined} onClick={enter}>
      {/* Iconsax "category", linear */}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 10h2c2 0 3-1 3-3V5c0-2-1-3-3-3H5C3 2 2 3 2 5v2c0 2 1 3 3 3ZM17 10h2c2 0 3-1 3-3V5c0-2-1-3-3-3h-2c-2 0-3 1-3 3v2c0 2 1 3 3 3ZM17 22h2c2 0 3-1 3-3v-2c0-2-1-3-3-3h-2c-2 0-3 1-3 3v2c0 2 1 3 3 3ZM5 22h2c2 0 3-1 3-3v-2c0-2-1-3-3-3H5c-2 0-3 1-3 3v2c0 2 1 3 3 3Z" />
      </svg>
      <span>Espacio</span>
    </button>
  );
};

import { useSidePanelStore } from "./side-panel-store";
import { SURFACE_OPTIONS, type SurfaceOption } from "./surface-options";

const ChevronIcon = () => (
  <svg className="surface-chevron" viewBox="0 0 24 24" width="12" height="12">
    <path d="m6 9 6 6 6-6"></path>
  </svg>
);

// Variante 2 de manual-20261205-1849-superficies: las mismas opciones y teclas, agrupadas por para qué las abres.
const GROUPS: { title: string; labels: string[] }[] = [
  { title: "Ver", labels: ["Navegador", "Dispositivo", "Mockups", "Referencias"] },
  { title: "Código", labels: ["Terminal", "Archivos", "Diff", "Historial"] },
  { title: "Revisión", labels: ["GitHub", "Agentes", "Pull request", "PRs vinculados"] },
  { title: "Ocio", labels: ["Música", "Agua", "Video"] },
];
const byLabel = new Map(SURFACE_OPTIONS.map((option) => [option.label, option]));
const GROUPED = GROUPS.map((group) => ({
  title: group.title,
  options: group.labels.flatMap((label) => byLabel.get(label) ?? []),
}));
// Lo que se agregue a SURFACE_OPTIONS sin grupo aún se ve, al final de «Ver».
const ungrouped = SURFACE_OPTIONS.filter((option) => !GROUPS.some((group) => group.labels.includes(option.label)));
GROUPED[0]?.options.push(...ungrouped);

export const SurfaceMenu = () => {
  const setSurface = useSidePanelStore((state) => state.setSurface);
  const renderOption = (option: SurfaceOption) => {
    const surface = option.surface;
    return (
      <button
        key={option.label}
        type="button"
        role="menuitem"
        data-surface-open={surface ?? undefined}
        disabled={!surface}
        title={surface ? undefined : "Pronto"}
        onClick={surface ? () => setSurface(surface) : undefined}
      >
        {option.icon}
        <span>{option.label}</span>
        {option.hasChevron ? <ChevronIcon /> : null}
        <kbd>{option.hotkey}</kbd>
      </button>
    );
  };
  return (
    <div className="surface-menu" id="surface-menu">
      <div className="surface-menu-card">
        <h2>Abrir una superficie</h2>
        <div className="surface-list" role="menu">
          {GROUPED.map((group) => (
            <div className="surface-menu-section" role="group" aria-label={group.title} key={group.title}>
              <p className="surface-menu-group">{group.title}</p>
              {group.options.map(renderOption)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

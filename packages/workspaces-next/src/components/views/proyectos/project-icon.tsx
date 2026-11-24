import { queryOptions, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import type { Workspace } from "@/api/types";
import { useSaveWorkspaceField } from "@/components/sidebar/use-save-workspace-field";
import { foldText } from "@/components/composer/utils/fold-text";

// El ícono de un proyecto: uno de Kubai Icons (MIT, https://icons.kubai.design), servido por GET /api/kubai-icons/:name.
// Sin elegir, el cubo, para que la lista no quede vacía.

interface KubaiIcon {
  name: string;
  category: string;
  tags: string[];
}

const DEFAULT_ICON = "cube";
const PICKER_LIMIT = 180;
// Lo primero que se ofrece, sin buscar: lo que suele ser un proyecto.
const SUGGESTED = "rocket cube briefcase folder star book code terminal palette shopping-bag store globe chart-bar camera video music heart lightbulb target flag calendar users home building graduation-cap pencil layers database server cloud flame sparkles gift trophy compass map-pin coffee leaf sun moon gamepad phone laptop bot cpu bug wrench hammer shield key mail newspaper receipt wallet truck plane".split(" ");

const kubaiQuery = queryOptions({ queryKey: ["kubai-icons"], queryFn: ({ signal }) => apiRequest<KubaiIcon[]>("/kubai-icons", { signal }), staleTime: Infinity });

// Los colores del selector; el primero es el azul propio de Kubai.
const COLORS = ["5393ff", "8b5cf6", "d946ef", "ec4899", "ef4444", "f97316", "f59e0b", "84cc16", "22c55e", "14b8a6", "06b6d4", "94a3b8"];

export const projectIconUrl = (name?: string, color?: string) => `/api/kubai-icons/${name || DEFAULT_ICON}.svg${color && color !== COLORS[0] ? `?c=${color}` : ""}`;

export const ProjectIcon = ({ project, className }: { project: Workspace; className?: string }) => (
  <img className={className ?? "project-icon"} src={projectIconUrl(project.projectIcon, project.projectIconColor)} alt="" draggable={false} />
);

export const ProjectIconPicker = ({ project, onClose }: { project: Workspace; onClose: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [color, setColor] = useState(project.projectIconColor || COLORS[0]);
  const icons = useQuery(kubaiQuery);
  const { mutate: saveField } = useSaveWorkspaceField();
  useEffect(() => dialogRef.current?.showModal(), []);

  const shown = useMemo(() => {
    const all = icons.data ?? [];
    const words = foldText(query).split(/\s+/).filter(Boolean);
    if (!words.length) {
      const byName = new Map(all.map((icon) => [icon.name, icon]));
      return SUGGESTED.map((name) => byName.get(name)).filter((icon): icon is KubaiIcon => Boolean(icon));
    }
    return all.filter((icon) => words.every((word) => `${icon.name} ${icon.category} ${icon.tags.join(" ")}`.includes(word))).slice(0, PICKER_LIMIT);
  }, [icons.data, query]);

  const pick = (name: string) => {
    saveField({ workspaceId: project.id, changes: { projectIcon: name, projectIconColor: name ? color : "" } });
    onClose();
  };
  // Cambiar el color recolorea el ícono que ya tiene, sin cerrar: así se prueba antes de elegir otro.
  const pickColor = (next: string) => {
    setColor(next);
    saveField({ workspaceId: project.id, changes: { projectIcon: project.projectIcon || DEFAULT_ICON, projectIconColor: next } });
  };

  return (
    <dialog ref={dialogRef} className="project-icon-picker" aria-label={`Ícono de ${project.name}`} onClose={onClose} onClick={(event) => event.target === event.currentTarget && onClose()}>
      <header>
        <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca un ícono (en inglés: rocket, shop, music…)" aria-label="Buscar ícono" />
        {project.projectIcon ? (
          <button type="button" className="proyectos-btn" onClick={() => pick("")}>
            Quitar
          </button>
        ) : null}
      </header>
      <div className="project-icon-colors" role="radiogroup" aria-label="Color">
        {COLORS.map((swatch) => (
          <button key={swatch} type="button" role="radio" aria-checked={color === swatch} aria-label={`#${swatch}`} style={{ background: `#${swatch}` }} onClick={() => pickColor(swatch)} />
        ))}
      </div>
      <div className="project-icon-grid" role="listbox" aria-label="Íconos">
        {shown.map((icon) => (
          <button key={icon.name} type="button" role="option" aria-selected={(project.projectIcon || DEFAULT_ICON) === icon.name} title={icon.name} onClick={() => pick(icon.name)}>
            <img src={projectIconUrl(icon.name, color)} alt="" loading="lazy" />
          </button>
        ))}
        {icons.isLoading ? <p>Cargando íconos…</p> : !shown.length ? <p>Ningún ícono con «{query.trim()}».</p> : null}
      </div>
      <footer>
        {query.trim() ? `${shown.length >= PICKER_LIMIT ? `Primeros ${PICKER_LIMIT}` : shown.length} de ${icons.data?.length ?? 0}` : `Sugeridos · busca entre ${icons.data?.length ?? "más de 3000"}`} · Kubai Icons
      </footer>
    </dialog>
  );
};

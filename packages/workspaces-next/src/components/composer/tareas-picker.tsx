import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { apiRequest } from "@/api/client";
import { log } from "@/utils/log";
import { composerWorkspaceQuery, patchWorkspace } from "./composer-queries";
import type { ComposerWorkspace, PickerDetail } from "./composer-types";
import { PickerSelect } from "./picker-select";

interface TareasSpace {
  id: string;
  name: string;
  color: string | null;
  lists: string[];
}

interface TareasSpaces {
  connected: boolean;
  spaces: TareasSpace[];
  /** set when this workspace had no choice yet and got linked to the space with its folder or name */
  linked?: { on: boolean; space: string };
}

const OFF = "off";
const OWN = "own";
const SPACE_PREFIX = "space:";

const tareasSpacesQuery = (workspaceId: string | undefined) =>
  queryOptions({
    queryKey: ["tareas", "spaces", workspaceId ?? ""],
    queryFn: ({ signal }) =>
      apiRequest<TareasSpaces>(`/tareas/spaces${workspaceId ? `?workspace=${encodeURIComponent(workspaceId)}` : ""}`, { signal }).catch((): TareasSpaces => ({ connected: false, spaces: [] })),
    staleTime: 30_000,
  });

const TASKS_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <path d="m8 12 3 3 5-6" />
  </svg>
);
const OFF_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <path d="M8 16 16 8" />
  </svg>
);
const dot = (color: string | null) => <span aria-hidden="true" style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: color ?? "#7b68ee" }} />;

// Tareas for this workspace, next to the run mode: off, its own project list, or one of Tareas' spaces.
// Only shows when Tareas is connected (Ajustes → Integraciones).
export const TareasPicker = ({ workspace }: { workspace: ComposerWorkspace | undefined }) => {
  const queryClient = useQueryClient();
  const { data } = useQuery(tareasSpacesQuery(workspace?.id));
  const autoLinked = data?.linked;
  useEffect(() => {
    if (!workspace || !autoLinked || workspace.tareas) return;
    queryClient.setQueryData(composerWorkspaceQuery(workspace.id).queryKey, (current) => (current ? { ...current, tareas: autoLinked } : current));
    log("info", "composer", "tareas auto-link", { workspaceId: workspace.id, ...autoLinked });
  }, [autoLinked, workspace, queryClient]);
  if (!workspace || !data?.connected) return null;

  const spaces = data.spaces;
  const tareas = workspace.tareas;
  const linked = tareas?.space ? spaces.find((space) => space.id === tareas.space) : undefined;
  const value = tareas?.on === false ? OFF : linked ? `${SPACE_PREFIX}${linked.id}` : OWN;
  const options = [
    { id: OWN, label: "Tareas" },
    ...spaces.map((space) => ({ id: `${SPACE_PREFIX}${space.id}`, label: space.name })),
    { id: OFF, label: "Sin Tareas" },
  ];
  const describe = (id: string): PickerDetail => {
    if (id === OFF) return { icon: OFF_ICON, description: "Esta sesión no usa Tareas: los pendientes quedan en el chat." };
    if (id === OWN) return { icon: TASKS_ICON, description: `Su propio proyecto «${workspace.name}» en Tareas.` };
    const space = spaces.find((candidate) => `${SPACE_PREFIX}${candidate.id}` === id);
    return { icon: dot(space?.color ?? null), description: space?.lists.length ? `Espacio con ${space.lists.join(", ")}` : "Espacio sin listas todavía" };
  };

  const choose = (id: string) => {
    const next = id === OFF ? { on: false, space: tareas?.space ?? "" } : { on: true, space: id.startsWith(SPACE_PREFIX) ? id.slice(SPACE_PREFIX.length) : "" };
    queryClient.setQueryData(composerWorkspaceQuery(workspace.id).queryKey, (current) => (current ? { ...current, tareas: next } : current));
    void patchWorkspace(workspace.id, { tareas: next });
    log("info", "composer", "tareas", { workspaceId: workspace.id, ...next });
  };

  return <PickerSelect id="tareas" label="Tareas" title="Tareas en este workspace" options={options} value={value} describe={describe} onChange={choose} />;
};

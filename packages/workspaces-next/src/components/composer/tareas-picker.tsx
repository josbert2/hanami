import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { useFavicon } from "@/hooks/use-favicon";
import { log } from "@/utils/log";
import { composerWorkspaceQuery, patchWorkspace } from "./composer-queries";
import { PICKER_MENU_GAP_PX, PICKER_VIEWPORT_MARGIN_PX } from "./composer-constants";
import { CheckIcon, ChevronIcon } from "./composer-icons";
import type { ComposerWorkspace } from "./composer-types";

interface TareasSpace {
  id: string;
  name: string;
  color: string | null;
  lists: string[];
  listItems?: { id: string; name: string }[];
  folder?: string | null;
  /** tasks not in a "done" status */
  open?: number;
}

interface TareasSpaces {
  connected: boolean;
  /** where Tareas runs, to open it */
  url?: string;
  spaces: TareasSpace[];
  /** what this workspace is linked to now */
  current?: { on: boolean; space: string } | null;
  /** set when this workspace had no choice yet and got linked to the space with its folder or name */
  linked?: { on: boolean; space: string };
}

const OFF = "off";
const OWN = "own";
const SPACE_PREFIX = "space:";

export const tareasSpacesQuery = (workspaceId: string | undefined) =>
  queryOptions({
    queryKey: ["tareas", "spaces", workspaceId ?? ""],
    queryFn: ({ signal }) =>
      apiRequest<TareasSpaces>(`/tareas/spaces${workspaceId ? `?workspace=${encodeURIComponent(workspaceId)}` : ""}`, { signal }).catch((): TareasSpaces => ({ connected: false, spaces: [] })),
    staleTime: 30_000,
  });

// Iconsax outline-rounded (task-square, slash), as in the mockup manual-20261118-0930-selector-tareas.
const TASKS_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.62 9.62h-5.25a.75.75 0 0 1 0-1.5h5.25a.75.75 0 0 1 0 1.5ZM7.12 10.38a.74.74 0 0 1-.53-.22l-.75-.75a.75.75 0 0 1 1.06-1.06l.22.22 1.72-1.72a.75.75 0 0 1 1.06 1.06l-2.25 2.25a.74.74 0 0 1-.53.22ZM17.62 16.62h-5.25a.75.75 0 0 1 0-1.5h5.25a.75.75 0 0 1 0 1.5ZM7.12 17.38a.74.74 0 0 1-.53-.22l-.75-.75a.75.75 0 0 1 1.06-1.06l.22.22 1.72-1.72a.75.75 0 0 1 1.06 1.06l-2.25 2.25a.74.74 0 0 1-.53.22Z" />
    <path d="M15 22.75H9c-5.43 0-7.75-2.32-7.75-7.75V9C1.25 3.57 3.57 1.25 9 1.25h6c5.43 0 7.75 2.32 7.75 7.75v6c0 5.43-2.32 7.75-7.75 7.75ZM9 2.75C4.39 2.75 2.75 4.39 2.75 9v6c0 4.61 1.64 6.25 6.25 6.25h6c4.61 0 6.25-1.64 6.25-6.25V9c0-4.61-1.64-6.25-6.25-6.25H9Z" />
  </svg>
);
const OFF_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 22.75C6.07 22.75 1.25 17.93 1.25 12S6.07 1.25 12 1.25 22.75 6.07 22.75 12 17.93 22.75 12 22.75Zm0-20C6.9 2.75 2.75 6.9 2.75 12S6.9 21.25 12 21.25 21.25 17.1 21.25 12 17.1 2.75 12 2.75Z" />
    <path d="M4.9 19.75a.74.74 0 0 1-.53-.22.75.75 0 0 1 0-1.06l14-14a.75.75 0 0 1 1.06 1.06l-14 14a.74.74 0 0 1-.53.22Z" />
  </svg>
);
const SPACE_FALLBACK_COLOR = "#7b68ee";

type Segment = "own" | "spaces" | "off";

// "Wasin App", "wasin-app" and "Wasin  app" are the same project (as tareas.mjs compares them).
const normName = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

// The workspace behind a space, for its favicon: the one linked to it, the one in its folder, or the one with its name.
// The list from /workspaces carries each one's Tareas choice too.
type LinkedWorkspace = Workspace & { tareas?: { on: boolean; space: string } };

const workspaceForSpace = (space: TareasSpace, workspaces: LinkedWorkspace[]) => {
  const folder = space.folder?.trim().replace(/\/+$/, "");
  const inFolder = (path: string) => Boolean(folder) && (folder?.startsWith("~") ? path.endsWith(folder.slice(1)) : path === folder);
  return (
    workspaces.find((workspace) => workspace.tareas?.space === space.id) ??
    workspaces.find((workspace) => inFolder(workspace.path.replace(/\/+$/, ""))) ??
    workspaces.find((workspace) => normName(workspace.name) === normName(space.name))
  );
};

// The project's favicon when it has one; else the space's color.
const SpaceFavicon = ({ workspaceId, fallback }: { workspaceId: string; fallback: React.ReactNode }) => {
  const favicon = useFavicon(workspaceId);
  return favicon ? <img className="tareas-favicon" src={favicon} alt="" /> : fallback;
};

const SpaceIcon = ({ workspaceId, fallback }: { workspaceId: string | undefined; fallback: React.ReactNode }) => (workspaceId ? <SpaceFavicon workspaceId={workspaceId} fallback={fallback} /> : fallback);

const SpaceMark = ({ space }: { space: TareasSpace }) => (
  <span className="tareas-mark" style={{ "--tareas-color": space.color ?? SPACE_FALLBACK_COLOR } as React.CSSProperties} aria-hidden="true">
    {space.name.trim().charAt(0).toUpperCase()}
  </span>
);

// Tareas for this workspace, next to the run mode: off, its own project list, or one of Tareas' spaces.
// Only shows when Tareas is connected (Ajustes → Integraciones).
export const TareasPicker = ({ workspace }: { workspace: ComposerWorkspace | undefined }) => {
  const queryClient = useQueryClient();
  const { data } = useQuery(tareasSpacesQuery(workspace?.id));
  const { data: allWorkspaces = [] } = useQuery(workspacesQuery);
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
  const choose = (id: string) => {
    const next = id === OFF ? { on: false, space: tareas?.space ?? "" } : { on: true, space: id.startsWith(SPACE_PREFIX) ? id.slice(SPACE_PREFIX.length) : "" };
    queryClient.setQueryData(composerWorkspaceQuery(workspace.id).queryKey, (current) => (current ? { ...current, tareas: next } : current));
    void patchWorkspace(workspace.id, { tareas: next });
    log("info", "composer", "tareas", { workspaceId: workspace.id, ...next });
  };
  return <TareasMenu workspaceName={workspace.name} spaces={spaces} workspaces={allWorkspaces} value={value} linked={linked} onChoose={choose} />;
};

interface TareasMenuProps {
  workspaceName: string;
  spaces: TareasSpace[];
  workspaces: LinkedWorkspace[];
  value: string;
  linked: TareasSpace | undefined;
  onChoose: (id: string) => void;
}

// Variante 3 of the mockup: a segmented control (own project, spaces, off) and the spaces list, the chosen one open
// with its lists. Opens above the trigger, right-aligned, like the model picker.
const TareasMenu = ({ workspaceName, spaces, workspaces, value, linked, onChoose }: TareasMenuProps) => {
  const projectOf = (space: TareasSpace) => workspaceForSpace(space, workspaces)?.id;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<{ left: number; top: number } | null>(null);
  const current: Segment = value === OFF ? "off" : value === OWN ? "own" : "spaces";
  const [segment, setSegment] = useState<Segment>(current);

  const close = (returnFocus = false) => {
    setIsOpen(false);
    setPlacement(null);
    if (returnFocus) triggerRef.current?.focus();
  };
  const open = () => {
    setSegment(current);
    setIsOpen(true);
  };
  const pick = (id: string) => {
    if (id !== value) onChoose(id);
    close(true);
  };
  const pickSegment = (next: Segment) => {
    if (next === "spaces") {
      // The list is taller than the note: placed again so it still opens above the trigger.
      setSegment("spaces");
      setPlacement(null);
      return;
    }
    pick(next === "off" ? OFF : OWN);
  };

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!isOpen || !trigger || !menu || placement) return;
    const rect = trigger.getBoundingClientRect();
    const fitsAbove = rect.top - PICKER_MENU_GAP_PX - menu.offsetHeight >= PICKER_VIEWPORT_MARGIN_PX;
    const top = fitsAbove ? rect.top - PICKER_MENU_GAP_PX - menu.offsetHeight : rect.bottom + PICKER_MENU_GAP_PX;
    const left = Math.max(PICKER_VIEWPORT_MARGIN_PX, Math.min(rect.right - menu.offsetWidth, window.innerWidth - PICKER_VIEWPORT_MARGIN_PX - menu.offsetWidth));
    setPlacement({ left: left + window.scrollX, top: top + window.scrollY });
    menu.querySelector<HTMLButtonElement>("[aria-checked='true'], [aria-selected='true']")?.focus({ preventScroll: true });
  }, [isOpen, placement]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && (menuRef.current?.contains(event.target) || triggerRef.current?.contains(event.target))) return;
      close();
    };
    const onResize = () => close();
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
    };
  }, [isOpen]);

  const onMenuKeyDown = (event: React.KeyboardEvent) => {
    const buttons = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>(".tareas-row") ?? [])];
    const index = buttons.findIndex((button) => button === document.activeElement);
    if (event.key === "ArrowDown") buttons[(index + 1) % buttons.length]?.focus();
    else if (event.key === "ArrowUp") buttons[(index - 1 + buttons.length) % buttons.length]?.focus();
    else if (event.key === "Escape") close(true);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const segments: { id: Segment; label: string; icon?: React.ReactNode }[] = [
    { id: "own", label: "Propio", icon: TASKS_ICON },
    { id: "spaces", label: "Espacios" },
    { id: "off", label: "Apagado", icon: OFF_ICON },
  ];

  const menu = isOpen ? (
    <div className="tareas-menu" ref={menuRef} role="dialog" aria-label="Tareas en este workspace" style={{ left: placement?.left ?? 0, top: placement?.top ?? 0, visibility: placement ? undefined : "hidden" }} onKeyDown={onMenuKeyDown}>
      <div className="tareas-seg" role="tablist" aria-label="Dónde van los pendientes">
        {segments.map((item) => (
          <button key={item.id} type="button" role="tab" aria-selected={segment === item.id} className="tareas-seg-btn" onClick={() => pickSegment(item.id)}>
            {item.icon}
            {item.label}
          </button>
        ))}
      </div>
      {segment === "spaces" ? (
        spaces.length ? (
          <div className="tareas-list" role="radiogroup" aria-label="Espacios">
            {spaces.map((space) => {
              const id = `${SPACE_PREFIX}${space.id}`;
              const isOn = id === value;
              return (
                <div key={space.id} className={isOn ? "tareas-item is-on" : "tareas-item"}>
                  <button type="button" role="radio" aria-checked={isOn} className="tareas-row" onClick={() => pick(id)}>
                    <SpaceIcon workspaceId={projectOf(space)} fallback={<span className="tareas-sq" style={{ background: space.color ?? SPACE_FALLBACK_COLOR }} aria-hidden="true" />} />
                    <span className="tareas-name">{space.name}</span>
                    <span className="tareas-count">{space.lists.length ? `${space.lists.length} ${space.lists.length === 1 ? "lista" : "listas"}` : "Sin listas"}</span>
                    {isOn ? (
                      <span className="tareas-check">
                        <CheckIcon />
                      </span>
                    ) : null}
                  </button>
                  {isOn && space.lists.length ? (
                    <div className="tareas-lists">
                      {space.lists.map((list) => (
                        <span key={list}>{list}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="tareas-list is-empty">
            <div className="tareas-row is-static">
              <span className="tareas-sq" aria-hidden="true" />
              <span className="tareas-name">Todavía no hay espacios en Tareas.</span>
            </div>
          </div>
        )
      ) : (
        <p className="tareas-note">{segment === "off" ? "Esta sesión no usa Tareas: los pendientes quedan en el chat." : `Los pendientes van a su propio proyecto «${workspaceName}» en Tareas.`}</p>
      )}
    </div>
  ) : null;

  const label = value === OFF ? "Sin Tareas" : (linked?.name ?? "Tareas");
  return (
    <>
      <button type="button" className="picker-trigger tareas-trigger" ref={triggerRef} aria-haspopup="dialog" aria-expanded={isOpen} aria-label={`Tareas: ${label}`} title="Tareas en este workspace" onClick={() => (isOpen ? close() : open())}>
        {linked && value !== OFF ? <SpaceIcon workspaceId={projectOf(linked)} fallback={<SpaceMark space={linked} />} /> : <span className="tareas-mark is-plain">{value === OFF ? OFF_ICON : TASKS_ICON}</span>}
        <span className="picker-label">{label}</span>
        <ChevronIcon />
      </button>
      {menu ? createPortal(menu, document.body) : null}
    </>
  );
};


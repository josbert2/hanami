import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Run, Workspace } from "@/api/types";
import { useLiveEvent } from "@/live/use-live-event";
import { readStoredText } from "@/utils/read-stored-text";
import { savePref } from "@/utils/save-pref";
import { ENVIRONMENT_PINNED_REFRESH_MS, ENVIRONMENT_PIN_KEY, ISLAND_CLEARANCE_PX, ISLAND_MIN_ROOM_PX, PANEL_EDGE_PX, PANEL_GAP_PX, PANEL_PINNED_INSET_PX, PANEL_PINNED_WIDTH_PX, PANEL_WIDTH_PX, TRIGGER_BRANCH_MAX_CHARS } from "./environment-constants";
import { GitBranchIcon } from "./environment-icons";
import { EnvironmentPanel } from "./environment-panel";
import { environmentQuery } from "./environment-queries";
import type { Environment, EnvironmentMenu } from "./environment-types";
import { useEnvironmentActions } from "./use-environment-actions";
import { truncateMiddle } from "./utils/truncate-middle";

interface Placement {
  top: number;
  left: number;
  width: number;
}

const isRun = (value: unknown): value is Run => typeof value === "object" && value !== null && "workspaceId" in value && "state" in value;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

const triggerText = (environment: Environment | undefined, fallbackBranch: string | undefined) => {
  if (!environment) return fallbackBranch ?? "";
  if (!environment.isGit) return "Sin git";
  return environment.detached ? (environment.head ?? "HEAD") : (environment.branch ?? "");
};

const triggerTip = (environment: Environment | undefined, isError: boolean) => {
  if (isError) return "No pude leer el entorno · clic para reintentar";
  if (!environment) return "Entorno del workspace";
  if (!environment.isGit) return `${environment.folder} no es un repositorio git`;
  const parts = [environment.detached ? `HEAD desacoplado (${environment.head})` : `Rama ${environment.branch}`];
  if (environment.worktree) parts.push(`worktree ${environment.worktree.name}`);
  if (environment.changes.files) parts.push(`${plural(environment.changes.files, "archivo")} sin commitear`);
  if (environment.push.ahead) parts.push(`${environment.push.ahead} por subir`);
  return parts.join(" · ");
};

// Mochi's island is centered over the header (absolute) and grows with its activity line: on a narrow window it would
// cover this pill and the icons after it. The header gets --island-room (twice the distance from its middle to where
// the right-side actions start) and environment-panel.css caps the island with it.
const useIslandClearance = (triggerRef: RefObject<HTMLButtonElement | null>) => {
  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const header = trigger?.closest<HTMLElement>(".thread-header");
    if (!trigger || !header) return;
    const cluster = trigger.closest<HTMLElement>(".tabbar-actions") ?? trigger;
    const island = header.querySelector<HTMLElement>(":scope > .island");
    const update = () => {
      const headerBox = header.getBoundingClientRect();
      const room = cluster.getBoundingClientRect().left - (headerBox.left + headerBox.width / 2) - ISLAND_CLEARANCE_PX;
      // Ajustes → Mochi can zoom the island: its max-width is in its own (zoomed) pixels.
      const zoom = island ? Number.parseFloat(getComputedStyle(island).zoom) || 1 : 1;
      header.style.setProperty("--island-room", `${Math.floor(Math.max(ISLAND_MIN_ROOM_PX, room * 2) / zoom)}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);
    observer.observe(cluster);
    if (island) observer.observe(island);
    return () => {
      observer.disconnect();
      header.style.removeProperty("--island-room");
    };
  }, [triggerRef]);
};

// "Sin git": the branch crossed out (a folder read as a second Archivos once this moved to the right bar).
const NoGitIcon = () => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 4v10M6 14a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM18 5.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM18 10.5c0 4-6 3-11.2 5.4M3.5 3.5l17 17" />
  </svg>
);

// "Entorno" at the top right of the thread header: a pill with the branch (and a dot when there are uncommitted
// changes) that opens the panel anchored under it. Esc or a click outside closes it; the data is reread on open
// and after every action.
export const EnvironmentButton = ({ workspace, runs }: { workspace: Workspace; runs: Record<string, Run> }) => {
  const queryClient = useQueryClient();
  // Pinned (Fijar): it stays floating and open, survives reloads (lens-ws-* keys are per profile) and keeps refreshing.
  const [isPinned, setPinned] = useState(() => readStoredText(ENVIRONMENT_PIN_KEY) === "1");
  const environment = useQuery({ ...environmentQuery(workspace.id), refetchInterval: isPinned ? ENVIRONMENT_PINNED_REFRESH_MS : false });
  const hasActiveRun = Object.values(runs).some((run) => run.workspaceId === workspace.id && (run.state === "working" || run.state === "approval"));
  const actions = useEnvironmentActions(workspace, hasActiveRun);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [menu, setMenu] = useState<EnvironmentMenu | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const isOpen = Boolean(placement);
  useIslandClearance(triggerRef);

  // A run that ends may have committed, switched branch or edited files.
  useLiveEvent("run", (event) => {
    const run = event.run;
    if (!isRun(run) || run.workspaceId !== workspace.id || run.state === "working" || run.state === "approval") return;
    void queryClient.invalidateQueries({ queryKey: environmentQuery(workspace.id).queryKey });
  });

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const box = trigger.getBoundingClientRect();
    const width = isPinned ? PANEL_PINNED_WIDTH_PX : PANEL_WIDTH_PX;
    // Pinned, it hangs from the header's bottom edge at its right end: in the thread's free margin, never over the
    // tabs or the header's actions.
    const headerBox = trigger.closest(".thread-header")?.getBoundingClientRect() ?? box;
    const anchorRight = isPinned ? headerBox.right - PANEL_PINNED_INSET_PX : box.right;
    const left = Math.min(Math.max(PANEL_EDGE_PX, anchorRight - width), window.innerWidth - width - PANEL_EDGE_PX);
    setPlacement({ top: (isPinned ? Math.max(box.bottom, headerBox.bottom) : box.bottom) + PANEL_GAP_PX, left, width });
  }, [isPinned]);

  const { clearFailure } = actions;
  const close = useCallback(
    (shouldFocusTrigger = false) => {
      setPlacement(null);
      setMenu(null);
      clearFailure();
      if (shouldFocusTrigger) triggerRef.current?.focus();
    },
    [clearFailure],
  );

  const open = () => {
    place();
    void environment.refetch();
  };

  const togglePin = () => {
    const next = !isPinned;
    setPinned(next);
    savePref(ENVIRONMENT_PIN_KEY, next ? "1" : "0");
  };

  const unpinAndClose = () => {
    setPinned(false);
    savePref(ENVIRONMENT_PIN_KEY, "0");
    close(true);
  };

  // Switching workspace closes it (the panel always talks about the one on screen); pinned, it stays and shows the new one.
  const isPinnedRef = useRef(isPinned);
  isPinnedRef.current = isPinned;
  useEffect(() => {
    if (!isPinnedRef.current) return close();
    setMenu(null);
    clearFailure();
  }, [workspace.id, close, clearFailure]);

  // Pinned from a previous visit: open again as soon as the trigger is on screen. Pinning or unpinning re-anchors it
  // (the pinned panel is narrower). Only when the pin changes: placement is read, not watched.
  useLayoutEffect(() => {
    if (isPinned || placement) place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPinned, place]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [isOpen, place]);

  useEffect(() => {
    if (!isOpen) return;
    // While a confirmation is up the panel stays put: its clicks and its Esc belong to the dialog.
    const isDialogUp = () => Boolean(document.querySelector("dialog[open]"));
    const onPointer = (event: PointerEvent) => {
      if (isDialogUp() || !(event.target instanceof Node)) return;
      if (panelRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return;
      // Pinned, a click outside only closes an open row menu.
      if (isPinned) setMenu(null);
      else close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || isDialogUp()) return;
      if (menu) {
        event.stopPropagation();
        setMenu(null);
      } else if (!isPinned) {
        event.stopPropagation();
        close(true);
      }
    };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [isOpen, isPinned, menu, close]);

  // Pinned it floats over the thread: the wheel over it still scrolls the conversation (a row menu's list scrolls itself).
  const onWheel = (event: React.WheelEvent) => {
    if (!isPinned || (event.target instanceof Element && event.target.closest(".env-menu-scroll"))) return;
    document.querySelector<HTMLElement>("#messages")?.scrollBy({ top: event.deltaY });
  };

  const data = environment.data;
  const text = triggerText(data, workspace.git?.branch);
  const isDirty = Boolean(data?.isGit && data.changes.files);
  const tip = triggerTip(data, environment.isError);

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        id="env-trigger"
        className={`env-trigger${isOpen ? " is-open" : ""}${data && !data.isGit ? " is-plain" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={`Entorno: ${tip}`}
        data-tip={isOpen ? undefined : tip}
        onClick={() => (isPinned ? void environment.refetch() : isOpen ? close() : open())}
      >
        {data && !data.isGit ? <NoGitIcon /> : <GitBranchIcon size={15} />}
        {text ? <span className="env-trigger-text">{truncateMiddle(text, TRIGGER_BRANCH_MAX_CHARS)}</span> : null}
        {isDirty ? <span className="env-trigger-dot" aria-hidden="true" /> : null}
      </button>
      {placement
        ? createPortal(
            <div
              ref={panelRef}
              className={`env-panel${isPinned ? " is-pinned" : ""}`}
              onWheel={onWheel}
              role="dialog"
              aria-label={`Entorno de ${workspace.name}`}
              style={{ top: `${placement.top}px`, left: `${placement.left}px`, width: `${placement.width}px` }}
            >
              <EnvironmentPanel
                workspace={workspace}
                environment={environment}
                actions={actions}
                menu={menu}
                onMenu={setMenu}
                isPinned={isPinned}
                onTogglePin={togglePin}
                onClose={unpinAndClose}
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
};

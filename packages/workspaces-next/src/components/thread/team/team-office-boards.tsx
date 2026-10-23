import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { useChecklistStore } from "@/components/thread/checklist/checklist-store";
import { TEAM_OFFICE_BOARD_SPOTS, TEAM_OFFICE_CORK_SPOTS } from "./team-office-map";

interface Pedido {
  id: string;
  title?: string;
  state: string;
}

const PLAN_LINES = 5;
const NOTES = 3;
const CLOSED_STATES = new Set(["listo", "revisar"]);

const pedidosQuery = (workspaceId: string) => ({
  queryKey: ["office", workspaceId, "pedidos-list"],
  queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<Pedido[]>(`/workspaces/${workspaceId}/pedidos`, { signal }).catch((): Pedido[] => []),
  refetchInterval: 30_000,
});

// The Lens office's whiteboards show the session's plan, live; its cork boards the open pedidos of the board.
export const TeamOfficeBoards = ({ workspaceId, onOpenPlan }: { workspaceId: string; onOpenPlan: () => void }) => {
  const checklists = useChecklistStore((state) => state.current.checklists);
  const pedidos = useQuery(pedidosQuery(workspaceId)).data ?? [];
  const list = (checklists.activeId ? checklists.lists[checklists.activeId] : undefined) ?? Object.values(checklists.lists).at(-1);
  const items = list?.phases.flatMap((phase) => phase.items) ?? [];
  const shown = [...items.filter((item) => item.status !== "done"), ...items.filter((item) => item.status === "done")].slice(0, PLAN_LINES);
  const open = pedidos.filter((pedido) => !CLOSED_STATES.has(pedido.state)).slice(0, NOTES);

  return (
    <>
      {TEAM_OFFICE_BOARD_SPOTS.map((spot) => (
        <button key={`${spot.left}:${spot.top}`} type="button" className="tof-board" style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height }} onClick={onOpenPlan} title="Abrir el plan">
          {list ? (
            <>
              <b>
                {list.done}/{list.total} · {list.title || "Plan"}
              </b>
              {shown.map((item) => (
                <span key={item.key} className={item.status === "done" ? "is-done" : item.status === "running" ? "is-now" : ""}>
                  {item.text}
                </span>
              ))}
            </>
          ) : (
            <span className="is-empty">Sin plan todavía</span>
          )}
        </button>
      ))}
      {TEAM_OFFICE_CORK_SPOTS.map((spot) => (
        <span key={`${spot.left}:${spot.top}`} className="tof-cork-notes" style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height }} title={open.map((pedido) => pedido.title ?? "").join("\n")}>
          {open.map((pedido, index) => (
            <i key={pedido.id} className={`is-note-${(index % 3) + 1}`}>
              {pedido.title ?? "Pedido"}
            </i>
          ))}
        </span>
      ))}
    </>
  );
};

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { KeeperAvatar } from "./board-avatar";
import { KEEPER, KEEPER_HEADER_AVATAR_PX } from "./board-constants";
import { RefreshIcon } from "./board-icons";
import { boardApi } from "./board-queries";
import { useBoardStore } from "./board-store";
import type { BoardSwitches } from "./board-types";

interface BoardHeaderProps {
  workspace: Workspace | null;
  switches: BoardSwitches;
  isWorkspaceWorking: boolean;
  hasLoaded: boolean;
  onRefresh: () => void;
}

const keeperText = ({ isAuto, isQueue }: BoardSwitches, isWorking: boolean) => {
  if (!isAuto) return "Apagado: el tablero es manual, tú mandas cada pedido";
  if (isQueue) return isWorking ? "En cola: toma el siguiente cuando termina el actual" : "En cola: manda el primero y sigue solo, de a uno";
  return isWorking ? "Claude está trabajando: lo que anotes le llega en el próximo paso" : "Anota cada pedido y lo mueve de columna";
};

export const BoardHeader = ({ workspace, switches, isWorkspaceWorking, hasLoaded, onRefresh }: BoardHeaderProps) => {
  const queryClient = useQueryClient();
  const overrideSwitch = useBoardStore((store) => store.overrideSwitch);
  const saveSwitch = useMutation({
    mutationFn: ({ workspaceId, changes }: { workspaceId: string; changes: { boardAuto?: boolean; boardQueue?: boolean } }) => boardApi(workspaceId).saveSwitch(changes),
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey }),
  });

  const toggleAuto = () => {
    if (!workspace) return;
    const boardAuto = !switches.isAuto;
    overrideSwitch(workspace.id, { boardAuto });
    saveSwitch.mutate({ workspaceId: workspace.id, changes: { boardAuto } });
  };
  const toggleQueue = () => {
    if (!workspace || !switches.isAuto) return;
    const boardQueue = !switches.isQueue;
    overrideSwitch(workspace.id, { boardQueue });
    saveSwitch.mutate({ workspaceId: workspace.id, changes: { boardQueue } });
  };

  return (
    <header className="board-header">
      <div>
        <h1 id="board-title">{workspace ? `Pedidos · ${workspace.name}` : "Pedidos"}</h1>
        <p id="board-subtitle">Lo que hay que hacer en este workspace. Anótalo aquí y Claude lo toma, aunque esté trabajando.</p>
      </div>
      <span className={`board-keeper${hasLoaded && !switches.isAuto ? " is-off" : ""}`} id="board-keeper">
        {hasLoaded ? (
          <>
            <KeeperAvatar sizePx={KEEPER_HEADER_AVATAR_PX} className={isWorkspaceWorking && switches.isAuto ? "is-working" : undefined} />
            <span>
              <b>{KEEPER.name}</b>
              {keeperText(switches, isWorkspaceWorking)}
            </span>
          </>
        ) : null}
      </span>
      <label
        className="board-auto"
        title="Si está prendido, Claude anota solo lo que le pides y recibe en medio de su trabajo lo que anotes aquí. Apagado, el tablero es manual: tú mandas cada pedido."
      >
        <span>Claude toma los pedidos</span>
        <button type="button" className="switch" id="board-auto" role="switch" aria-checked={switches.isAuto} aria-label="Claude toma los pedidos" onClick={toggleAuto}>
          <i></i>
        </button>
      </label>
      <label
        className={`board-auto${switches.isAuto ? "" : " is-disabled"}`}
        title="En cola, Claude toma de a un pedido: el siguiente le llega recién cuando marca el anterior para revisar. Apagado, le llegan todos los nuevos juntos."
      >
        <span>En cola, de a uno</span>
        <button type="button" className="switch" id="board-queue" role="switch" aria-checked={switches.isQueue} aria-label="En cola, de a uno" onClick={toggleQueue}>
          <i></i>
        </button>
      </label>
      <button type="button" className="gh-refresh" id="board-refresh" aria-label="Actualizar" title="Actualizar" onClick={onRefresh}>
        <RefreshIcon />
      </button>
    </header>
  );
};

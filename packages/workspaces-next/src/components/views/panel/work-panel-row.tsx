import { memo } from "react";
import type { Workspace } from "@/api/types";
import { Mochi } from "@/components/mochi/mochi";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { mochiOutfitFor } from "@/utils/mochi-outfit-for";
import { PANEL_MOCHI_RESOLUTION_PX, PANEL_MOCHI_SIZE_PX, PANEL_STATES } from "./panel-constants";
import type { PanelRow } from "./panel-types";
import { formatDuration } from "./utils/format-duration";

export type WorkAction = "stop" | "allow" | "open" | "diff";

interface WorkPanelRowProps {
  row: PanelRow;
  workspace: Workspace | undefined;
  modelLabel: string;
  onAction: (row: PanelRow, action: WorkAction) => void;
}

const mainAction = (row: PanelRow): [string, WorkAction] => {
  if (row.status === "approval") return ["Permitir", "allow"];
  if (row.status === "question") return ["Responder", "open"];
  if (row.status === "working") return ["Ver", "open"];
  return row.files ? ["Diff", "diff"] : ["Abrir", "open"];
};

export const WorkPanelRow = memo(({ row, workspace, modelLabel, onAction }: WorkPanelRowProps) => {
  const look = PANEL_STATES[row.status];
  const [actionLabel, action] = mainAction(row);
  return (
    <div className="work-row" data-run={row.runId}>
      <Mochi state={look.mochi} color={workspace ? mochiColorFor(workspace) : ""} emote={workspace?.mochiEmote ?? ""} outfit={mochiOutfitFor(workspace)} sizePx={PANEL_MOCHI_SIZE_PX} resolutionPx={PANEL_MOCHI_RESOLUTION_PX} />
      <strong>{workspace?.name ?? "Workspace"}</strong>
      <span className="work-title">{row.title ?? ""}</span>
      <span>
        <span className="work-pill" style={{ "--pill": look.color }}>
          {look.label}
        </span>
      </span>
      <span className="work-muted">{modelLabel}</span>
      <span className="work-mono" data-started={row.isLive ? row.startedAt : undefined}>
        {formatDuration(row.duration)}
      </span>
      <span className="work-mono">
        {row.files ? (
          <>
            <span className="add">{`+${row.add}`}</span> <span className="del">{`−${row.del}`}</span>
          </>
        ) : (
          "—"
        )}
      </span>
      <span className="work-actions">
        {row.isLive ? (
          <button type="button" className="work-action is-quiet" data-work-action="stop" title="Detener esta corrida" onClick={() => onAction(row, "stop")}>
            Detener
          </button>
        ) : null}
        <button type="button" className={`work-action${row.status === "approval" ? " is-warn" : ""}`} data-work-action={action} onClick={() => onAction(row, action)}>
          {actionLabel}
        </button>
      </span>
    </div>
  );
});

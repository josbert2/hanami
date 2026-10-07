import type { ReactNode } from "react";
import { SummaryCard } from "./summary-card";
import { RUN_STATE_LABELS } from "./summary-constants";
import { AlertIcon, BoardIcon, ClockIcon, PauseIcon, ShieldIcon } from "./summary-icons";
import type { DaySummary, SummaryActions } from "./summary-types";
import { clockLabel } from "./utils/clock-label";
import { countLabel } from "./utils/count-label";

interface HalfwayItem {
  key: string;
  icon: ReactNode;
  tone: "warn" | "live" | "error" | "idle";
  title: string;
  detail: string;
  pill: string;
  open: () => void;
}

interface QuietRowProps {
  icon: ReactNode;
  title: string;
  detail: string;
}

interface SummaryHalfwayProps {
  summary: DaySummary;
  actions: SummaryActions;
}

const PILL_COLORS: Record<HalfwayItem["tone"], string> = {
  warn: "var(--state-approval)",
  live: "var(--state-working)",
  error: "var(--state-error)",
  idle: "var(--state-idle)",
};

const halfwayItems = ({ workspaces }: DaySummary, actions: SummaryActions): HalfwayItem[] =>
  workspaces.flatMap((workspace) => {
    const waiting = workspace.waiting.map((permission): HalfwayItem => ({
      key: `permission-${permission.id}`,
      icon: <ShieldIcon />,
      tone: "warn",
      title: `${permission.toolName ?? "Una herramienta"} espera tu permiso`,
      detail: workspace.name,
      pill: "Permiso",
      open: () => actions.openSession(workspace.workspaceId, permission.sessionId),
    }));
    const live = workspace.live.map((run): HalfwayItem => ({
      key: `live-${run.runId}`,
      icon: <ClockIcon />,
      tone: "live",
      title: run.title,
      detail: `${workspace.name} · trabajando ahora`,
      pill: RUN_STATE_LABELS[run.state] ?? "En curso",
      open: () => actions.openSession(workspace.workspaceId, run.sessionId),
    }));
    const stopped = workspace.stopped.map((run): HalfwayItem => ({
      key: `stopped-${run.runId}`,
      icon: run.state === "error" ? <AlertIcon /> : <PauseIcon />,
      tone: run.state === "error" ? "error" : "idle",
      title: run.title,
      detail: [workspace.name, `paró a las ${clockLabel(run.endedAt)}`, run.error ?? ""].filter(Boolean).join(" · "),
      pill: RUN_STATE_LABELS[run.state] ?? "Detenida",
      open: () => actions.openSession(workspace.workspaceId, run.sessionId),
    }));
    const stranded = workspace.pedidos.trabajando;
    const strandedItem: HalfwayItem[] =
      stranded.length && !workspace.live.length
        ? [
            {
              key: `stranded-${workspace.workspaceId}`,
              icon: <BoardIcon />,
              tone: "warn",
              title: `${countLabel(stranded.length, "pedido sigue", "pedidos siguen")} en Trabajando sin corrida activa`,
              detail: [workspace.name, ...stranded.map((pedido) => (pedido.number === undefined ? pedido.title : `#${pedido.number}`))].join(" · "),
              pill: "Sin corrida",
              open: () => actions.openBoard(workspace.workspaceId),
            },
          ]
        : [];
    return [...waiting, ...live, ...stopped, ...strandedItem];
  });

const QuietRow = ({ icon, title, detail }: QuietRowProps) => (
  <li className="summary-row is-quiet">
    <span className="summary-ico">{icon}</span>
    <span className="summary-row-text">
      <b>{title}</b>
      <em>{detail}</em>
    </span>
    <span className="summary-count">0</span>
  </li>
);

export const SummaryHalfway = ({ summary, actions }: SummaryHalfwayProps) => {
  const items = halfwayItems(summary, actions);
  return (
    <SummaryCard icon={<PauseIcon />} title="A medias" aside={<span className="summary-count">{items.length}</span>}>
      <ul className="summary-rows">
        {items.map((item) => (
          <li key={item.key}>
            <button type="button" className="summary-row" onClick={item.open}>
              <span className={`summary-ico is-${item.tone}`}>{item.icon}</span>
              <span className="summary-row-text">
                <b>{item.title}</b>
                <em>{item.detail}</em>
              </span>
              <span className="work-pill" style={{ "--pill": PILL_COLORS[item.tone] }}>
                {item.pill}
              </span>
            </button>
          </li>
        ))}
        {summary.totals.waiting ? null : <QuietRow icon={<ShieldIcon />} title="Permisos sin responder" detail="Ninguno" />}
        {summary.totals.stopped ? null : <QuietRow icon={<PauseIcon />} title="Corridas paradas" detail="Ninguna" />}
      </ul>
    </SummaryCard>
  );
};

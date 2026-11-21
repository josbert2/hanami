import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { relativeTime } from "@/components/composer/utils/relative-time";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { appUpdateQuery } from "./app-update-queries";
import type { AppUpdateProgress, AppUpdateStatus } from "./app-update-types";
import { BoxIcon, CloseIcon, ImportIcon, MonitorIcon, RefreshIcon, TickCircleIcon } from "@/components/bots/bot-icons";
import "@/styles/app-update-toast.css";

const DISMISSED_STORAGE_KEY = "lens-ws-update-dismissed";
const COMMITS_SHOWN = 3;

const plural = (count: number) => (count === 1 ? "" : "s");


const readDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
};

const Steps = ({ progress }: { progress: AppUpdateProgress }) => {
  const done = progress.steps.filter((step) => step.state === "done").length;
  return (
    <>
      <div className="app-update-steps">
        {progress.steps.map((step) => (
          <div key={step.id} className={`app-update-step is-${step.state}`}>
            <i>{step.state === "done" ? <TickCircleIcon /> : step.state === "error" ? "!" : null}</i>
            {step.label}
          </div>
        ))}
      </div>
      <div className="app-update-bar">
        <i style={{ transform: `scaleX(${done / Math.max(1, progress.steps.length)})` }} />
      </div>
    </>
  );
};

const Tags = ({ status }: { status: AppUpdateStatus }) => (
  <div className="app-update-tags">
    {status.changes.ui ? (
      <span>
        <MonitorIcon />
        Interfaz
      </span>
    ) : null}
    {status.changes.server || status.changes.dependencies ? (
      <span className="is-warn">
        <RefreshIcon />
        Reinicia el servidor
      </span>
    ) : null}
    <span className={status.changes.dependencies ? "is-warn" : undefined}>
      <BoxIcon />
      {status.changes.dependencies ? "Instala dependencias" : "Sin dependencias nuevas"}
    </span>
    {status.conflicts.length ? <span className="is-warn" title={status.conflicts.join("\n")}>{`Choca con ${status.conflicts.length} archivo${plural(status.conflicts.length)} tuyo${plural(status.conflicts.length)}`}</span> : null}
  </div>
);

// Aviso de actualización (mockup manual-20261121-1701-aviso-actualizacion, variante 1): bottom right, the new commits of
// Workspaces itself and what updating will do; «Actualizar» runs it in steps (app-update.mjs) and the same card shows
// the steps, then «Listo» with Recargar, or what went wrong. «Después» hides it until there are newer commits.
export const AppUpdateToast = () => {
  const [phase, setPhase] = useState<"idle" | "updating" | "done" | "error">("idle");
  const [dismissed, setDismissed] = useState(readDismissed);
  const [lastProgress, setLastProgress] = useState<AppUpdateProgress | null>(null);
  const status = useQuery(appUpdateQuery(phase === "updating"));
  const data = status.data;

  // Una actualización que arrancó en otra pestaña (o la simulada desde la API): el aviso la sigue igual.
  useEffect(() => {
    if (phase !== "idle" || !data) return;
    if (data.progress.state === "running" || data.progress.state === "restarting") {
      setLastProgress(data.progress);
      setPhase("updating");
    }
  }, [phase, data]);

  // While updating, follow the server's steps; a restarted server comes back idle and up to date, which means done.
  useEffect(() => {
    if (phase !== "updating" || !data) return;
    const progress = data.progress;
    if (progress.state === "running" || progress.state === "restarting") return setLastProgress(progress);
    if (progress.state === "error") {
      setLastProgress(progress);
      return setPhase("error");
    }
    if (progress.state === "done" || (progress.state === "idle" && !data.behind)) {
      setLastProgress((current) => (current ? { ...current, state: "done", head: data.head, steps: current.steps.map((step) => ({ ...step, state: "done" })) } : progress));
      setPhase("done");
    }
  }, [phase, data]);

  const update = async () => {
    setPhase("updating");
    try {
      setLastProgress(await sendJson<AppUpdateProgress>("/app-update", "POST"));
      void status.refetch();
    } catch (error) {
      setLastProgress({ state: "error", steps: [], error: error instanceof Error ? error.message : String(error), conflicts: [] });
      setPhase("error");
    }
  };
  const later = () => {
    if (!data) return;
    try {
      localStorage.setItem(DISMISSED_STORAGE_KEY, data.remoteHead);
    } catch {}
    setDismissed(data.remoteHead);
  };
  const close = () => {
    setPhase("idle");
    setLastProgress(null);
    void sendJson("/app-update", "DELETE").catch(() => {});
  };

  let card: ReactNode = null;
  if (phase === "updating" && lastProgress) {
    card = (
      <>
        <div className="app-update-head">
          <span className="app-update-icon">{lastProgress.state === "restarting" ? <RefreshIcon /> : <ImportIcon />}</span>
          <span>
            <b>{lastProgress.state === "restarting" ? "Reiniciando el servidor…" : "Actualizando…"}</b>
            <small>No cierres Workspaces</small>
          </span>
          {lastProgress.steps.length ? <span className="app-update-count">{`${Math.min(lastProgress.steps.length, lastProgress.steps.filter((step) => step.state === "done").length + 1)} de ${lastProgress.steps.length}`}</span> : null}
        </div>
        <Steps progress={lastProgress} />
      </>
    );
  } else if (phase === "done" && lastProgress) {
    card = (
      <>
        <div className="app-update-head">
          <span className="app-update-icon is-done">
            <TickCircleIcon />
          </span>
          <span>
            <b>Listo, estás al día</b>
            <small>{`${lastProgress.head ?? ""}${lastProgress.applied ? ` · ${lastProgress.applied} cambio${plural(lastProgress.applied)} aplicado${plural(lastProgress.applied)}` : ""}`}</small>
          </span>
          <button type="button" className="app-update-x" aria-label="Cerrar" onClick={close}>
            <CloseIcon />
          </button>
        </div>
        <div className="app-update-foot">
          <button type="button" className="app-update-btn is-primary" onClick={() => window.location.reload()}>
            Recargar
          </button>
        </div>
      </>
    );
  } else if (phase === "error" && lastProgress) {
    card = (
      <>
        <div className="app-update-head">
          <span className="app-update-icon is-error">!</span>
          <span>
            <b>No pude actualizar</b>
            <small>{lastProgress.conflicts.length ? "Tienes cambios sin commit que chocan con los nuevos" : "Algo falló en un paso; tus archivos quedaron como estaban"}</small>
          </span>
          <button type="button" className="app-update-x" aria-label="Cerrar" onClick={close}>
            <CloseIcon />
          </button>
        </div>
        {lastProgress.steps.length ? <Steps progress={lastProgress} /> : null}
        <pre className="app-update-error">{lastProgress.conflicts.length ? lastProgress.conflicts.join("\n") : lastProgress.error}</pre>
        <div className="app-update-foot">
          <button type="button" className="app-update-btn" onClick={close}>
            Cerrar
          </button>
          <button type="button" className="app-update-btn is-primary" onClick={() => void update()}>
            Reintentar
          </button>
        </div>
      </>
    );
  } else if (phase === "idle" && data?.behind && data.remoteHead !== dismissed) {
    const newest = data.commits[0];
    card = (
      <>
        <div className="app-update-head">
          <span className="app-update-icon">
            <ImportIcon />
          </span>
          <span>
            <b>Workspaces tiene versión nueva</b>
            <small>{`${data.behind} cambio${plural(data.behind)}${newest ? ` · ${relativeTime(newest.at)}` : ""}${data.simulated ? " · simulada" : ""}`}</small>
          </span>
          <button type="button" className="app-update-x" aria-label="Después" onClick={later}>
            <CloseIcon />
          </button>
        </div>
        <div className="app-update-commits">
          {data.commits.slice(0, COMMITS_SHOWN).map((commit) => (
            <div key={commit.sha} title={commit.subject}>
              <code>{commit.sha.slice(0, 7)}</code>
              <span>{commit.subject}</span>
            </div>
          ))}
          {data.behind > COMMITS_SHOWN ? <div className="app-update-more">{`y ${data.behind - COMMITS_SHOWN} más`}</div> : null}
        </div>
        <Tags status={data} />
        <div className="app-update-foot">
          <button type="button" className="app-update-btn" onClick={later}>
            Después
          </button>
          <button type="button" className="app-update-btn is-primary" onClick={() => void update()}>
            Actualizar
          </button>
        </div>
      </>
    );
  }
  if (!card) return null;
  return createPortal(
    <section className="app-update" role="status" aria-live="polite">
      {card}
    </section>,
    document.body,
  );
};

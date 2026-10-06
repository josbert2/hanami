import { useQuery } from "@tanstack/react-query";
import { syncCheckQuery } from "@/api/queries";
import { relativeTime } from "@/utils/relative-time";

// One row per group with what's on this PC and on the server; ✓ once nothing waits to go up.
export const SyncCheckList = () => {
  const check = useQuery(syncCheckQuery);
  const title = check.isFetching ? "Verificando el servidor…" : check.isError ? "No se pudo verificar" : check.data?.ok ? "Todo está en el servidor" : "Falta subir algo";
  const hint = check.isError ? check.error.message : check.data ? `Revisado ${relativeTime(check.data.checkedAt)}` : "Compara lo que hay en esta PC con lo que guarda el servidor.";
  return (
    <div className="settings-row sync-stack">
      <div className="sync-check-head">
        <div>
          <div className="settings-label">{title}</div>
          <div className="settings-hint">{hint}</div>
        </div>
        <button type="button" className="ghost" disabled={check.isFetching} onClick={() => void check.refetch()}>
          Verificar
        </button>
      </div>
      {check.data ? (
        <ul className="sync-check">
          {check.data.rows.map((row) => (
            <li key={row.group} className={row.ok ? "is-ok" : "is-waiting"}>
              <span className="sync-check-mark" aria-hidden="true">
                {row.ok ? (
                  <svg viewBox="0 0 24 24" width="13" height="13">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="13" height="13">
                    <circle cx="12" cy="12" r="8" />
                    <path d="M12 8v4l2.5 1.5" />
                  </svg>
                )}
              </span>
              <b>{row.label}</b>
              <span>
                {row.local} en esta PC · {row.server} en el servidor
                {row.pending ? (
                  <>
                    {" · "}
                    <em>{row.pending} por subir</em>
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};

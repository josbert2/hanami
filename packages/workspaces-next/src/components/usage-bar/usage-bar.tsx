import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { ClaudeAsterisk } from "@/components/thread/session-tab-parts";
import { CodexIcon } from "@/components/thread/session-tab-menu-icons";
import { ClaudeAccountPicker } from "./claude-account-picker";
import { LofiPlayer } from "./lofi-player";
import { PizarraButton } from "./pizarra-button";
import { UsageStripStatus } from "./usage-strip-status";
import "@/styles/usage-bar.css";

// Barra de uso de abajo, como la de Orca: cuánto llevas de cada límite de Claude y de Codex y cuándo se reinicia.
// A la derecha, actualizaciones, conectores y bots. Se activa en Ajustes → Apariencia → Interfaz.

interface UsageWindow {
  id: string;
  label: string;
  percent: number;
  resetsAt: number | null;
  isScoped?: boolean;
}

interface ProviderUsage {
  windows?: UsageWindow[];
  error?: string;
}

interface PlanUsage {
  at: number;
  claude: ProviderUsage | null;
  codex: ProviderUsage | null;
  account?: { email: string; name: string; plan: string; organization: string } | null;
}

const REFRESH_MS = 120_000;
const MINUTE_MS = 60_000;
const HOUR_MIN = 60;
const DAY_MIN = 1_440;
const WARN_PERCENT = 70;
const DANGER_PERCENT = 90;

const timeLeft = (resetsAt: number | null) => {
  if (!resetsAt) return "";
  const minutes = Math.max(0, Math.round((resetsAt - Date.now()) / MINUTE_MS));
  if (minutes >= DAY_MIN) return `${Math.floor(minutes / DAY_MIN)}d ${Math.floor((minutes % DAY_MIN) / HOUR_MIN)}h`;
  if (minutes >= HOUR_MIN) return `${Math.floor(minutes / HOUR_MIN)}h ${minutes % HOUR_MIN}m`;
  return `${minutes}m`;
};

const levelOf = (percent: number) => (percent >= DANGER_PERCENT ? "danger" : percent >= WARN_PERCENT ? "warn" : "ok");

const RefreshIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M15.8896 17.19H13.6696C13.3696 17.19 13.0896 17.01 12.9796 16.73C12.8596 16.45 12.9296 16.13 13.1396 15.91L15.3496 13.69C16.5596 12.42 16.5596 10.42 15.3396 9.14997C14.8796 8.66997 14.2596 8.36997 13.5896 8.29997C13.1796 8.25997 12.8796 7.88997 12.9196 7.47997C12.9596 7.06997 13.3296 6.76997 13.7396 6.80997C14.7496 6.91997 15.6996 7.37997 16.4096 8.10997C18.1896 9.96997 18.1896 12.88 16.4096 14.74L15.4596 15.69H15.8796C16.2896 15.69 16.6296 16.03 16.6296 16.44C16.6296 16.85 16.2896 17.19 15.8796 17.19H15.8896Z" />
    <path d="M10.3301 17.1901C10.3301 17.1901 10.2801 17.1901 10.2501 17.1901C9.24012 17.0801 8.29012 16.6201 7.58012 15.8901C5.80012 14.0301 5.80012 11.1201 7.58012 9.26006L8.53012 8.31006H8.11012C7.70012 8.31006 7.36012 7.97006 7.36012 7.56006C7.36012 7.15006 7.70012 6.81006 8.11012 6.81006H10.3301C10.6301 6.81006 10.9101 6.99006 11.0201 7.27006C11.1401 7.55006 11.0701 7.87006 10.8601 8.09006L8.65012 10.3101C7.44012 11.5801 7.44012 13.5801 8.66012 14.8501C9.12012 15.3301 9.74012 15.6301 10.4101 15.7001C10.8201 15.7401 11.1201 16.1101 11.0801 16.5201C11.0401 16.9101 10.7101 17.1901 10.3301 17.1901Z" />
    <path d="M12 22.75C6.07 22.75 1.25 17.93 1.25 12C1.25 6.07 6.07 1.25 12 1.25C17.93 1.25 22.75 6.07 22.75 12C22.75 17.93 17.93 22.75 12 22.75ZM12 2.75C6.9 2.75 2.75 6.9 2.75 12C2.75 17.1 6.9 21.25 12 21.25C17.1 21.25 21.25 17.1 21.25 12C21.25 6.9 17.1 2.75 12 2.75Z" />
  </svg>
);

const ProviderGroup = ({ name, icon, usage }: { name: string; icon: React.ReactNode; usage: ProviderUsage | null }) => {
  if (!usage) return null;
  const windows = usage.windows ?? [];
  const main = windows.find((window) => !window.isScoped && window.id === "5h") ?? windows.find((window) => !window.isScoped);
  const rest = windows.filter((window) => window !== main);
  return (
    <div className="usage-strip-group" title={usage.error ? `${name}: ${usage.error}` : name}>
      <span className="usage-strip-logo" aria-label={name}>
        {icon}
      </span>
      {usage.error ? (
        <span className="usage-strip-muted">Sin datos</span>
      ) : main ? (
        <>
          <span className="usage-strip-meter" data-level={levelOf(main.percent)} aria-hidden="true">
            <i style={{ width: `${Math.min(100, main.percent)}%` }} />
          </span>
          <span className="usage-strip-value" title={`${main.label}: ${main.percent}% · se reinicia en ${timeLeft(main.resetsAt)}`}>
            {`${main.percent}% ${timeLeft(main.resetsAt)}`}
          </span>
          {rest.map((window) => (
            <span key={window.id} className="usage-strip-extra" title={`${window.label}: ${window.percent}% · se reinicia en ${timeLeft(window.resetsAt)}`}>
              {window.isScoped ? `${window.percent}% ${window.label}` : `${window.percent}% ${timeLeft(window.resetsAt)}`}
            </span>
          ))}
        </>
      ) : (
        <span className="usage-strip-muted">Sin límites</span>
      )}
    </div>
  );
};

export const UsageBar = () => {
  const [isFresh, setIsFresh] = useState(false);
  const usage = useQuery({
    queryKey: ["uso-planes", isFresh],
    queryFn: () => apiRequest<PlanUsage>(`/uso-planes${isFresh ? "?fresco=1" : ""}`),
    refetchInterval: REFRESH_MS,
    refetchOnWindowFocus: true,
  });
  const refresh = () => {
    setIsFresh(true);
    void usage.refetch();
  };
  return (
    <footer className="usage-strip" aria-label="Uso de los planes">
      <span className="usage-strip-title">Usado</span>
      {usage.data ? (
        <>
          <><ClaudeAccountPicker /><ProviderGroup name="Claude" icon={<ClaudeAsterisk />} usage={usage.data.claude} /></>
          <ProviderGroup name="Codex" icon={<CodexIcon />} usage={usage.data.codex} />
        </>
      ) : (
        <span className="usage-strip-muted">{usage.isError ? "No se pudo leer el uso" : "Cargando…"}</span>
      )}
      <button type="button" className="usage-strip-refresh" aria-label="Actualizar el uso" data-busy={usage.isFetching || undefined} onClick={refresh}>
        <RefreshIcon />
      </button>
      <LofiPlayer />
      <PizarraButton />
      <UsageStripStatus account={usage.data?.account ?? null} />
    </footer>
  );
};

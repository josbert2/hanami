import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { ClaudeAsterisk } from "@/components/thread/session-tab-parts";

interface Account {
  id: string;
  label: string;
  email: string | null;
  signedIn: boolean;
  loginCommand?: string;
  usage: { windows?: { id: string; percent: number }[]; error?: string } | null;
}
interface Accounts { activeId: string; accounts: Account[] }

export const ClaudeAccountPicker = () => {
  const [open, setOpen] = useState(false);
  const [command, setCommand] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["claude-accounts"], queryFn: () => apiRequest<Accounts>("/claude-accounts"), enabled: open, refetchInterval: open ? 120_000 : false });
  const add = async () => {
    setError(""); setBusy(true);
    try {
      const result = await apiRequest<{ command: string }>("/claude-accounts", { method: "POST" });
      setCommand(result.command); await query.refetch();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pude agregar la cuenta"); }
    finally { setBusy(false); }
  };
  const select = async (id: string) => {
    setError(""); setBusy(true);
    try {
      await apiRequest("/claude-accounts/active", { method: "POST", body: { id } });
      await Promise.all([query.refetch(), queryClient.invalidateQueries({ queryKey: ["uso-planes"] })]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pude cambiar de cuenta"); }
    finally { setBusy(false); }
  };
  const remove = async (id: string) => {
    setError(""); setBusy(true);
    try {
      await apiRequest(`/claude-accounts/${encodeURIComponent(id)}`, { method: "DELETE" });
      setCommand("");
      await Promise.all([query.refetch(), queryClient.invalidateQueries({ queryKey: ["uso-planes"] })]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pude quitar la cuenta"); }
    finally { setBusy(false); }
  };
  return <div className="claude-accounts">
    <button type="button" className="claude-accounts-trigger" aria-expanded={open} aria-label="Cuentas de Claude" onClick={() => setOpen(!open)}><ClaudeAsterisk /><span>Cuentas</span></button>
    {open && <section className="claude-accounts-menu" aria-label="Cuentas de Claude">
      <header className="claude-accounts-header"><span className="claude-accounts-brand"><ClaudeAsterisk /></span><span className="claude-accounts-heading"><strong>Cuentas de Claude</strong><small>Elige con qué cuenta trabajar</small></span><button type="button" aria-label="Cerrar" onClick={() => setOpen(false)}>×</button></header>
      <div className="claude-accounts-caption">TUS CUENTAS</div>
      {query.isLoading && <p>Cargando cuentas…</p>}
      {query.isError && <p>No pude cargar las cuentas. Reinicia Workspaces para aplicar esta función.</p>}
      {query.data?.accounts.map((account) => {
        const week = account.usage?.windows?.find((item) => item.id === "semana");
        const windows = [week && { ...week, label: "Límite semanal" }].filter((item): item is { id: string; percent: number; label: string } => Boolean(item));
        return <div className="claude-account-row" data-active={account.id === query.data?.activeId || undefined} key={account.id}>
          <div className="claude-account-main">
            <div className="claude-account-heading"><span className="claude-account-avatar" aria-hidden="true">{(account.email || account.label).charAt(0).toUpperCase()}</span><span className="claude-account-identity"><b>{account.email || account.label}</b><small>{account.id === "profile" ? "Cuenta del perfil" : account.label}</small></span>{account.id === query.data?.activeId ? <span className="claude-account-active">En uso</span> : account.signedIn ? <button type="button" disabled={busy} onClick={() => void select(account.id)}>Usar</button> : null}</div>
            {!account.signedIn ? <small>Inicia sesión para usarla</small> : account.usage?.error ? <small>Uso no disponible</small> : windows.length ? <div className="claude-account-meters">{windows.map((window) => {
              const percent = Math.max(0, Math.min(100, window.percent));
              return <div className="claude-account-meter" key={window.id}><div className="claude-account-meter-label"><span>{window.label}</span><strong>{percent}%</strong></div><div className="claude-account-meter-track" role="progressbar" aria-label={`Uso de ${window.label}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} data-level={percent >= 90 ? "danger" : percent >= 70 ? "warn" : "ok"}><i style={{ width: `${percent}%` }} /></div></div>;
            })}</div> : <small>Sin datos de uso</small>}
            {!account.signedIn && account.loginCommand && <button type="button" onClick={() => setCommand(account.loginCommand ?? "")}>Iniciar sesión</button>}
            {account.id !== "profile" && <button type="button" className="claude-account-remove" disabled={busy} onClick={() => void remove(account.id)} aria-label={`Quitar ${account.email || account.label}`}>Quitar cuenta</button>}
          </div>
        </div>;
      })}
      {command && <div className="claude-accounts-login"><span>Pega este comando en una terminal y completa el inicio de sesión:</span><code>{command}</code><button type="button" onClick={() => void navigator.clipboard.writeText(command)}>Copiar comando</button><button type="button" onClick={() => void query.refetch()}>Ya inicié sesión</button></div>}
      {error && <p role="alert">{error}</p>}
      <button type="button" className="claude-accounts-add" disabled={busy} onClick={() => void add()}><span aria-hidden="true">+</span>Agregar cuenta</button><p className="claude-accounts-note">El cambio se aplica a las próximas respuestas.</p>
    </section>}
  </div>;
};

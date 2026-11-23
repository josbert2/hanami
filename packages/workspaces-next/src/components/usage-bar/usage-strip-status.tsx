import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { SETTINGS_SECTION_STORAGE_KEY } from "@/constants";
import { appUpdateQuery } from "@/components/app-update/app-update-queries";
import { BotIcon, ImportIcon, MailIcon } from "@/components/bots/bot-icons";
import { botImage, botsQuery, openBotPanel } from "@/components/bots/bots-query";
import { CloudConnectionIcon } from "@/components/settings/settings-icons";
import { useGoToView } from "@/hooks/use-go-to-view";
import { savePref } from "@/utils/save-pref";

// El lado derecho de la barra de uso: actualizaciones disponibles, conectores MCP y bots (cada uno lleva a su lugar),
// y un sobre que al pasar por encima muestra con qué correo entró Claude.

interface Connector {
  name: string;
  status: string | null;
  enabled: boolean;
}

const BOTS_SHOWN = 5;
const PROBLEM_STATUSES = new Set(["needs-auth", "failed"]);

// Misma clave que Ajustes → Conectores, así comparten la caché.
const connectorsQuery = queryOptions({ queryKey: ["connectors"], queryFn: ({ signal }) => apiRequest<Connector[]>("/connectors", { signal }).catch((): Connector[] => []) });

const useOpenSettingsSection = () => {
  const goToView = useGoToView();
  return (section: string) => {
    savePref(SETTINGS_SECTION_STORAGE_KEY, section);
    void goToView("settings").then(() => requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-settings-nav="${section}"]`)?.click()));
  };
};

interface ClaudeAccount {
  email: string;
  name: string;
  plan: string;
  organization: string;
}

export const UsageStripStatus = ({ account }: { account: ClaudeAccount | null }) => {
  const openSection = useOpenSettingsSection();
  const update = useQuery(appUpdateQuery(false));
  const connectors = useQuery(connectorsQuery);
  const bots = useQuery(botsQuery);

  const behind = update.data?.behind ?? 0;
  const list = connectors.data ?? [];
  const problems = list.filter((connector) => connector.status && PROBLEM_STATUSES.has(connector.status));
  const botList = (bots.data?.bots ?? []).filter((bot) => bot.active !== false);
  const working = botList.filter((bot) => bot.state === "work").length;

  return (
    <div className="usage-strip-status">
      {behind ? (
        <button type="button" className="usage-strip-item is-update" title="Ver la actualización en Ajustes → General" onClick={() => openSection("general")}>
          <ImportIcon />
          {`${behind} ${behind === 1 ? "actualización" : "actualizaciones"}`}
        </button>
      ) : null}
      {list.length ? (
        <button
          type="button"
          className="usage-strip-item"
          data-level={problems.length ? "warn" : undefined}
          title={problems.length ? `Piden atención: ${problems.map((connector) => connector.name).join(", ")}` : "Conectores MCP"}
          onClick={() => openSection("connectors")}
        >
          <CloudConnectionIcon />
          {problems.length ? `${problems.length} con problemas` : `${list.filter((connector) => connector.enabled).length} conectores`}
        </button>
      ) : null}
      {botList.length ? (
        <span className="usage-strip-item is-bots" title={working ? `${working} trabajando` : "Bots"}>
          <BotIcon />
          {botList.slice(0, BOTS_SHOWN).map((bot) => (
            <button type="button" key={bot.id} className="usage-strip-bot" data-state={bot.state} aria-label={bot.name} data-tip={bot.name} onClick={() => openBotPanel(bot.id)}>
              <img src={botImage(bot)} alt="" />
            </button>
          ))}
          {botList.length > BOTS_SHOWN ? <span className="usage-strip-muted">{`+${botList.length - BOTS_SHOWN}`}</span> : null}
        </span>
      ) : null}
      {account ? (
        <span className="usage-strip-item usage-strip-account" tabIndex={0} aria-label={`Cuenta de Claude: ${account.email}`}>
          <MailIcon />
          <span className="usage-strip-account-card" role="tooltip">
            <small>Cuenta de Claude</small>
            <b>{account.email}</b>
            {account.plan || account.organization ? <span>{[account.plan, account.organization].filter(Boolean).join(" · ")}</span> : null}
          </span>
        </span>
      ) : null}
    </div>
  );
};

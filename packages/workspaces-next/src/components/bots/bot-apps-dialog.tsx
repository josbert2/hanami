import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "@/api/client";
import { ActivityIcon, AddIcon, BriefcaseIcon, CategoryIcon, ChatIcon, CloseIcon, CodeIcon, DocumentIcon, FlashIcon, LinkIcon, MailIcon, SearchIcon, TickIcon } from "./bot-icons";
import { APP_CATEGORIES, type AppCategory, appLogo, BOT_APPS, type BotApp, botConnectorsKey, type BotConnectorsResponse, COMPOSIO_APPS } from "./bot-apps";
import { BotHooks } from "./bot-hooks";
import type { Bot } from "./bots-query";

// «Agregar a <bot>» (el diálogo de Orca): a la izquierda las categorías con su cantidad, Composio y «Agregar por
// URL», y Webhooks; a la derecha la búsqueda y las apps por categoría. Cada app MCP queda en el .mcp.json de la carpeta del bot.

const CATEGORY_ICONS: Record<AppCategory, () => ReactNode> = { coding: CodeIcon, chat: ChatIcon, monitoring: ActivityIcon, docs: DocumentIcon, mail: MailIcon, sales: BriefcaseIcon };

const matches = (words: string, ...fields: string[]) => !words || fields.some((field) => field.toLocaleLowerCase().includes(words));

export const AppLogo = ({ logo, size = "md" }: { logo: string; size?: "sm" | "md" }) => (
  <span className={`bot-app-logo is-${size}`}>
    <img src={appLogo(logo)} alt="" draggable={false} />
  </span>
);

export const BotAppsDialog = ({ bot, data, onClose }: { bot: Bot; data: BotConnectorsResponse | undefined; onClose: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [isByUrl, setIsByUrl] = useState(false);
  const [isHooks, setIsHooks] = useState(false);
  const [urlName, setUrlName] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => {
    dialogRef.current?.showModal();
    searchRef.current?.focus();
  }, []);
  const close = () => {
    dialogRef.current?.close();
    onClose();
  };
  const save = (result: BotConnectorsResponse) => queryClient.setQueryData(botConnectorsKey(bot.id), result);
  const add = useMutation({
    mutationFn: (body: { id: string; url: string }) => apiRequest<BotConnectorsResponse>(`/bots/${bot.id}/conectores`, { method: "POST", body }),
    onSuccess: (result) => {
      save(result);
      setIsByUrl(false);
      setUrlName("");
      setUrl("");
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiRequest<BotConnectorsResponse>(`/bots/${bot.id}/conectores/${id}`, { method: "DELETE" }),
    onSuccess: save,
  });
  const added = new Set(data?.connectors.map((connector) => connector.id));
  const words = query.trim().toLocaleLowerCase();
  const sections = APP_CATEGORIES.map((category) => ({ ...category, apps: BOT_APPS.filter((app) => app.category === category.id && matches(words, app.name, app.line)) })).filter((section) => section.apps.length);
  const composio = COMPOSIO_APPS.filter((app) => matches(words, app.name, app.line));
  const jumpTo = (id: string) => {
    setIsHooks(false);
    // Al volver de Webhooks la lista recién se monta: espera un cuadro.
    requestAnimationFrame(() => listRef.current?.querySelector(`[data-section="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const action = (app: BotApp) => {
    if (app.route === "gh")
      return data?.github ? (
        <span className="bot-app-state is-on">
          <TickIcon />@{data.github}
        </span>
      ) : (
        <span className="bot-app-state" title="Corre «gh auth login» en una terminal">
          Falta gh
        </span>
      );
    if (app.route === "soon") return <span className="bot-app-state">Pronto</span>;
    if (added.has(app.id))
      return (
        <button type="button" className="bot-app-add is-added" onClick={() => remove.mutate(app.id)} disabled={remove.isPending}>
          <TickIcon />
          <span>Agregado</span>
          <em>Quitar</em>
        </button>
      );
    return (
      <button type="button" className="bot-app-add" onClick={() => app.url && add.mutate({ id: app.id, url: app.url })} disabled={add.isPending}>
        Agregar
      </button>
    );
  };

  // En un portal: fuera del panel del bot, sus estilos de botón no lo pisan y Escape no cierra también el panel.
  return createPortal(
    <dialog
      ref={dialogRef}
      className="bot-apps-dialog"
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      aria-labelledby="bot-apps-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) close();
      }}
    >
      <header className="bot-apps-head">
        <h2 id="bot-apps-title">Agregar a {bot.name}</h2>
        <button type="button" className="bot-group-close" onClick={close} aria-label="Cerrar">
          <CloseIcon />
        </button>
      </header>
      <div className="bot-apps-body">
        <nav className="bot-apps-nav" aria-label="Categorías">
          <button type="button" className={words || isHooks ? "" : "is-on"} onClick={() => (isHooks ? setIsHooks(false) : listRef.current?.scrollTo({ top: 0, behavior: "smooth" }))}>
            <CategoryIcon />
            Todas las apps
          </button>
          <hr />
          {APP_CATEGORIES.map(({ id, label }) => {
            const Icon = CATEGORY_ICONS[id];
            return (
              <button key={id} type="button" onClick={() => jumpTo(id)}>
                <Icon />
                {label}
                <span>{BOT_APPS.filter((app) => app.category === id).length}</span>
              </button>
            );
          })}
          <hr />
          <button type="button" onClick={() => jumpTo("composio")}>
            <img src={appLogo("composio")} alt="" />
            Con Composio
          </button>
          <button
            type="button"
            className="bot-apps-by-url"
            onClick={() => {
              setIsHooks(false);
              setIsByUrl(true);
            }}
          >
            <AddIcon />
            Agregar por URL
          </button>
          <button type="button" className={isHooks ? "is-on" : ""} onClick={() => setIsHooks(true)}>
            <FlashIcon />
            Webhooks
          </button>
        </nav>

        {isHooks ? (
          <div className="bot-apps-main">
            <BotHooks bot={bot} />
          </div>
        ) : (
        <div className="bot-apps-main">
          <label className="bot-apps-search">
            <SearchIcon />
            <input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar apps" aria-label="Buscar apps" />
          </label>
          {isByUrl ? (
            <form
              className="bot-apps-url"
              onSubmit={(event) => {
                event.preventDefault();
                add.mutate({ id: urlName, url });
              }}
            >
              <p>
                <LinkIcon />
                Un servidor MCP remoto por su URL
              </p>
              <div>
                <input value={urlName} onChange={(event) => setUrlName(event.target.value)} placeholder="nombre" aria-label="Nombre del conector" autoFocus />
                <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://…/mcp" aria-label="URL del servidor MCP" />
                <button type="submit" className="bot-app-add" disabled={!urlName.trim() || !url.trim() || add.isPending}>
                  Agregar
                </button>
                <button type="button" className="bot-apps-url-cancel" onClick={() => setIsByUrl(false)}>
                  Cancelar
                </button>
              </div>
            </form>
          ) : null}
          {add.error ? <p className="bot-apps-error">{add.error.message}</p> : null}

          <div ref={listRef} className="bot-apps-list">
            {sections.map(({ id, label, apps }) => {
              const Icon = CATEGORY_ICONS[id];
              return (
                <section key={id} data-section={id}>
                  <h3>
                    <Icon />
                    {label}
                  </h3>
                  <ul>
                    {apps.map((app) => (
                      <li key={app.id} className="bot-app-row">
                        <AppLogo logo={app.logo} />
                        <span className="bot-app-text">
                          <strong>{app.name}</strong>
                          <em>{app.line}</em>
                        </span>
                        {action(app)}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            {composio.length ? (
              <section data-section="composio" className="bot-apps-composio">
                <h3 className="is-plain">Más apps con Composio</h3>
                <p>Se conectan con tu cuenta de Composio. Todavía no está en Workspaces.</p>
                <ul>
                  {composio.map((app) => (
                    <li key={app.id} className="bot-app-row">
                      <AppLogo logo={app.id} />
                      <span className="bot-app-text">
                        <strong>{app.name}</strong>
                        <em>{app.line}</em>
                      </span>
                      <span className="bot-app-state">Pronto</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {!sections.length && !composio.length ? (
              <p className="bot-apps-empty">
                Ninguna app se llama «{query.trim()}».{" "}
                <button type="button" onClick={() => setIsByUrl(true)}>
                  Agrégala por URL
                </button>
              </p>
            ) : null}
          </div>
        </div>
        )}
      </div>
    </dialog>,
    document.body,
  );
};

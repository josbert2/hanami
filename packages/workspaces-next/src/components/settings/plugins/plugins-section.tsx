import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import "@/styles/settings-plugins.css";
import { CATEGORY_LABELS, PluginCard, PluginRow } from "./plugin-card";
import { PLUGINS_KEY, installPlugin, pluginsQuery, setPluginEnabled, uninstallPlugin } from "./plugins-queries";
import type { Plugin, PluginCategory } from "./plugins-queries";

// Ajustes → Plugins, como Ajustes → Plugins de Orca (mockup manual-20261122-0855-ajustes-plugins).
type Show = "all" | "installed" | "available";

const NOTICE_KEY = "lens-plugins-alpha-oculto";
const CATEGORIES = Object.keys(CATEGORY_LABELS) as PluginCategory[];

// Destacados: el más instalado de cada categoría, hasta cuatro.
const pickFeatured = (plugins: Plugin[]) =>
  CATEGORIES.map((category) => plugins.filter((plugin) => plugin.category === category).sort((first, second) => second.installs - first.installs)[0])
    .filter((plugin): plugin is Plugin => Boolean(plugin))
    .sort((first, second) => second.installs - first.installs)
    .slice(0, 4);

const matches = (plugin: Plugin, query: string) =>
  !query || `${plugin.name} ${plugin.description} ${plugin.publisher} ${CATEGORY_LABELS[plugin.category]}`.toLowerCase().includes(query);

export const PluginsSection = () => {
  const queryClient = useQueryClient();
  const plugins = useQuery(pluginsQuery);
  const [show, setShow] = useState<Show>("all");
  const [category, setCategory] = useState<PluginCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [isNoticeHidden, setIsNoticeHidden] = useState(() => localStorage.getItem(NOTICE_KEY) === "1");

  const onSaved = (next: Plugin[]) => queryClient.setQueryData(PLUGINS_KEY, next);
  const install = useMutation({ mutationFn: ({ plugin, reviewed }: { plugin: Plugin; reviewed: boolean }) => installPlugin(plugin.id, reviewed), onSuccess: onSaved });
  const toggle = useMutation({ mutationFn: (plugin: Plugin) => setPluginEnabled(plugin.id, !plugin.installed?.enabled), onSuccess: onSaved });
  const uninstall = useMutation({ mutationFn: (plugin: Plugin) => uninstallPlugin(plugin.id), onSuccess: onSaved });
  const isBusy = install.isPending || toggle.isPending || uninstall.isPending;
  const failure = install.error ?? toggle.error ?? uninstall.error;

  const hideNotice = () => {
    localStorage.setItem(NOTICE_KEY, "1");
    setIsNoticeHidden(true);
  };

  const all = plugins.data ?? [];
  const query = search.trim().toLowerCase();
  const visible = all.filter((plugin) => (category === "all" || plugin.category === category) && matches(plugin, query));
  const installed = visible.filter((plugin) => plugin.installed);
  const available = visible.filter((plugin) => !plugin.installed);
  const isBrowsing = show === "all" && category === "all" && !query;
  const actions = {
    isBusy,
    onInstall: (plugin: Plugin, reviewed: boolean) => install.mutate({ plugin, reviewed }),
    onToggle: (plugin: Plugin) => toggle.mutate(plugin),
    onUninstall: (plugin: Plugin) => uninstall.mutate(plugin),
  };

  return (
    <div className="plg">
      <header className="plg-head">
        <h2 className="plg-title">Plugins <span className="settings-tag">Alpha</span></h2>
        <p className="plg-subtitle">Temas, íconos, idiomas, comandos y paneles para Workspaces.</p>
      </header>

      {isNoticeHidden ? null : (
        <div className="plg-notice" role="status">
          <span><strong>Alpha:</strong> por ahora instalar solo anota el plugin; todavía no se carga en la app.</span>
          <button type="button" className="plg-notice-close" aria-label="Cerrar aviso" onClick={hideNotice}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      )}

      <div className="plg-toolbar">
        <div className="plg-seg" role="group" aria-label="Mostrar">
          {(["all", "installed", "available"] as const).map((value) => (
            <button key={value} type="button" aria-pressed={show === value} onClick={() => setShow(value)}>
              {value === "all" ? "Todos" : value === "installed" ? "Instalados" : "No instalados"}
              {value === "installed" ? <span className="plg-count">{all.filter((plugin) => plugin.installed).length}</span> : null}
            </button>
          ))}
        </div>
        <label className="plg-search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></svg>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar plugins" aria-label="Buscar plugins" />
        </label>
        <button type="button" className="settings-button is-quiet" aria-label="Recargar catálogo" disabled={plugins.isFetching} onClick={() => void plugins.refetch()}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4" /></svg>
        </button>
      </div>

      <div className="plg-chips" role="group" aria-label="Categorías">
        {(["all", ...CATEGORIES] as const).map((value) => (
          <button key={value} type="button" className="plg-chip" aria-pressed={category === value} onClick={() => setCategory(value)}>
            {value === "all" ? "Todas" : CATEGORY_LABELS[value]}
          </button>
        ))}
      </div>

      {failure ? <p className="plg-error" role="alert">{failure.message}</p> : null}

      {plugins.isPending ? (
        <p className="settings-hint plg-empty">Cargando plugins…</p>
      ) : plugins.isError ? (
        <p className="settings-hint plg-empty">No pude leer el catálogo de plugins.</p>
      ) : (
        <>
          {isBrowsing ? (
            <>
              <div className="plg-section-head"><h3>Destacados</h3><span>El más instalado de cada categoría</span></div>
              <div className="plg-grid">{pickFeatured(all).map((plugin) => <PluginCard key={plugin.id} plugin={plugin} {...actions} />)}</div>
            </>
          ) : null}

          {show !== "available" && installed.length ? (
            <>
              <div className="plg-section-head"><h3>Instalados</h3><span>{installed.length}</span></div>
              <div className="settings-card">{installed.map((plugin) => <PluginRow key={plugin.id} plugin={plugin} {...actions} />)}</div>
            </>
          ) : null}

          {show !== "installed"
            ? CATEGORIES.map((value) => {
                const inCategory = available.filter((plugin) => plugin.category === value);
                if (!inCategory.length) return null;
                return (
                  <section key={value}>
                    <div className="plg-section-head"><h3>{CATEGORY_LABELS[value]}</h3><span>{inCategory.length}</span></div>
                    <div className="settings-card">{inCategory.map((plugin) => <PluginRow key={plugin.id} plugin={plugin} {...actions} />)}</div>
                  </section>
                );
              })
            : null}

          {(show === "installed" ? installed : show === "available" ? available : visible).length ? null : (
            <p className="settings-hint plg-empty">
              {show === "installed" && !query && category === "all" ? "Todavía no instalaste ningún plugin." : "Ningún plugin coincide con lo que buscas."}
            </p>
          )}
        </>
      )}
    </div>
  );
};

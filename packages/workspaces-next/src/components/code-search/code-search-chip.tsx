import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { serverSettingsQuery } from "@/components/settings/general/general-queries";
import { useSaveServerSettings } from "@/components/settings/general/use-save-server-settings";
import { useCodeSearchStore } from "./code-search-store";
import "@/styles/code-search.css";

const MENU_GAP_PX = 8;

const SearchIcon = () => (
  <svg className="code-search-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </svg>
);

// Buscador de código (mockup manual-20261117-1000-buscador-codigo B), next to the folder under the composer: the chip
// says where it searches and lights up when the agent may search on its own; its menu picks GitHub, the agent's switch
// and opens the big view. The agent's tool costs tokens on every run, so it starts off.
export const CodeSearchChip = () => {
  const settings = useQuery(serverSettingsQuery).data;
  const save = useSaveServerSettings();
  const codeSearch = { agent: false, github: true, ...settings?.codeSearch };
  const [menuAt, setMenuAt] = useState<{ left: number; bottom: number } | null>(null);
  const chipRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuAt) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target) && !chipRef.current?.contains(event.target)) setMenuAt(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setMenuAt(null);
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuAt]);

  const toggleMenu = () => {
    const rect = chipRef.current?.getBoundingClientRect();
    setMenuAt(menuAt || !rect ? null : { left: rect.left, bottom: window.innerHeight - rect.top + MENU_GAP_PX });
  };
  const change = (changes: Partial<typeof codeSearch>) => save.mutate({ codeSearch: { ...codeSearch, ...changes } });
  const label = codeSearch.github ? "Mis repos + GitHub" : "Mis repos";

  return (
    <>
      <button type="button" ref={chipRef} className={`code-search-chip${codeSearch.agent ? " is-on" : ""}`} aria-expanded={Boolean(menuAt)} data-tip={codeSearch.agent ? "El agente busca código solo" : "Buscador de código"} onClick={toggleMenu}>
        <SearchIcon />
        {label}
      </button>
      {menuAt
        ? createPortal(
            <div className="code-search-menu" ref={menuRef} style={{ left: menuAt.left, bottom: menuAt.bottom }} role="menu">
              <div className="code-search-menu-row is-fixed">
                <span>
                  Mis repos
                  <small>Todos tus workspaces, al instante</small>
                </span>
                <span className="code-search-check">✓</span>
              </div>
              <button type="button" className="code-search-menu-row" role="menuitemcheckbox" aria-checked={codeSearch.github} onClick={() => change({ github: !codeSearch.github })}>
                <span>
                  + GitHub público
                  <small>Todo lo abierto · sin regex, ~10 por minuto</small>
                </span>
                <span className="code-search-check">{codeSearch.github ? "✓" : ""}</span>
              </button>
              <hr />
              <button type="button" className="code-search-menu-row" role="menuitemcheckbox" aria-checked={codeSearch.agent} onClick={() => change({ agent: !codeSearch.agent })}>
                <span>
                  El agente busca solo
                  <small>Desde tu próximo mensaje · ~300 tokens por búsqueda</small>
                </span>
                <span className={`code-search-switch${codeSearch.agent ? " is-on" : ""}`} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="code-search-menu-row"
                onClick={() => {
                  setMenuAt(null);
                  useCodeSearchStore.getState().open();
                }}
              >
                <span>Abrir el buscador</span>
                <kbd>Ctrl ⇧ F</kbd>
              </button>
            </div>,
            document.body,
          )
        : null}
    </>
  );
};

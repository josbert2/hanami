import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import { PALETTE_SEARCH_DELAY_MS, PALETTE_SEARCH_MIN_CHARS } from "./palette-constants";
import { PaletteIcon, PaletteSearchIcon } from "./palette-icons";
import { paletteSessionsQuery, searchConversations } from "./palette-queries";
import { usePaletteStore } from "./palette-store";
import type { ConversationMatch, PaletteOptionRow } from "./palette-types";
import { usePaletteActions } from "./use-palette-actions";
import { usePaletteShortcut } from "./use-palette-shortcut";
import { buildPaletteRows } from "./utils/build-palette-rows";

interface FoundMatches {
  query: string;
  matches: ConversationMatch[];
}

const isOption = (row: { kind: string }): row is PaletteOptionRow => row.kind === "option";

// Command palette (Ctrl+K, after T3 Code): sessions from every workspace, workspaces, actions and, from two letters
// on, matches inside the conversations themselves.
export const CommandPalette = () => {
  const openCount = usePaletteStore((state) => state.openCount);
  usePaletteShortcut();
  return <PaletteDialog key={openCount} />;
};

const PaletteDialog = () => {
  const isOpen = usePaletteStore((state) => state.isOpen);
  const close = usePaletteStore((state) => state.close);
  const [input, setInput] = useState("");
  const [active, setActive] = useState(0);
  const [found, setFound] = useState<FoundMatches | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const workspaces = useQuery(workspacesQuery).data;
  const sessions = useQuery({ ...paletteSessionsQuery, enabled: isOpen }).data;
  const { actions, openSession, openWorkspace } = usePaletteActions();

  const query = input.trim();
  const rows = useMemo(
    () => buildPaletteRows({ query, sessions: sessions ?? [], workspaces: workspaces ?? [], actions, matches: found?.query === query ? found.matches : null, openSession, openWorkspace }),
    [actions, found, openSession, openWorkspace, query, sessions, workspaces],
  );
  const options = rows.filter(isOption);
  const activeIndex = Math.min(active, Math.max(0, options.length - 1));

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || query.length < PALETTE_SEARCH_MIN_CHARS) return;
    let isCurrent = true;
    const timer = window.setTimeout(async () => {
      const matches = await searchConversations(query);
      if (isCurrent) setFound({ query, matches });
    }, PALETTE_SEARCH_DELAY_MS);
    return () => {
      isCurrent = false;
      window.clearTimeout(timer);
    };
  }, [isOpen, query]);

  useLayoutEffect(() => {
    if (isOpen) listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, isOpen, rows]);

  const runOption = (index: number) => {
    const option = options[index];
    if (!option) return;
    close();
    option.run();
  };

  let optionIndex = -1;
  return createPortal(
    <div className="palette-backdrop" hidden={!isOpen} onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div className="palette" role="dialog" aria-label="Paleta de comandos">
        <div className="palette-search">
          <PaletteSearchIcon />
          <input
            ref={inputRef}
            className="palette-input"
            placeholder="Busca sesiones, acciones o algo que dijiste…"
            autoComplete="off"
            spellCheck={false}
            aria-label="Buscar"
            value={input}
            onChange={(event) => {
              setActive(0);
              setInput(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                if (!options.length) return;
                setActive((activeIndex + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
              } else if (event.key === "Enter") {
                event.preventDefault();
                runOption(activeIndex);
              } else if (event.key === "Escape") {
                event.preventDefault();
                close();
              }
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="palette-list" role="listbox" ref={listRef}>
          {rows.length ? (
            rows.map((row) => {
              if (row.kind === "group") {
                return (
                  <div className="palette-group" key={`group-${row.label}`}>
                    {row.label}
                    {row.isPending ? (
                      <>
                        {" "}
                        <span className="palette-pending">buscando…</span>
                      </>
                    ) : null}
                  </div>
                );
              }
              optionIndex += 1;
              const index = optionIndex;
              return (
                <button key={row.key} type="button" className="palette-row" role="option" data-palette-index={index} aria-selected={index === activeIndex} onClick={() => runOption(index)} onMouseMove={() => index !== activeIndex && setActive(index)}>
                  <PaletteIcon name={row.icon} />
                  <span className="palette-label">{row.label}</span>
                  {row.hint ? <span className="palette-hint">{row.hint}</span> : null}
                </button>
              );
            })
          ) : (
            <div className="palette-empty">Nada con eso. Prueba otras palabras.</div>
          )}
        </div>
        <div className="palette-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> moverte
          </span>
          <span>
            <kbd>Enter</kbd> abrir
          </span>
          <span>
            <kbd>Ctrl</kbd>
            <kbd>K</kbd> cerrar
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
};

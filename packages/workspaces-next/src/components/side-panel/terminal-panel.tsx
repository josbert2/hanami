import { useLayoutEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { composerActions } from "@/components/composer/composer-store";
import { notify } from "@/components/notify/notify";
import {
  TERMINAL_ASK_LINES,
  TERMINAL_FALLBACK_COMMAND,
  TERMINAL_STICK_SLACK_PX,
} from "./side-panel-constants";
import { useSidePanelStore } from "./side-panel-store";
import type { Terminal } from "./side-panel-types";
import { cleanOutput } from "./utils/clean-output";
import { errorMessage } from "./utils/error-message";
import { sendJson } from "./utils/send-json";

const ignoreFailure = () => {};

// Terminal: one tab per command the workspace runs (dev servers and the like), its live output, and a box to start
// another. "Pedirle a Claude que lo vea" drops the last lines into the composer.
export const TerminalPanel = ({ workspaceId }: { workspaceId: string | null }) => {
  const { terminals, activeTerminalId, isAddingTerminal, suggestions } = useSidePanelStore(
    useShallow((state) => ({
      terminals: state.terminals,
      activeTerminalId: state.activeTerminalId,
      isAddingTerminal: state.isAddingTerminal,
      suggestions: state.suggestions,
    })),
  );
  const outputRef = useRef<HTMLPreElement>(null);
  const commandRef = useRef<HTMLInputElement>(null);
  const isStuckToBottomRef = useRef(true);
  const active = terminals.find((terminal) => terminal.id === activeTerminalId);
  const placeholder =
    suggestions.find((command) => /\bdev\b/.test(command)) ??
    suggestions[0] ??
    TERMINAL_FALLBACK_COMMAND;
  const output = active ? cleanOutput(active.output ?? "") : "";

  useLayoutEffect(() => {
    isStuckToBottomRef.current = true;
  }, [activeTerminalId]);
  useLayoutEffect(() => {
    const element = outputRef.current;
    if (element && isStuckToBottomRef.current) element.scrollTop = element.scrollHeight;
  }, [output, activeTerminalId]);

  const startTerminal = async () => {
    const command = commandRef.current?.value.trim() || placeholder;
    if (!command || !workspaceId) return;
    const terminal = await sendJson<Terminal>(`/workspaces/${workspaceId}/terminals`, "POST", {
      command,
    }).catch((error: unknown) => {
      notify({ kind: "error", title: "No se pudo correr", body: errorMessage(error) });
      return null;
    });
    if (!terminal) return;
    const store = useSidePanelStore.getState();
    store.receiveTerminal({ ...terminal, workspaceId, output: "" });
    store.selectTerminal(terminal.id);
    if (commandRef.current) commandRef.current.value = "";
  };

  const askClaude = () => {
    if (!active) return;
    const lines = cleanOutput(active.output ?? "")
      .trimEnd()
      .split("\n")
      .slice(-TERMINAL_ASK_LINES)
      .join("\n");
    composerActions().setText(
      `Mira la salida de \`${active.command}\` y arregla lo que esté mal:\n\n\`\`\`\n${lines}\n\`\`\``,
    );
    document.getElementById("prompt")?.focus();
  };

  return (
    <div className="terminal">
      <div className="terminal-bar">
        <div className="terminal-tabs" id="terminal-tabs" role="tablist" aria-label="Terminales">
          {terminals.map((terminal) => (
            <button
              key={terminal.id}
              type="button"
              role="tab"
              className="terminal-tab"
              data-terminal={terminal.id}
              aria-selected={terminal.id === activeTerminalId}
              title={terminal.command}
              onClick={(event) => {
                if (
                  event.target instanceof Element &&
                  event.target.closest("[data-terminal-close]")
                )
                  return void sendJson(`/terminals/${terminal.id}`, "DELETE").catch(ignoreFailure);
                useSidePanelStore.getState().selectTerminal(terminal.id);
              }}
            >
              <i data-status={terminal.status}></i>
              <span>{terminal.command}</span>
              <span
                className="terminal-tab-close"
                data-terminal-close={terminal.id}
                aria-label="Cerrar terminal"
              >
                ✕
              </span>
            </button>
          ))}
          <button
            type="button"
            className="terminal-tab is-new"
            id="terminal-add"
            onClick={() => {
              useSidePanelStore.getState().setAddingTerminal(true);
              requestAnimationFrame(() => commandRef.current?.focus());
            }}
          >
            + Terminal
          </button>
        </div>
        <span className="spacer"></span>
        <button
          type="button"
          className="dev-button"
          id="terminal-ask"
          hidden={!active}
          onClick={askClaude}
        >
          Pedirle a Claude que lo vea
        </button>
        <button
          type="button"
          className="dev-button"
          id="terminal-restart"
          hidden={!active}
          onClick={() => {
            if (!active) return;
            useSidePanelStore.getState().clearTerminalOutput(active.id);
            void sendJson(`/terminals/${active.id}/restart`, "POST").catch(ignoreFailure);
          }}
        >
          Reiniciar
        </button>
        <button
          type="button"
          className="dev-button"
          id="terminal-stop"
          hidden={!active || active.status !== "running"}
          onClick={() =>
            active && void sendJson(`/terminals/${active.id}/stop`, "POST").catch(ignoreFailure)
          }
        >
          Detener
        </button>
      </div>
      <pre
        className="terminal-output"
        id="terminal-output"
        data-empty={String(!active)}
        ref={outputRef}
        onScroll={(event) => {
          const element = event.currentTarget;
          isStuckToBottomRef.current =
            element.scrollHeight - element.scrollTop - element.clientHeight <
            TERMINAL_STICK_SLACK_PX;
        }}
      >
        {output}
      </pre>
      <form
        className="terminal-new"
        id="terminal-new"
        hidden={Boolean(active) && !isAddingTerminal}
        onSubmit={(event) => {
          event.preventDefault();
          void startTerminal();
        }}
      >
        <span className="terminal-prompt">$</span>
        <label className="visually-hidden" htmlFor="terminal-command">
          Comando
        </label>
        <input
          id="terminal-command"
          list="terminal-suggestions"
          placeholder={placeholder}
          autoComplete="off"
          ref={commandRef}
        />
        <datalist id="terminal-suggestions">
          {suggestions.map((command) => (
            <option key={command} value={command}></option>
          ))}
        </datalist>
        <button type="submit" className="dev-button">
          Correr
        </button>
      </form>
    </div>
  );
};

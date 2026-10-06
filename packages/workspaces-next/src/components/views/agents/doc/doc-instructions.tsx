import { useQuery } from "@tanstack/react-query";
import { type FocusEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PROMPT_SAVE_DELAY_MS, SLASH_ITEMS } from "../agents-constants";
import { versionsQuery } from "../agents-queries";
import type { Agent, AgentSuggestion } from "../agents-types";
import { useSaveAgent } from "../use-save-agent";
import { caretOffset } from "../utils/caret-offset";
import { focusAt } from "../utils/focus-at";
import { plural } from "../utils/plural";
import { splitBlocks } from "../utils/split-blocks";
import { DocIcon } from "./doc-icon";
import { EditableText } from "./editable-text";
import { flushPendingPrompt, schedulePromptSave } from "./prompt-saver";
import { SuggestionCard } from "./suggestion-card";

interface Block {
  key: string;
  text: string;
}

interface SlashState {
  blockKey: string;
  index: number;
}

const NEW_BLOCK_KEY = "new";
let nextBlockKey = 0;
const makeBlock = (text: string): Block => {
  nextBlockKey += 1;
  return { key: `b${nextBlockKey}`, text };
};
const blocksOf = (prompt: string | undefined) => splitBlocks(prompt).map(makeBlock);

interface DocInstructionsProps {
  agent: Agent;
  pending: AgentSuggestion[];
}

export const DocInstructions = ({ agent, pending }: DocInstructionsProps) => {
  const versions = useQuery(versionsQuery(agent.id)).data ?? [];
  const saveAgent = useSaveAgent();
  const [blocks, setBlocks] = useState(() => blocksOf(agent.prompt));
  const [slash, setSlash] = useState<SlashState | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const textElements = () => [
    ...(containerRef.current?.querySelectorAll<HTMLElement>("[data-block-text]") ?? []),
  ];
  const elementOf = (blockKey: string) =>
    containerRef.current?.querySelector<HTMLElement>(`[data-block-key="${blockKey}"]`);
  const collectPrompt = () =>
    textElements()
      .map((element) => element.innerText.trim())
      .filter(Boolean)
      .join("\n\n");
  const savePromptSoon = (delayMs = PROMPT_SAVE_DELAY_MS) =>
    schedulePromptSave(
      {
        agentId: agent.id,
        prompt: collectPrompt(),
        save: (agentId, prompt) => void saveAgent(agentId, { prompt }),
      },
      delayMs,
    );

  useEffect(() => () => flushPendingPrompt(), []);

  // Accepting a suggestion or restoring a version changes the prompt from outside: show it, unless you're typing.
  useEffect(() => {
    const isTyping = Boolean(containerRef.current?.contains(document.activeElement));
    if (!isTyping && splitBlocks(agent.prompt).join("\n\n") !== collectPrompt())
      setBlocks(blocksOf(agent.prompt));
  }, [agent.prompt]);

  const savedBlocks = splitBlocks(agent.prompt);
  const instructionSuggestions = pending.filter((suggestion) => suggestion.type === "instructions");
  const placed = new Map<number, AgentSuggestion[]>();
  for (const suggestion of instructionSuggestions) {
    const at = suggestion.before
      ? savedBlocks.findIndex((block) => block.includes(suggestion.before ?? ""))
      : -1;
    const position = at === -1 ? savedBlocks.length - 1 : at;
    placed.set(position, [...(placed.get(position) ?? []), suggestion]);
  }
  const order = new Map(pending.map((suggestion, index) => [suggestion.id, index + 1]));
  const cardsAt = (position: number) =>
    (placed.get(position) ?? []).map((suggestion) => (
      <SuggestionCard
        key={suggestion.id}
        suggestion={suggestion}
        index={order.get(suggestion.id)}
        total={pending.length}
      />
    ));

  const insertAfter = (blockKey: string, text: string) => {
    const created = makeBlock(text);
    flushSync(() =>
      setBlocks((current) => {
        const at = current.findIndex((block) => block.key === blockKey);
        return [...current.slice(0, at + 1), created, ...current.slice(at + 1)];
      }),
    );
    return created;
  };
  const removeBlock = (blockKey: string) =>
    flushSync(() => setBlocks((current) => current.filter((block) => block.key !== blockKey)));
  const addBeforeNew = (text: string) =>
    flushSync(() => setBlocks((current) => [...current, makeBlock(text)]));

  const closeSlash = () => setSlash(null);
  const pickSlash = (index: number) => {
    const target = slash && elementOf(slash.blockKey);
    closeSlash();
    const item = SLASH_ITEMS[index];
    if (!target || !item) return;
    target.textContent = item.template;
    focusAt(target, true);
  };

  const handleInput = (blockKey: string, element: HTMLElement) => {
    if (element.innerText.trim() === "/") setSlash({ blockKey, index: 0 });
    else if (slash) closeSlash();
    if (blockKey !== NEW_BLOCK_KEY) savePromptSoon();
  };

  const handleKeyDown = (blockKey: string, event: KeyboardEvent<HTMLElement>) => {
    const target = event.currentTarget;
    if (slash?.blockKey === blockKey) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setSlash({
          blockKey,
          index:
            (slash.index + (event.key === "ArrowDown" ? 1 : SLASH_ITEMS.length - 1)) %
            SLASH_ITEMS.length,
        });
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        return pickSlash(slash.index);
      }
      if (event.key === "Escape") return closeSlash();
    }
    // Enter splits the block at the caret (Shift+Enter is a line break inside it).
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const text = target.innerText;
      if (blockKey === NEW_BLOCK_KEY) {
        if (!text.trim()) return;
        addBeforeNew(text.trim());
        target.textContent = "";
        savePromptSoon(0);
        return focusAt(target, false);
      }
      const offset = caretOffset(target);
      target.textContent = text.slice(0, offset).trimEnd();
      const created = insertAfter(blockKey, text.slice(offset).trimStart());
      savePromptSoon();
      return focusAt(elementOf(created.key), false);
    }
    if (event.key === "Backspace" && blockKey !== NEW_BLOCK_KEY && !target.innerText.trim()) {
      event.preventDefault();
      const elements = textElements();
      const previous = elements[elements.indexOf(target) - 1];
      removeBlock(blockKey);
      savePromptSoon(0);
      if (previous) focusAt(previous, true);
    }
  };

  const handleBlur = (blockKey: string, event: FocusEvent<HTMLElement>) => {
    const related = event.relatedTarget instanceof Element ? event.relatedTarget : null;
    const isToSlash = Boolean(related?.closest(".adoc-slash"));
    if (slash && !isToSlash) closeSlash();
    const target = event.currentTarget;
    if (blockKey === NEW_BLOCK_KEY && target.innerText.trim() && !isToSlash) {
      addBeforeNew(target.innerText.trim());
      target.textContent = "";
    }
    savePromptSoon(0);
  };

  const slashMenu = (blockKey: string) =>
    slash?.blockKey === blockKey ? (
      <div className="adoc-slash" role="listbox" aria-label="Insertar bloque">
        <div className="adoc-slash-label">Insertar</div>
        {SLASH_ITEMS.map((item, index) => (
          <button
            key={item.label}
            type="button"
            className="adoc-slash-item"
            role="option"
            data-slash={index}
            aria-selected={index === slash.index}
            onClick={() => pickSlash(index)}
          >
            <span className="adoc-slash-ico">
              <DocIcon name={item.icon} extra="sm" />
            </span>
            {item.label}
            {item.hint ? <small>{item.hint}</small> : null}
          </button>
        ))}
      </div>
    ) : null;

  const blockText = (
    blockKey: string,
    text: string,
    extra: Record<string, string | boolean> = {},
  ) => (
    <EditableText
      as="div"
      className="adoc-block-text"
      value={text}
      data-block-text=""
      data-block-key={blockKey}
      {...extra}
      onInput={(event) => handleInput(blockKey, event.currentTarget)}
      onKeyDown={(event) => handleKeyDown(blockKey, event)}
      onBlur={(event) => handleBlur(blockKey, event)}
    />
  );

  return (
    <section className="adoc-section" aria-labelledby="adoc-h-instr">
      <div className="adoc-section-head">
        <h2 id="adoc-h-instr">Instrucciones</h2>
        <span className="adoc-meta">
          v{versions.at(-1)?.n ?? 1}
          {instructionSuggestions.length
            ? ` · ${plural(instructionSuggestions.length, "sugerencia", "sugerencias")}`
            : ""}
        </span>
        <span className="adoc-right">
          <button
            type="button"
            className="gh-fix is-quiet"
            data-doc-jump="adoc-h-hist"
            onClick={() =>
              document
                .getElementById("adoc-h-hist")
                ?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
          >
            <DocIcon name="history" extra="sm" />
            Comparar versiones
          </button>
        </span>
      </div>
      <div className="adoc-blocks" data-doc-blocks="" ref={containerRef}>
        {cardsAt(-1)}
        {blocks.map((block, index) => [
          <div className="adoc-block" key={block.key}>
            <div className="adoc-gutter">
              <button
                type="button"
                data-block-add=""
                aria-label="Agregar bloque debajo"
                onClick={() => {
                  const created = insertAfter(block.key, "");
                  focusAt(elementOf(created.key), true);
                }}
              >
                <DocIcon name="add" extra="sm" />
              </button>
              <button
                type="button"
                data-block-del=""
                aria-label="Borrar bloque"
                onClick={() => {
                  removeBlock(block.key);
                  savePromptSoon(0);
                }}
              >
                <DocIcon name="trash" extra="sm" />
              </button>
            </div>
            {blockText(block.key, block.text)}
            {slashMenu(block.key)}
          </div>,
          ...cardsAt(index),
        ])}
        <div className="adoc-block is-new">
          <div className="adoc-gutter" />
          {blockText(NEW_BLOCK_KEY, "", {
            "data-block-new": "",
            "data-placeholder": "Escribe o usa «/» para insertar",
          })}
          {slashMenu(NEW_BLOCK_KEY)}
        </div>
      </div>
    </section>
  );
};

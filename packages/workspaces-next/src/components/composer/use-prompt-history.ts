import { useRef } from "react";
import { HISTORY_KEY, HISTORY_MAX } from "./composer-constants";
import { readStoredList, writeStoredList } from "./utils/stored-list";

export const rememberPrompt = (text: string) => {
  const clean = text.trim();
  if (!clean) return;
  writeStoredList(HISTORY_KEY, [clean, ...readStoredList<string>(HISTORY_KEY).filter((entry) => entry !== clean)].slice(0, HISTORY_MAX));
};

interface HistoryBrowse {
  index: number;
  shown: string;
  entries: string[];
}

// ArrowUp in an empty composer brings back what you asked before: this session first, then recent ones from anywhere.
export const usePromptHistory = (sessionPrompts: string[]) => {
  const browseRef = useRef<HistoryBrowse>({ index: -1, shown: "", entries: [] });

  const handleKey = (event: React.KeyboardEvent<HTMLTextAreaElement>, setPromptText: (text: string) => void) => {
    if ((event.key !== "ArrowUp" && event.key !== "ArrowDown") || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return false;
    const prompt = event.currentTarget;
    const browse = browseRef.current;
    const isBrowsing = browse.index >= 0 && prompt.value === browse.shown;
    if (!isBrowsing && prompt.value !== "") return false;
    if (event.key === "ArrowUp" && prompt.value.slice(0, prompt.selectionStart).includes("\n")) return false;
    if (event.key === "ArrowDown" && prompt.value.slice(prompt.selectionEnd).includes("\n")) return false;
    if (!isBrowsing) browse.entries = [...new Set([...[...sessionPrompts].reverse().map((entry) => entry.trim()), ...readStoredList<string>(HISTORY_KEY)])].filter(Boolean);
    const next = browse.index + (event.key === "ArrowUp" ? 1 : -1);
    if (next >= browse.entries.length) return true;
    event.preventDefault();
    browse.index = next;
    browse.shown = next < 0 ? "" : (browse.entries[next] ?? "");
    setPromptText(browse.shown);
    return true;
  };

  const noteInput = (text: string) => {
    if (browseRef.current.index >= 0 && text !== browseRef.current.shown) browseRef.current.index = -1;
  };

  return { handleKey, noteInput };
};

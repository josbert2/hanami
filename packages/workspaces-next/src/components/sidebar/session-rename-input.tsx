import { useEffect, useRef } from "react";
import { useSidebarActionsStore } from "./sidebar-actions-store";

// «Renombrar» edits the title right in its row (the desktop app has no window.prompt): Enter or leaving saves, Escape
// keeps the old name. It sits inside the row's button, so its clicks and keys stop here.
export const SessionRenameInput = ({ title, className, onSave }: { title: string; className: string; onSave: (title: string) => void }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const isDone = useRef(false);
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);
  const finish = (save: boolean) => {
    if (isDone.current) return;
    isDone.current = true;
    const next = inputRef.current?.value.trim() ?? "";
    useSidebarActionsStore.getState().stopRenaming();
    if (save && next && next !== title) onSave(next);
  };
  return (
    <input
      ref={inputRef}
      className={`${className} session-rename-input`}
      defaultValue={title}
      aria-label="Nombre de la sesión"
      spellCheck={false}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
          event.preventDefault();
          finish(true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          finish(false);
        }
      }}
      onKeyUp={(event) => event.preventDefault()}
      onBlur={() => finish(true)}
    />
  );
};

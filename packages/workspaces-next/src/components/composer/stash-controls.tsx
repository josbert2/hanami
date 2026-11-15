import { CloseX } from "@/components/icons/close-x";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { workspacesQuery } from "@/api/queries";
import { formatWhen } from "@/utils/format-when";
import { STASH_PREVIEW_CHARS } from "./composer-constants";
import { StashIcon } from "./composer-icons";
import type { StashedDraft } from "./composer-types";

const plural = (count: number, singular: string, pluralForm: string) => `${count} ${count === 1 ? singular : pluralForm}`;

interface StashBadgeProps {
  count: number;
  onToggle: () => void;
}

export const StashBadge = ({ count, onToggle }: StashBadgeProps) => (
  <button type="button" className="stash-badge" hidden={!count} title="Borradores guardados (Ctrl+S)" onClick={onToggle}>
    <StashIcon />
    {`${count} borrador${count === 1 ? "" : "es"}`}
  </button>
);

interface StashMenuProps {
  stashes: StashedDraft[];
  isOpen: boolean;
  onRestore: (stashId: string) => void;
  onRemove: (stashId: string) => void;
  onClose: () => void;
}

export const StashMenu = ({ stashes, isOpen, onRestore, onRemove, onClose }: StashMenuProps) => {
  const { data: workspaces } = useQuery(workspacesQuery);

  useEffect(() => {
    if (!isOpen) return;
    const onClick = (event: MouseEvent) => {
      if (event.target instanceof Element && !event.target.closest(".stash-menu, .stash-badge")) onClose();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [isOpen, onClose]);

  return (
    <div className="stash-menu" role="menu" hidden={!isOpen}>
      {isOpen ? (
        <>
          <div className="stash-menu-head">Borradores guardados</div>
          {stashes.map((stash) => {
            const workspaceName = workspaces?.find((candidate) => candidate.id === stash.workspaceId)?.name ?? "";
            const attachmentCount = stash.attachments.length;
            const preview = stash.text.replace(/\s+/g, " ").slice(0, STASH_PREVIEW_CHARS) || plural(attachmentCount, "adjunto", "adjuntos");
            return (
              <div className="stash-row" role="menuitem" key={stash.id}>
                <button type="button" className="stash-open" data-stash-open={stash.id} onClick={() => onRestore(stash.id)}>
                  <b>{preview}</b>
                  <small>{`${workspaceName} · ${formatWhen(stash.at)}${attachmentCount ? ` · ${plural(attachmentCount, "adjunto", "adjuntos")}` : ""}`}</small>
                </button>
                <button type="button" className="stash-delete" data-stash-delete={stash.id} aria-label="Borrar borrador" onClick={() => onRemove(stash.id)}>
                  <CloseX />
                </button>
              </div>
            );
          })}
        </>
      ) : null}
    </div>
  );
};

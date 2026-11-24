import { useState } from "react";
import { notify } from "@/components/notify/notify";
import { STASH_IMAGE_MAX_CHARS, STASH_KEY, STASH_MAX } from "./composer-constants";
import { composerActions } from "./composer-store";
import type { ComposerAttachment, StashedDraft } from "./composer-types";
import { readStoredList, writeStoredList } from "./utils/stored-list";

export const stashable = (attachment: ComposerAttachment) => attachment.status === "ready" && !(attachment.kind === "file" && attachment.data && attachment.data.length >= STASH_IMAGE_MAX_CHARS);
export const withoutObjectUrl = (attachment: ComposerAttachment): ComposerAttachment => (attachment.kind === "file" ? { ...attachment, url: "" } : attachment);
export const revived = (attachment: ComposerAttachment): ComposerAttachment => {
  const id = crypto.randomUUID();
  if (attachment.kind !== "file") return { ...attachment, id };
  return { ...attachment, id, url: attachment.isImage && attachment.data ? `data:${attachment.mediaType};base64,${attachment.data}` : "" };
};

// Ctrl+S stashes the draft with its attachments; on an empty composer it brings a stash back (or lists them).
export const useStash = (workspaceId: string) => {
  const [stashes, setStashes] = useState(() => readStoredList<StashedDraft>(STASH_KEY));
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const save = (next: StashedDraft[]) => {
    writeStoredList(STASH_KEY, next);
    setStashes(next);
  };

  const restore = (stashId: string) => {
    const current = readStoredList<StashedDraft>(STASH_KEY);
    const stash = current.find((entry) => entry.id === stashId);
    if (!stash) return;
    save(current.filter((entry) => entry.id !== stashId));
    composerActions().replaceDraft(stash.text, stash.attachments.map(revived));
    setIsMenuOpen(false);
  };

  const remove = (stashId: string) => {
    const next = readStoredList<StashedDraft>(STASH_KEY).filter((entry) => entry.id !== stashId);
    save(next);
    if (!next.length) setIsMenuOpen(false);
  };

  const openMenu = () => {
    const current = readStoredList<StashedDraft>(STASH_KEY);
    setStashes(current);
    if (current.length) setIsMenuOpen(true);
  };

  const stashDraft = () => {
    const { text, attachments } = composerActions();
    const kept = attachments.filter(stashable).map(withoutObjectUrl);
    if (!text.trim() && !kept.length) {
      const current = readStoredList<StashedDraft>(STASH_KEY);
      if (current.length === 1 && current[0]) restore(current[0].id);
      else openMenu();
      return false;
    }
    save([{ id: crypto.randomUUID(), text, attachments: kept, workspaceId, at: Date.now() }, ...readStoredList<StashedDraft>(STASH_KEY)].slice(0, STASH_MAX));
    composerActions().replaceDraft("", []);
    notify({ kind: "info", title: "Borrador guardado", body: "Ctrl+S con el composer vacío lo trae de vuelta." });
    return true;
  };

  return { stashes, isMenuOpen, setIsMenuOpen, openMenu, restore, remove, stashDraft };
};

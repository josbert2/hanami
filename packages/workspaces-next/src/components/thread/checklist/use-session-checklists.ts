import { useEffect, useMemo, useRef } from "react";
import type { ThreadItem } from "../thread-types";
import { buildSessionChecklists, type SessionChecklists } from "./checklist-model";
import { rememberShownChecklists, useChecklistDoc } from "./checklist-store";

const KEPT_SESSIONS = 8;

// The session's checklists, kept as the same object while they read the same: the thread's context (and every
// memoized row under it) only changes when a list does, not on each streamed event. Kept per session, so going back
// to a recent tab finds the same object (and its kept thread doesn't render again).
export const useSessionChecklists = (items: ThreadItem[], sessionId: string | null) => {
  const doc = useChecklistDoc(sessionId);
  const keptRef = useRef(new Map<string | null, { value: SessionChecklists; signature: string }>());
  const checklists = useMemo(() => {
    const next = buildSessionChecklists(items, doc);
    const signature = JSON.stringify(next);
    const kept = keptRef.current;
    const previous = kept.get(sessionId);
    if (previous?.signature === signature) return previous.value;
    kept.delete(sessionId);
    kept.set(sessionId, { value: next, signature });
    if (kept.size > KEPT_SESSIONS) kept.delete(kept.keys().next().value ?? null);
    return next;
  }, [items, doc, sessionId]);
  useEffect(() => {
    if (sessionId) rememberShownChecklists(sessionId, checklists);
  }, [sessionId, checklists]);
  return checklists;
};

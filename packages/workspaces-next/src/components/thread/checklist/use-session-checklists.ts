import { useEffect, useMemo, useRef } from "react";
import type { ThreadItem } from "../thread-types";
import { buildSessionChecklists, type SessionChecklists } from "./checklist-model";
import { rememberShownChecklists, useChecklistDoc } from "./checklist-store";

const EMPTY: SessionChecklists = { lists: {}, blocksByMessage: {}, activeId: null };

// The session's checklists, kept as the same object while they read the same: the thread's context (and every
// memoized row under it) only changes when a list does, not on each streamed event.
export const useSessionChecklists = (items: ThreadItem[], sessionId: string | null) => {
  const doc = useChecklistDoc(sessionId);
  const keptRef = useRef<{ value: SessionChecklists; signature: string }>({ value: EMPTY, signature: "" });
  const checklists = useMemo(() => {
    const next = buildSessionChecklists(items, doc);
    const signature = JSON.stringify(next);
    if (signature !== keptRef.current.signature) keptRef.current = { value: next, signature };
    return keptRef.current.value;
  }, [items, doc]);
  useEffect(() => {
    if (sessionId) rememberShownChecklists(sessionId, checklists);
  }, [sessionId, checklists]);
  return checklists;
};

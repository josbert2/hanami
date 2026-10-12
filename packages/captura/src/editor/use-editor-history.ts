import { useReducer } from "react";
import { HISTORY_LIMIT } from "@/constants";

interface HistoryState<Document> {
  past: Document[];
  present: Document;
  future: Document[];
  transactionBase: Document | null;
}

type HistoryAction<Document> =
  | { type: "apply"; document: Document }
  | { type: "preview"; document: Document }
  | { type: "commit" }
  | { type: "cancel" }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "reset"; document: Document };

const pushPast = <Document,>(past: Document[], document: Document) => [...past, document].slice(-HISTORY_LIMIT);

const historyReducer = <Document,>(state: HistoryState<Document>, action: HistoryAction<Document>): HistoryState<Document> => {
  switch (action.type) {
    case "apply":
      return { past: pushPast(state.past, state.transactionBase ?? state.present), present: action.document, future: [], transactionBase: null };
    case "preview":
      return { ...state, present: action.document, transactionBase: state.transactionBase ?? state.present };
    case "commit":
      if (!state.transactionBase || state.transactionBase === state.present) return { ...state, transactionBase: null };
      return { past: pushPast(state.past, state.transactionBase), present: state.present, future: [], transactionBase: null };
    case "cancel":
      return { ...state, present: state.transactionBase ?? state.present, transactionBase: null };
    case "undo": {
      const previous = state.past.at(-1);
      if (!previous) return state;
      return { past: state.past.slice(0, -1), present: previous, future: [state.present, ...state.future], transactionBase: null };
    }
    case "redo": {
      const [next, ...remaining] = state.future;
      if (!next) return state;
      return { past: pushPast(state.past, state.present), present: next, future: remaining, transactionBase: null };
    }
    case "reset":
      return { past: [], present: action.document, future: [], transactionBase: null };
  }
};

export const useEditorHistory = <Document,>(initialDocument: Document) => {
  const [history, dispatch] = useReducer(historyReducer<Document>, { past: [], present: initialDocument, future: [], transactionBase: null });
  return {
    document: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    apply: (document: Document) => dispatch({ type: "apply", document }),
    preview: (document: Document) => dispatch({ type: "preview", document }),
    commit: () => dispatch({ type: "commit" }),
    cancel: () => dispatch({ type: "cancel" }),
    undo: () => dispatch({ type: "undo" }),
    redo: () => dispatch({ type: "redo" }),
    reset: (document: Document) => dispatch({ type: "reset", document }),
  };
};

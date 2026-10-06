import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import { useNotifyStore } from "./notify-store";

// Mounting this makes the composer the place notifications land (the legacy's notice sink); without it they fall
// back to corner toasts. Returns the notices (oldest first) and the one that answers to the number keys.
export const useLiveNotices = () => {
  useEffect(() => {
    useNotifyStore.setState((current) => ({ composerSinks: current.composerSinks + 1 }));
    return () => useNotifyStore.setState((current) => ({ composerSinks: current.composerSinks - 1 }));
  }, []);
  return useNotifyStore(useShallow((state) => ({ notices: state.composerNotices, keyedId: state.keyedIds[0] ?? null })));
};

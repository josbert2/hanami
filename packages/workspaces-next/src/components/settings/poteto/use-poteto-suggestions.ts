import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { notify } from "@/components/notify/notify";
import { convertPotetoError, dismissPotetoSuggestion, type PotetoState, type PotetoSuggestion, potetoQuery } from "./poteto-queries";
import { errorText, runOptions } from "./poteto-shared";

// Accept or dismiss a correction suggestion. Accepting opens the session that writes the rule (it reads the
// conversation where the correction happened) without leaving the current one.
export const usePotetoSuggestions = (workspaceId: string) => {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const drop = (suggestionId: string) =>
    queryClient.setQueryData<PotetoState>(potetoQuery(workspaceId).queryKey, (current) => (current ? { ...current, suggestions: current.suggestions.filter((suggestion) => suggestion.id !== suggestionId) } : current));
  const accept = async (suggestion: PotetoSuggestion) => {
    setBusyId(suggestion.id);
    try {
      await convertPotetoError(workspaceId, { error: suggestion.text, example: "", global: true, suggestionId: suggestion.id, ...runOptions() });
      drop(suggestion.id);
      notify({ kind: "info", title: "Convirtiendo en regla", body: "Una sesión aparte escribe la regla. La ves en Ajustes → Poteto." });
      void queryClient.invalidateQueries({ queryKey: potetoQuery(workspaceId).queryKey });
    } catch (failure) {
      notify({ kind: "error", title: "No pude convertir la sugerencia", body: errorText(failure) });
    } finally {
      setBusyId(null);
    }
  };
  const dismiss = (suggestion: PotetoSuggestion) => {
    drop(suggestion.id);
    void dismissPotetoSuggestion(workspaceId, suggestion.id).catch(() => void queryClient.invalidateQueries({ queryKey: potetoQuery(workspaceId).queryKey }));
  };
  return { busyId, accept, dismiss };
};

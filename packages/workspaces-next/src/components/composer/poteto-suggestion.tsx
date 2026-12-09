import { useQuery, useQueryClient } from "@tanstack/react-query";
import { potetoQuery } from "@/components/settings/poteto/poteto-queries";
import { usePotetoSuggestions } from "@/components/settings/poteto/use-poteto-suggestions";
import { useLiveEvent } from "@/live/use-live-event";

// Over the composer, when the last message corrected the agent: offers to turn that mistake into a lint rule
// (Ajustes → Poteto). Only for the open session, and only while the server knows Poteto.
export const PotetoSuggestionCard = ({ workspaceId, sessionId }: { workspaceId: string; sessionId: string | null }) => {
  const queryClient = useQueryClient();
  const { data } = useQuery({ ...potetoQuery(workspaceId), retry: false, staleTime: 30_000 });
  const { busyId, accept, dismiss } = usePotetoSuggestions(workspaceId);
  useLiveEvent("poteto", (event) => {
    if (event.workspaceId === workspaceId) void queryClient.invalidateQueries({ queryKey: potetoQuery(workspaceId).queryKey });
  });
  const suggestion = sessionId ? data?.suggestions?.find((candidate) => candidate.sessionId === sessionId) : undefined;
  if (!suggestion) return null;
  const isBusy = busyId === suggestion.id;
  return (
    // A tab on the composer's top edge: one line, the quote cut to fit (the whole of it on hover).
    <div className="poteto-suggestion" role="status">
      <span className="poteto-suggestion-dot" aria-hidden="true" />
      <b className="poteto-suggestion-title">¿Lo convertimos en regla?</b>
      <span className="poteto-suggestion-quote" title={suggestion.text}>
        «{suggestion.text}»
      </span>
      <button type="button" className="poteto-suggestion-btn" disabled={isBusy} onClick={() => void accept(suggestion)}>
        {isBusy ? "Abriendo…" : "Convertir"}
      </button>
      <button type="button" className="poteto-suggestion-close" aria-label="Ahora no" title="Ahora no" onClick={() => dismiss(suggestion)}>
        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
          <path d="M22 2 2 22M2 2l20 20" />
        </svg>
      </button>
    </div>
  );
};

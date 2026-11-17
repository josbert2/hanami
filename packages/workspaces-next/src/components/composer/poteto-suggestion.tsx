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
    <div className="poteto-suggestion" role="status">
      <span className="poteto-suggestion-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.2 7.5 9.5 4.3-1.3 7.5-5 7.5-9.5V6L12 3Z" />
          <path d="m8.8 12.2 2.2 2.2 4.4-4.6" />
        </svg>
      </span>
      <div className="poteto-suggestion-text">
        <b>¿Lo convertimos en regla?</b>
        <span title={suggestion.text}>«{suggestion.text}»</span>
      </div>
      <button type="button" className="poteto-suggestion-btn is-quiet" onClick={() => dismiss(suggestion)}>
        Ahora no
      </button>
      <button type="button" className="poteto-suggestion-btn" disabled={isBusy} onClick={() => void accept(suggestion)}>
        {isBusy ? "Abriendo…" : "Convertir en regla"}
      </button>
    </div>
  );
};

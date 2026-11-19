import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { BUNKER_FOLDER } from "@/components/views/bunker/bunker-constants";

// Bunker one click away: a new session in the ~/bunker workspace, which it adds first if it isn't there yet.
export const ToolRailBunker = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState("");

  const open = async () => {
    setError("");
    try {
      const workspaces = await queryClient.fetchQuery(workspacesQuery);
      let bunker = workspaces.find((workspace) => workspace.path.endsWith(BUNKER_FOLDER));
      if (!bunker) {
        bunker = await apiRequest<Workspace>("/workspaces", { method: "POST", body: { path: `~${BUNKER_FOLDER}`, name: "Bunker", group: "Bunker" } });
        await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
      }
      await navigate({ to: "/w/$workspaceId", params: { workspaceId: bunker.id } });
      document.getElementById("prompt")?.focus();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No pude abrir Bunker");
    }
  };

  const tip = error ? `Bunker: ${error}` : "Nueva sesión en Bunker";
  return (
    <button type="button" className="tool-rail-btn" aria-label={tip} data-tip={tip} onClick={() => void open()}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20.91 11.12c0 4.89-3.55 9.47-8.4 10.81a1.9 1.9 0 0 1-1.02 0c-4.85-1.34-8.4-5.92-8.4-10.81V6.73c0-.82.62-1.75 1.39-2.06l5.57-2.28a5.2 5.2 0 0 1 3.91 0l5.57 2.28c.76.31 1.39 1.24 1.39 2.06Z" />
        <path d="M12 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM12 12.5v3" />
      </svg>
    </button>
  );
};

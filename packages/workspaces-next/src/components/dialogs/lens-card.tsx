import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { notify } from "@/components/notify/notify";
import { errorMessage } from "@/components/side-panel/utils/error-message";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { sendJson, type EditableWorkspace } from "@/components/sidebar/sidebar-api";
import { workspacesQuery } from "@/api/queries";
import { LENS_OPEN_DELAY_MS } from "./dialogs-constants";
import { lensQuery } from "./dialogs-queries";
import { EyeIcon, GlobeIcon } from "./dialog-icons";
import { useLensStatus } from "./use-lens-status";

interface LensCardProps {
  workspace: EditableWorkspace;
  autoFocus: boolean;
}

// Abrir con Lens: the project's page with the Lens toolbar, its "Enviar a" pointing at this workspace.
export const LensCard = ({ workspace, autoFocus }: LensCardProps) => {
  const queryClient = useQueryClient();
  const lens = useQuery(lensQuery(workspace.id));
  const [devUrl, setDevUrl] = useState(workspace.devUrl ?? "");
  const [savedDevUrl, setSavedDevUrl] = useState(workspace.devUrl ?? "");
  const effectiveUrl = savedDevUrl.trim() || lens.data?.url || "";
  // A URL found for the project (its .env, Vite config or dev script) goes straight into the field, ready to keep.
  const detectedUrl = lens.data?.url ?? "";
  useEffect(() => {
    if (detectedUrl) setDevUrl((current) => current.trim() || detectedUrl);
  }, [detectedUrl]);
  const status = useLensStatus(effectiveUrl, lens.isPending ? undefined : lens.data);

  const saveDevUrl = async () => {
    const value = devUrl.trim();
    if (value === savedDevUrl) return;
    const saved = await sendJson<EditableWorkspace>(`/workspaces/${workspace.id}`, "PATCH", { devUrl: value }).catch((error: unknown) => {
      notify({ kind: "error", title: "No guardé la URL", body: escapeHtml(errorMessage(error)) });
      return null;
    });
    if (!saved) return;
    setSavedDevUrl(saved.devUrl ?? value);
    queryClient.setQueryData(workspacesQuery.queryKey, (workspaces) => workspaces?.map((candidate) => (candidate.id === workspace.id ? { ...candidate, devUrl: saved.devUrl ?? value } : candidate)));
    void queryClient.invalidateQueries({ queryKey: lensQuery(workspace.id).queryKey });
  };

  const openWithLens = async () => {
    await saveDevUrl();
    await new Promise((resolve) => window.setTimeout(resolve, LENS_OPEN_DELAY_MS));
    const info = await queryClient.fetchQuery({ ...lensQuery(workspace.id), staleTime: 0 });
    if (!info?.url) return;
    const url = new URL(info.url);
    url.searchParams.set("lens-destino", info.agentName);
    window.open(url.toString(), `lens-${workspace.id}`);
  };

  const statusText =
    status.state === "none"
      ? "Pon dónde corre en dev para abrirlo con la toolbar."
      : status.state === "checking"
        ? "Revisando…"
        : status.state === "up"
          ? `Respondiendo · lo que anotes llega a «${lens.data?.agentName ?? workspace.name}»`
          : "No responde: ¿está levantado el servidor de dev?";
  // Where a URL nobody typed came from: a server running in the project, its Docker Compose, .env or Vite config.
  const detectedFrom = !savedDevUrl.trim() && lens.data?.source && !["workspace", "proyectos"].includes(lens.data.source) ? ` · detectada: ${lens.data.source}` : "";

  return (
    <section className="wss-card wss-span">
      <span className="wss-card-title">Lens</span>
      <div className="wss-lens-row">
        <label className="wss-lens-url">
          <span className="visually-hidden">URL del proyecto</span>
          <GlobeIcon />
          <input
            id="wss-devurl"
            value={devUrl}
            placeholder="http://localhost:3000"
            autoComplete="off"
            spellCheck={false}
            autoFocus={autoFocus}
            onChange={(event) => setDevUrl(event.target.value)}
            onBlur={() => void saveDevUrl()}
            onKeyDown={(event) => event.key === "Enter" && void saveDevUrl()}
          />
        </label>
        <button type="button" className="wss-lens-open" id="wss-open-lens" onClick={() => void openWithLens()}>
          <EyeIcon sizePx={15} />
          Abrir con Lens
        </button>
      </div>
      <span className="wss-lens-status" id="wss-lens-status" data-state={status.state}>
        {statusText}
        {detectedFrom}
      </span>
    </section>
  );
};

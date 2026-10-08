import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "@/api/client";
import type { Workspace } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/views/agents/utils/escape-html";

interface Px0Address {
  port: number;
}

// The server binds px0 to loopback; from the page it's reached under the same host name (localhost or 127.0.0.1).
const px0Url = (port: number) => {
  const host = ["localhost", "127.0.0.1"].includes(window.location.hostname) ? window.location.hostname : "127.0.0.1";
  return `http://${host}:${port}/`;
};

const Px0Panel = ({ workspace, url, onClose }: { workspace: Workspace; url: string; onClose: () => void }) => {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);
  return createPortal(
    <div className="px0-panel" role="dialog" aria-label={`px0 · ${workspace.name}`}>
      <div className="px0-bar">
        <span className="px0-mark">px0</span>
        <span className="px0-name">{workspace.name}</span>
        <span className="px0-path">{workspace.path}</span>
        <a className="px0-action" href={url} target="_blank" rel="noreferrer">
          Abrir en pestaña nueva
        </a>
        <button type="button" className="px0-action" onClick={onClose} title="Cerrar (Esc)">
          Cerrar
        </button>
      </div>
      {/* Escape inside the frame belongs to px0 (its own search and panels); the bar's button closes from there. */}
      <iframe className="px0-frame" src={url} title={`px0 · ${workspace.name}`} />
    </div>,
    document.body,
  );
};

// px0 over the workspace's folder, full screen above the app (packages/workspaces/px0.mjs starts it on demand).
export const Px0Button = ({ workspace }: { workspace: Workspace }) => {
  const [url, setUrl] = useState<string | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const isScratch = Boolean(workspace.scratch);

  const open = async () => {
    if (isOpening || isScratch) return;
    setIsOpening(true);
    try {
      const { port } = await apiRequest<Px0Address>(`/workspaces/${workspace.id}/px0`, { method: "POST" });
      setUrl(px0Url(port));
    } catch (error) {
      notify({ kind: "error", title: "No se pudo abrir px0", body: error instanceof Error ? escapeHtml(error.message) : "" });
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={`header-icon px0-trigger${isOpening ? " is-opening" : ""}`}
        aria-label="Explorar la carpeta con px0"
        aria-disabled={isScratch || undefined}
        title={isScratch ? "Las consultas no tienen carpeta" : "Explorar la carpeta con px0"}
        onClick={open}
      >
        px0
      </button>
      {url && <Px0Panel workspace={workspace} url={url} onClose={() => setUrl(null)} />}
    </>
  );
};

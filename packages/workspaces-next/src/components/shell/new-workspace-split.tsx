import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type MouseEvent as ReactMouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { notify } from "@/components/notify/notify";
import { errorMessage } from "@/components/side-panel/utils/error-message";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { savePref } from "@/utils/save-pref";

// The split button: the big part creates a workspace; the arrow opens the other ways to start. "compact" (Navegación →
// Barra lateral, next to the brand): a single "+" that opens the same menu.
export const NewWorkspaceSplit = ({ isCompact = false }: { isCompact?: boolean }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const openNewWorkspace = useDialogsStore((store) => store.openNewWorkspace);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const splitRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Compact: the narrow sidebar clips its overflow and its glass (backdrop-filter) traps fixed children, so the menu
  // goes to <body>, fixed under the "+".
  const toggleCompactMenu = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuPosition({ top: rect.bottom + 6, left: rect.left });
    setIsMenuOpen((isOpen) => !isOpen);
  };

  useEffect(() => {
    if (!isMenuOpen) return;
    const closeOnOutside = (event: MouseEvent) => {
      if (!(event.target instanceof Node && (splitRef.current?.contains(event.target) || menuRef.current?.contains(event.target)))) setIsMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setIsMenuOpen(false);
    document.addEventListener("click", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("click", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMenuOpen]);

  const menuPortal = (menu: ReactNode) => (isCompact ? createPortal(menu, document.body) : menu);

  // Consulta: opens (creating it the first time) the "Consultas" workspace on a fresh session, ready to type.
  const openConsulta = async () => {
    setIsMenuOpen(false);
    const workspace = await sendJson<Workspace>("/consultas", "POST").catch((error: unknown) => {
      notify({ kind: "error", title: "No pude abrir la consulta", body: escapeHtml(errorMessage(error)) });
      return null;
    });
    if (!workspace) return;
    queryClient.setQueryData(workspacesQuery.queryKey, (current) => (current?.some((candidate) => candidate.id === workspace.id) ? current : [...(current ?? []), workspace]));
    savePref("lens-ws-current", workspace.id);
    void navigate({ to: "/w/$workspaceId", params: { workspaceId: workspace.id } });
  };

  return (
    <div className={isCompact ? "ws-split is-compact" : "ws-split"} id="ws-split" ref={splitRef}>
      {isCompact ? (
        <button type="button" className="nav-head-action" id="ws-split-more" aria-haspopup="menu" aria-expanded={isMenuOpen} aria-label="Nuevo workspace o consulta" data-tip="Nuevo workspace o consulta" onClick={toggleCompactMenu}>
          {/* Iconsax "add", linear */}
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M6 12h12M12 18V6" />
          </svg>
        </button>
      ) : (
        <>
          <button type="button" className="ws-split-main new-workspace" id="new-workspace" onClick={openNewWorkspace}>
            <svg viewBox="0 0 24 24" width="16" height="16">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span>Nuevo workspace</span>
          </button>
          <button type="button" className="ws-split-more" id="ws-split-more" aria-haspopup="menu" aria-expanded={isMenuOpen} aria-label="Más formas de empezar" onClick={() => setIsMenuOpen((isOpen) => !isOpen)}>
            <svg viewBox="0 0 24 24" width="16" height="16">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </>
      )}
      {menuPortal(
      <div ref={menuRef} className="ws-split-menu" id="ws-split-menu" role="menu" hidden={!isMenuOpen} style={isCompact && menuPosition ? { position: "fixed", top: menuPosition.top, left: menuPosition.left, right: "auto", width: 248, zIndex: 1000 } : undefined}>
        <button type="button" role="menuitem" id="quick-session" onClick={() => void openConsulta()}>
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path d="M7.5 18.5 4 21V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8.5a3 3 0 0 1-3 3Z" />
            <path d="M8.5 9.5h7M8.5 13h4.5" />
          </svg>
          <span>
            <b>Consulta</b>
            <small>Una sesión suelta, sin proyecto</small>
          </span>
        </button>
        <button
          type="button"
          role="menuitem"
          data-split-workspace=""
          onClick={() => {
            setIsMenuOpen(false);
            openNewWorkspace();
          }}
        >
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
          </svg>
          <span>
            <b>Workspace</b>
            <small>Desde la carpeta de un proyecto</small>
          </span>
        </button>
      </div>,
      )}
    </div>
  );
};

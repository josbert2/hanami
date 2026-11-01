import { SETTINGS_SECTION_STORAGE_KEY } from "@/constants";
import { useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { openMemoryDialog } from "@/components/dialogs/memory-dialog";
import { useSidePanelStore } from "@/components/side-panel/side-panel-store";
import type { SurfaceId } from "@/components/side-panel/side-panel-types";
import { useRevealStore } from "@/components/thread/reveal-store";
import { useCreateAgent } from "@/components/views/agents/use-agent-library-actions";
import { RAIL_ITEMS as SECTION_ITEMS } from "@/components/shell/rail-items";
import { useOpenNewSession } from "@/components/shell/use-open-new-session";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { useCurrentSessionId, useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useGoToView } from "@/hooks/use-go-to-view";
import { requestAppCommand } from "@/stores/app-commands-store";
import { savePref } from "@/utils/save-pref";
import { toggleLiteMode } from "@/components/settings/appearance/utils/toggle-lite-mode";
import type { View } from "@/views";
import { PALETTE_SURFACES } from "./palette-constants";
import type { PaletteAction } from "./palette-types";

const CURRENT_WORKSPACE_KEY = "lens-ws-current";

// What the palette can do, the same list as the legacy PALETTE_ACTIONS, plus how its rows open sessions and workspaces.
// Sections the list above already opens by name.
const SECTIONS_WITH_OWN_ACTION = new Set<View>(["board", "panel", "agents"]);

export const usePaletteActions = () => {
  const navigate = useNavigate();
  const goToView = useGoToView();
  const openWorkspace = useOpenWorkspace();
  const openNewSession = useOpenNewSession();
  const { mutate: createAgent } = useCreateAgent();
  const workspaceId = useCurrentWorkspaceId();
  const sessionId = useCurrentSessionId();

  return useMemo(() => {
    // Only leaves another view: "/" would reopen the saved workspace on its latest session.
    const showWorkspaces = () => {
      if (document.body.dataset.view !== "workspaces") void goToView("workspaces");
    };
    const openSurface = (surface: SurfaceId) => {
      showWorkspaces();
      const panel = useSidePanelStore.getState();
      if (!panel.isOpen) panel.setOpen(true);
      panel.setSurface(surface);
    };
    const openSettingsSection = (section: string) => {
      savePref(SETTINGS_SECTION_STORAGE_KEY, section);
      void goToView("settings").then(() => requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-settings-nav="${section}"]`)?.click()));
    };

    const actions: PaletteAction[] = [
      {
        label: "Nueva sesión",
        hint: "en este workspace",
        run: openNewSession,
      },
      { label: "Nuevo workspace", run: () => useDialogsStore.getState().openNewWorkspace() },
      { label: "Tablero", run: () => void goToView("board") },
      { label: "Panel de trabajo", run: () => void goToView("panel") },
      { label: "Ajustes", run: () => void goToView("settings") },
      { label: "Modo lite", hint: "prender o apagar", run: toggleLiteMode },
      { label: "Apariencia y texto en vivo", run: () => openSettingsSection("appearance") },
      { label: "Guardar lo aprendido en el CLAUDE.md", run: () => openMemoryDialog(workspaceId, sessionId) },
      { label: "Borradores guardados", run: () => requestAppCommand("stashMenu") },
      {
        label: "Editar agente de este workspace",
        run: () => {
          if (workspaceId) useDialogsStore.getState().openAgentEditor(workspaceId);
        },
      },
      { label: "Agentes", hint: "biblioteca", run: () => void goToView("agents") },
      {
        label: "Nuevo agente",
        run: () => {
          void goToView("agents");
          createAgent();
        },
      },
      // Every section of the app, so none depends on the rail or the sidebar's foot to be reached.
      ...SECTION_ITEMS.filter((item) => !SECTIONS_WITH_OWN_ACTION.has(item.view)).map((item) => ({ label: item.label, hint: item.title, isSection: true, run: () => void goToView(item.view) })),
      { label: "Mochi", hint: "Efectos de Mochi", isSection: true, run: () => void goToView("mochi") },
      { label: "Nala", hint: "Su página", isSection: true, run: () => void goToView("nala") },
      ...PALETTE_SURFACES.map(([surface, label]) => ({ label: `Abrir ${label}`, hint: "panel lateral", run: () => openSurface(surface) })),
    ];

    const openSession = (targetWorkspaceId: string, targetSessionId: string, messageId?: string) => {
      if (targetWorkspaceId !== workspaceId) savePref(CURRENT_WORKSPACE_KEY, targetWorkspaceId);
      if (messageId) useRevealStore.getState().reveal({ sessionId: targetSessionId, messageId });
      void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: targetWorkspaceId, sessionId: targetSessionId } });
    };

    return { actions, openSession, openWorkspace: (targetWorkspaceId: string) => void openWorkspace(targetWorkspaceId) };
  }, [createAgent, goToView, navigate, openNewSession, openWorkspace, sessionId, workspaceId]);
};

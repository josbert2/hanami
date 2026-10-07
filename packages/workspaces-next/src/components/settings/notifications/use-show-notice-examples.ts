import { useQueryClient } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { setDemoNotices } from "@/components/notify/notify-store";
import { useGoToView } from "@/hooks/use-go-to-view";
import { readStoredText } from "@/utils/read-stored-text";
import { CURRENT_WORKSPACE_STORAGE_KEY, FALLBACK_EXAMPLE_WORKSPACE, NOTICE_EXAMPLE_STEP_MS, NOTICE_EXAMPLES_MS } from "./notifications-constants";

const doNothing = () => {};

// "Ver ejemplos": back to the workspaces and one notice of each kind, as the legacy showNoticeExamples. Its actions
// are inert, nothing is sent.
export const useShowNoticeExamples = () => {
  const queryClient = useQueryClient();
  const goToView = useGoToView();
  return () => {
    setDemoNotices(true);
    void goToView("workspaces");
    const currentId = readStoredText(CURRENT_WORKSPACE_STORAGE_KEY);
    const workspaces = queryClient.getQueryData<Workspace[]>(workspacesQuery.queryKey) ?? [];
    const example = workspaces.find((workspace) => workspace.id === currentId);
    const name = example?.name ?? FALLBACK_EXAMPLE_WORKSPACE;
    const workspaceId = example?.id;
    notify({
      workspaceId,
      id: "demo-finished",
      kind: "finished",
      title: `${name} terminó`,
      body: 'Listo en 42 s · 3 archivos <span class="add">+29</span> <span class="del">−12</span>',
      actions: [
        { label: "Ver diff", tone: "primary", run: doNothing },
        { label: "Abrir", run: doNothing },
      ],
    });
    window.setTimeout(
      () =>
        notify({
      workspaceId,
          id: "demo-approval",
          kind: "approval",
          title: `${name} necesita permiso`,
          body: "Quiere correr <code>npm run build</code>",
          actions: [
            { label: "Permitir", tone: "warn", run: doNothing },
            { label: "Rechazar", run: doNothing },
          ],
        }),
      NOTICE_EXAMPLE_STEP_MS,
    );
    window.setTimeout(
      () =>
        notify({
      workspaceId,
          id: "demo-question",
          kind: "question",
          title: `${name} te hizo una pregunta`,
          body: "¿Guardo la sesión en una cookie o en localStorage?",
          actions: [{ label: "Responder", tone: "primary", run: doNothing }],
        }),
      NOTICE_EXAMPLE_STEP_MS * 2,
    );
    window.setTimeout(() => setDemoNotices(false), NOTICE_EXAMPLES_MS);
  };
};

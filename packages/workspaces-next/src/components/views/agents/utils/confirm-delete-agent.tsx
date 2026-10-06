import type { Agent } from "../agents-types";
import { confirmAction } from "../confirm-dialog";

export const confirmDeleteAgent = (agent: Agent) =>
  confirmAction({
    title: `¿Borro a ${agent.name}?`,
    detail: (
      <p>
        Deja de estar disponible para Claude.{" "}
        {agent.builtin ? "Si es de fábrica, vuelve con «Restaurar los de fábrica»." : ""}
      </p>
    ),
    confirmLabel: "Borrar",
  });
